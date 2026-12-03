import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import User from "../src/models/User.js";
import Scan from "../src/models/Scan.js";
import Incident from "../src/models/Incident.js";
import Report from "../src/models/Report.js";

const API_BASE = "http://127.0.0.1:5000/api";
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/scamshield";

let tokenA = "";
let tokenB = "";
let userAId = "";
let userBId = "";
let scanWithIncidentId = "";
let scanWithoutIncidentId = "";
let incidentAId = "";
let reportAId = "";

const postJson = async (path, body, token) => {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { status: res.status, data };
};

const getJson = async (path, token) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { headers });
  const data = await res.json();
  return { status: res.status, data };
};

before(async () => {
  await mongoose.connect(MONGO_URI);

  await postJson("/auth/signup", {
    name: "Report User A",
    email: "rep_test_a@example.com",
    password: "Password123",
  });
  await postJson("/auth/signup", {
    name: "Report User B",
    email: "rep_test_b@example.com",
    password: "Password123",
  });

  const loginA = await postJson("/auth/login", {
    email: "rep_test_a@example.com",
    password: "Password123",
  });
  const loginB = await postJson("/auth/login", {
    email: "rep_test_b@example.com",
    password: "Password123",
  });

  tokenA = loginA.data.token;
  tokenB = loginB.data.token;
  userAId = loginA.data.user.id;
  userBId = loginB.data.user.id;

  const scan1 = await postJson(
    "/scans",
    {
      inputType: "email",
      inputSubject: "Urgent KYC",
      submittedContent:
        "Share your OTP is 482910 and ATM PIN 9182 at http://bit.ly/fake-kyc",
      senderInfo: "sbi-support@gmail.com",
    },
    tokenA
  );
  scanWithIncidentId = scan1.data.scan._id;

  const incRes = await postJson(
    "/incidents",
    {
      scanId: scanWithIncidentId,
      actionsTaken: ["clicked_link", "transferred_money"],
    },
    tokenA
  );
  incidentAId = incRes.data.incident._id;

  const scan2 = await postJson(
    "/scans",
    {
      inputType: "text",
      submittedContent: "Suspicious text without incident assessment yet.",
    },
    tokenA
  );
  scanWithoutIncidentId = scan2.data.scan._id;
});

after(async () => {
  const userIds = [userAId, userBId].filter(Boolean);
  if (userIds.length > 0) {
    await Report.deleteMany({ userId: { $in: userIds } });
    await Incident.deleteMany({ userId: { $in: userIds } });
    await Scan.deleteMany({ userId: { $in: userIds } });
    await User.deleteMany({ _id: { $in: userIds } });
  }
  await mongoose.disconnect();
});

test("1. Missing authentication is rejected with 401", async () => {
  const res = await postJson("/reports", { scanId: scanWithIncidentId });
  assert.equal(res.status, 401);
});

test("2. Invalid scan ID is rejected with 400", async () => {
  const res = await postJson("/reports", { scanId: "bad-id" }, tokenA);
  assert.equal(res.status, 400);
});

test("3. Nonexistent scan ID is rejected with 404", async () => {
  const res = await postJson(
    "/reports",
    { scanId: "000000000000000000000000" },
    tokenA
  );
  assert.equal(res.status, 404);
});

test("4. Cross-user scan access is rejected with 404", async () => {
  const res = await postJson("/reports", { scanId: scanWithIncidentId }, tokenB);
  assert.equal(res.status, 404);
});

test("5. Valid report creation generates package, redacts secrets, and ignores client overrides", async () => {
  const res = await postJson(
    "/reports",
    {
      scanId: scanWithIncidentId,
      extraDetails: {
        incidentDate: "2026-12-01T09:30:00.000Z",
        incidentDescription: "Received email and transferred money",
        amountLost: "5000",
        transactionRef: "UTR554433",
      },
      // Attempt to override backend-generated report fields
      completeness: { completenessScore: 1 },
      timeline: [{ event: "Fake event" }],
      complaintDraft: { statusLabel: "Submitted Official Case" },
    },
    tokenA
  );
  assert.equal(res.status, 201);
  const report = res.data.report;
  reportAId = report._id;

  assert.equal(report.incidentId, incidentAId);
  assert.equal(report.completeness.completenessScore, 100);
  assert.ok(report.timeline.length >= 4);
  assert.equal(report.complaintDraft.statusLabel, "Complaint Draft – Not Yet Submitted");
  assert.equal(
    report.complaintDraft.sections.financialLossDetails.transactionReference,
    "UTR554433"
  );

  const redactedText =
    report.complaintDraft.sections.suspiciousCommunication.content;
  assert.ok(!redactedText.includes("482910"));
  assert.ok(!redactedText.includes("9182"));
  assert.equal(
    report.complaintDraft.sections.suspiciousCommunication.sensitiveDataRedacted,
    true
  );
});

test("6. MongoDB persists completeness, timeline, and complaintDraft", async () => {
  const dbDoc = await Report.findById(reportAId).lean();
  assert.ok(dbDoc);
  assert.equal(String(dbDoc.userId), userAId);
  assert.equal(String(dbDoc.scanId), scanWithIncidentId);
  assert.equal(dbDoc.completeness.completenessScore, 100);
  assert.ok(Array.isArray(dbDoc.timeline) && dbDoc.timeline.length >= 4);
  assert.equal(
    dbDoc.complaintDraft.statusLabel,
    "Complaint Draft – Not Yet Submitted"
  );
});

test("7. Regenerating a report updates the same record without creating duplicates", async () => {
  const res = await postJson(
    "/reports",
    {
      scanId: scanWithIncidentId,
      extraDetails: {
        amountLost: "7500",
        transactionRef: "UTR999000",
      },
    },
    tokenA
  );
  assert.equal(res.status, 200);
  assert.equal(res.data.report._id, reportAId);
  assert.equal(
    res.data.report.complaintDraft.sections.financialLossDetails.amountLost,
    "7500"
  );

  const count = await Report.countDocuments({
    userId: userAId,
    scanId: scanWithIncidentId,
  });
  assert.equal(count, 1);
});

test("8. Scan without an incident assessment still produces a valid draft with placeholders", async () => {
  const res = await postJson(
    "/reports",
    { scanId: scanWithoutIncidentId },
    tokenA
  );
  assert.equal(res.status, 201);
  assert.equal(res.data.report.incidentId, null);
  assert.deepEqual(res.data.report.complaintDraft.sections.actionsTaken, [
    "[No post-incident actions recorded]",
  ]);
});

test("9. Report history (GET /api/reports) returns authenticated user's reports", async () => {
  const res = await getJson("/reports", tokenA);
  assert.equal(res.status, 200);
  assert.equal(res.data.reports.length, 2);
});

test("10. Individual report retrieval (GET /api/reports/:id) works for owner and rejects cross-user", async () => {
  const ownerRes = await getJson(`/reports/${reportAId}`, tokenA);
  assert.equal(ownerRes.status, 200);
  assert.equal(ownerRes.data.report._id, reportAId);

  const crossRes = await getJson(`/reports/${reportAId}`, tokenB);
  assert.equal(crossRes.status, 404);
});
