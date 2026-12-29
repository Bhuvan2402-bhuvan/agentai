"""Local, transparent, rule-based Statement of Purpose (SOP) analyzer.

No external or paid LLM APIs are used. Scores length, structure, and completeness
using deterministic rules and returns an advisory rating from 1.0 to 5.0 in 0.5 steps.
"""

from __future__ import annotations

import re
from typing import Any

ADVISORY_NOTE = (
    "Advisory only: this score is produced by transparent local rules checking "
    "length, structure, and key content signals. It does not evaluate prose quality, "
    "originality, or admissions committee preferences. You may adjust the rating "
    "before running an admission estimate."
)

LENGTH_RULES_SUMMARY = (
    "Minimum length caps: under 150 words is capped at 2.0 / 5.0; "
    "150–249 words is capped at 3.0 / 5.0; "
    "250–349 words is capped at 3.5 / 5.0. "
    "Drafts of 500–1,000 words qualify for full length points."
)

SECTION_KEYWORDS: dict[str, tuple[str, ...]] = {
    "academic_background": (
        "undergraduate", "bachelor", "degree", "coursework", "gpa", "cgpa",
        "grade", "academic", "major", "honors", "curriculum", "foundation",
        "mathematics", "computer science", "engineering", "science",
    ),
    "research_and_projects": (
        "research", "project", "thesis", "publication", "published", "paper",
        "laboratory", "lab", "experiment", "dataset", "prototype", "capstone",
        "internship", "built", "developed", "implemented", "analysis",
    ),
    "career_goals": (
        "goal", "goals", "career", "long-term", "short-term", "aspire",
        "objective", "future", "industry", "academia", "impact", "contribute",
        "leadership", "vision", "aim to", "plan to",
    ),
    "program_fit": (
        "university", "program", "professor", "faculty", "department", "track",
        "specialization", "elective", "resource", "opportunity", "aligns",
        "community", "graduate study", "master", "phd", "doctorate",
    ),
    "motivation_and_opening": (
        "passion", "motivated", "fascinated", "inspired", "interest",
        "curiosity", "experience", "challenge", "pursuing", "applying",
    ),
}


def _round_half(value: float) -> float:
    """Round a score clamped to [1.0, 5.0] to the nearest 0.5 step."""
    clamped = max(1.0, min(5.0, value))
    return round(clamped * 2.0) / 2.0


def _matched_keywords(text_lower: str, keywords: tuple[str, ...]) -> list[str]:
    hits: list[str] = []
    for kw in keywords:
        pattern = r"\b" + re.escape(kw) + r"\b"
        if re.search(pattern, text_lower):
            hits.append(kw)
    return hits


