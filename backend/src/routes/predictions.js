"use strict";

const express = require("express");
const Prediction = require("../models/Prediction");
const { requireAuth } = require("../middleware/auth");
const { validateObjectId } = require("../middleware/errorHandler");
const { predictionSchema } = require("../utils/validators");
const { explainAdmission } = require("../services/mlClient");

const router = express.Router();

router.post("/", requireAuth, async (req, res, next) => {
  try {
    const parsed = predictionSchema.parse(req.body);
    const mlPayload = {
      gre_score: parsed.greScore,
      toefl_score: parsed.toeflScore,
      university_rating: parsed.universityRating,
      sop: parsed.sop,
      lor: parsed.lor,
      cgpa: parsed.cgpa,
      research: parsed.research,
    };

    // Calling /explain returns both the exact prediction from the serving model and SHAP values.
    const explanation = await explainAdmission(mlPayload);
    const pred = explanation.prediction;

    const record = await Prediction.create({
      user: req.user._id,
      input: {
        greScore: parsed.greScore,
        toeflScore: parsed.toeflScore,
        universityRating: parsed.universityRating,
        sop: parsed.sop,
        lor: parsed.lor,
        cgpa: parsed.cgpa,
        research: parsed.research,
      },
      estimatedChanceRaw: pred.estimated_chance_raw,
      estimatedChancePercent: pred.estimated_chance_percent,
      label: pred.label,
      disclaimer: pred.disclaimer,
      modelName: pred.model_name,
      modelType: pred.model_type,
      selectionCriterion: pred.selection_criterion || "",
      sopSource: parsed.sopSource,
      shap: {
        explainer: explanation.explainer || "",
        modelExplained: explanation.model_explained || pred.model_name,
        baseValuePercent: explanation.base_value_percent ?? null,
        individualContributions: (explanation.individual_contributions || []).map((c) => ({
          feature: c.feature,
          value: c.value,
          shapValue: c.shap_value,
          impactPercentagePoints: c.impact_percentage_points,
          direction: c.direction,
        })),
        globalImportance: explanation.global_importance || [],
      },
      notes: parsed.notes || "",
    });

    return res.status(201).json({ prediction: record });
  } catch (err) {
    return next(err);
  }
});

router.get("/", requireAuth, async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const skip = (page - 1) * limit;

    const filter = { user: req.user._id };
    const [items, total] = await Promise.all([
      Prediction.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Prediction.countDocuments(filter),
    ]);

    return res.json({
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    return next(err);
  }
});

router.get("/:id", requireAuth, async (req, res, next) => {
  try {
    if (!validateObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid prediction ID." });
    }
    const item = await Prediction.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: "Prediction record not found." });
    }
    const isOwner = String(item.user) === String(req.user._id);
    if (!isOwner && req.user.role !== "admin") {
      return res.status(403).json({ error: "Not authorized to view this prediction." });
    }
    return res.json({ prediction: item });
  } catch (err) {
    return next(err);
  }
});

router.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    if (!validateObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid prediction ID." });
    }
    const item = await Prediction.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: "Prediction record not found." });
    }
    const isOwner = String(item.user) === String(req.user._id);
    if (!isOwner && req.user.role !== "admin") {
      return res.status(403).json({ error: "Not authorized to delete this prediction." });
    }
    await item.deleteOne();
    return res.json({ message: "Prediction deleted." });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
