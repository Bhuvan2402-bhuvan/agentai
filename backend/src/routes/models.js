"use strict";

const express = require("express");
const { getModelsSummary, fetchModelChart } = require("../services/mlClient");

const router = express.Router();

router.get("/", async (_req, res, next) => {
  try {
    const summary = await getModelsSummary();
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

router.get("/charts/:chartName", async (req, res, next) => {
  try {
    const { buffer, contentType } = await fetchModelChart(req.params.chartName);
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=300");
    return res.send(buffer);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
