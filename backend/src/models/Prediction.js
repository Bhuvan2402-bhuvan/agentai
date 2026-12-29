"use strict";

const mongoose = require("mongoose");

const contributionSchema = new mongoose.Schema(
  {
    feature: String,
    value: Number,
    shapValue: Number,
    impactPercentagePoints: Number,
    direction: { type: String, enum: ["positive", "negative"] },
  },
  { _id: false }
);

const predictionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    input: {
      greScore: { type: Number, required: true },
      toeflScore: { type: Number, required: true },
      universityRating: { type: Number, required: true },
      sop: { type: Number, required: true },
      lor: { type: Number, required: true },
      cgpa: { type: Number, required: true },
      research: { type: Number, enum: [0, 1], required: true },
    },
    estimatedChanceRaw: { type: Number, required: true },
    estimatedChancePercent: { type: Number, required: true },
    label: { type: String, default: "Estimated chance of admit" },
    disclaimer: { type: String, required: true },
    modelName: { type: String, required: true },
    modelType: { type: String, required: true },
    selectionCriterion: { type: String, default: "" },
    sopSource: { type: String, enum: ["manual", "sop_analyzer"], default: "manual" },
    shap: {
      explainer: { type: String, default: "" },
      modelExplained: { type: String, default: "" },
      baseValuePercent: { type: Number, default: null },
      individualContributions: { type: [contributionSchema], default: [] },
      globalImportance: { type: Array, default: [] },
    },
    notes: { type: String, trim: true, maxlength: 500, default: "" },
  },
  { timestamps: true }
);

predictionSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("Prediction", predictionSchema);