def analyze_sop(text: str) -> dict[str, Any]:
    """Analyze an SOP text and return rubric breakdown, feedback, and 1.0-5.0 rating."""
    cleaned = text.strip()
    if not cleaned:
        raise ValueError("SOP text cannot be empty.")

    words = re.findall(r"[A-Za-z0-9'-]+", cleaned)
    word_count = len(words)
    char_count = len(cleaned)
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n+", cleaned) if p.strip()]
    if len(paragraphs) == 1 and "\n" in cleaned:
        paragraphs = [p.strip() for p in cleaned.splitlines() if p.strip()]
    paragraph_count = len(paragraphs)

    sentences = [s.strip() for s in re.split(r"[.!?]+", cleaned) if s.strip()]
    sentence_count = max(1, len(sentences))
    avg_sentence_len = round(word_count / sentence_count, 1)
    text_lower = cleaned.lower()

    strengths: list[str] = []
    weaknesses: list[str] = []
    suggestions: list[str] = []

    # 1. Length (20 pts)
    if 500 <= word_count <= 1000:
        length_score = 20
        strengths.append(f"Appropriate length ({word_count} words), well within typical 500–1,000 word limits.")
    elif 350 <= word_count < 500:
        length_score = 14
        weaknesses.append(f"SOP is somewhat short ({word_count} words).")
        suggestions.append("Expand key projects, research contributions, or program fit to reach 500–1,000 words.")
    elif 1000 < word_count <= 1250:
        length_score = 15
        weaknesses.append(f"SOP is slightly long ({word_count} words).")
        suggestions.append("Tighten redundant phrasing so the essay stays concise and within common 1,000-word limits.")
    elif 200 <= word_count < 350:
        length_score = 9
        weaknesses.append(f"SOP is significantly shorter than standard graduate applications ({word_count} words).")
        suggestions.append("Add concrete examples covering academic preparation, research/projects, and future goals.")
    elif word_count > 1250:
        length_score = 10
        weaknesses.append(f"SOP exceeds typical application word limits ({word_count} words).")
        suggestions.append("Trim lower-priority background details to focus strictly on outcomes and fit.")
    else:
        length_score = 4
        weaknesses.append(f"SOP is very brief ({word_count} words), limiting evaluation depth.")
        suggestions.append("Write a structured multi-paragraph draft of at least 500 words.")

    # 2. Structure & readability (20 pts)
    structure_score = 0
    if 4 <= paragraph_count <= 7:
        structure_score += 12
        strengths.append(f"Well-organized into {paragraph_count} distinct paragraphs.")
    elif paragraph_count in (3, 8):
        structure_score += 9
        suggestions.append("Consider organizing into 4–7 balanced paragraphs (opening, background, projects, fit, closing).")
    elif paragraph_count == 2:
        structure_score += 5
        weaknesses.append("Only 2 paragraphs detected; sections may feel crowded.")
        suggestions.append("Separate academic background, research/projects, career goals, and program fit into distinct paragraphs.")
    else:
        structure_score += 2
        weaknesses.append("Single block of text detected with no paragraph breaks.")
        suggestions.append("Break the essay into clear paragraphs separated by blank lines.")

    if 12.0 <= avg_sentence_len <= 26.0:
        structure_score += 8
        strengths.append(f"Balanced average sentence length ({avg_sentence_len} words/sentence).")
    elif 8.0 <= avg_sentence_len < 12.0 or 26.0 < avg_sentence_len <= 34.0:
        structure_score += 5
        suggestions.append(
            f"Average sentence length is {avg_sentence_len} words; aim for varied sentences averaging 12–26 words."
        )
    else:
        structure_score += 2
        weaknesses.append(f"Average sentence length ({avg_sentence_len} words) may hurt readability.")
        suggestions.append("Split overly long sentences or combine fragmented short ones for smoother flow.")

    # 3. Completeness checks (60 pts total)
    section_defs = [
        ("academic_background", "Academic Background", 15,
         "Includes relevant academic preparation and foundation.",
         "Academic background details are limited or missing.",
         "Mention your degree, relevant coursework, and academic strengths or quantitative foundation."),
        ("research_and_projects", "Research & Projects", 15,
         "Highlights research, technical projects, or practical experience.",
         "Little mention of research, projects, thesis, or internships.",
         "Describe 1–2 concrete projects or research experiences, your specific role, and measurable outcomes."),
        ("career_goals", "Career Goals", 15,
         "Articulates career direction and future impact.",
         "Short-term and long-term career goals are unclear.",
         "State clearly what you plan to pursue immediately after graduating and your longer-term impact."),
        ("program_fit", "Program & University Fit", 15,
         "Connects goals with program, faculty, or curriculum details.",
         "Program-specific fit is weak or absent.",
         "Reference specific courses, faculty research areas, labs, or program features that match your goals."),
    ]

    completeness_breakdown: dict[str, dict[str, Any]] = {}
    completeness_total = 0

    for key, label, max_pts, ok_msg, weak_msg, sug_msg in section_defs:
        hits = _matched_keywords(text_lower, SECTION_KEYWORDS[key])
        if len(hits) >= 3:
            pts = max_pts
            strengths.append(ok_msg)
        elif len(hits) == 2:
            pts = round(max_pts * 0.7)
            suggestions.append(sug_msg)
        elif len(hits) == 1:
            pts = round(max_pts * 0.4)
            weaknesses.append(weak_msg)
            suggestions.append(sug_msg)
        else:
            pts = 0
            weaknesses.append(weak_msg)
            suggestions.append(sug_msg)

        completeness_total += pts
        completeness_breakdown[key] = {
            "label": label,
            "score": int(pts),
            "max_score": max_pts,
            "matched_signals": hits[:6],
        }

    # Note placeholder detection (helps students catch unedited templates).
    placeholder_hits = re.findall(r"\[[^\]]{2,40}\]|<[^>]{2,40}>", cleaned)
    if placeholder_hits:
        weaknesses.append(f"Detected {len(placeholder_hits)} template placeholder(s) such as '{placeholder_hits[0]}'.")
        suggestions.append("Replace all bracketed placeholders with the actual university, faculty, or project names.")

    # Check opening motivation cue (informational bonus note, not hidden magic).
    opening_hits = _matched_keywords(" ".join(words[:120]).lower(), SECTION_KEYWORDS["motivation_and_opening"])
    if not opening_hits:
        suggestions.append("Consider sharpening your opening paragraph to clarify what motivated your graduate study.")

    raw_score = length_score + structure_score + completeness_total  # 0..100
    # Transparent linear mapping from 0..100 to 1.0..5.0 rounded to 0.5 steps.
    uncapped_rating = _round_half(1.0 + (raw_score / 100.0) * 4.0)

    # Hard length caps prevent short, keyword-stuffed drafts from receiving inflated ratings.
    rating_cap: float | None = None
    rating_cap_reason: str | None = None
    if word_count < 150:
        rating_cap = 2.0
        rating_cap_reason = (
            f"Draft is {word_count} words (under 150 words), so the advisory rating is capped at 2.0 / 5.0."
        )
    elif word_count < 250:
        rating_cap = 3.0
        rating_cap_reason = (
            f"Draft is {word_count} words (150–249 words), so the advisory rating is capped at 3.0 / 5.0."
        )
    elif word_count < 350:
        rating_cap = 3.5
        rating_cap_reason = (
            f"Draft is {word_count} words (250–349 words), so the advisory rating is capped at 3.5 / 5.0."
        )

    rating_cap_applied = False
    sop_rating = uncapped_rating
    if rating_cap is not None and uncapped_rating > rating_cap:
        sop_rating = rating_cap
        rating_cap_applied = True
        weaknesses.insert(0, rating_cap_reason)

    if not strengths:
        strengths.append("Draft submitted successfully and evaluated against local structural rules.")
    if not weaknesses:
        weaknesses.append("No major structural or completeness gaps detected by automated rules.")

    return {
        "advisory": True,
        "advisory_label": "Advisory Rating (Rule-Based)",
        "advisory_note": ADVISORY_NOTE,
        "length_rules_summary": LENGTH_RULES_SUMMARY,
        "sop_rating": sop_rating,
        "uncapped_rating": uncapped_rating,
        "rating_cap_applied": rating_cap_applied,
        "rating_cap_value": rating_cap,
        "rating_cap_reason": rating_cap_reason,
        "score_out_of_100": int(raw_score),
        "metrics": {
            "word_count": word_count,
            "character_count": char_count,
            "paragraph_count": paragraph_count,
            "sentence_count": sentence_count,
            "avg_sentence_length": avg_sentence_len,
        },
        "rubric": {
            "length": {"label": "Length & Depth", "score": int(length_score), "max_score": 20},
            "structure": {"label": "Structure & Readability", "score": int(structure_score), "max_score": 20},
            **completeness_breakdown,
        },
        "strengths": strengths,
        "weaknesses": weaknesses,
        "suggestions": list(dict.fromkeys(suggestions)),
    }
