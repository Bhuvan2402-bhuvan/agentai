"""Official exam cutoff CSV lookup module (EAMCET/EAPCET, NEET, PGCET).

Strictly separate from the ML admission prediction model:
- Reads ONLY CSV files located in ml_service/data/cutoffs/.
- Required columns: exam, institution, course, category, gender, round, year, cutoff, source_url.
- Never invents, interpolates, or estimates missing cutoff rows.
- When no file or matching row exists, returns message 'Official data not available'.
"""

from __future__ import annotations

import csv
from pathlib import Path
from typing import Any

SUPPORTED_EXAMS = ("EAMCET", "EAPCET", "NEET", "PGCET")
REQUIRED_COLUMNS = (
    "exam",
    "institution",
    "course",
    "category",
    "gender",
    "round",
    "year",
    "cutoff",
    "source_url",
)
NO_DATA_MESSAGE = "Official data not available"


def _normalize_exam(exam: str) -> str:
    return exam.strip().upper()


def _load_all_cutoff_rows(cutoffs_dir: Path) -> tuple[list[dict[str, Any]], list[str], list[str]]:
    """Load valid rows from all CSV files in cutoffs_dir.

    Returns (rows, files_loaded, warnings).
    """
    rows: list[dict[str, Any]] = []
    files_loaded: list[str] = []
    warnings: list[str] = []

    if not cutoffs_dir.exists() or not cutoffs_dir.is_dir():
        return rows, files_loaded, warnings

    for csv_file in sorted(cutoffs_dir.glob("*.csv")):
        try:
            with open(csv_file, "r", encoding="utf-8-sig", newline="") as fh:
                reader = csv.DictReader(fh)
                if not reader.fieldnames:
                    warnings.append(f"{csv_file.name}: empty file or missing header row.")
                    continue

                header_map = {h.strip().lower(): h for h in reader.fieldnames if h}
                missing = [col for col in REQUIRED_COLUMNS if col not in header_map]
                if missing:
                    warnings.append(f"{csv_file.name}: skipped, missing required columns {missing}.")
                    continue

                files_loaded.append(csv_file.name)
                for raw in reader:
                    exam_val = (raw[header_map["exam"]] or "").strip().upper()
                    cutoff_raw = (raw[header_map["cutoff"]] or "").strip()
                    source_url = (raw[header_map["source_url"]] or "").strip()
                    year_raw = (raw[header_map["year"]] or "").strip()

                    if not exam_val or not cutoff_raw or not source_url:
                        continue
                    try:
                        cutoff_num = float(cutoff_raw)
                        year_num = int(year_raw)
                    except ValueError:
                        continue

                    rows.append(
                        {
                            "exam": exam_val,
                            "institution": (raw[header_map["institution"]] or "").strip(),
                            "course": (raw[header_map["course"]] or "").strip(),
                            "category": (raw[header_map["category"]] or "").strip(),
                            "gender": (raw[header_map["gender"]] or "").strip(),
                            "round": (raw[header_map["round"]] or "").strip(),
                            "year": year_num,
                            "cutoff": cutoff_num,
                            "source_url": source_url,
                            "source_file": csv_file.name,
                        }
                    )
        except OSError as exc:
            warnings.append(f"{csv_file.name}: unreadable ({exc}).")

    return rows, files_loaded, warnings


def get_exam_metadata(cutoffs_dir: Path) -> dict[str, Any]:
    """Return available filter values derived solely from verified CSV files present."""
    rows, files_loaded, warnings = _load_all_cutoff_rows(cutoffs_dir)

    exams_present = sorted({r["exam"] for r in rows})
    return {
        "supported_exams": list(SUPPORTED_EXAMS),
        "required_columns": list(REQUIRED_COLUMNS),
        "files_loaded": files_loaded,
        "total_records": len(rows),
        "has_official_data": len(rows) > 0,
        "exams_available": exams_present,
        "categories": sorted({r["category"] for r in rows if r["category"]}),
        "genders": sorted({r["gender"] for r in rows if r["gender"]}),
        "rounds": sorted({r["round"] for r in rows if r["round"]}),
        "years": sorted({r["year"] for r in rows}, reverse=True),
        "warnings": warnings,
        "message": None if rows else NO_DATA_MESSAGE,
    }


