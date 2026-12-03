import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import User from "../src/models/User.js";
import Scan from "../src/models/Scan.js";
import Incident from "../src/models/Incident.js";

const API_BASE = "http://127.0.0.1:5000/api";
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/scamshield";

let tokenA = "";
let tokenB = "";
let userAId = "";
let userBId = "";
let scanAId = "";
let incidentAId = "";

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

const patchJson = async (path, body, token) => {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { status: res.status, data };
};

before(async () => {
  await mongoose.connect(MONGO_URI);

  await postJson("/auth/signup", {
    name: "Incident User A",
    email: "inc_test_a@example.com",
    password: "Password123",
  });
  await postJson("/auth/signup", {
    name: "Incident User B",
    email: "inc_test_b@example.com",
    password: "Password123",
  });

  const loginA = await postJson("/auth/login", {
    email: "inc_test_a@example.com",
    password: "Password123",
  });
  const loginB = await postJson("/auth/login", {
    email: "inc_test_b@example.com",
    password: "Password123",
  });

  tokenA = loginA.data.token;
  tokenB = loginB.data.token;
  userAId = loginA.data.user.id;
  userBId = loginB.data.user.id;

  const scanRes = await postJson(
    "/scans",
    {
      inputType: "text",
      submittedContent:
        "Your account will be blocked within 24 hours. Share your OTP and pay Rs 500 fee now.",
    },
    tokenA
  );
  scanAId = scanRes.data.scan._id;
});

after(async () => {
  const userIds = [userAId, userBId].filter(Boolean);
  if (userIds.length > 0) {
    await Incident.deleteMany({ userId: { $in: userIds } });
    await Scan.deleteMany({ userId: { $in: userIds } });
    await User.deleteMany({ _id: { $in: userIds } });
  }
  await mongoose.disconnect();
});

test("1. Missing authentication is rejected with 401", async () => {
  const res = await postJson("/incidents", {
    scanId: scanAId,
    actionsTaken: ["received_only"],
  });
  assert.equal(res.status, 401);
});

test("2. Invalid scan ID is rejected with 400", async () => {
  const res = await postJson(
    "/incidents",
    { scanId: "bad-id", actionsTaken: ["received_only"] },
    tokenA
  );
  assert.equal(res.status, 400);
});

test("3. Nonexistent scan ID is rejected with 404", async () => {
  const res = await postJson(
    "/incidents",
    {
      scanId: "000000000000000000000000",
      actionsTaken: ["received_only"],
    },
    tokenA
  );
  assert.equal(res.status, 404);
});

test("4. Empty actions array is rejected with 400", async () => {
  const res = await postJson(
    "/incidents",
    { scanId: scanAId, actionsTaken: [] },
    tokenA
  );
  assert.equal(res.status, 400);
});

test("5. Invalid action values are rejected with 400", async () => {
  const res = await postJson(
    "/incidents",
    { scanId: scanAId, actionsTaken: ["clicked_link", "hacked_nasa"] },
    tokenA
  );
  assert.equal(res.status, 400);
});

test("6. Cross-user scan access is rejected with 404", async () => {
  const res = await postJson(
    "/incidents",
    { scanId: scanAId, actionsTaken: ["received_only"] },
    tokenB
  );
  assert.equal(res.status, 404);
});

test("7. Valid incident creation with multiple actions, duplicate removal, and override protection", async () => {
  const res = await postJson(
    "/incidents",
    {
      scanId: scanAId,
      actionsTaken: ["clicked_link", "clicked_link", "transferred_money"],
      // Attempt to override backend values
      riskLevelAtAssessment: "LOW",
      guidance: { urgency: "NORMAL", headline: "Fake" },
    },
    tokenA
  );
  assert.equal(res.status, 201);
  const inc = res.data.incident;
  incidentAId = inc._id;
  assert.deepEqual(inc.actionsTaken, ["clicked_link", "transferred_money"]);
  assert.equal(inc.riskLevelAtAssessment, "HIGH");
  assert.equal(inc.guidance.urgency, "IMMEDIATE");
  assert.ok(
    inc.guidance.guidanceItems.some((item) => item.description.includes("1930"))
  );
});

