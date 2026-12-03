import express from "express";
import mongoose from "mongoose";
import Scan from "../models/Scan.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { analyzeScanContent } from "../utils/scamDetector.js";

const router = express.Router();

const ALLOWED_INPUT_TYPES = ["email", "text", "url"];
const MAX_CONTENT_LENGTH = 10000;
const MAX_URL_LENGTH = 2048;
const MAX_META_LENGTH = 300;

// Protect every scan endpoint with JWT authentication
router.use(authMiddleware);

// Helper to verify that a submitted URL uses http or https and has a valid host
const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
};

// POST /api/scans - Save a new suspicious email, text message, or URL submission
router.post("/", async (req, res) => {
  try {
    const { inputType, inputSubject, submittedContent, senderInfo } = req.body;

    if (!inputType || typeof inputType !== "string") {
      return res.status(400).json({ message: "Input type is required" });
    }

    const normalizedType = inputType.trim().toLowerCase();
    if (!ALLOWED_INPUT_TYPES.includes(normalizedType)) {
      return res.status(400).json({
        message: "Input type must be email, text, or url",
      });
    }

    if (
      !submittedContent ||
      typeof submittedContent !== "string" ||
      !submittedContent.trim()
    ) {
      return res.status(400).json({ message: "Submitted content is required" });
    }

    const trimmedContent = submittedContent.trim();

    if (normalizedType === "url") {
      if (trimmedContent.length > MAX_URL_LENGTH) {
        return res.status(400).json({
          message: `URL must be ${MAX_URL_LENGTH} characters or fewer`,
        });
      }

      if (!isValidHttpUrl(trimmedContent)) {
        return res.status(400).json({
          message: "Please enter a valid URL starting with http:// or https://",
        });
      }
    } else if (trimmedContent.length > MAX_CONTENT_LENGTH) {
      return res.status(400).json({
        message: `Submitted content must be ${MAX_CONTENT_LENGTH} characters or fewer`,
      });
    }

    const normalizedSubject =
      typeof inputSubject === "string" ? inputSubject.trim() : "";
    const normalizedSender =
      typeof senderInfo === "string" ? senderInfo.trim() : "";

    if (
      normalizedSubject.length > MAX_META_LENGTH ||
      normalizedSender.length > MAX_META_LENGTH
    ) {
      return res.status(400).json({
        message: `Subject and sender details must be ${MAX_META_LENGTH} characters or fewer`,
      });
    }

    // Run backend rule-based detection; never trust risk fields sent by the client
    const analysis = analyzeScanContent({
      inputType: normalizedType,
      inputSubject: normalizedSubject,
      submittedContent: trimmedContent,
      senderInfo: normalizedSender,
    });

    // Always associate the scan with req.user.userId from the verified JWT
    const scan = await Scan.create({
      userId: req.user.userId,
      inputType: normalizedType,
      inputSubject: normalizedSubject,
      submittedContent: trimmedContent,
      senderInfo: normalizedSender,
      riskLevel: analysis.riskLevel,
      riskScore: analysis.riskScore,
      detectedIndicators: analysis.indicators,
      summary: analysis.summary,
    });

    return res.status(201).json({
      message: "Evidence submitted successfully",
      warning:
        "Please make sure passwords, OTPs, PINs, CVVs, and full banking credentials are removed before submitting evidence.",
      scan,
    });
  } catch (error) {
    console.error("Create scan error:", error.message);
    return res.status(500).json({
      message: "Something went wrong while saving your submission",
    });
  }
});

// GET /api/scans - Return all scans belonging to the authenticated user
router.get("/", async (req, res) => {
  try {
    const scans = await Scan.find({ userId: req.user.userId }).sort({
      createdAt: -1,
    });

    return res.status(200).json({ scans });
  } catch (error) {
    console.error("Fetch scans error:", error.message);
    return res.status(500).json({
      message: "Something went wrong while loading your scans",
    });
  }
});

// GET /api/scans/:id - Return one scan only if it belongs to the authenticated user
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid scan ID" });
    }

    const scan = await Scan.findOne({ _id: id, userId: req.user.userId });
    if (!scan) {
      return res.status(404).json({ message: "Scan not found" });
    }

    return res.status(200).json({ scan });
  } catch (error) {
    console.error("Fetch scan detail error:", error.message);
    return res.status(500).json({
      message: "Something went wrong while loading the scan details",
    });
  }
});

export default router;
