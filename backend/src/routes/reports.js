"use strict";

const express = require("express");
const Report = require("../models/Report");
const Prediction = require("../models/Prediction");
const SopAnalysis = require("../models/SopAnalysis");
const { requireAuth } = require("../middleware/auth");
const { validateObjectId } = require("../middleware/errorHandler");
const { createReportSchema } = require("../utils/validators");

const router = express.Router();

router.get("/", requireAuth, async (req, res, next) => {
  try {
    const items = await Report.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

router.post("/", requireAuth, async (req, res, next) => {
  try {
    const parsed = createReportSchema.parse(req.body);
    let predictionDoc = null;
    let sopDoc = null;

    if (parsed.predictionId) {
      if (!validateObjectId(parsed.predictionId)) {
        return res.status(400).json({ error: "Invalid predictionId." });
      }
      predictionDoc = await Prediction.findById(parsed.predictionId);
      if (!predictionDoc || String(predictionDoc.user) !== String(req.user._id)) {
        return res.status(404).json({ error: "Referenced prediction not found." });
      }
    }

    if (parsed.sopAnalysisId) {
      if (!validateObjectId(parsed.sopAnalysisId)) {
        return res.status(400).json({ error: "Invalid sopAnalysisId." });
      }
      sopDoc = await SopAnalysis.findById(parsed.sopAnalysisId);
      if (!sopDoc || String(sopDoc.user) !== String(req.user._id)) {
        return res.status(404).json({ error: "Referenced SOP analysis not found." });
      }
    }

    if (!predictionDoc && !sopDoc) {
      return res.status(400).json({ error: "Provide at least one predictionId or sopAnalysisId." });
    }

    const snapshot = {
      generatedAt: new Date().toISOString(),
      applicant: {
        name: req.user.name,
        email: req.user.email,
        targetMajor: req.user.profile?.targetMajor || "",
        targetIntake: req.user.profile?.targetIntake || "",
      },
      prediction: predictionDoc
        ? {
            id: predictionDoc._id,
            input: predictionDoc.input,
            estimatedChancePercent: predictionDoc.estimatedChancePercent,
            label: predictionDoc.label,
            disclaimer: predictionDoc.disclaimer,
            modelName: predictionDoc.modelName,
            shap: predictionDoc.shap,
            createdAt: predictionDoc.createdAt,
          }
        : null,
      sopAnalysis: sopDoc
        ? {
            id: sopDoc._id,
            title: sopDoc.title,
            advisoryRating: sopDoc.advisoryRating,
            scoreOutOf100: sopDoc.scoreOutOf100,
            advisoryNote: sopDoc.advisoryNote,
            metrics: sopDoc.metrics,
            strengths: sopDoc.strengths,
            weaknesses: sopDoc.weaknesses,
            suggestions: sopDoc.suggestions,
            createdAt: sopDoc.createdAt,
          }
        : null,
    };

    const report = await Report.create({
      user: req.user._id,
      title: parsed.title,
      reportType: parsed.reportType,
      prediction: predictionDoc ? predictionDoc._id : null,
      sopAnalysis: sopDoc ? sopDoc._id : null,
      snapshot,
    });

    return res.status(201).json({ report });
  } catch (err) {
    return next(err);
  }
});

router.get("/:id", requireAuth, async (req, res, next) => {
  try {
    if (!validateObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid report ID." });
    }
    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ error: "Report not found." });
    }
    const isOwner = String(report.user) === String(req.user._id);
    if (!isOwner && req.user.role !== "admin") {
      return res.status(403).json({ error: "Not authorized to view this report." });
    }
    return res.json({ report });
  } catch (err) {
    return next(err);
  }
});

router.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    if (!validateObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid report ID." });
    }
    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ error: "Report not found." });
    }
    const isOwner = String(report.user) === String(req.user._id);
    if (!isOwner && req.user.role !== "admin") {
      return res.status(403).json({ error: "Not authorized to delete this report." });
    }
    await report.deleteOne();
    return res.json({ message: "Report deleted." });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
