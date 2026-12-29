"use strict";

const jwt = require("jsonwebtoken");
const User = require("../models/User");
const config = require("../config/env");

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Authentication token required." });
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ error: "Authentication token required." });
    }

    const decoded = jwt.verify(token, config.jwtSecret, {
      algorithms: ["HS256"],
      issuer: config.jwtIssuer,
    });

    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({ error: "Account not found or session expired." });
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Session expired. Please sign in again." });
    }
    return res.status(401).json({ error: "Invalid authentication token." });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "Administrator access required." });
  }
  return next();
}

module.exports = { requireAuth, requireAdmin };
