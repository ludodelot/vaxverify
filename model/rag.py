"""Local RAG search over the BAG documents and the pharmaSuisse vaccination matrix.

Usage:
  python prepare.py                 -> chunks.jsonl (from PDFs in data/)
  python matrix_to_chunks.py        -> matrix_chunks.jsonl
  python rag.py build               -> embed all chunks into chroma_db/
  python rag.py ask "<question>"    -> show the top matches
"""
import json
import shutil
import sys
import time
from pathlib import Path

import chromadb
import ollama
from chromadb.config import Settings
from local_only import check_local_ollama

HERE = Path(__file__).resolve().parent  # paths work from any working directory
CHUNKS_FILES = [HERE / "chunks.jsonl", HERE / "matrix_chunks.jsonl"]
DB_PATH = HERE / "chroma_db"
COLLECTION = "bag_docs"
EMBED_MODEL = "bge-m3"
TOP_K = 5


def embed(texts: list[str]) -> list[list[float]]:
    """Turn texts into vectors with the local Ollama embedding model."""
    check_local_ollama(EMBED_MODEL)
    return ollama.embed(model=EMBED_MODEL, input=texts)["embeddings"]


def _collection(create: bool = False):
    client = chromadb.PersistentClient(
        path=str(DB_PATH), settings=Settings(anonymized_telemetry=False)
    )
    if create:
        return client.create_collection(COLLECTION)
    return client.get_collection(COLLECTION)


def index_ready() -> bool:
    """Return whether the persisted collection matches the available chunk files and is queryable."""
    expected = 0
    try:
        for path in CHUNKS_FILES:
            if not path.exists():
                continue
            with path.open(encoding="utf-8") as f:
                for line in f:
                    if line.strip():
                        json.loads(line)
                        expected += 1
    except (OSError, json.JSONDecodeError):
        return False
    if expected == 0:
        return False

    try:
        collection = _collection()
        if collection.count() != expected:
            return False
        sample = collection.get(limit=1, include=["embeddings"])
        ids = sample.get("ids") or []
        embeddings = sample.get("embeddings")
        if not ids or embeddings is None or len(embeddings) == 0:
            return False
        result = collection.query(query_embeddings=[list(embeddings[0])], n_results=1)
        return bool(result.get("ids") and result["ids"][0])
    except Exception:
        return False


def build(batch_size: int = 16) -> None:
    chunks = []
    for path in CHUNKS_FILES:
        if not path.exists():
            print(f"!! not found, skipped: {path}")
            continue
        with path.open(encoding="utf-8") as f:
            chunks.extend(json.loads(line) for line in f if line.strip())
    if not chunks:
        sys.exit("No chunks found - run prepare.py / matrix_to_chunks.py first.")
    if DB_PATH.exists():
        shutil.rmtree(DB_PATH)  # always rebuild from scratch so DB matches the chunk files
    col = _collection(create=True)

    t0 = time.time()
    for i in range(0, len(chunks), batch_size):
        batch = chunks[i : i + batch_size]
        # Document title + section heading in front of the text helps the search
        inputs = [f"{c['title']}\n{c['section']}\n{c['text']}" for c in batch]
        col.add(
            ids=[c["id"] for c in batch],
            embeddings=embed(inputs),
            documents=[c["text"] for c in batch],
            metadatas=[
                {k: c[k] for k in ("doc", "title", "section", "page_start",
                                   "page_end", "published", "valid_from", "file")}
                for c in batch
            ],
        )
        print(f"  embedded {min(i + batch_size, len(chunks))}/{len(chunks)}")
    print(f"Done: {len(chunks)} chunks in {time.time() - t0:.1f}s -> {DB_PATH}/")


def retrieve(question: str, k: int = TOP_K, where: dict | None = None) -> list[dict]:
    """Return the k chunks closest in meaning to the question (optional metadata filter)."""
    col = _collection()
    res = col.query(query_embeddings=embed([question]), n_results=k, where=where)
    return [
        {"id": id_, "text": doc, "distance": round(dist, 3), **meta}
        for id_, doc, meta, dist in zip(
            res["ids"][0], res["documents"][0], res["metadatas"][0], res["distances"][0]
        )
    ]


def format_context(chunks: list[dict]) -> str:
    """Prompt-ready text with numbered sources the model can cite as [1], [2], ..."""
    parts = []
    for n, c in enumerate(chunks, start=1):
        pages = (f"S. {c['page_start']}" if c["page_start"] == c["page_end"]
                 else f"S. {c['page_start']}-{c['page_end']}")
        parts.append(
            f"[{n}] {c['title']}, {pages} (gültig ab {c['valid_from']})\n{c['text']}"
        )
    return "\n\n".join(parts)


if __name__ == "__main__":
    if len(sys.argv) >= 2 and sys.argv[1] == "build":
        build()
    elif len(sys.argv) >= 2 and sys.argv[1] == "check":
        sys.exit(0 if index_ready() else 1)
    elif len(sys.argv) >= 3 and sys.argv[1] == "ask":
        q = " ".join(sys.argv[2:])
        t0 = time.time()
        hits = retrieve(q)
        print(f"Search took {(time.time() - t0) * 1000:.0f} ms\n")
        for n, h in enumerate(hits, start=1):
            print(f"[{n}] {h['doc']} S.{h['page_start']}-{h['page_end']} "
                  f"(distance {h['distance']}) | {h['section'][:70]}")
            print("    " + h["text"][:200].replace("\n", " ") + " ...\n")
    else:
        print(__doc__)
