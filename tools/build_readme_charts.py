"""Build the animated README plates from the git history.

- docs/readme/hero.svg: award, headline numbers and stack
- docs/readme/team.svg: pull requests per person and commits per hour

Colours come from static/vv/emerald-tokens.css. IBM Plex Sans (OFL, in
pitch/deck/assets/brand/) is subset and embedded when fontTools is
installed; without it the plates fall back to system fonts.

    python3 tools/build_readme_charts.py
"""

from __future__ import annotations

import base64
import collections
import datetime as dt
import io
import os
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
README_MEDIA = ROOT / "docs" / "readme"
FONTS = ROOT / "pitch" / "deck" / "assets" / "brand"
TZ = dt.timezone(dt.timedelta(hours=1))  # Zürich, December
EVENT_END = dt.datetime(2026, 12, 6, 23, 59, tzinfo=TZ)  # later README work is not hackathon work

# emerald-tokens.css, converted from OKLCH
DEEP, FOREST, INK, MUTED = "#051813", "#0d2720", "#142620", "#50625b"
PAPER, SURFACE, LINE = "#ebf4ef", "#fafdfb", "#cbd8d0"
MINT, SAGE, GREEN, AMBER = "#b9e4c5", "#82a991", "#00754f", "#a8672a"

PEOPLE = {
    "Ludovic Delot": FOREST,
    "Alberto Sanino": GREEN,
    "Artem Galushkin": AMBER,
    "Harismitha Gogikar": SAGE,
}
STACK = ["Python 3.12 · FastAPI", "Java 21 · Spring Boot", "Ollama · Gemma 4",
         "ChromaDB · BGE-M3", "Vanilla JS"]


def git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout


def pull_requests() -> collections.Counter:
    """PR numbers kept in commit messages, each counted for the author of most commits inside it."""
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
        moment = dt.datetime.fromisoformat(stamp).astimezone(TZ)
        if author in PEOPLE and moment <= EVENT_END:
            rows.append((moment, author))
    return rows


def test_count() -> tuple[int, int]:
    python = ROOT / ".venv" / "bin" / "python"
    run = subprocess.run([str(python if python.exists() else "python3"), "-m", "pytest", "--collect-only", "-q"],
                         cwd=ROOT, capture_output=True, text=True, env={**os.environ, "BOOKLET_MOCK": "1"})
    found = re.search(r"(\d+) tests? collected", run.stdout)
    return (int(found.group(1)) if found else 0), len(list((ROOT / "tests").glob("*.cjs")))


def font_faces(text: str) -> str:
    """@font-face rules with IBM Plex Sans subset to the characters in `text`."""
    try:
        from fontTools import subset
        from fontTools.ttLib import TTFont
    except ImportError:
        return ""
    rules = []
    for weight in (400, 600):
        font = TTFont(FONTS / f"ibm-plex-sans-{weight}.ttf")
        options = subset.Options()
        options.flavor = "woff"
        options.layout_features = ["kern", "liga", "tnum"]
        sub = subset.Subsetter(options)
        sub.populate(text=text + "0123456789")
        sub.subset(font)
        buf = io.BytesIO()
        font.flavor = "woff"
        font.save(buf)
        data = base64.b64encode(buf.getvalue()).decode()
        rules.append(f"@font-face{{font-family:Plex;font-weight:{weight};"
                     f"src:url(data:font/woff;base64,{data}) format('woff')}}")
    return "".join(rules)


def visible_text(svg: str) -> str:
    return "".join(re.findall(r">([^<>]+)<", svg)).upper() + "".join(re.findall(r">([^<>]+)<", svg))


def finish(body: list[str], path: Path) -> None:
    svg = "\n".join(body) + "\n"
    svg = svg.replace("/*FONTS*/", font_faces(visible_text(svg)))
    path.write_text(svg)
    print(f"wrote {path.relative_to(ROOT)} ({len(svg) // 1024} KB)")


