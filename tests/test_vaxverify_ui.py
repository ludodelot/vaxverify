"""Checks for the VaxVerify frontend (static/vv): served by the app, fully local, team-data bundle in sync."""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VV = ROOT / "static" / "vv"


def test_entry_files_exist():
    for rel in ["index.html", "app.js", "app.css", "tokens.css", "i18n.js", "data/team-data.js", "features/results-x.js"]:
        assert (VV / rel).is_file(), rel


def test_no_external_resources():
    pattern = re.compile(r'(?:src|href)\s*=\s*["\']https?://|url\(\s*["\']?https?://|fetch\(\s*["\']https?://')
    for f in [VV / "index.html", *VV.glob("*.js"), *VV.glob("*.css"), *(VV / "features").glob("*")]:
        assert not pattern.search(f.read_text(encoding="utf-8")), f"external resource in {f.relative_to(ROOT)}"


def test_served_by_app():
    from fastapi.testclient import TestClient
    from app.main import app
    r = TestClient(app).get("/static/vv/index.html")
    assert r.status_code == 200 and "<title>Vax Verify Switzerland</title>" in r.text


def _bundle():
    s = (VV / "data" / "team-data.js").read_text(encoding="utf-8")
    return json.loads(s[s.index("=") + 1:].rstrip().rstrip(";"))


def test_team_data_bundle_matches_sources(tmp_path):
    """Regenerate from the working tree's committed files and compare (ignoring the commit hash)."""
    script = ROOT / "tools" / "build_ui_teamdata.py"
    before = _bundle()
    out = subprocess.run([sys.executable, "-I", str(script), str(ROOT), "HEAD"], capture_output=True, text=True)
    assert out.returncode == 0, out.stderr
    after = _bundle()
    for d in (before, after):
        d["source"].pop("commit", None)
    assert before == after, "static/vv/data/team-data.js is stale: run python3 -I tools/build_ui_teamdata.py . main"


def test_rule_quotes_are_present():
    d = _bundle()
    assert len(d["rules"]) >= 70
    assert all(r["quote"] for r in d["rules"] if r["check"] == "exact")
    assert set(d["patient"]["texts"]) >= {"influenza", "covid19", "tbe", "zoster", "dt", "pneumococcal", "meningococcal", "rsv"}


def test_default_route_opens_consultation_and_preserves_legacy():
    from fastapi.testclient import TestClient
    from app.main import app
    client = TestClient(app)
    response = client.get("/", follow_redirects=False)
    assert response.status_code == 307
    assert response.headers["location"] == "/static/vv/index.html"
    assert client.get("/legacy").status_code == 200
