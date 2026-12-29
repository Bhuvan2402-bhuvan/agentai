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


def test_short_keyword_stuffed_sop_is_capped_at_2_0() -> None:
    stuffed = (
        "Undergraduate bachelor degree coursework GPA CGPA honors academic major foundation "
        "mathematics computer science engineering. "
        "Research project thesis publication published paper lab experiment dataset capstone internship "
        "built developed implemented analysis. "
        "Short-term long-term career goal objective future industry academia impact contribute leadership vision. "
        "University program professor faculty department track specialization elective align graduate study master phd."
    )
    res = analyze_sop(stuffed)
    assert res["metrics"]["word_count"] < 150
    assert res["rating_cap_applied"] is True
    assert res["rating_cap_value"] == 2.0
    assert res["sop_rating"] == 2.0
    assert res["uncapped_rating"] > 2.0
    assert "capped at 2.0 / 5.0" in res["rating_cap_reason"]


def test_150_to_249_word_sop_capped_at_3_0() -> None:
    body = (
        "During my undergraduate bachelor degree in Computer Science and Engineering, my coursework "
        "in mathematics, algorithms, and systems gave me a strong academic foundation with a high CGPA. "
        "I joined our research laboratory and built a thesis capstone project during my internship, "
        "producing a published paper and detailed dataset analysis. "
        "My short-term career goal is applied machine learning engineering, and my long-term objective "
        "is research leadership with measurable impact in academia and industry. "
        "This graduate university program, curriculum, electives, and faculty research align closely "
        "with my specialization interests and vision for graduate study. "
    )
    # Repeat cleanly to land around ~190 words
    draft = "\n\n".join([body.strip(), body.strip()])
    res = analyze_sop(draft)
    assert 150 <= res["metrics"]["word_count"] < 250
    assert res["rating_cap_value"] == 3.0
    assert res["sop_rating"] <= 3.0


def test_full_length_strong_sop_is_uncapped() -> None:
    # Build a ~520 word well-structured draft using 4 repeats of STRONG_SOP (~170w * 3 = ~510w)
    long_sop = "\n\n".join(STRONG_SOP.strip().split("\n\n") * 3)
    res = analyze_sop(long_sop)
    assert res["metrics"]["word_count"] >= 350
    assert res["rating_cap_applied"] is False
    assert res["rating_cap_value"] is None
    assert res["sop_rating"] >= 4.0
