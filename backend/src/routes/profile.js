"use strict";

const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { profileUpdateSchema } = require("../utils/validators");

const router = express.Router();

router.get("/", requireAuth, (req, res) => {
  return res.json({ user: req.user.toSafeJSON() });
});

router.put("/", requireAuth, async (req, res, next) => {
  try {
    const parsed = profileUpdateSchema.parse(req.body);
    if (parsed.name !== undefined) {
      req.user.name = parsed.name;
    }

    const profileFields = [
      "greScore",
      "toeflScore",
      "universityRating",
      "sop",
      "lor",
      "cgpa",
      "research",
      "targetMajor",
      "targetIntake",
    ];
    if (!req.user.profile) {
      req.user.profile = {};
    }
    for (const field of profileFields) {
      if (parsed[field] !== undefined) {
        req.user.profile[field] = parsed[field];
      }
    }
    req.user.markModified("profile");
    await req.user.save();

    return res.json({
      message: "Profile updated.",
      user: req.user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
