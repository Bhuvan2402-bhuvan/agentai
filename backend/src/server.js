"use strict";

const app = require("./app");
const config = require("./config/env");
const { connectDB } = require("./config/db");

async function start() {
  if (!config.jwtSecretConfigured && !config.isProd) {
    console.warn(
      "WARNING: Using development-only fallback JWT_SECRET. Set a 32+ char JWT_SECRET in .env."
    );
  }

  try {
    await connectDB();
  } catch (err) {
    console.error("Failed to connect to MongoDB:", err.message);
    console.error("Ensure MongoDB is running or configure MONGODB_URI in .env.");
    process.exit(1);
  }

  app.listen(config.port, () => {
    console.log(`AdmitAI Express API running on http://localhost:${config.port}`);
    console.log(`Forwarding ML requests to ${config.mlServiceUrl}`);
  });
}

start();
