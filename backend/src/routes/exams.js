"use strict";

const express = require("express");
const { examCheckSchema } = require("../utils/validators");
const { getExamMeta, checkExamCutoffs } = require("../services/mlClient");

const router = express.Router();

router.get("/meta", async (_req, res, next) => {
  try {
    const meta = await getExamMeta();
    return res.json(meta);
  } catch (err) {
    return next(err);
  }
});

router.post("/check", async (req, res, next) => {
  try {
    const parsed = examCheckSchema.parse(req.body);
    const result = await checkExamCutoffs(parsed);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
