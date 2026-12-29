"use strict";

const express = require("express");
const SopAnalysis = require("../models/SopAnalysis");
const { requireAuth } = require("../middleware/auth");
const { sopAnalyzeSchema } = require("../utils/validators");
const { analyzeSopText } = require("../services/mlClient");

const router = express.Router();

router.post("/analyze", requireAuth, async (req, res, next) => {
  try {
    const parsed = sopAnalyzeSchema.parse(req.body);
    const analysis = await analyzeSopText(parsed.text);

    let savedRecord = null;
    if (parsed.save) {
      savedRecord = await SopAnalysis.create({
        user: req.user._id,
        title: parsed.title,
        wordCount: analysis.metrics.word_count,
        advisoryRating: analysis.sop_rating,
        scoreOutOf100: analysis.score_out_of_100,
        advisoryNote: analysis.advisory_note,
        metrics: analysis.metrics,
        rubric: analysis.rubric,
        strengths: analysis.strengths,
        weaknesses: analysis.weaknesses,
        suggestions: analysis.suggestions,
        excerpt: parsed.text.slice(0, 320),
      });
    }

    return res.json({ analysis, record: savedRecord });
  } catch (err) {
    return next(err);
  }
});

router.get("/history", requireAuth, async (req, res, next) => {
  try {
    const items = await SopAnalysis.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30);
    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
