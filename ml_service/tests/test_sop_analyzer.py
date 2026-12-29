"""Unit tests for the local rule-based SOP analyzer."""

from __future__ import annotations

import pytest

from ml_service.sop.analyzer import analyze_sop


STRONG_SOP = """
During my undergraduate bachelor degree in Computer Science and Engineering, my coursework in mathematics, algorithms, and machine learning established a strong academic foundation reflected in a high CGPA and honors standing.

Motivated by real-world diagnostic challenges, I joined our university research laboratory and completed a senior thesis and capstone project on tabular medical inference. Across this internship and lab experience, I developed a reproducible dataset pipeline, built and evaluated multiple baseline models, and contributed to a published workshop paper detailing our experiment methodology and analysis.

My short-term career goal is to work as a machine learning engineer in applied research, where I can translate rigorous modeling into reliable production systems. My long-term objective is to pursue leadership in academic and industry collaboration so that data-driven tools create measurable impact in public education and healthcare.

Your graduate program aligns closely with these goals. The specialized curriculum, advanced electives, and faculty research in explainable learning systems within the department offer the exact environment I seek to contribute to the university community.

By combining my academic preparation, practical research output, and focused vision, I am confident I can succeed in graduate study and contribute meaningfully to your department's ongoing initiatives.
"""

SHORT_SOP = "I want to study master degree at [University Name]. I like coding."


def test_strong_sop_returns_valid_half_step_advisory_rating() -> None:
    res = analyze_sop(STRONG_SOP)
    assert res["advisory"] is True
    assert 1.0 <= res["sop_rating"] <= 5.0
    assert (res["sop_rating"] * 2) % 1 == 0
    assert res["sop_rating"] >= 3.0
    assert res["metrics"]["paragraph_count"] == 5
    assert isinstance(res["strengths"], list) and len(res["strengths"]) >= 1
    assert isinstance(res["weaknesses"], list)
    assert isinstance(res["suggestions"], list)
    assert "Advisory only" in res["advisory_note"]


def test_short_sop_flags_length_and_placeholder() -> None:
    res = analyze_sop(SHORT_SOP)
    assert res["sop_rating"] <= 2.5
    joined_weak = " ".join(res["weaknesses"]).lower()
    assert "brief" in joined_weak or "short" in joined_weak
    assert "placeholder" in joined_weak


def test_empty_sop_raises_value_error() -> None:
    with pytest.raises(ValueError):
        analyze_sop("   \n\t  ")
