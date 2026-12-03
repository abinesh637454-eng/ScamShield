import mongoose from "mongoose";

// Subdocument structure for each warning sign found by the detection engine
const detectedIndicatorSchema = new mongoose.Schema(
  {
    layer: { type: String, required: true },
    title: { type: String, required: true },
    explanation: { type: String, required: true },
    severity: { type: String, enum: ["low", "medium", "high"], required: true },
  },
  { _id: false }
);

// Define the structure of a suspicious communication submitted for scanning
const scanSchema = new mongoose.Schema(
  {
    // Link each scan to the authenticated user who submitted it
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // Restrict initial submissions to email, text message, or URL
    inputType: {
      type: String,
      required: true,
      enum: ["email", "text", "url"],
      lowercase: true,
      trim: true,
    },
    // Optional subject line (mainly used when inputType is "email")
    inputSubject: {
      type: String,
      trim: true,
      default: "",
    },
    // The actual suspicious message body or URL
    submittedContent: {
      type: String,
      required: true,
      trim: true,
    },
    // Optional sender details (email address, phone number, or display name)
    senderInfo: {
      type: String,
      trim: true,
      default: "",
    },
    // Module 2 analysis fields (null/empty when an older scan has not been analysed)
    riskLevel: {
      type: String,
      enum: ["LOW", "MEDIUM", "HIGH", null],
      default: null,
    },
    riskScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    detectedIndicators: {
      type: [detectedIndicatorSchema],
      default: [],
    },
    summary: {
      type: String,
      default: "",
    },
  },
  {
    // Automatically adds createdAt and updatedAt timestamps
    timestamps: true,
  }
);

const Scan = mongoose.model("Scan", scanSchema);

export default Scan;
