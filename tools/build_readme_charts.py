"""Build the animated README charts from the git history.

- docs/readme/glance.svg: award ribbon and headline numbers
- docs/readme/team.svg: pull requests per person and commits per hour


Pull requests come from the team's working repository: their numbers are kept
in the commit messages ("Merge pull request N", "(PR N)"). Each one is counted
for the author of most commits inside it. Commits are counted without merges.

    python3 tools/build_readme_charts.py
"""

from __future__ import annotations

import collections
import datetime as dt
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "readme" / "team.svg"
GLANCE = ROOT / "docs" / "readme" / "glance.svg"
TZ = dt.timezone(dt.timedelta(hours=1))  # Zürich, December

PEOPLE = [  # display order is decided by PR count below
    ("Ludovic Delot", "#0F1E3D"),
    ("Alberto Sanino", "#14A39A"),
    ("Artem Galushkin", "#C8642C"),
    ("Harismitha Gogikar", "#B58B2A"),
]
COLOR = dict(PEOPLE)


def git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout


def pull_requests() -> collections.Counter:
    owner: dict[int, str] = {}
    for line in git("log", "--format=%H|%P|%an|%s").splitlines():
        _, parents, author, subject = line.split("|", 3)
        numbers = re.findall(r"(?:pull request #?|PR #?)(\d+)", subject)
        if not numbers:
            continue
        parents = parents.split()
        if len(parents) == 2 and subject.startswith("Merge pull request"):
            inside = collections.Counter(
                a for a in git("log", "--no-merges", "--format=%an", f"{parents[0]}..{parents[1]}").splitlines() if a
            )
            if inside:
                owner.setdefault(int(numbers[0]), inside.most_common(1)[0][0])
        else:
            for n in numbers:
                owner.setdefault(int(n), author)
    return collections.Counter(owner.values())


def commits() -> list[tuple[dt.datetime, str]]:
    rows = []
    for line in git("log", "--no-merges", "--format=%an|%aI").splitlines():
        author, stamp = line.split("|")
        if author in COLOR:
            rows.append((dt.datetime.fromisoformat(stamp).astimezone(TZ), author))
    return rows


