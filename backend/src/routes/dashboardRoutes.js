import express from "express";
import Scan from "../models/Scan.js";
import Incident from "../models/Incident.js";
import Report from "../models/Report.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Protect all dashboard endpoints with JWT authentication
router.use(authMiddleware);

// GET /api/dashboard/summary - Compute real MongoDB counts for the logged-in user
router.get("/summary", async (req, res) => {
  try {
    const userId = req.user.userId;

    const [
      totalScans,
      lowRiskScans,
      mediumRiskScans,
      highRiskScans,
      unanalysedScans,
      totalIncidents,
      pendingIncidents,
      reportedIncidents,
      resolvedIncidents,
      totalReports,
      recentScans,
    ] = await Promise.all([
      Scan.countDocuments({ userId }),
      Scan.countDocuments({ userId, riskLevel: "LOW" }),
      Scan.countDocuments({ userId, riskLevel: "MEDIUM" }),
      Scan.countDocuments({ userId, riskLevel: "HIGH" }),
      Scan.countDocuments({
        userId,
        $or: [{ riskLevel: null }, { riskLevel: { $exists: false } }],
      }),
      Incident.countDocuments({ userId }),
      Incident.countDocuments({
        userId,
        $or: [{ status: "PENDING" }, { status: { $exists: false } }],
      }),
      Incident.countDocuments({ userId, status: "REPORTED" }),
      Incident.countDocuments({ userId, status: "RESOLVED" }),
      Report.countDocuments({ userId }),
      Scan.find({ userId })
        .select("inputType inputSubject riskLevel riskScore createdAt")
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    return res.status(200).json({
      summary: {
        totalScans,
        lowRiskScans,
        mediumRiskScans,
        highRiskScans,
        unanalysedScans,
        totalIncidents,
        pendingIncidents,
        reportedIncidents,
        resolvedIncidents,
        totalReports,
      },
      recentScans,
    });
  } catch (error) {
    console.error("Dashboard summary error:", error.message);
    return res.status(500).json({
      message: "Something went wrong while loading your dashboard summary",
    });
  }
});

export default router;
