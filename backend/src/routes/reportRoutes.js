import express from "express";
import mongoose from "mongoose";
import Report from "../models/Report.js";
import Scan from "../models/Scan.js";
import Incident from "../models/Incident.js";
import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { buildReportPackage } from "../utils/reportBuilder.js";

const router = express.Router();

// Protect all report endpoints with JWT authentication
router.use(authMiddleware);

// POST /api/reports - Generate or regenerate a complaint-ready report draft
router.post("/", async (req, res) => {
  try {
    const { scanId, extraDetails } = req.body;

    if (!scanId || !mongoose.Types.ObjectId.isValid(scanId)) {
      return res.status(400).json({ message: "A valid scan ID is required" });
    }

    if (
      extraDetails !== undefined &&
      (typeof extraDetails !== "object" ||
        extraDetails === null ||
        Array.isArray(extraDetails))
    ) {
      return res.status(400).json({ message: "Extra details must be an object" });
    }

    // Confirm the scan exists and belongs to the authenticated user
    const scan = await Scan.findOne({ _id: scanId, userId: req.user.userId });
    if (!scan) {
      return res.status(404).json({ message: "Scan not found" });
    }

    const user = await User.findById(req.user.userId).select("name email");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Load associated incident for the same user and scan if one exists
    const incident = await Incident.findOne({
      scanId: scan._id,
      userId: req.user.userId,
    });

    const generatedAt = new Date();

    // Always generate completeness, timeline, and draft on the backend
    const reportPackage = buildReportPackage({
      user,
      scan,
      incident,
      extraDetails: extraDetails || {},
      reportGeneratedAt: generatedAt,
    });

    // Update existing report for this user+scan instead of creating duplicates
    const existingReport = await Report.findOne({
      userId: req.user.userId,
      scanId: scan._id,
    });

    if (existingReport) {
      existingReport.incidentId = incident?._id || null;
      existingReport.completeness = reportPackage.completeness;
      existingReport.timeline = reportPackage.timeline;
      existingReport.complaintDraft = reportPackage.complaintDraft;
      existingReport.generatedAt = generatedAt;
      await existingReport.save();

      return res.status(200).json({
        message: "Report draft updated",
        report: existingReport,
      });
    }

    const report = await Report.create({
      userId: req.user.userId,
      scanId: scan._id,
      incidentId: incident?._id || null,
      completeness: reportPackage.completeness,
      timeline: reportPackage.timeline,
      complaintDraft: reportPackage.complaintDraft,
      generatedAt,
    });

    return res.status(201).json({
      message: "Report draft generated",
      report,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "A report for this scan already exists. Please regenerate it.",
      });
    }

    console.error("Create report error:", error.message);
    return res.status(500).json({
      message: "Something went wrong while generating your report draft",
    });
  }
});

// GET /api/reports - Return all reports belonging to the authenticated user
router.get("/", async (req, res) => {
  try {
    const reports = await Report.find({ userId: req.user.userId })
      .populate("scanId", "inputType inputSubject riskLevel riskScore createdAt")
      .sort({ generatedAt: -1 });

    return res.status(200).json({ reports });
  } catch (error) {
    console.error("Fetch reports error:", error.message);
    return res.status(500).json({
      message: "Something went wrong while loading your reports",
    });
  }
});

// GET /api/reports/:id - Return one report only if it belongs to the authenticated user
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid report ID" });
    }

    const report = await Report.findOne({
      _id: id,
      userId: req.user.userId,
    }).populate("scanId", "inputType inputSubject riskLevel riskScore createdAt");

    if (!report) {
      return res.status(404).json({ message: "Report not found" });
    }

    return res.status(200).json({ report });
  } catch (error) {
    console.error("Fetch report detail error:", error.message);
    return res.status(500).json({
      message: "Something went wrong while loading the report",
    });
  }
});

export default router;
