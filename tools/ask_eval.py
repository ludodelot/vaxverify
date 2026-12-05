"""Measure the counter assistant (model/step1.py) on ~10 questions, each in German and French.

Usage:  STEP1_MODEL=gemma4:26b-a4b ~/Dev/booklet-venv/bin/python tools/ask_eval.py [--json PATH] [--only N]

Per answer: seconds, points with a verified quote, points dropped by the quote filter, refer_to_doctor,
not_in_sources, titles of the cited sources. Per DE/FR pair: do both cite the same sources?
Result goes under the key "assistant" of static/vv/data/quality.json. Only numbers, our own question
texts and source titles are written - no text from the PDFs.
"""
import argparse
import statistics
import sys
import time
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "model"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from quality_json import DEFAULT, merge_quality  # noqa: E402

QUESTIONS = [
    ("ne_flu_zoster", "Patient 55, Grippe und Gürtelrose heute im Kanton NE? Zusammen erlaubt? Bezahlt?",
     "Patient de 55 ans, grippe et zona aujourd'hui dans le canton de NE ? Ensemble ? Remboursé ?"),
    ("vd_flu_zoster", "Patient 55, Grippe und Gürtelrose heute im Kanton VD? Zusammen erlaubt? Bezahlt?",
     "Patient de 55 ans, grippe et zona aujourd'hui dans le canton de VD ? Ensemble ? Remboursé ?"),
    ("zh_flu_zoster", "Patient 55, Grippe und Gürtelrose heute im Kanton ZH? Zusammen erlaubt? Bezahlt?",
     "Patient de 55 ans, grippe et zona aujourd'hui dans le canton de ZH ? Ensemble ? Remboursé ?"),
    ("be_flu_zoster", "Patient 55, Grippe und Gürtelrose heute im Kanton BE? Zusammen erlaubt? Bezahlt?",
     "Patient de 55 ans, grippe et zona aujourd'hui dans le canton de BE ? Ensemble ? Remboursé ?"),
    ("vs_flu_zoster", "Patient 55, Grippe und Gürtelrose heute im Kanton VS? Zusammen erlaubt? Bezahlt?",
     "Patient de 55 ans, grippe et zona aujourd'hui dans le canton de VS ? Ensemble ? Remboursé ?"),
    ("zh_rsv_75", "Patient 75, RSV-Impfung im Kanton ZH? Erlaubt in der Apotheke? Bezahlt?",
     "Patient de 75 ans, vaccin VRS dans le canton de ZH ? Autorisé en pharmacie ? Remboursé ?"),
    ("zh_tbe_40", "Patient 40, FSME-Impfung im Kanton ZH? Erlaubt in der Apotheke? Bezahlt?",
     "Patient de 40 ans, vaccin contre l'encéphalite à tiques (FSME) dans le canton de ZH ? Autorisé en pharmacie ? Remboursé ?"),
    ("be_dtpa_pregnancy", "Schwangere Patientin, dTpa-Impfung im Kanton BE? Erlaubt in der Apotheke? Bezahlt?",
     "Patiente enceinte, vaccin dTpa dans le canton de BE ? Autorisé en pharmacie ? Remboursé ?"),
    ("ne_pneumo_65", "Patient 65, Pneumokokken-Impfung im Kanton NE? Erlaubt in der Apotheke? Bezahlt?",
     "Patient de 65 ans, vaccin contre les pneumocoques dans le canton de NE ? Autorisé en pharmacie ? Remboursé ?"),
    ("vd_mening_20", "Patient 20, Meningokokken-Impfung im Kanton VD? Erlaubt in der Apotheke? Bezahlt?",
     "Patient de 20 ans, vaccin contre les méningocoques dans le canton de VD ? Autorisé en pharmacie ? Remboursé ?"),
    ("zh_covid_70", "Patient 70, COVID-19-Impfung im Kanton ZH? Erlaubt in der Apotheke? Bezahlt?",
     "Patient de 70 ans, vaccin COVID-19 dans le canton de ZH ? Autorisé en pharmacie ? Remboursé ?"),
    # free questions the rules do not cover: answered by the model with verified quotes
    ("free_zoster_side_effects", "Welche Nebenwirkungen hat die Gürtelrose-Impfung?",
     "Quels sont les effets secondaires du vaccin contre le zona ?"),
    ("free_zoster_interval", "Wie viele Dosen braucht die Gürtelrose-Impfung und in welchem Abstand?",
     "Combien de doses faut-il pour le vaccin contre le zona et à quel intervalle ?"),
    ("free_covid_after_infection", "Wann kann man nach einer COVID-19-Infektion wieder impfen?",
     "Quand peut-on se faire vacciner après une infection au COVID-19 ?"),
]


