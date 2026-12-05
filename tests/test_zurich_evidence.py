import json
import re
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

import pytest


REGISTRY_PATH = Path(__file__).resolve().parents[1] / "model" / "evidence" / "zurich-pilot.json"
REGISTRY = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
RULES = {rule["id"]: rule for rule in REGISTRY["rules"]}
SOURCES = {source["id"]: source for source in REGISTRY["sources"]}


def test_registry_is_traceable_and_pending_review():
    assert REGISTRY["schema_version"] == 1
    assert REGISTRY["status"] == "research_only"
    assert len(RULES) == len(REGISTRY["rules"])
    assert len(SOURCES) == len(REGISTRY["sources"])
    assert {rule["axis"] for rule in RULES.values()} == {"clinical", "permission", "coverage"}

    as_of = date.fromisoformat(REGISTRY["as_of"])
    for source in SOURCES.values():
        assert date.fromisoformat(source["retrieved_on"]) <= as_of
        assert source["version"] and source["authority"]
        url = urlparse(source["url"])
        assert url.scheme == "https" and url.hostname
        if url.path.endswith((".pdf", ".xlsx")):
            assert re.fullmatch(r"[0-9a-f]{64}", source["sha256"])

    for rule in RULES.values():
        assert set(rule["vaccines"]) <= set(REGISTRY["pilot"]["vaccines"])
        for version in rule["versions"]:
            assert version["review_state"] == "pending_professional_review"
            assert version["citations"]
            for citation in version["citations"]:
                assert citation["locator"].strip()
                source = SOURCES[citation["source_id"]]
                assert source["jurisdiction"] == rule["jurisdiction"]


@pytest.mark.parametrize("rule", RULES.values(), ids=RULES.keys())
def test_versions_have_ordered_unambiguous_dates(rule):
    expected_from = REGISTRY["pilot"]["from"]
    for version in rule["versions"]:
        start, end = version["effective_from"], version["effective_until"]
        assert expected_from == start
        assert date.fromisoformat(start).isoformat() == start
        if end is not None:
            assert date.fromisoformat(end).isoformat() == end
            assert end > start
        expected_from = end


def test_product_evidence_is_scoped_to_the_publication_and_presentations():
    snapshot = REGISTRY["product_snapshot"]
    source = SOURCES[snapshot["source_id"]]
    assert snapshot["publication_date"] == source["version"]
    assert snapshot["review_state"] == "pending_professional_review"
    gtins = {item["gtin"] for item in snapshot["presentations"]}
    assert len(gtins) == len(snapshot["presentations"])
    for item in snapshot["presentations"]:
        assert item["vaccine"] in REGISTRY["pilot"]["vaccines"]
        assert re.fullmatch(r"7680" + item["swissmedic_pack_code"] + r"\d", item["gtin"])
        assert item["listing_locator"].startswith("Datenstamm, row ")
        assert item["limitations"]
        assert all(row["locator"].startswith("Limitierungen, row ") for row in item["limitations"])


@pytest.mark.parametrize(
    ("rule_id", "december_source", "january_source"),
    [
        ("influenza-insured-indication", "bag-klv-12a-2026-07", "bag-klv-12a-2027-01"),
        ("zoster-insured-indication", "bag-klv-12a-2026-07", "bag-klv-12a-2027-01"),
        ("pharmacy-product-coverage", "bag-coverage-guidance", "fedlex-as-2026-336"),
        ("pharmacy-administration-coverage", "bag-coverage-guidance", "fedlex-as-2026-336"),
        ("pharmacy-consultation-coverage", "bag-coverage-guidance", "bag-klv-12a-2027-01"),
    ],
)
def test_coverage_switches_on_new_year(rule_id, december_source, january_source):
    for service_day, expected in [
        ("2026-06-30", None),
        ("2026-12-31", december_source),
        ("2027-01-01", january_source),
    ]:
        applicable = [
            version
            for version in RULES[rule_id]["versions"]
            if version["effective_from"] <= service_day
            and (version["effective_until"] is None or service_day < version["effective_until"])
        ]
        if expected is None:
            assert applicable == []
        else:
            (version,) = applicable
            assert expected in {citation["source_id"] for citation in version["citations"]}
