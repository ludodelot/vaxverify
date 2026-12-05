from tools.validate_booklet_catalog import validate_catalog


def test_catalog_validator_reports_invalid_root_shape():
    assert validate_catalog([]) == ["Catalog root must be an object"]


def test_catalog_validator_reports_non_object_booklet():
    errors = validate_catalog({"schema_version": 1, "booklets": [None]})
    assert errors == ["Booklet 1 must be an object"]


def test_catalog_validator_reports_non_object_page():
    errors = validate_catalog({
        "schema_version": 1,
        "booklets": [{"id": "case-01", "pages": [None]}],
    })
    assert errors == ["case-01 page 1: must be an object"]


def test_catalog_validator_reports_non_string_layout():
    for layout in ([], {}):
        errors = validate_catalog({
            "schema_version": 1,
            "booklets": [{
                "id": "case-01",
                "pages": [{"file": "case-01/page-01.jpg", "layout": layout}],
            }],
        })
        assert errors == ["case-01 page 1: layout must be single or spread"]
