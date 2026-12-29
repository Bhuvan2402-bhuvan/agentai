"use strict";

const mongoose = require("mongoose");
const config = require("../config/env");

function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

function errorHandler(err, req, res, _next) {
  if (err && err.name === "ZodError") {
    return res.status(400).json({
      error: "Validation failed.",
      details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
  }

  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: "Invalid identifier format." });
  }

  if (err && err.code === 11000) {
    return res.status(409).json({ error: "A record with that unique value already exists." });
  }

  if (err && err.isMlServiceError) {
    return res.status(err.status || 502).json({
      error: err.message || "ML service request failed.",
    });
  }

  const status = err && Number.isInteger(err.status) ? err.status : 500;
  if (status >= 500 && !config.isProd) {
    console.error("[ServerError]", err);
  }
  return res.status(status).json({
    error: status >= 500 && config.isProd ? "Internal server error." : err.message || "Server error.",
  });
}

function validateObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

module.exports = { notFoundHandler, errorHandler, validateObjectId };
