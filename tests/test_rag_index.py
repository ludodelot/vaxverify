import json
import sys
from pathlib import Path


MODEL_DIR = Path(__file__).resolve().parents[1] / "model"
sys.path.insert(0, str(MODEL_DIR))

import rag  # noqa: E402


class QueryableCollection:
    def __init__(self, count):
        self.size = count

    def count(self):
        return self.size

    def get(self, *, limit, include):
        assert limit == 1
        assert include == ["embeddings"]
        return {"ids": ["chunk-1"], "embeddings": [[0.1, 0.2]]}

    def query(self, *, query_embeddings, n_results):
        assert query_embeddings == [[0.1, 0.2]]
        assert n_results == 1
        return {"ids": [["chunk-1"]]}


def _chunk_file(path: Path, count: int):
    path.write_text("".join(json.dumps({"id": f"c{i}"}) + "\n" for i in range(count)), encoding="utf-8")


def test_index_ready_requires_a_complete_queryable_collection(tmp_path, monkeypatch):
    chunks = tmp_path / "chunks.jsonl"
    _chunk_file(chunks, 2)
    monkeypatch.setattr(rag, "CHUNKS_FILES", [chunks])
    monkeypatch.setattr(rag, "_collection", lambda: QueryableCollection(2))
    assert rag.index_ready() is True


def test_index_ready_rejects_partial_collections(tmp_path, monkeypatch):
    chunks = tmp_path / "chunks.jsonl"
    _chunk_file(chunks, 2)
    monkeypatch.setattr(rag, "CHUNKS_FILES", [chunks])
    monkeypatch.setattr(rag, "_collection", lambda: QueryableCollection(1))
    assert rag.index_ready() is False


def test_index_ready_rejects_missing_or_unqueryable_collections(tmp_path, monkeypatch):
    chunks = tmp_path / "chunks.jsonl"
    _chunk_file(chunks, 1)
    monkeypatch.setattr(rag, "CHUNKS_FILES", [chunks])
    monkeypatch.setattr(rag, "_collection", lambda: (_ for _ in ()).throw(RuntimeError("missing collection")))
    assert rag.index_ready() is False


def test_index_ready_rejects_invalid_chunk_sources(tmp_path, monkeypatch):
    chunks = tmp_path / "chunks.jsonl"
    chunks.write_text("not json\n", encoding="utf-8")
    monkeypatch.setattr(rag, "CHUNKS_FILES", [chunks])
    monkeypatch.setattr(rag, "_collection", lambda: QueryableCollection(1))
    assert rag.index_ready() is False
