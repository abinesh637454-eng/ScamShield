import mongoose from "mongoose";

const missingItemSchema = new mongoose.Schema(
  {
    item: { type: String, required: true },
    optional: { type: Boolean, default: false },
    reason: { type: String, required: true },
  },
  { _id: false }
);

const timelineEventSchema = new mongoose.Schema(
  {
    event: { type: String, required: true },
    description: { type: String, required: true },
    timestamp: { type: String, required: true },
    source: { type: String, required: true },
  },
  { _id: false }
);

// Define a saved complaint-ready report draft linked to a User, Scan, and optional Incident
const reportSchema = new mongoose.Schema(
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
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Incident",
      default: null,
    },
    completeness: {
      completenessScore: { type: Number, min: 0, max: 100, required: true },
      availableItems: { type: [String], default: [] },
      missingItems: { type: [missingItemSchema], default: [] },
      recommendations: { type: [String], default: [] },
    },
    timeline: {
      type: [timelineEventSchema],
      default: [],
    },
    complaintDraft: {
      statusLabel: { type: String, required: true },
      sections: { type: mongoose.Schema.Types.Mixed, required: true },
    },
    generatedAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Ensure at most one report draft per user per scan
reportSchema.index({ userId: 1, scanId: 1 }, { unique: true });

const Report = mongoose.model("Report", reportSchema);

export default Report;
