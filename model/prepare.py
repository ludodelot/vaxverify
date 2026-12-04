import json
import re
from collections import Counter
from pathlib import Path

import pymupdf  # pip install pymupdf

DATA_DIR = Path("data")
OUT_JSONL = Path("chunks.jsonl")
OUT_PREVIEW = Path("chunks_preview.md")

MAX_CHARS = 2200
MIN_CHARS = 400
OVERLAP_LINES = 2