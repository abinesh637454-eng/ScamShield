import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Simple email format check for backend validation
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/auth/signup - Register a new user account
router.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Validate required fields before touching the database
    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ message: "Name is required" });
    }

    if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ message: "A valid email address is required" });
    }

    if (!password || typeof password !== "string" || password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters long" });
    }

    // Normalize email so uppercase/whitespace variants match the same account
    const normalizedEmail = email.trim().toLowerCase();

    // Check if an account with this email already exists
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }

    // Hash the plain-text password using bcrypt with 10 salt rounds
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });

    // Return only safe user fields (never expose passwordHash)
    return res.status(201).json({
      message: "Account created successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    // Handle MongoDB unique-index duplicate key error if two requests race
    if (error.code === 11000) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }

    console.error("Signup error:", error.message);
    return res.status(500).json({ message: "Something went wrong while creating your account" });
  }
});

// POST /api/auth/login - Authenticate an existing user and issue a JWT token
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate required login fields
    if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({ message: "A valid email address is required" });
    }

    if (!password || typeof password !== "string" || !password.trim()) {
      return res.status(400).json({ message: "Password is required" });
    }

    // Normalize email to match the lowercase value stored during signup
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      // Use a generic message so attackers cannot tell whether an email is registered
      return res.status(401).json({ message: "Invalid email or password" });
    }

    // Compare the submitted plain-text password against the stored bcrypt hash
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      console.error("Login error: JWT_SECRET is not configured");
      return res.status(500).json({ message: "Authentication configuration error" });
    }

    // Sign a JWT containing the user's ID that expires in 7 days
    const token = jwt.sign({ userId: user._id }, jwtSecret, { expiresIn: "7d" });

    // Return the token and safe user fields (never expose passwordHash)
    return res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({ message: "Something went wrong while logging in" });
  }
});

// GET /api/auth/me - Return the currently authenticated user's profile
router.get("/me", authMiddleware, async (req, res) => {
  try {
    // Always use req.user.userId from the verified JWT, never from request body/params
    const user = await User.findById(req.user.userId).select("-passwordHash");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("Fetch profile error:", error.message);
    return res.status(500).json({ message: "Could not load user profile" });
  }
});

export default router;
