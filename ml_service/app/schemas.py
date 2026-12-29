"""Pydantic schemas for strict input/output validation across the FastAPI ML service."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator


class PredictionInput(BaseModel):
    gre_score: float = Field(..., ge=260, le=340, description="GRE score (260–340)")
    toefl_score: float = Field(..., ge=0, le=120, description="TOEFL score (0–120)")
    university_rating: int = Field(..., ge=1, le=5, description="Target university rating (1–5)")
    sop: float = Field(..., ge=1.0, le=5.0, description="SOP strength rating (1.0–5.0 in 0.5 steps)")
    lor: float = Field(..., ge=1.0, le=5.0, description="LOR strength rating (1.0–5.0 in 0.5 steps)")
    cgpa: float = Field(..., ge=0.0, le=10.0, description="Undergraduate CGPA on a 10-point scale")
    research: Literal[0, 1] = Field(..., description="Research experience (0 = No, 1 = Yes)")

    @field_validator("sop", "lor")
    @classmethod
    def validate_half_step(cls, value: float) -> float:
        if round(value * 2) != value * 2:
            raise ValueError("Rating must be in 0.5 increments (e.g., 1.0, 1.5, ..., 5.0).")
        return float(value)

    def to_feature_dict(self) -> dict[str, float]:
        return {
            "GRE Score": float(self.gre_score),
            "TOEFL Score": float(self.toefl_score),
            "University Rating": float(self.university_rating),
            "SOP": float(self.sop),
            "LOR": float(self.lor),
            "CGPA": float(self.cgpa),
            "Research": float(self.research),
        }


class SopRequest(BaseModel):
    text: str = Field(..., min_length=20, max_length=25000, description="Statement of Purpose text")


class ExamCheckRequest(BaseModel):
    exam: Literal["EAMCET", "EAPCET", "NEET", "PGCET"]
    rank_or_score: float | None = Field(default=None, ge=0, le=5000000)
    metric_mode: Literal["rank", "score"] = "rank"
    institution: str | None = Field(default=None, max_length=200)
    course: str | None = Field(default=None, max_length=200)
    category: str | None = Field(default=None, max_length=80)
    gender: str | None = Field(default=None, max_length=40)
    round: str | None = Field(default=None, max_length=80)
    year: int | None = Field(default=None, ge=2000, le=2030)
    limit: int = Field(default=100, ge=1, le=500)
