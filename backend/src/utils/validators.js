"use strict";

const { z } = require("zod");

const halfStepRating = (label) =>
  z
    .number({ invalid_type_error: `${label} must be a number.` })
    .min(1, `${label} must be at least 1.0.`)
    .max(5, `${label} must be at most 5.0.`)
    .refine((v) => Math.round(v * 2) === v * 2, {
      message: `${label} must be in 0.5 increments (e.g., 1.0, 1.5, ..., 5.0).`,
    });

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100),
  email: z.string().trim().email("Enter a valid email address.").max(160).toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password is too long."),
});

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  password: z.string().min(1, "Password is required."),
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  greScore: z.number().min(260).max(340).nullable().optional(),
  toeflScore: z.number().min(0).max(120).nullable().optional(),
  universityRating: z.number().int().min(1).max(5).nullable().optional(),
  sop: halfStepRating("SOP").nullable().optional(),
  lor: halfStepRating("LOR").nullable().optional(),
  cgpa: z.number().min(0).max(10).nullable().optional(),
  research: z.union([z.literal(0), z.literal(1)]).nullable().optional(),
  targetMajor: z.string().trim().max(120).optional(),
  targetIntake: z.string().trim().max(60).optional(),
});

const predictionSchema = z.object({
  greScore: z.number().min(260).max(340),
  toeflScore: z.number().min(0).max(120),
  universityRating: z.number().int().min(1).max(5),
  sop: halfStepRating("SOP"),
  lor: halfStepRating("LOR"),
  cgpa: z.number().min(0).max(10),
  research: z.union([z.literal(0), z.literal(1)]),
  sopSource: z.enum(["manual", "sop_analyzer"]).optional().default("manual"),
  notes: z.string().trim().max(500).optional().default(""),
});

const sopAnalyzeSchema = z.object({
  title: z.string().trim().max(140).optional().default("Untitled SOP Draft"),
  text: z
    .string()
    .trim()
    .min(20, "SOP text must be at least 20 characters.")
    .max(25000, "SOP text cannot exceed 25,000 characters."),
  save: z.boolean().optional().default(true),
});

const examCheckSchema = z.object({
  exam: z.enum(["EAMCET", "EAPCET", "NEET", "PGCET"]),
  rank_or_score: z.number().min(0).max(5000000).nullable().optional(),
  metric_mode: z.enum(["rank", "score"]).optional().default("rank"),
  institution: z.string().trim().max(200).optional().nullable(),
  course: z.string().trim().max(200).optional().nullable(),
  category: z.string().trim().max(80).optional().nullable(),
  gender: z.string().trim().max(40).optional().nullable(),
  round: z.string().trim().max(80).optional().nullable(),
  year: z.number().int().min(2000).max(2030).optional().nullable(),
  limit: z.number().int().min(1).max(500).optional().default(100),
});

const createReportSchema = z.object({
  title: z.string().trim().min(2).max(160),
  reportType: z.enum(["prediction", "comprehensive"]).optional().default("prediction"),
  predictionId: z.string().trim().optional().nullable(),
  sopAnalysisId: z.string().trim().optional().nullable(),
});

const updateRoleSchema = z.object({
  role: z.enum(["user", "admin"]),
});

module.exports = {
  registerSchema,
  loginSchema,
  profileUpdateSchema,
  predictionSchema,
  sopAnalyzeSchema,
  examCheckSchema,
  createReportSchema,
  updateRoleSchema,
};
