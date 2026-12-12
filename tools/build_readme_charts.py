"""Build the animated README plates from the git history.

- docs/readme/hero.svg: award, headline numbers and stack
- docs/readme/team.svg: commits per person and per hour
- docs/readme/architecture.svg: what runs on the pharmacy laptop
- docs/readme/stress-tests.svg: the reader on badly taken photos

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


def node(o: list[str], x: float, y: float, w: float, h: float, title: str, sub: str, delay: float) -> None:
    o.append(f'<g class="up" style="animation-delay:{delay:.2f}s">')
    o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{SURFACE}"/>')
    o.append(f'<text class="nt" x="{x + 18}" y="{y + h / 2 - 3}">{title}</text>')
    o.append(f'<text class="ns" x="{x + 18}" y="{y + h / 2 + 16}">{sub}</text>')
    o.append("</g>")


def flow(o: list[str], d: str, dur: float, begin: float, dashed: bool = False, color: str = MINT) -> None:
    o.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-opacity=".35" stroke-width="2"'
             + (' stroke-dasharray="5 6"' if dashed else "") + "/>")
    for k in range(2):
        o.append(f'<circle r="4" fill="{color}"><animateMotion dur="{dur}s" begin="{-(begin + k * dur / 2):.2f}s" '
                 f'repeatCount="indefinite" path="{d}"/></circle>')


def build_architecture() -> None:
    W, H = 960, 470
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-labelledby="t d">',
         '<title id="t">Vax Verify architecture: everything runs on the pharmacy laptop</title>',
         '<desc id="d">The workspace and kiosk call a FastAPI service. It sends booklet photos to a Java Spring Boot '
         'reader that asks a local Gemma 4 vision model in Ollama, evaluates coded rules in the decision engine, and '
         'searches the official sources with ChromaDB and BGE-M3. All of it stays inside the laptop. Only fixed, '
         'approved phrases may go to the optional ElevenLabs voice.</desc>']
    o.append(f"""<defs>
 <radialGradient id="glow" cx=".2" cy=".15" r=".95"><stop offset="0" stop-color="{FOREST}"/><stop offset="1" stop-color="{DEEP}"/></radialGradient>
 <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.1" fill="{MINT}" opacity=".07"/></pattern>
</defs>
<style>{BASE_STYLE}
 .eye{{fill:{MINT}}}
 .nt{{font-weight:600;font-size:15px;fill:{INK}}}
 .ns{{font-size:12px;fill:{MUTED}}}
 .edge{{font-size:11.5px;fill:{SAGE}}}
 .wall{{fill:none;stroke:{MINT};stroke-opacity:.45;stroke-width:1.5;stroke-dasharray:8 7;animation:march 2s linear infinite}}
 @keyframes march{{to{{stroke-dashoffset:-30}}}}
</style>""")
    o.append(f'<rect width="{W}" height="{H}" rx="20" fill="url(#glow)"/><rect width="{W}" height="{H}" rx="20" fill="url(#dots)"/>')
    o.append('<text class="eye up" x="48" y="52">ARCHITECTURE  /  ONE LAPTOP, NOTHING LEAVES</text>')
    o.append(f'<rect class="wall" x="32" y="74" width="{W - 64}" height="304" rx="16"/>')
    o.append(f'<text class="edge" x="{W - 48}" y="96" text-anchor="end">pharmacy laptop</text>')
    # flows first so nodes sit on top
    flow(o, "M 222 226 L 300 226", 1.4, 0.0)
    flow(o, "M 470 206 C 505 206 505 140 540 140", 1.6, 0.2)
    flow(o, "M 470 226 L 540 226", 1.4, 0.4)
    flow(o, "M 470 246 C 505 246 505 312 540 312", 1.6, 0.6)
    flow(o, "M 724 140 C 752 140 752 210 776 210", 1.6, 0.3)
    flow(o, "M 724 312 C 752 312 752 246 776 246", 1.6, 0.7)
    flow(o, "M 385 262 L 385 420", 2.4, 0.5, dashed=True, color=AMBER)
    node(o, 64, 190, 158, 72, "Workspace, kiosk", "static/vv · vanilla JS", 0.1)
    node(o, 300, 190, 170, 72, "FastAPI", "app/main.py · Python", 0.2)
    node(o, 540, 104, 184, 72, "Booklet reader", "Java 21 · Spring Boot", 0.3)
    node(o, 540, 190, 184, 72, "Decision engine", "65 rule IDs · 4 layers", 0.4)
    node(o, 540, 276, 184, 72, "Source search", "ChromaDB · BGE-M3", 0.5)
    node(o, 776, 182, 136, 92, "Ollama", "Gemma 4 vision", 0.6)
    o.append(f'<text class="edge" x="554" y="98">photo → rows</text>')
    o.append(f'<text class="edge" x="554" y="372">numbered passages</text>')
    o.append('<g class="up" style="animation-delay:.8s">')
    o.append(f'<rect x="300" y="400" width="170" height="48" rx="12" fill="none" stroke="{AMBER}" stroke-width="1.5"/>')
    o.append(f'<text class="nt" x="318" y="429" style="fill:{SURFACE}">ElevenLabs voice</text>')
    o.append(f'<text class="edge" x="398" y="398" text-anchor="start" style="fill:{AMBER}"> fixed, approved phrases only · optional</text>')
    o.append("</g></svg>")
    finish(o, README_MEDIA / "architecture.svg")


# From the stress tests in the README: one booklet with 15 hand-checked rows, gemma4:26b-a4b, 6 Dec 2026.
STRESS = [
    ("Original photo, 3 runs", 15, 14, "ok", "no silent errors"),
    ("Dark, very bright, low contrast", 14, 13, "ok", "no silent errors"),
    ("Rotated 180°", 14, 9, "ok", "no silent errors"),
    ("Tilted 7° and 15°", 14, 9, "warn", "empty rows, now filtered"),
    ("Rotated 90°", 15, 6, "flag", "misreads flagged for staff"),
    ("Blur, radius 2", 13, 3, "flag", "misreads flagged for staff"),
    ("Heavy blur, shrunk to 1000 px", None, None, "stop", "clear error, nothing invented"),
    ("Cover, black frame, blank page", 0, 0, "stop", "0 rows, nothing invented"),
]


def build_stress() -> None:
    W = 960
    row = 40
    H = 170 + row * len(STRESS) + 40
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-labelledby="t d">',
         '<title id="t">Stress tests: the booklet reader on badly taken photos</title>',
         '<desc id="d">' + "; ".join(
             f"{name}: " + (f"{d} of 15 dates, {v} of 15 vaccines" if d is not None else "no reading")
             + f", {note}" for name, d, v, _, note in STRESS) + ".</desc>"]
    chip = {"ok": (GREEN, "#d9efe0"), "warn": (AMBER, "#f5e6d3"), "flag": (AMBER, "#f5e6d3"), "stop": (INK, LINE)}
    o.append(f"""<style>{BASE_STYLE}
 .eye{{fill:{GREEN}}}
 .h{{font-weight:600;font-size:26px;fill:{INK};letter-spacing:-.01em}}
 .s{{font-size:13.5px;fill:{MUTED}}}
 .name{{font-size:14px;fill:{INK}}}
 .num{{font-weight:600;font-size:13px;fill:{INK}}}
 .t{{font-size:12px;fill:{MUTED}}}
 .chip{{font-weight:600;font-size:11.5px}}
 .track{{fill:{LINE};opacity:.55}}