test("8. MongoDB persists the created incident accurately", async () => {
  const dbDoc = await Incident.findById(incidentAId).lean();
  assert.ok(dbDoc);
  assert.equal(String(dbDoc.userId), userAId);
  assert.equal(String(dbDoc.scanId), scanAId);
  assert.equal(dbDoc.guidance.urgency, "IMMEDIATE");
});

test("9. Repeat submission updates existing incident instead of creating duplicate", async () => {
  const res = await postJson(
    "/incidents",
    {
      scanId: scanAId,
      actionsTaken: ["received_only"],
    },
    tokenA
  );
  assert.equal(res.status, 200);
  assert.equal(res.data.incident._id, incidentAId);
  assert.deepEqual(res.data.incident.actionsTaken, ["received_only"]);
  assert.equal(res.data.incident.guidance.urgency, "NORMAL");

  const count = await Incident.countDocuments({ userId: userAId, scanId: scanAId });
  assert.equal(count, 1);
});

test("10. Incident history (GET /api/incidents) returns user's incidents", async () => {
  const res = await getJson("/incidents", tokenA);
  assert.equal(res.status, 200);
  assert.equal(res.data.incidents.length, 1);
  assert.equal(res.data.incidents[0]._id, incidentAId);
});

test("11. Individual incident retrieval (GET /api/incidents/:id) works for owner", async () => {
  const res = await getJson(`/incidents/${incidentAId}`, tokenA);
  assert.equal(res.status, 200);
  assert.equal(res.data.incident._id, incidentAId);
});

test("12. Cross-user incident access is rejected with 404", async () => {
  const res = await getJson(`/incidents/${incidentAId}`, tokenB);
  assert.equal(res.status, 404);
});

test("13. Default incident status is PENDING", async () => {
  const res = await getJson(`/incidents/${incidentAId}`, tokenA);
  assert.equal(res.status, 200);
  assert.equal(res.data.incident.status, "PENDING");
  assert.ok(res.data.incident.statusUpdatedAt);
});

test("14. Status updates to REPORTED, RESOLVED, and back to PENDING update statusUpdatedAt", async () => {
  const beforeDoc = await Incident.findById(incidentAId).lean();

  const r1 = await patchJson(`/incidents/${incidentAId}/status`, { status: "REPORTED" }, tokenA);
  assert.equal(r1.status, 200);
  assert.equal(r1.data.incident.status, "REPORTED");
  assert.ok(new Date(r1.data.incident.statusUpdatedAt).getTime() >= new Date(beforeDoc.statusUpdatedAt).getTime());

  const r2 = await patchJson(`/incidents/${incidentAId}/status`, { status: "RESOLVED" }, tokenA);
  assert.equal(r2.status, 200);
  assert.equal(r2.data.incident.status, "RESOLVED");

  const r3 = await patchJson(`/incidents/${incidentAId}/status`, { status: "PENDING" }, tokenA);
  assert.equal(r3.status, 200);
  assert.equal(r3.data.incident.status, "PENDING");
});

test("15. Invalid status, invalid ID, missing auth, and cross-user status updates are rejected", async () => {
  const badStatus = await patchJson(`/incidents/${incidentAId}/status`, { status: "CLOSED" }, tokenA);
  assert.equal(badStatus.status, 400);

  const badId = await patchJson("/incidents/bad-id/status", { status: "REPORTED" }, tokenA);
  assert.equal(badId.status, 400);

  const noAuth = await patchJson(`/incidents/${incidentAId}/status`, { status: "REPORTED" });
  assert.equal(noAuth.status, 401);

  const crossUser = await patchJson(`/incidents/${incidentAId}/status`, { status: "REPORTED" }, tokenB);
  assert.equal(crossUser.status, 404);
});