BASE_STYLE = """/*FONTS*/
 text{font-family:Plex,'IBM Plex Sans',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-feature-settings:'tnum'}
 .eye{font-weight:600;font-size:11.5px;letter-spacing:.16em}
 .up{animation:up .9s cubic-bezier(.16,1,.3,1) both}
 .draw{transform-origin:left;transform-box:fill-box;animation:draw 1.4s cubic-bezier(.16,1,.3,1) both}
 @keyframes up{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
 @keyframes draw{from{transform:scaleX(0)}to{transform:scaleX(1)}}
 @media (prefers-reduced-motion:reduce){*{animation:none!important}}"""


def build_hero(prs: int, n_commits: int, hours: int) -> None:
    py_tests, js_tests = test_count()
    stats = [
        (f"{hours}", "h", "first to last commit"),
        ("4", "", "people"),
        (str(prs), "", "merged pull requests"),
        (str(n_commits), "", "commits"),
        (str(py_tests + js_tests), "", "tests in CI"),
        ("8", "", "vaccines assessed"),
        ("26", "", "cantons covered"),
        ("4", "", "languages, DE FR IT EN"),
    ]
    W, H = 960, 470
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-labelledby="t d">',
         '<title id="t">Winner, Best Project built with ElevenLabs. Vax Verify in numbers.</title>',
         '<desc id="d">Winner of Best Project built with ElevenLabs at START Hack League Zürich 2026. '
         + "; ".join(f"{v}{u and ' ' + u} {label}" for v, u, label in stats)
         + ". Built with " + ", ".join(STACK) + ".</desc>"]
    o.append(f"""<defs>
 <radialGradient id="glow" cx=".18" cy=".2" r=".9"><stop offset="0" stop-color="{FOREST}"/><stop offset="1" stop-color="{DEEP}"/></radialGradient>
 <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.1" fill="{MINT}" opacity=".07"/></pattern>
</defs>
<style>{BASE_STYLE}
 .eye{{fill:{MINT}}}
 .win{{font-weight:600;font-size:34px;fill:{SURFACE};letter-spacing:-.01em}}
 .sub{{font-size:14.5px;fill:{SAGE}}}
 .n{{font-weight:600;font-size:40px;fill:{SURFACE};letter-spacing:-.02em}}
 .u{{font-weight:400;font-size:20px;fill:{SAGE}}}
 .l{{font-size:13px;fill:{SAGE}}}
 .rule{{stroke:{MINT};stroke-opacity:.22}}
 .st{{font-size:13px;fill:{MINT}}}
 .w{{fill:{MINT};transform-origin:center;transform-box:fill-box;animation:talk 1.6s ease-in-out infinite}}
 @keyframes talk{{0%,100%{{transform:scaleY(.25)}}50%{{transform:scaleY(1)}}}}
</style>""")
    o.append(f'<rect width="{W}" height="{H}" rx="20" fill="url(#glow)"/>')
    o.append(f'<rect width="{W}" height="{H}" rx="20" fill="url(#dots)"/>')
    o.append('<text class="eye up" x="48" y="58">START HACK LEAGUE  /  ZÜRICH 2026  /  GSK CASE</text>')

    # Waveform: the voice ElevenLabs gives the app
    import math
    for i in range(26):
        h = 10 + 46 * abs(math.sin(i * 0.55)) * (0.55 + 0.45 * math.sin(i * 0.23 + 1))
        o.append(f'<rect class="w" style="animation-delay:{-(i * 0.11) % 1.6:.2f}s" x="{48 + i * 7}" '
                 f'y="{122 - h / 2:.1f}" width="3" height="{h:.1f}" rx="1.5"/>')
    o.append('<g class="up" style="animation-delay:.15s">')
    o.append('<text class="eye" x="250" y="98">WINNER</text>')
    o.append('<text class="win" x="248" y="136">Best Project built with ElevenLabs</text>')
    o.append('<text class="sub" x="250" y="162">Three months of the ElevenLabs Scale tier for each of the four team members</text>')
    o.append("</g>")
    o.append(f'<line class="rule draw" style="animation-delay:.35s" x1="48" x2="{W - 48}" y1="198" y2="198"/>')

    cw = (W - 96) / 4
    for i, (value, unit, label) in enumerate(stats):
        x = 48 + (i % 4) * cw
        y = 222 + (i // 4) * 96
        delay = 0.45 + i * 0.09
        o.append(f'<g class="up" style="animation-delay:{delay:.2f}s">')
        if i % 4:
            o.append(f'<line class="rule" x1="{x - 1:.1f}" x2="{x - 1:.1f}" y1="{y + 6}" y2="{y + 76}"/>')
        pad = 22 if i % 4 else 0
        o.append(f'<text x="{x + pad:.1f}" y="{y + 46}"><tspan class="n">{value}</tspan>'
                 + (f'<tspan class="u" dx="4">{unit}</tspan>' if unit else "") + "</text>")
        o.append(f'<text class="l" x="{x + pad:.1f}" y="{y + 70}">{label}</text>')
        o.append("</g>")
    o.append(f'<line class="rule draw" style="animation-delay:1.1s" x1="48" x2="{W - 48}" y1="412" y2="412"/>')
    o.append('<g class="up" style="animation-delay:1.2s">')
    o.append('<text class="eye" x="48" y="443">BUILT WITH</text>')
    sep = f'<tspan fill="{SAGE}">   ·   </tspan>'
    o.append(f'<text class="st" x="160" y="443" xml:space="preserve">' + sep.join(STACK) + "</text>")
    o.append("</g></svg>")
    finish(o, README_MEDIA / "hero.svg")


def build_team(prs: collections.Counter, rows: list[tuple[dt.datetime, str]]) -> None:
    per_person = collections.Counter(a for _, a in rows)
    order = sorted(PEOPLE, key=lambda p: (-per_person[p], -prs[p]))
    start = min(t for t, _ in rows).replace(minute=0, second=0, microsecond=0)
    end = max(t for t, _ in rows)
    hours = int((end - start).total_seconds() // 3600) + 1
    buckets: dict[int, collections.Counter] = collections.defaultdict(collections.Counter)
    for t, a in rows:
        buckets[int((t - start).total_seconds() // 3600)][a] += 1
    peak_hour = max(buckets, key=lambda h: sum(buckets[h].values()))
    peak = sum(buckets[peak_hour].values())

    W, H = 960, 560
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-labelledby="t d">',
         '<title id="t">Who built Vax Verify: commits per person and per hour</title>',
         '<desc id="d">' + "; ".join(f"{p}: {per_person[p]} commits, {prs[p]} pull requests" for p in order)
         + f". Commits per hour from {start:%a %H:00} to {end:%a %H:%M}.</desc>"]
    o.append(f"""<style>{BASE_STYLE}
 .eye{{fill:{GREEN}}}
 .h{{font-weight:600;font-size:26px;fill:{INK};letter-spacing:-.01em}}
 .s{{font-size:13.5px;fill:{MUTED}}}
 .name{{font-weight:600;font-size:15px;fill:{INK}}}
 .num{{font-weight:600;font-size:15px;fill:{INK}}}
 .t{{font-size:12px;fill:{MUTED}}}
 .track{{fill:{LINE};opacity:.55}}
 .grid{{stroke:{LINE}}}
 .night{{fill:{FOREST};opacity:.045}}
 .c{{transform-origin:bottom;transform-box:fill-box;animation:rise .9s cubic-bezier(.16,1,.3,1) both}}
 @keyframes rise{{from{{transform:scaleY(0)}}to{{transform:scaleY(1)}}}}
</style>""")
    o.append(f'<rect width="{W}" height="{H}" rx="20" fill="{PAPER}"/>')
    o.append('<text class="eye up" x="48" y="56">TEAM  /  WHO BUILT WHAT</text>')
    total = sum(prs[p] for p in PEOPLE)
    o.append(f'<text class="h up" style="animation-delay:.08s" x="48" y="92">{len(rows)} commits in one weekend</text>')
    o.append(f'<text class="s up" style="animation-delay:.16s" x="48" y="116">Commits per person, with their merged pull requests, then '
             f'every commit by the hour, {start:%-d}–{end:%-d} December 2026.</text>')

    x0, bw, y0 = 248, 440, 150
    top = max(per_person[p] for p in order)
    for i, p in enumerate(order):
        y = y0 + i * 36
        d = 0.25 + i * 0.1
        o.append(f'<g class="up" style="animation-delay:{d:.2f}s">')
        o.append(f'<circle cx="54" cy="{y + 9}" r="5" fill="{PEOPLE[p]}"/>')
        o.append(f'<text class="name" x="70" y="{y + 14}">{p}</text>')
        o.append(f'<rect class="track" x="{x0}" y="{y + 5}" width="{bw}" height="8" rx="4"/>')
        o.append("</g>")
        o.append(f'<rect class="draw" style="animation-delay:{d + .15:.2f}s" x="{x0}" y="{y + 5}" '
                 f'width="{max(8, bw * per_person[p] / top):.1f}" height="8" rx="4" fill="{PEOPLE[p]}"/>')
        o.append(f'<text class="num up" style="animation-delay:{d:.2f}s" x="{x0 + bw + 22}" y="{y + 14}">{per_person[p]} commits</text>')
        o.append(f'<text class="t up" style="animation-delay:{d:.2f}s" x="{x0 + bw + 122}" y="{y + 14}">{prs[p]} PRs</text>')

    cx, cw, cy, ch = 48, W - 96, 505, 150
    step = cw / hours
    o.append(f'<text class="eye" x="48" y="{cy - ch - 26}">COMMITS PER HOUR</text>')
    for h in range(hours):
        moment = start + dt.timedelta(hours=h)
        if moment.hour < 8:
            o.append(f'<rect class="night" x="{cx + h * step:.1f}" y="{cy - ch - 8}" width="{step:.1f}" height="{ch + 8}"/>')
    for h in range(hours):
        base = cy
        for p in order:
            n = buckets[h][p]
            if not n:
                continue
            hh = ch * n / peak
            o.append(f'<rect class="c" style="animation-delay:{.6 + h * .025:.2f}s" x="{cx + h * step + 1.5:.1f}" '
                     f'y="{base - hh:.1f}" width="{step - 3:.1f}" height="{hh:.1f}" rx="1.5" fill="{PEOPLE[p]}"/>')
            base -= hh
        moment = start + dt.timedelta(hours=h)
        if moment.hour % 6 == 0:
            o.append(f'<text class="t" x="{cx + h * step:.1f}" y="{cy + 22}" text-anchor="middle">{moment:%a %H:00}</text>')
    px = cx + peak_hour * step + step / 2
    o.append(f'<text class="t up" style="animation-delay:1.6s" x="{px + 10:.1f}" y="{cy - ch + 4}">'
             f'peak, {peak} commits at {start + dt.timedelta(hours=peak_hour):%a %H:00}</text>')
    o.append(f'<rect class="night" x="{cx + cw - 118}" y="{cy - ch - 36}" width="12" height="12" rx="2" style="opacity:.12"/>')
    o.append(f'<text class="t" x="{cx + cw}" y="{cy - ch - 26}" text-anchor="end">night, 00–08</text>')
    o.append(f'<line class="grid" x1="{cx}" x2="{cx + cw}" y1="{cy}" y2="{cy}"/>')
    o.append("</svg>")
    finish(o, README_MEDIA / "team.svg")


def main() -> None:
    prs = pull_requests()
    rows = commits()
    first, last = min(t for t, _ in rows), max(t for t, _ in rows)
    build_hero(sum(prs[p] for p in PEOPLE), len(rows), int((last - first).total_seconds() // 3600))
    build_team(prs, rows)


if __name__ == "__main__":
    main()