</style>""")
    o.append(f'<rect width="{W}" height="{H}" rx="20" fill="{PAPER}"/>')
    o.append('<text class="eye up" x="48" y="56">STRESS TESTS  /  ONE BOOKLET, PHOTOGRAPHED BADLY ON PURPOSE</text>')
    o.append('<text class="h up" style="animation-delay:.08s" x="48" y="92">When it cannot read, it says so</text>')
    o.append('<text class="s up" style="animation-delay:.16s" x="48" y="116">Rows read correctly out of 15. '
             'A silent error is a wrong row that looks sure and carries no flag. gemma4:26b-a4b, 6 December 2026.</text>')
    bx, bw = 330, 250
    o.append(f'<circle cx="{bx + 4}" cy="146" r="4" fill="{FOREST}"/><text class="t" x="{bx + 14}" y="150">dates</text>')
    o.append(f'<circle cx="{bx + 70}" cy="146" r="4" fill="{SAGE}"/><text class="t" x="{bx + 80}" y="150">vaccines</text>')
    for i, (name, dates, vacc, kind, note) in enumerate(STRESS):
        y = 170 + i * row
        dl = 0.3 + i * 0.1
        o.append(f'<g class="up" style="animation-delay:{dl:.2f}s">')
        o.append(f'<text class="name" x="48" y="{y + 16}">{name}</text>')
        if dates is None:
            o.append(f'<text class="t" x="{bx}" y="{y + 16}">no reading</text>')
        else:
            for j, (val, col) in enumerate(((dates, FOREST), (vacc, SAGE))):
                yy = y + 4 + j * 11
                o.append(f'<rect class="track" x="{bx}" y="{yy}" width="{bw}" height="7" rx="3.5"/>')
                if val:
                    o.append(f'<rect class="draw" style="animation-delay:{dl + .15:.2f}s" x="{bx}" y="{yy}" '
                             f'width="{bw * val / 15:.1f}" height="7" rx="3.5" fill="{col}"/>')
            o.append(f'<text class="num" x="{bx + bw + 14}" y="{y + 17}">{dates} · {vacc}</text>')
        fg, bg = chip[kind]
        cw = len(note) * 6.6 + 24
        o.append(f'<rect x="{W - 48 - cw:.1f}" y="{y}" width="{cw:.1f}" height="24" rx="12" fill="{bg}"/>')
        o.append(f'<text class="chip" x="{W - 48 - cw / 2:.1f}" y="{y + 16}" text-anchor="middle" fill="{fg}">{note}</text>')
        o.append("</g>")
    o.append("</svg>")
    finish(o, README_MEDIA / "stress-tests.svg")


def main() -> None:
    prs = pull_requests()
    rows = commits()
    first, last = min(t for t, _ in rows), max(t for t, _ in rows)
    build_hero(sum(prs[p] for p in PEOPLE), len(rows), int((last - first).total_seconds() // 3600))
    build_team(prs, rows)
    build_architecture()
    build_stress()


if __name__ == "__main__":
    main()
