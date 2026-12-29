"use strict";

const mongoose = require("mongoose");

const reportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    reportType: {
      type: String,
      enum: ["prediction", "comprehensive"],
      default: "prediction",
    },
    prediction: { type: mongoose.Schema.Types.ObjectId, ref: "Prediction", default: null },
    sopAnalysis: { type: mongoose.Schema.Types.ObjectId, ref: "SopAnalysis", default: null },
    snapshot: { type: Object, required: true },
  },
  { timestamps: true }
);

reportSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("Report", reportSchema);
