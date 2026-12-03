import jwt from "jsonwebtoken";
import mongoose from "mongoose";

// Middleware to verify JWT tokens on protected routes
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;

  // Expect the header format: "Bearer <token>"
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Authorization token missing or malformed" });
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    return res.status(401).json({ message: "Authorization token missing" });
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    console.error("Auth middleware error: JWT_SECRET is not configured");
    return res.status(500).json({ message: "Authentication configuration error" });
  }

  try {
    // Verify signature and expiration using the server's secret key
    const decoded = jwt.verify(token, jwtSecret);

    if (!decoded.userId || !mongoose.Types.ObjectId.isValid(decoded.userId)) {
      return res.status(401).json({ message: "Invalid authentication token" });
    }

    // Attach only the verified user ID to req.user for downstream handlers
    req.user = { userId: decoded.userId };
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Session expired. Please log in again." });
    }

    return res.status(401).json({ message: "Invalid authentication token" });
  }
};

export default authMiddleware;
