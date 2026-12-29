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

function buildHeaders(extra = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...extra,
  };
  if (config.mlServiceApiKey) {
    headers["X-Internal-API-Key"] = config.mlServiceApiKey;
  }
  return headers;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function mlRequest(path, options = {}) {
  const url = `${config.mlServiceUrl}${path}`;
  const method = (options.method || "GET").toUpperCase();
  const timeoutMs = options.timeoutMs || 65000;
  const maxRetries = options.retries ?? (method === "GET" && path !== "/health" ? 1 : 0);

  let lastError = null;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method,
        headers: buildHeaders(options.headers),
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      const contentType = response.headers.get("content-type") || "";
      const isJson = contentType.includes("application/json");
      const data = isJson ? await response.json() : await response.text();

      if (!response.ok) {
        const retryable = [502, 503, 504].includes(response.status);
        const detail =
          isJson && data && data.detail
            ? typeof data.detail === "string"
              ? data.detail
              : JSON.stringify(data.detail)
            : `ML service returned HTTP ${response.status}.`;
        if (retryable && attempt < maxRetries) {
          await sleep(3000);
          continue;
        }
        throw new MlServiceError(detail, response.status);
      }

      return data;
    } catch (err) {
      if (err instanceof MlServiceError) {
        throw err;
      }
      if (err && err.name === "AbortError") {
        lastError = new MlServiceError(
          "The ML service took too long to respond. Free-tier instances can take up to 60 seconds to wake from sleep — please try again.",
          504
        );
      } else {
        lastError = new MlServiceError(
          "The ML service is waking up or currently unreachable. Please retry in a few moments.",
          503
        );
      }
      if (attempt < maxRetries) {
        await sleep(3000);
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}

async function getMlHealth() {
  try {
    return await mlRequest("/health", { timeoutMs: 8000, retries: 0 });
  } catch (err) {
    return { status: "waking_or_unreachable", error: err.message, models_ready: false };
  }
}

async function predictAdmission(payload) {
  return mlRequest("/predict", { method: "POST", body: payload, timeoutMs: 75000, retries: 0 });
}

async function explainAdmission(payload) {
  return mlRequest("/explain", { method: "POST", body: payload, timeoutMs: 90000, retries: 0 });
}

async function analyzeSopText(text) {
  return mlRequest("/sop", { method: "POST", body: { text }, timeoutMs: 65000, retries: 0 });
}

async function getExamMeta() {
  return mlRequest("/exams/meta", { timeoutMs: 65000, retries: 1 });
}

async function checkExamCutoffs(payload) {
  return mlRequest("/exams/check", { method: "POST", body: payload, timeoutMs: 65000, retries: 0 });
}

async function getModelsSummary() {
  return mlRequest("/models", { timeoutMs: 65000, retries: 1 });
}

async function fetchModelChart(chartName) {
  if (!ALLOWED_CHARTS.has(chartName)) {
    throw new MlServiceError("Chart not found.", 404);
  }
  const url = `${config.mlServiceUrl}/models/charts/${encodeURIComponent(chartName)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 65000);
  try {
    const response = await fetch(url, {
      headers: buildHeaders(),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new MlServiceError("Chart artifact not available yet.", response.status);
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    return {
      buffer,
      contentType: response.headers.get("content-type") || "image/png",
    };
  } catch (err) {
    if (err instanceof MlServiceError) throw err;
    if (err && err.name === "AbortError") {
      throw new MlServiceError("Chart request timed out while ML service was waking up.", 504);
    }
    throw new MlServiceError("ML service is waking up or unreachable.", 503);
  } finally {
    clearTimeout(timer);
  }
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
