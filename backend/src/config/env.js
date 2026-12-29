"use strict";

const path = require("path");
const dotenv = require("dotenv");

// Load root .env first, then backend/.env overrides if present.
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const isProd = process.env.NODE_ENV === "production";
const jwtSecret = process.env.JWT_SECRET || "";
const mlServiceApiKey = (process.env.ML_SERVICE_API_KEY || "").trim();

if (isProd && jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must be set to at least 32 characters in production.");
}
if (isProd && mlServiceApiKey.length < 24) {
  throw new Error("ML_SERVICE_API_KEY must be set to at least 24 characters in production.");
}

const allowedOrigins = Array.from(
  new Set([
    ...(
      process.env.CORS_ALLOWED_ORIGINS ||
      process.env.CLIENT_ORIGIN ||
      "http://localhost:5173"
    )
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    ...(!isProd ? ["http://localhost:5173", "http://127.0.0.1:5173"] : []),
  ])
);

module.exports = {
  env: process.env.NODE_ENV || "development",
  isProd,
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/admitai",
  jwtSecret: jwtSecret || "dev_only_local_secret_change_in_env_before_deploy_32chars",
  jwtSecretConfigured: jwtSecret.length >= 32,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  jwtIssuer: process.env.JWT_ISSUER || "admitai",
  mlServiceUrl: (process.env.ML_SERVICE_URL || "http://127.0.0.1:8000").replace(/\/+$/, ""),
  mlServiceApiKey,
  allowedOrigins,
};
