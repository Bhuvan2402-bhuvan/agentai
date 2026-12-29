"use strict";

const mongoose = require("mongoose");

const profileSchema = new mongoose.Schema(
  {
    greScore: { type: Number, min: 260, max: 340, default: null },
    toeflScore: { type: Number, min: 0, max: 120, default: null },
    universityRating: { type: Number, min: 1, max: 5, default: null },
    sop: { type: Number, min: 1, max: 5, default: null },
    lor: { type: Number, min: 1, max: 5, default: null },
    cgpa: { type: Number, min: 0, max: 10, default: null },
    research: { type: Number, enum: [0, 1], default: null },
    targetMajor: { type: String, trim: true, maxlength: 120, default: "" },
    targetIntake: { type: String, trim: true, maxlength: 60, default: "" },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["user", "admin"], default: "user", index: true },
    profile: { type: profileSchema, default: () => ({}) },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    profile: this.profile || {},
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model("User", userSchema);
