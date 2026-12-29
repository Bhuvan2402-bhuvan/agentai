"use strict";

const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const config = require("../config/env");
const { requireAuth } = require("../middleware/auth");
const { registerSchema, loginSchema } = require("../utils/validators");

const router = express.Router();

function signToken(user) {
  return jwt.sign({ role: user.role }, config.jwtSecret, {
    algorithm: "HS256",
    issuer: config.jwtIssuer,
    subject: String(user._id),
    expiresIn: config.jwtExpiresIn,
  });
}

router.post("/register", async (req, res, next) => {
  try {
    const parsed = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: parsed.email });
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const passwordHash = await bcrypt.hash(parsed.password, 12);
    // Role is hardcoded to 'user' to prevent privilege escalation via registration payload.
    const user = await User.create({
      name: parsed.name,
      email: parsed.email,
      passwordHash,
      role: "user",
      profile: {},
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const user = await User.findOne({ email: parsed.email }).select("+passwordHash");
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const match = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!match) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const token = signToken(user);
    return res.json({
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

router.get("/me", requireAuth, (req, res) => {
  return res.json({ user: req.user.toSafeJSON() });
});

module.exports = router;
