"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  registerSchema,
  predictionSchema,
  sopAnalyzeSchema,
  examCheckSchema,
} = require("../src/utils/validators");

test("registerSchema rejects short passwords and normalizes email", () => {
  const ok = registerSchema.parse({
    name: "Asha Rao",
    email: "  Asha@University.Edu ",
    password: "StrongPassword123",
  });
  assert.equal(ok.email, "asha@university.edu");

  assert.throws(() =>
    registerSchema.parse({ name: "A", email: "bad", password: "123" })
  );
});

test("predictionSchema enforces dataset bounds and 0.5 rating steps", () => {
  const valid = predictionSchema.parse({
    greScore: 322,
    toeflScore: 112,
    universityRating: 4,
    sop: 4.5,
    lor: 4.0,
    cgpa: 8.9,
    research: 1,
  });
  assert.equal(valid.sopSource, "manual");

  assert.throws(() =>
    predictionSchema.parse({
      greScore: 350,
      toeflScore: 110,
      universityRating: 4,
      sop: 4.0,
      lor: 4.0,
      cgpa: 8.5,
      research: 1,
    })
  );

  assert.throws(() =>
    predictionSchema.parse({
      greScore: 320,
      toeflScore: 110,
      universityRating: 4,
      sop: 4.3,
      lor: 4.0,
      cgpa: 8.5,
      research: 1,
    })
  );
});

test("examCheckSchema accepts only supported Indian exams", () => {
  const ok = examCheckSchema.parse({ exam: "EAPCET", rank_or_score: 4500 });
  assert.equal(ok.metric_mode, "rank");

  assert.throws(() => examCheckSchema.parse({ exam: "SAT", rank_or_score: 1200 }));
});

test("sopAnalyzeSchema rejects overly short drafts", () => {
  assert.throws(() => sopAnalyzeSchema.parse({ text: "Too short" }));
});
