"use strict";

const mongoose = require("mongoose");

const sopAnalysisSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, trim: true, maxlength: 140, default: "Untitled SOP Draft" },
    wordCount: { type: Number, required: true },
    advisoryRating: { type: Number, required: true, min: 1, max: 5 },
    scoreOutOf100: { type: Number, required: true, min: 0, max: 100 },
    advisoryNote: { type: String, required: true },
    metrics: { type: Object, required: true },
    rubric: { type: Object, required: true },
    strengths: { type: [String], default: [] },
    weaknesses: { type: [String], default: [] },
    suggestions: { type: [String], default: [] },
    excerpt: { type: String, maxlength: 400, default: "" },
  },
  { timestamps: true }
);

sopAnalysisSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("SopAnalysis", sopAnalysisSchema);
