"use strict";

const express = require("express");
const User = require("../models/User");
const Prediction = require("../models/Prediction");
const SopAnalysis = require("../models/SopAnalysis");
const Report = require("../models/Report");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { validateObjectId } = require("../middleware/errorHandler");
const { updateRoleSchema } = require("../utils/validators");
const { getMlHealth } = require("../services/mlClient");

const router = express.Router();

router.use(requireAuth, requireAdmin);

router.get("/overview", async (_req, res, next) => {
  try {
    const [totalUsers, adminCount, totalPredictions, totalSopAnalyses, totalReports, recentPredictions, mlHealth] =
      await Promise.all([
        User.countDocuments(),
        User.countDocuments({ role: "admin" }),
        Prediction.countDocuments(),
        SopAnalysis.countDocuments(),
        Report.countDocuments(),
        Prediction.find()
          .sort({ createdAt: -1 })
          .limit(10)
          .populate("user", "name email")
          .select("estimatedChancePercent modelName sopSource createdAt user"),
        getMlHealth(),
      ]);

    const avgAgg = await Prediction.aggregate([
      { $group: { _id: null, avgChance: { $avg: "$estimatedChancePercent" } } },
    ]);

    return res.json({
      stats: {
        totalUsers,
        adminCount,
        totalPredictions,
        totalSopAnalyses,
        totalReports,
        averageEstimatedChance:
          avgAgg.length && avgAgg[0].avgChance != null ? Number(avgAgg[0].avgChance.toFixed(2)) : null,
      },
      recentPredictions,
      mlHealth,
    });
  } catch (err) {
    return next(err);
  }
});

router.get("/users", async (_req, res, next) => {
  try {
    const users = await User.find()
      .sort({ createdAt: -1 })
      .limit(200)
      .select("name email role profile.targetMajor createdAt updatedAt");
    return res.json({ users });
  } catch (err) {
    return next(err);
  }
});

router.patch("/users/:id/role", async (req, res, next) => {
  try {
    if (!validateObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid user ID." });
    }
    const parsed = updateRoleSchema.parse(req.body);
    if (String(req.params.id) === String(req.user._id) && parsed.role !== "admin") {
      return res.status(400).json({ error: "You cannot remove your own admin role." });
    }
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ error: "User not found." });
    }
    target.role = parsed.role;
    await target.save();
    return res.json({ user: target.toSafeJSON() });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
