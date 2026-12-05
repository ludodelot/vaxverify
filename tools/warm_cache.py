"""Fill the in-memory answer cache of the running app with typical jury questions (DE and FR).

Calls POST /api/ask?deep=true one question at a time (the language model answers; the result is
cached by the server, so the same question in the live demo comes back instantly as mode "cache").
Needs only the standard library. run-demo.sh starts it in the background after the app is up.

  python tools/warm_cache.py                      # http://127.0.0.1:8791
  python tools/warm_cache.py --base http://127.0.0.1:8795 --limit 3
"""
import argparse
import json
import sys
import time
import urllib.error
import urllib.request

# (question, canton) - typical pharmacist questions; the same content in German and French
QUESTIONS = [
    ("Welche Nebenwirkungen hat die Gürtelrose-Impfung?", None),
    ("Quels sont les effets secondaires du vaccin contre le zona ?", None),
    ("Wie lange schützt die Gürtelrose-Impfung?", None),
    ("Combien de temps le vaccin contre le zona protège-t-il ?", None),
    ("Welcher Abstand muss zwischen den zwei Dosen der Gürtelrose-Impfung liegen?", None),
    ("Quel intervalle faut-il entre les deux doses du vaccin contre le zona ?", None),
    ("Darf eine schwangere Frau gegen Grippe geimpft werden?", None),
    ("Une femme enceinte peut-elle être vaccinée contre la grippe ?", None),
    ("Kann man die Grippe- und die COVID-Impfung am gleichen Tag geben?", None),
    ("Peut-on donner le vaccin contre la grippe et celui contre le COVID le même jour ?", None),
    ("Wer sollte sich gegen RSV impfen lassen?", None),
    ("Qui devrait se faire vacciner contre le VRS ?", None),
    ("Wie oft braucht man eine Auffrischimpfung gegen Tetanus?", None),
    ("À quelle fréquence faut-il un rappel contre le tétanos ?", None),
    ("Patient 55, Grippe und Gürtelrose heute im Kanton NE? Zusammen erlaubt? Bezahlt?", "NE"),
    ("Patient de 55 ans, grippe et zona aujourd'hui dans le canton de NE ? Ensemble ? Remboursé ?", "NE"),
]


def post(base: str, question: str, canton: str | None, timeout: float) -> dict:
    req = urllib.request.Request(f"{base}/api/ask?deep=true", method="POST",
                                 data=json.dumps({"question": question, "canton": canton, "deep": True}).encode(),
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())


def wait_for_app(base: str, seconds: float) -> bool:
    end = time.time() + seconds
    while time.time() < end:
        try:
            urllib.request.urlopen(f"{base}/api/health", timeout=2).read()
            return True
        except (urllib.error.URLError, OSError):
            time.sleep(1)
    return False


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base", default="http://127.0.0.1:8791")
    ap.add_argument("--limit", type=int, default=0, help="only the first N questions")
    ap.add_argument("--timeout", type=float, default=120)
    a = ap.parse_args()
    if not wait_for_app(a.base, 60):
        print(f"warm_cache: {a.base} does not answer", file=sys.stderr)
        return 1
    done = 0
    for q, canton in QUESTIONS[: a.limit or None]:
        t0 = time.time()
        try:
            d = post(a.base, q, canton, a.timeout)
            status = "unavailable" if d.get("unavailable") else d.get("mode", "?")
        except Exception as e:  # noqa: BLE001 - a failed warm-up must never matter
            status = type(e).__name__
        done += status in ("llm", "cache")
        print(f"warm_cache: {time.time() - t0:5.1f} s  {status:11s} {q[:70]}", flush=True)
    print(f"warm_cache: {done}/{len(QUESTIONS[: a.limit or None])} cached")
    return 0


if __name__ == "__main__":
    sys.exit(main())
