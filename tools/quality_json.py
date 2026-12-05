"""Merge one block into static/vv/data/quality.json without touching the other keys."""
import json
from pathlib import Path

DEFAULT = Path(__file__).resolve().parent.parent / "static" / "vv" / "data" / "quality.json"


def merge_quality(key: str, data: dict, path: Path | str = DEFAULT) -> Path:
    path = Path(path)
    current = {}
    if path.exists():
        try:
            current = json.loads(path.read_text(encoding="utf-8"))
        except ValueError:
            current = {}
    current[key] = data
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(current, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return path
