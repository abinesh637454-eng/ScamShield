import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import requestLogger from "./middleware/requestLogger.js";
import authRoutes from "./routes/authRoutes.js";
import scanRoutes from "./routes/scanRoutes.js";
import incidentRoutes from "./routes/incidentRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";

// Load environment variables from backend/.env
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

// Allow requests from the React frontend
app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  })
);

// Parse incoming JSON request bodies
app.use(express.json());

// Log every incoming request for easier debugging
app.use(requestLogger);

// Mount API routes
app.use("/api/auth", authRoutes);
app.use("/api/scans", scanRoutes);
app.use("/api/incidents", incidentRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/dashboard", dashboardRoutes);

// Health check endpoint to verify API and database status
app.get("/api/health", (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;

  res.status(200).json({
    status: "ok",
    message: "ScamShield API is running",
    database: isDbConnected ? "connected" : "disconnected",
  });
});

// Connect to MongoDB first, then start the Express server
connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`ScamShield backend listening on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Failed to connect to MongoDB:", error.message);
    process.exit(1);
  });