def percentile(values: list[float], p: float) -> float:
    s = sorted(values)
    return s[min(len(s) - 1, round(p * (len(s) - 1)))] if s else 0.0


def measure(step1, qid: str, lang: str, question: str) -> dict:
    t0 = time.time()
    try:
        # same order as POST /api/ask: rules first (instant, identical DE/FR), the model only if they do not cover it
        from app.fast_answer import answer_fast
        r = answer_fast(question)
        mode = "rules"
        if r is None:
            r, mode = step1.ask(question), "llm"
    except Exception as e:  # noqa: BLE001
        return {"id": qid, "lang": lang, "question": question, "error": type(e).__name__,
                "seconds": round(time.time() - t0, 1)}
    cited = sorted({f"{s['title']} ({s['date']})" for s in r.get("sources", {}).values()})
    return {"id": qid, "lang": lang, "question": question, "seconds": round(time.time() - t0, 1), "mode": mode,
            "verified_points": len(r.get("points", [])), "dropped_points": len(r.get("dropped_points", [])),
            "refer_to_doctor": bool(r.get("refer_to_doctor")), "not_in_sources": bool(r.get("not_in_sources")),
            "cited_sources": cited}


def summarise(rows: list[dict], pairs: list[dict]) -> dict:
    ok = [r for r in rows if "error" not in r]
    secs = [r["seconds"] for r in ok]
    return {"answers": len(rows), "errors": len(rows) - len(ok),
            "median_seconds": round(statistics.median(secs), 1) if secs else None,
            "p90_seconds": round(percentile(secs, 0.9), 1),
            "pct_with_verified_citation": round(100 * sum(r["verified_points"] >= 1 for r in ok) / max(1, len(rows))),
            "pct_pairs_same_sources": round(100 * sum(p["same_sources"] for p in pairs) / max(1, len(pairs))),
            "dropped_points_total": sum(r["dropped_points"] for r in ok),
            "pct_answered_by_rules": round(100 * sum(r.get("mode") == "rules" for r in ok) / max(1, len(rows))),
            "median_seconds_rules": med([r["seconds"] for r in ok if r.get("mode") == "rules"]),
            "median_seconds_llm": med([r["seconds"] for r in ok if r.get("mode") == "llm"]),
            "max_seconds_llm": max([r["seconds"] for r in ok if r.get("mode") == "llm"], default=None)}


def med(values: list[float]):
    return round(statistics.median(values), 1) if values else None


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--json", type=Path, default=DEFAULT)
    ap.add_argument("--only", type=int, default=0, help="only the first N questions (smoke test)")
    a = ap.parse_args()
    import step1
    print(f"warming up {step1.MODEL} ...", flush=True)
    import ollama
    ollama.chat(model=step1.MODEL, messages=[{"role": "user", "content": "ok"}], keep_alive="30m",
                options={"num_predict": 1})
    rows, pairs = [], []
    for qid, de, fr in QUESTIONS[: a.only or None]:
        pair = [measure(step1, qid, "de", de), measure(step1, qid, "fr", fr)]
        rows += pair
        same = all("error" not in r for r in pair) and pair[0]["cited_sources"] == pair[1]["cited_sources"]
        pairs.append({"id": qid, "same_sources": same})
        for r in pair:
            print(f"{qid:18s} {r['lang']} {r.get('mode', '-'):5s} {r['seconds']:6.1f}s points {r.get('verified_points', '-')} "
                  f"dropped {r.get('dropped_points', '-')} {r.get('error', '')}", flush=True)
        print(f"{'':18s} DE=FR sources: {same}", flush=True)
    summary = summarise(rows, pairs)
    print(summary)
    merge_quality("assistant", {"date": date.today().isoformat(), "model": step1.MODEL, "summary": summary,
                                "pairs": pairs, "questions": rows}, a.json)
    print(f"written to {a.json}")


if __name__ == "__main__":
    main()
