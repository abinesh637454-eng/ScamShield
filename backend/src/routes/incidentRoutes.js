import express from "express";
import mongoose from "mongoose";
import Incident from "../models/Incident.js";
import Scan from "../models/Scan.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { generateGuidance, SUPPORTED_ACTIONS } from "../utils/guidanceEngine.js";

const router = express.Router();
const ALLOWED_STATUSES = ["PENDING", "REPORTED", "RESOLVED"];

// Protect all incident endpoints with JWT authentication
router.use(authMiddleware);

// POST /api/incidents - Save or update a situation assessment and generate guidance
router.post("/", async (req, res) => {
  try {
    const { scanId, actionsTaken } = req.body;

    if (!scanId || !mongoose.Types.ObjectId.isValid(scanId)) {
      return res.status(400).json({ message: "A valid scan ID is required" });
    }

    if (!Array.isArray(actionsTaken) || actionsTaken.length === 0) {
      return res.status(400).json({
        message: "Please select at least one action you took",
      });
    }

    // Reject any unsupported or non-string action values
    const hasInvalidAction = actionsTaken.some(
      (action) => typeof action !== "string" || !SUPPORTED_ACTIONS.includes(action)
    );
    if (hasInvalidAction) {
      return res.status(400).json({
        message: "One or more selected actions are not supported",
      });
    }

    // Remove duplicate action selections
    const uniqueActions = [...new Set(actionsTaken)];

    // Confirm the scan exists and belongs to the authenticated user
    const scan = await Scan.findOne({ _id: scanId, userId: req.user.userId });
    if (!scan) {
      return res.status(404).json({ message: "Scan not found" });
    }

    // Always use the scan's saved riskLevel and generate guidance on the backend
    const riskLevel = scan.riskLevel ?? null;
    const guidance = generateGuidance({
      actionsTaken: uniqueActions,
      riskLevel,
    });

    // Update existing incident for this user+scan instead of creating duplicates
    const existingIncident = await Incident.findOne({
      userId: req.user.userId,
      scanId: scan._id,
    });

    if (existingIncident) {
      existingIncident.actionsTaken = uniqueActions;
      existingIncident.riskLevelAtAssessment = riskLevel;
      existingIncident.guidance = guidance;
      await existingIncident.save();

      return res.status(200).json({
        message: "Incident guidance updated",
        incident: existingIncident,
      });
    }

    const incident = await Incident.create({
      userId: req.user.userId,
      scanId: scan._id,
      actionsTaken: uniqueActions,
      riskLevelAtAssessment: riskLevel,
      guidance,
    });

    return res.status(201).json({
      message: "Incident guidance saved",
      incident,
    });
  } catch (error) {
    console.error("Create incident error:", error.message);
    return res.status(500).json({
      message: "Something went wrong while saving your guidance assessment",
    });
  }
});

// GET /api/incidents - Return all incidents belonging to the authenticated user
router.get("/", async (req, res) => {
  try {
    const incidents = await Incident.find({ userId: req.user.userId })
      .populate("scanId", "inputType inputSubject riskLevel riskScore createdAt")
      .sort({ createdAt: -1 });

    return res.status(200).json({ incidents });
  } catch (error) {
    console.error("Fetch incidents error:", error.message);
    return res.status(500).json({
      message: "Something went wrong while loading your incidents",
    });
  }
});

// GET /api/incidents/:id - Return one incident only if it belongs to the authenticated user
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid incident ID" });
    }

    const incident = await Incident.findOne({
      _id: id,
      userId: req.user.userId,
    }).populate(
      "scanId",
      "inputType inputSubject submittedContent senderInfo riskLevel riskScore createdAt"
    );

    if (!incident) {
      return res.status(404).json({ message: "Incident not found" });
    }

    return res.status(200).json({ incident });
  } catch (error) {
    console.error("Fetch incident detail error:", error.message);
    return res.status(500).json({
      message: "Something went wrong while loading incident details",
    });
  }
});

// PATCH /api/incidents/:id/status - Update only the user's tracking status
router.patch("/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid incident ID" });
    }

    if (typeof status !== "string" || !ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        message: "Status must be PENDING, REPORTED, or RESOLVED",
      });
    }

    const incident = await Incident.findOne({
      _id: id,
      userId: req.user.userId,
    });

    if (!incident) {
      return res.status(404).json({ message: "Incident not found" });
    }

    incident.status = status;
    incident.statusUpdatedAt = new Date();
    await incident.save();

    return res.status(200).json({
      message: "Incident status updated",
      incident,
    });
  } catch (error) {
    console.error("Update incident status error:", error.message);
    return res.status(500).json({
      message: "Something went wrong while updating incident status",
    });
  }
});

export default router;
