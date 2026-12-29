"use strict";

const mongoose = require("mongoose");
const config = require("./env");

async function connectDB() {
  mongoose.set("strictQuery", true);
  await mongoose.connect(config.mongodbUri, {
    serverSelectionTimeoutMS: 5000,
  });
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

function getDbStatus() {
  const states = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  return states[mongoose.connection.readyState] || "unknown";
}

module.exports = { connectDB, getDbStatus };
