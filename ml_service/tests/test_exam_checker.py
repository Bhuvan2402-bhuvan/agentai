"""Unit tests for the official exam cutoff CSV lookup module.

Uses pytest tmp_path CSV fixtures ONLY; never writes to ml_service/data/cutoffs/.
"""

from __future__ import annotations

from pathlib import Path

import pytest

from ml_service.exams.checker import NO_DATA_MESSAGE, check_exam_cutoffs, get_exam_metadata


SAMPLE_CSV = """exam,institution,course,category,gender,round,year,cutoff,source_url
EAPCET,Test University A,Computer Science,OC,Boys,Round 1,2025,4500,https://example.edu/official-eapcet-2025
EAPCET,Test University B,Electronics,BC-A,Girls,Round 1,2025,12000,https://example.edu/official-eapcet-2025
NEET,Test Medical College,MBBS,GENERAL,All,Round 1,2025,620,https://example.edu/official-neet-2025
PGCET,Test Engineering College,M.Tech CS,GM,All,Round 1,2024,1800,https://example.edu/official-pgcet-2024
"""


def test_empty_directory_returns_official_data_not_available(tmp_path: Path) -> None:
    meta = get_exam_metadata(tmp_path)
    assert meta["has_official_data"] is False
    assert meta["message"] == NO_DATA_MESSAGE

    res = check_exam_cutoffs(tmp_path, exam="EAPCET", rank_or_score=5000)
    assert res["data_available"] is False
    assert res["message"] == NO_DATA_MESSAGE
    assert res["results"] == []


def test_filters_and_rank_comparison(tmp_path: Path) -> None:
    (tmp_path / "fixture_only.csv").write_text(SAMPLE_CSV, encoding="utf-8")

    res = check_exam_cutoffs(tmp_path, exam="EAPCET", rank_or_score=6000, metric_mode="rank")
    assert res["data_available"] is True
    assert res["total_matches"] == 2
    statuses = {r["institution"]: r["status"] for r in res["results"]}
    assert statuses["Test University A"] == "Above Closing Rank"
    assert statuses["Test University B"] == "Within Published Cutoff"

    filtered = check_exam_cutoffs(tmp_path, exam="EAPCET", category="BC-A", gender="Girls")
    assert filtered["total_matches"] == 1
    assert filtered["results"][0]["institution"] == "Test University B"


def test_score_mode_for_neet(tmp_path: Path) -> None:
    (tmp_path / "fixture_only.csv").write_text(SAMPLE_CSV, encoding="utf-8")

    res_meet = check_exam_cutoffs(tmp_path, exam="NEET", rank_or_score=640, metric_mode="score")
    assert res_meet["results"][0]["status"] == "Meets Published Score"

    res_below = check_exam_cutoffs(tmp_path, exam="NEET", rank_or_score=580, metric_mode="score")
    assert res_below["results"][0]["status"] == "Below Closing Score"


def test_unsupported_exam_rejected(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match="Unsupported exam"):
        check_exam_cutoffs(tmp_path, exam="UNKNOWN_EXAM")


def test_malformed_csv_is_skipped_with_warning(tmp_path: Path) -> None:
    (tmp_path / "bad.csv").write_text("col1,col2\nfoo,bar\n", encoding="utf-8")
    meta = get_exam_metadata(tmp_path)
    assert meta["has_official_data"] is False
    assert len(meta["warnings"]) == 1
