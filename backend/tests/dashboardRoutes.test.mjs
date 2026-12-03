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

const requestJson = async (method, path, body, token) => {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
};

before(async () => {
  await mongoose.connect(MONGO_URI);

  await requestJson("POST", "/auth/signup", {
    name: "Dash User A",
    email: "dash_test_a@example.com",
    password: "Password123",
  });
  await requestJson("POST", "/auth/signup", {
    name: "Dash User B",
    email: "dash_test_b@example.com",
    password: "Password123",
  });

  const loginA = await requestJson("POST", "/auth/login", {
    email: "dash_test_a@example.com",
    password: "Password123",
  });
  const loginB = await requestJson("POST", "/auth/login", {
    email: "dash_test_b@example.com",
    password: "Password123",
  });

  tokenA = loginA.data.token;
  tokenB = loginB.data.token;
  userAId = loginA.data.user.id;
  userBId = loginB.data.user.id;

  // User A: 1 LOW, 1 MEDIUM, 1 HIGH, 1 legacy unanalysed = 4 scans
  const sLow = (
    await requestJson(
      "POST",
      "/scans",
      { inputType: "text", submittedContent: "See you at 5 PM" },
      tokenA
    )
  ).data.scan;

  const sMed = (
    await requestJson(
      "POST",
      "/scans",
      { inputType: "text", submittedContent: "send me the money immediately" },
      tokenA
    )
  ).data.scan;

  const sHigh = (
    await requestJson(
      "POST",
      "/scans",
      {
        inputType: "text",
        submittedContent:
          "Your account will be blocked within 24 hours. Share your OTP and pay Rs 500 fee now.",
      },
      tokenA
    )
  ).data.scan;

  // Insert one legacy unanalysed scan directly in MongoDB
  await Scan.collection.insertOne({
    userId: new mongoose.Types.ObjectId(userAId),
    inputType: "text",
    submittedContent: "Legacy scan without risk analysis",
    createdAt: new Date(Date.now() - 10000),
    updatedAt: new Date(Date.now() - 10000),
  });

  // User A: 3 incidents (1 PENDING, 1 REPORTED, 1 RESOLVED)
  await requestJson(
    "POST",
    "/incidents",
    { scanId: sLow._id, actionsTaken: ["received_only"] },
    tokenA
  );
  const incMed = (
    await requestJson(
      "POST",
      "/incidents",
      { scanId: sMed._id, actionsTaken: ["clicked_link"] },
      tokenA
    )
  ).data.incident;
  await requestJson(
    "PATCH",
    `/incidents/${incMed._id}/status`,
    { status: "REPORTED" },
    tokenA
  );

  const incHigh = (
    await requestJson(
      "POST",
      "/incidents",
      { scanId: sHigh._id, actionsTaken: ["transferred_money"] },
      tokenA
    )
  ).data.incident;
  await requestJson(
    "PATCH",
    `/incidents/${incHigh._id}/status`,
    { status: "RESOLVED" },
    tokenA
  );

  // User A: 1 generated report (out of 3 incidents)
  await requestJson("POST", "/reports", { scanId: sHigh._id }, tokenA);

  // User B: 1 scan (must not leak into User A's summary)
  await requestJson(
    "POST",
    "/scans",
    { inputType: "text", submittedContent: "User B private message" },
    tokenB
  );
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
  const res = await requestJson("GET", "/dashboard/summary");
  assert.equal(res.status, 401);
});

test("2. Dashboard summary returns exact MongoDB counts for User A", async () => {
  const res = await requestJson("GET", "/dashboard/summary", null, tokenA);
  assert.equal(res.status, 200);
  const { summary, recentScans } = res.data;

  assert.equal(summary.totalScans, 4);
  assert.equal(summary.lowRiskScans, 1);
  assert.equal(summary.mediumRiskScans, 1);
  assert.equal(summary.highRiskScans, 1);
  assert.equal(summary.unanalysedScans, 1);

  assert.equal(summary.totalIncidents, 3);
  assert.equal(summary.pendingIncidents, 1);
  assert.equal(summary.reportedIncidents, 1);
  assert.equal(summary.resolvedIncidents, 1);

  assert.equal(summary.totalReports, 1);
  assert.equal(recentScans.length, 4);
});

test("3. User B sees only their own counts (cross-user isolation)", async () => {
  const res = await requestJson("GET", "/dashboard/summary", null, tokenB);
  assert.equal(res.status, 200);
  const { summary, recentScans } = res.data;

  assert.equal(summary.totalScans, 1);
  assert.equal(summary.lowRiskScans, 1);
  assert.equal(summary.totalIncidents, 0);
  assert.equal(summary.totalReports, 0);
  assert.equal(recentScans.length, 1);
});