def check_exam_cutoffs(
    cutoffs_dir: Path,
    exam: str,
    rank_or_score: float | None = None,
    metric_mode: str = "rank",
    institution: str | None = None,
    course: str | None = None,
    category: str | None = None,
    gender: str | None = None,
    round_name: str | None = None,
    year: int | None = None,
    limit: int = 100,
) -> dict[str, Any]:
    """Lookup official cutoff rows matching the provided filters.

    - For rank-based exams (EAMCET/EAPCET/PGCET), metric_mode='rank' treats
      applicant_value <= cutoff as meeting the published closing rank.
    - For score-based comparisons (e.g. NEET score), metric_mode='score' treats
      applicant_value >= cutoff as meeting the published closing score.
    Never invents records; returns NO_DATA_MESSAGE when none exist.
    """
    exam_norm = _normalize_exam(exam)
    if exam_norm not in SUPPORTED_EXAMS:
        raise ValueError(f"Unsupported exam '{exam}'. Supported exams: {', '.join(SUPPORTED_EXAMS)}.")
    if metric_mode not in ("rank", "score"):
        raise ValueError("metric_mode must be 'rank' or 'score'.")

    rows, files_loaded, warnings = _load_all_cutoff_rows(cutoffs_dir)
    if not rows:
        return {
            "exam": exam_norm,
            "data_available": False,
            "message": NO_DATA_MESSAGE,
            "note": (
                "This lookup reads only verified official CSV files placed in "
                "ml_service/data/cutoffs/. No cutoff records are fabricated or estimated, "
                "and the ML admission model is never used for this exam checker."
            ),
            "files_loaded": files_loaded,
            "total_matches": 0,
            "results": [],
            "warnings": warnings,
        }

    def _matches(row: dict[str, Any]) -> bool:
        if exam_norm in ("EAMCET", "EAPCET"):
            if row["exam"] != exam_norm:
                return False
        elif row["exam"] != exam_norm:
            return False

        if institution and institution.strip().lower() not in row["institution"].lower():
            return False
        if course and course.strip().lower() not in row["course"].lower():
            return False
        if category and category.strip().lower() != row["category"].lower():
            return False
        if gender and gender.strip().lower() != row["gender"].lower():
            return False
        if round_name and round_name.strip().lower() != row["round"].lower():
            return False
        if year is not None and row["year"] != year:
            return False
        return True

    matched = [r for r in rows if _matches(r)]
    if not matched:
        return {
            "exam": exam_norm,
            "data_available": False,
            "message": NO_DATA_MESSAGE,
            "note": (
                "No official cutoff records matched your filters in ml_service/data/cutoffs/. "
                "Try broadening filters or adding verified official CSV data."
            ),
            "files_loaded": files_loaded,
            "total_matches": 0,
            "results": [],
            "warnings": warnings,
        }

    enriched: list[dict[str, Any]] = []
    for r in matched:
        item = dict(r)
        if rank_or_score is not None:
            if metric_mode == "rank":
                item["status"] = "Within Published Cutoff" if rank_or_score <= r["cutoff"] else "Above Closing Rank"
            else:
                item["status"] = "Meets Published Score" if rank_or_score >= r["cutoff"] else "Below Closing Score"
        else:
            item["status"] = "Reference Cutoff"
        enriched.append(item)

    enriched.sort(
        key=lambda x: (-x["year"], x["cutoff"] if metric_mode == "rank" else -x["cutoff"], x["institution"])
    )
    limited = enriched[: max(1, min(limit, 500))]

    return {
        "exam": exam_norm,
        "data_available": True,
        "message": f"Found {len(enriched)} official cutoff record(s).",
        "metric_mode": metric_mode,
        "files_loaded": files_loaded,
        "total_matches": len(enriched),
        "results": limited,
        "warnings": warnings,
    }
