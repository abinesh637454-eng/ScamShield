import mongoose from "mongoose";
import { SUPPORTED_ACTIONS } from "../utils/guidanceEngine.js";

const guidanceItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    priority: {
      type: String,
      enum: ["IMMEDIATE", "HIGH", "NORMAL"],
      required: true,
    },
    reason: { type: String, required: true },
  },
  { _id: false }
);

// Define an incident assessment linking a user, a scan, selected actions, and guidance
const incidentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    scanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Scan",
      required: true,
    },
    // Actions the user reported taking after receiving the suspicious communication
    actionsTaken: {
      type: [
        {
          type: String,
          enum: SUPPORTED_ACTIONS,
        },
      ],
      required: true,
    },
    // Snapshot of the scan's risk level at assessment time (null if older/unanalysed)
    riskLevelAtAssessment: {
      type: String,
      enum: ["LOW", "MEDIUM", "HIGH", null],
      default: null,
    },
    // Snapshot of the backend-generated guidance so saved recommendations remain consistent
    guidance: {
      urgency: {
        type: String,
        enum: ["IMMEDIATE", "HIGH", "NORMAL"],
        required: true,
      },
      headline: { type: String, required: true },
      summary: { type: String, required: true },
      guidanceItems: {
        type: [guidanceItemSchema],
        default: [],
      },
    },
    // User-managed tracking status (ScamShield does not verify external submission)
    status: {
      type: String,
      enum: ["PENDING", "REPORTED", "RESOLVED"],
      default: "PENDING",
    },
    statusUpdatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Enforce at most one incident assessment per user per scan
incidentSchema.index({ userId: 1, scanId: 1 }, { unique: true });

const Incident = mongoose.model("Incident", incidentSchema);

export default Incident;
