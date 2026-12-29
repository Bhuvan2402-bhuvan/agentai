"use strict";

const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const config = require("../config/env");
const User = require("../models/User");

async function seedAdmin() {
  const email = (process.env.SEED_ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || "";
  const name = (process.env.SEED_ADMIN_NAME || "AdmitAI Administrator").trim();

  if (!email || !password || password.length < 8) {
    console.error(
      "Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (min 8 chars) in .env before running seed:admin."
    );
    process.exit(1);
  }

  await mongoose.connect(config.mongodbUri, { serverSelectionTimeoutMS: 5000 });
  const existing = await User.findOne({ email });
  const passwordHash = await bcrypt.hash(password, 12);

  if (existing) {
    existing.name = name;
    existing.role = "admin";
    existing.passwordHash = passwordHash;
    await existing.save();
    console.log(`Updated existing account '${email}' to admin role.`);
  } else {
    await User.create({ name, email, passwordHash, role: "admin", profile: {} });
    console.log(`Created admin account '${email}'.`);
  }

  await mongoose.disconnect();
}

seedAdmin().catch((err) => {
  console.error("Failed to seed admin:", err.message);
  process.exit(1);
});
