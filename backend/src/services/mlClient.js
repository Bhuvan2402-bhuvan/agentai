"use strict";

const config = require("../config/env");

const ALLOWED_CHARTS = new Set([
  "model_comparison.png",
  "eda_correlation_heatmap.png",
  "eda_distributions.png",
]);

class MlServiceError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = "MlServiceError";
    this.status = status;
    this.isMlServiceError = true;
  }
}

async function mlRequest(path, options = {}) {
  const url = `${config.mlServiceUrl}${path}`;
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || 30000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: options.method || "GET",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const contentType = response.headers.get("content-type") || "";
    const isJson = contentType.includes("application/json");
    const data = isJson ? await response.json() : await response.text();

    if (!response.ok) {
      const detail =
        isJson && data && data.detail
          ? typeof data.detail === "string"
            ? data.detail
            : JSON.stringify(data.detail)
          : `ML service returned HTTP ${response.status}.`;
      throw new MlServiceError(detail, response.status);
    }

    return data;
  } catch (err) {
    if (err instanceof MlServiceError) {
      throw err;
    }
    if (err && err.name === "AbortError") {
      throw new MlServiceError("ML service request timed out.", 504);
    }
    throw new MlServiceError(
      "ML service is unreachable. Ensure FastAPI is running on ML_SERVICE_URL.",
      503
    );
  } finally {
    clearTimeout(timer);
  }
}

async function getMlHealth() {
  try {
    return await mlRequest("/health", { timeoutMs: 4000 });
  } catch (err) {
    return { status: "unreachable", error: err.message, models_ready: false };
  }
}

async function predictAdmission(payload) {
  return mlRequest("/predict", { method: "POST", body: payload, timeoutMs: 20000 });
}

async function explainAdmission(payload) {
  return mlRequest("/explain", { method: "POST", body: payload, timeoutMs: 45000 });
}

async function analyzeSopText(text) {
  return mlRequest("/sop", { method: "POST", body: { text }, timeoutMs: 10000 });
}

async function getExamMeta() {
  return mlRequest("/exams/meta", { timeoutMs: 8000 });
}

async function checkExamCutoffs(payload) {
  return mlRequest("/exams/check", { method: "POST", body: payload, timeoutMs: 10000 });
}

async function getModelsSummary() {
  return mlRequest("/models", { timeoutMs: 10000 });
}

async function fetchModelChart(chartName) {
  if (!ALLOWED_CHARTS.has(chartName)) {
    throw new MlServiceError("Chart not found.", 404);
  }
  const url = `${config.mlServiceUrl}/models/charts/${encodeURIComponent(chartName)}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new MlServiceError("Chart artifact not available yet.", response.status);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  return {
    buffer,
    contentType: response.headers.get("content-type") || "image/png",
  };
}

module.exports = {
  MlServiceError,
  getMlHealth,
  predictAdmission,
  explainAdmission,
  analyzeSopText,
  getExamMeta,
  checkExamCutoffs,
  getModelsSummary,
  fetchModelChart,
  ALLOWED_CHARTS,
};