def main() -> None:
    prs = pull_requests()
    rows = commits()
    per_person = collections.Counter(a for _, a in rows)
    order = sorted(COLOR, key=lambda p: (-prs[p], -per_person[p]))

    start = min(t for t, _ in rows).replace(minute=0, second=0, microsecond=0)
    end = max(t for t, _ in rows)
    hours = int((end - start).total_seconds() // 3600) + 1
    buckets = collections.defaultdict(collections.Counter)
    for t, a in rows:
        buckets[int((t - start).total_seconds() // 3600)][a] += 1
    peak = max(sum(b.values()) for b in buckets.values())

    W, H = 960, 500
    out: list[str] = []
    add = out.append
    add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-labelledby="t d">')
    add('<title id="t">Who built Vax Verify: pull requests and commits per hour</title>')
    desc = "; ".join(f"{p}: {prs[p]} pull requests, {per_person[p]} commits" for p in order)
    add(f'<desc id="d">{desc}. Commits per hour from {start:%a %d %b %H:%M} to {end:%a %d %b %H:%M}.</desc>')
    add("""<style>
 .bg{fill:#FBF7EC;stroke:#DCD8D0}
 text{font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif}
 .h{font-weight:800;font-size:19px;fill:#0F1E3D}.s{font-size:13px;fill:#5E636D}
 .m{font-weight:700;font-size:15px;fill:#16181D}.t{font-size:12px;fill:#5E636D}
 .v{font-weight:800;font-size:15px;fill:#0F1E3D}
 .track{fill:#EBE8E1}.grid{stroke:#E4E0D7;stroke-width:1}
 .b{transform-origin:left;transform-box:fill-box;animation:grow 1.2s cubic-bezier(.2,.8,.2,1) both}
 .c{transform-origin:bottom;transform-box:fill-box;animation:rise .9s cubic-bezier(.2,.8,.2,1) both}
 @keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
 @keyframes rise{from{transform:scaleY(0)}to{transform:scaleY(1)}}
 @media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>""")
    add(f'<rect class="bg" x=".5" y=".5" width="{W-1}" height="{H-1}" rx="18"/>')
    add('<text class="h" x="36" y="46">Who built what, and when</text>')
    total_prs = sum(prs[p] for p in COLOR)
    add(f'<text class="s" x="36" y="68">{total_prs} merged pull requests and {len(rows)} commits, '
        f'START Hack League Zürich, {start:%-d}–{end:%-d} December 2026.</text>')

    # Pull requests per person
    x0, bar_w, y = 240, 500, 100
    top = max(prs[p] for p in order)
    for i, p in enumerate(order):
        yy = y + i * 34
        add(f'<circle cx="42" cy="{yy+13}" r="6" fill="{COLOR[p]}"/>')
        add(f'<text class="m" x="56" y="{yy+18}">{p}</text>')
        add(f'<rect class="track" x="{x0}" y="{yy+4}" width="{bar_w}" height="18" rx="9"/>')
        w = max(18, bar_w * prs[p] / top)
        add(f'<rect class="b" style="animation-delay:{i*.15:.2f}s" x="{x0}" y="{yy+4}" width="{w:.1f}" '
            f'height="18" rx="9" fill="{COLOR[p]}"/>')
        add(f'<text class="v" x="{x0+bar_w+16}" y="{yy+18}">{prs[p]} PRs</text>')
        add(f'<text class="t" x="{x0+bar_w+86}" y="{yy+18}">{per_person[p]} commits</text>')

    # Commits per hour, stacked by person
    cy, ch, cx = 470, 170, 36
    cw = W - 72
    step = cw / hours
    add(f'<text class="m" x="36" y="{cy-ch-22}">Commits per hour</text>')
    for frac in (0.5, 1):
        gy = cy - ch * frac
        add(f'<line class="grid" x1="{cx}" x2="{cx+cw}" y1="{gy:.1f}" y2="{gy:.1f}"/>')
        add(f'<text class="t" x="{cx+cw}" y="{gy-4:.1f}" text-anchor="end">{round(peak*frac)}</text>')
    for h in range(hours):
        base = cy
        for p in order:
            n = buckets[h][p]
            if not n:
                continue
            hh = ch * n / peak
            add(f'<rect class="c" style="animation-delay:{h*.02:.2f}s" x="{cx+h*step+1:.1f}" y="{base-hh:.1f}" '
                f'width="{step-2:.1f}" height="{hh:.1f}" fill="{COLOR[p]}"/>')
            base -= hh
        moment = start + dt.timedelta(hours=h)
        if moment.hour % 6 == 0:
            label = moment.strftime("%a %H:00")
            add(f'<line class="grid" x1="{cx+h*step:.1f}" x2="{cx+h*step:.1f}" y1="{cy}" y2="{cy+5}"/>')
            add(f'<text class="t" x="{cx+h*step:.1f}" y="{cy+19}" text-anchor="middle">{label}</text>')
    add(f'<line stroke="#9AA0A8" x1="{cx}" x2="{cx+cw}" y1="{cy}" y2="{cy}"/>')
    add("</svg>")
    OUT.write_text("\n".join(out) + "\n")
    build_glance(total_prs, len(rows), int((end - min(t for t, _ in rows)).total_seconds() // 3600))
    print(f"wrote {OUT.relative_to(ROOT)}: " + ", ".join(f"{p} {prs[p]} PRs/{per_person[p]} commits" for p in order))


def test_count() -> tuple[int, int]:
    """Python tests collected by pytest, and Node checks in tests/."""
    import os
    env = {**os.environ, "BOOKLET_MOCK": "1"}
    python = ROOT / ".venv" / "bin" / "python"
    run = subprocess.run([str(python if python.exists() else "python3"), "-m", "pytest", "--collect-only", "-q"],
                         cwd=ROOT, capture_output=True, text=True, env=env)
    found = re.search(r"(\d+) tests? collected", run.stdout)
    return (int(found.group(1)) if found else 0), len(list((ROOT / "tests").glob("*.cjs")))


def build_glance(prs: int, n_commits: int, hours: int) -> None:
    py_tests, js_tests = test_count()
    cards = [
        (f"{hours} h", "first to last commit"),
        ("4", "people"),
        (str(prs), "merged pull requests"),
        (str(n_commits), "commits"),
        (str(py_tests + js_tests), "tests in CI"),
        ("8", "vaccines assessed"),
        ("26", "cantons covered"),
        ("4", "languages: DE FR IT EN"),
    ]
    W, H = 960, 360
    o: list[str] = []
    a = o.append
    a(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-labelledby="t d">')
    a('<title id="t">Winner: Best Project built with ElevenLabs. Vax Verify at a glance.</title>')
    a('<desc id="d">Winner of Best Project built with ElevenLabs at START Hack League Zürich 2026. '
      + "; ".join(f"{v} {l}" for v, l in cards) + '.</desc>')
    a("""<defs>
 <linearGradient id="gold" x1="0" x2="1"><stop offset="0" stop-color="#B8860B"/><stop offset=".5" stop-color="#E9B949"/><stop offset="1" stop-color="#B8860B"/></linearGradient>
 <linearGradient id="shine" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
 <clipPath id="rib"><rect x="24" y="24" width="912" height="84" rx="14"/></clipPath>
</defs>
<style>
 text{font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif}
 .bg{fill:#0F1E3D}
 .rt{font-weight:800;font-size:24px;fill:#1B1405}.rs{font-weight:600;font-size:14px;fill:#3D2E07}
 .sw{animation:sweep 3.6s ease-in-out 1s infinite}
 @keyframes sweep{0%{transform:translateX(-260px)}60%,100%{transform:translateX(1200px)}}
 .star{transform-origin:center;transform-box:fill-box;animation:spin 6s ease-in-out infinite}
 @keyframes spin{0%,80%,100%{transform:rotate(0) scale(1)}88%{transform:rotate(36deg) scale(1.18)}}
 .card{fill:#16294F;stroke:#26406F}
 .v{font-weight:800;font-size:34px;fill:#FBF7EC}.l{font-size:13px;fill:#9FB3D1}
 .bar{fill:#14A39A;transform-origin:left;transform-box:fill-box;animation:grow 1s cubic-bezier(.2,.8,.2,1) both}
 .in{animation:up .8s cubic-bezier(.2,.8,.2,1) both}
 @keyframes up{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
 @keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
 @media (prefers-reduced-motion:reduce){*{animation:none!important}.sw{display:none}}
</style>""")
    a(f'<rect class="bg" width="{W}" height="{H}" rx="18"/>')
    a('<g clip-path="url(#rib)"><rect x="24" y="24" width="912" height="84" fill="url(#gold)"/>'
      '<rect class="sw" x="0" y="24" width="220" height="84" fill="url(#shine)"/></g>')
    star = " ".join(
        f"{66 + (22 if i % 2 == 0 else 9) * __import__('math').sin(i * 3.14159 / 5):.1f},"
        f"{66 - (22 if i % 2 == 0 else 9) * __import__('math').cos(i * 3.14159 / 5):.1f}" for i in range(10))
    a(f'<circle cx="66" cy="66" r="30" fill="#1B1405" opacity=".14"/><polygon class="star" points="{star}" fill="#FFF6D6" stroke="#1B1405" stroke-width="2"/>')
    a('<text class="rt" x="112" y="62">Winner · Best Project built with ElevenLabs</text>')
    a('<text class="rs" x="112" y="86">START Hack League Zürich 2026 · 3 months of ElevenLabs Scale for each team member</text>')
    cw, ch, gx, gy, gap = 216, 102, 24, 128, 16
    for i, (value, label) in enumerate(cards):
        x = gx + (i % 4) * (cw + gap)
        y = gy + (i // 4) * (ch + gap)
        d = 0.35 + i * 0.12
        a(f'<g class="in" style="animation-delay:{d:.2f}s">')
        a(f'<rect class="card" x="{x}" y="{y}" width="{cw}" height="{ch}" rx="12"/>')
        a(f'<text class="v" x="{x+20}" y="{y+50}">{value}</text>')
        a(f'<text class="l" x="{x+20}" y="{y+76}">{label}</text>')
        a(f'<rect class="bar" style="animation-delay:{d+.3:.2f}s" x="{x+20}" y="{y+86}" width="40" height="3" rx="1.5"/>')
        a("</g>")
    a("</svg>")
    GLANCE.write_text("\n".join(o) + "\n")
    print(f"wrote {GLANCE.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
