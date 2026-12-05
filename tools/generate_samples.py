"""Generate FICTIONAL booklet photos + their ground truth (samples/*.expected.json).

The ground truth doubles as the pre-recorded answer for demo mode and as the
answer key for tools/eval_booklets.py. All people, doctors and batch numbers are invented.
Run: python tools/generate_samples.py
"""
import json
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(__file__).resolve().parent.parent / "samples"
FONTS = "/usr/share/fonts/truetype"
HAND = [f"{FONTS}/freefont/FreeSansOblique.ttf", f"{FONTS}/freefont/FreeSerifItalic.ttf", f"{FONTS}/liberation/LiberationSerif-Italic.ttf", f"{FONTS}/freefont/FreeSansBoldOblique.ttf"]
PRINT = f"{FONTS}/dejavu/DejaVuSans.ttf"
PRINT_B = f"{FONTS}/dejavu/DejaVuSans-Bold.ttf"


def font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        raise SystemExit(f"font missing: {path}")


def handwrite(img, xy, text, size=34, messy=1.0, ink=(25, 35, 110), seed=0):
    """Fake handwriting: each glyph rotated/shifted/scaled a little."""
    rnd = random.Random(seed)
    x, y = xy
    path = rnd.choice(HAND)
    for ch in text:
        s = int(size * rnd.uniform(1 - 0.12 * messy, 1 + 0.12 * messy))
        f = font(path, s)
        w = max(int(f.getlength(ch)) + 8, 8)
        g = Image.new("RGBA", (w + 16, s + 24), (0, 0, 0, 0))
        ImageDraw.Draw(g).text((8, 4), ch, font=f, fill=ink + (rnd.randint(200, 255),))
        g = g.rotate(rnd.uniform(-9, 9) * messy, resample=Image.BICUBIC, expand=False)
        img.alpha_composite(g, (int(x), int(y + rnd.uniform(-4, 4) * messy)))
        x += w * rnd.uniform(0.80, 0.95)
    return x


def sticker(img, xy, name, batch, seed=0, angle=None):
    rnd = random.Random(seed)
    w, h = 300, 78
    s = Image.new("RGBA", (w, h), (252, 252, 248, 255))
    d = ImageDraw.Draw(s)
    d.rectangle([0, 0, w - 1, h - 1], outline=(170, 170, 170, 255))
    d.text((10, 8), name, font=font(PRINT_B, 24), fill=(20, 20, 20, 255))
    d.text((10, 44), f"Lot/Ch.-B.: {batch}", font=font(PRINT, 17), fill=(60, 60, 60, 255))
    s = s.rotate(angle if angle is not None else rnd.uniform(-4, 4), expand=True, resample=Image.BICUBIC)
    img.alpha_composite(s, xy)


def stamp(img, center, text, color=(40, 70, 170), seed=0):
    rnd = random.Random(seed)
    r = 52
    s = Image.new("RGBA", (2 * r + 10, 2 * r + 10), (0, 0, 0, 0))
    d = ImageDraw.Draw(s)
    a = rnd.randint(110, 170)
    d.ellipse([5, 5, 2 * r + 5, 2 * r + 5], outline=color + (a,), width=4)
    d.ellipse([17, 17, 2 * r - 7, 2 * r - 7], outline=color + (a,), width=2)
    f = font(PRINT_B, 13)
    for i, line in enumerate(text.split("\n")):
        d.text((r + 5, r - 10 + 16 * i), line, font=f, fill=color + (a,), anchor="mm")
    s = s.rotate(rnd.uniform(-25, 25), resample=Image.BICUBIC)
    img.alpha_composite(s, (center[0] - r, center[1] - r))


def page(title, cols, rows, lang_hdr, seed):
    W, H = 1500, 140 + 120 * rows + 120
    img = Image.new("RGBA", (W, H), (246, 241, 226, 255))
    d = ImageDraw.Draw(img)
    d.text((50, 30), title, font=font(PRINT_B, 34), fill=(60, 60, 60, 255))
    d.text((50, 78), lang_hdr, font=font(PRINT, 18), fill=(110, 110, 110, 255))
    xs = [50, 330, 900, 1350]
    y0 = 120
    d.line([(50, y0), (1350, y0)], fill=(150, 150, 150, 255), width=2)
    for i, c in enumerate(cols):
        d.text((xs[i] + 8, y0 + 8), c, font=font(PRINT, 19), fill=(90, 90, 90, 255))
    y = y0 + 40
    for _ in range(rows + 1):
        d.line([(50, y), (1350, y)], fill=(175, 175, 175, 255), width=1)
        y += 120
    for x in xs:
        d.line([(x, y0), (x, y - 120)], fill=(175, 175, 175, 255), width=1)
    return img, xs, y0 + 40


def photo_effects(img, seed, angle=1.5, blur=0.6, noise=10):
    rnd = random.Random(seed)
    img = img.convert("RGB")
    # uneven lighting
    W, H = img.size
    grad = Image.new("L", (W, H))
    gd = ImageDraw.Draw(grad)
    ph = rnd.uniform(-.5, .5)
    for x in range(0, W, 4):
        v = int(255 - 45 * (0.5 + 0.5 * math.sin(x / W * math.pi + ph)))
        gd.rectangle([x, 0, x + 4, H], fill=v)
    img = Image.composite(img, Image.new("RGB", (W, H), (170, 165, 150)), grad)
    img = img.rotate(angle, expand=True, fillcolor=(70, 70, 72), resample=Image.BICUBIC)
    img = img.filter(ImageFilter.GaussianBlur(blur))
    px = img.load()
    for _ in range(img.size[0] * img.size[1] // 12):
        x, y = rnd.randrange(img.size[0]), rnd.randrange(img.size[1])
        r, g, b = px[x, y]
        n = rnd.randint(-noise, noise)
        px[x, y] = (max(0, min(255, r + n)), max(0, min(255, g + n)), max(0, min(255, b + n)))
    return img


def build(name, title, cols, hdr, rows, seed, messy=1.0, angle=1.5, blur=0.6, notes=None):
    """rows: dicts with date (as written), sticker (name,batch) or hand (text), stamp, truth."""
    img, xs, y = page(title, cols, len(rows), hdr, seed)
    truth = []
    for i, r in enumerate(rows):
        ry = y + 120 * i
        if r.get("date"):
            handwrite(img, (xs[0] + 14, ry + 34), r["date"], 36, messy * r.get("m", 1), seed=seed + i)
        if r.get("sticker"):
            sticker(img, (xs[1] + 12, ry + 18), *r["sticker"], seed=seed + i)
        if r.get("hand"):
            handwrite(img, (xs[1] + 14, ry + 30), r["hand"], 38, messy * r.get("m", 1), seed=seed + 50 + i)
        if r.get("stamp", True):
            stamp(img, (xs[2] + 120, ry + 60), r.get("stamp_text", "Praxis Dr. Fiktiv\nMusterstadt"), seed=seed + 90 + i)
            handwrite(img, (xs[2] + 210, ry + 40), r.get("sig", "Fk"), 40, 1.6, seed=seed + 70 + i)
        truth.append({"row": i + 1, "section": r.get("section"), **r["truth"]})
    img = photo_effects(img, seed, angle=angle, blur=blur)
    OUT.mkdir(exist_ok=True)
    img.save(OUT / f"{name}.jpg", quality=88)
    (OUT / f"{name}.expected.json").write_text(json.dumps(
        {"entries": truth, "unreadable_notes": notes}, ensure_ascii=False, indent=2), encoding="utf-8")
    print("wrote", name)


def T(v, d, dose=None, batch=None, cv=0.95, cd=0.95):
    return {"vaccine_text": v, "date_text": d, "dose_text": dose, "batch_text": batch,
            "confidence_vaccine": cv, "confidence_date": cd, "confidence_dose": 0.8, "confidence_batch": 0.8 if batch else 0.3}


if __name__ == "__main__":
    # 1) German booklet, fictional person born 1958 (age 68): mixed stickers + handwriting
    build("sample_1_de_senior", "Impfausweis – Hans Muster (fiktiv), geb. 12.04.1958",
          ["Datum", "Impfstoff / Charge", "Stempel / Unterschrift"], "Alle Impfungen · Seite 3", [
        {"date": "02.03.98", "hand": "Td-pur", "truth": T("Td-pur", "02.03.98")},
        {"date": "14.05.2009", "sticker": ("Boostrix", "AC37B142XX"), "truth": T("Boostrix", "14.05.2009", batch="AC37B142XX")},
        {"date": "03.04.15", "sticker": ("FSME-Immun", "VNR8812"), "truth": T("FSME-Immun", "03.04.15", "1", "VNR8812")},
        {"date": "07.05.15", "sticker": ("FSME-Immun", "VNR8812"), "truth": T("FSME-Immun", "07.05.15", "2", "VNR8812")},
        {"date": "12.03.16", "hand": "FSME 3.", "truth": T("FSME", "12.03.16", "3", cv=0.8)},
        {"date": "15.06.19", "sticker": ("Prevenar 13", "FK4491"), "truth": T("Prevenar 13", "15.06.19", batch="FK4491")},
        {"date": "18.10.24", "sticker": ("Comirnaty", "HL7702"), "truth": T("Comirnaty", "18.10.24", batch="HL7702")},
        {"date": "22.10.24", "sticker": ("Influvac Tetra", "Q93021"), "truth": T("Influvac Tetra", "22.10.24", batch="Q93021")},
        {"date": "10.01.25", "sticker": ("Shingrix", "ZX0193AA"), "truth": T("Shingrix", "10.01.25", "1", "ZX0193AA")},
    ], seed=11)

    # 2) French booklet, fictional person born 1992 (age 34): messier handwriting
    build("sample_2_fr_adult", "Carnet de vaccination – Léa Exemple (fictif), née le 08.09.1992",
          ["Date", "Vaccin / Lot", "Timbre / Signature"], "Vaccinations · page 2", [
        {"date": "11.10.2007", "hand": "Revaxis", "m": 1.3, "truth": T("Revaxis", "11.10.2007", cv=0.8, cd=0.85)},
        {"date": "6/2016", "hand": "dT rappel", "m": 1.3, "truth": T("dT rappel", "6/2016", cd=0.7)},
        {"date": "20.04.24", "sticker": ("Encepur", "EN55021"), "truth": T("Encepur", "20.04.24", "1", "EN55021")},
        {"date": "25.05.24", "hand": "Encepur 2", "m": 1.4, "truth": T("Encepur", "25.05.24", "2", cv=0.75, cd=0.8)},
        {"date": "2011", "hand": "Gardasil", "m": 1.2, "truth": T("Gardasil", "2011", cd=0.8)},
    ], seed=22, messy=1.3, angle=-2.2, blur=0.9,
        notes=None)

    # 3) Hard case: page by disease, one illegible row, generic names
    build("sample_3_de_hard", "Erika Probe (fiktiv), geb. 30.11.1949",
          ["Datum", "Impfstoff", "Stempel"], "Impfausweis · Seite 7 · Grippe / Pneumokokken", [
        {"date": "19.10.22", "hand": "Vaxigrip Tetra", "m": 1.5, "section": "Grippe", "truth": T("Vaxigrip Tetra", "19.10.22", cv=0.7, cd=0.8)},
        {"date": "8.11.23", "hand": "Grippe", "m": 1.6, "section": "Grippe", "truth": T("Grippe", "8.11.23", cv=0.7, cd=0.7)},
        {"date": "1?.1?.25", "hand": "~~~", "m": 2.2, "section": "Grippe", "truth": T(None, None, cv=0.1, cd=0.2)},
        {"date": "2017", "hand": "Pneumokokken", "m": 1.4, "section": "Pneumokokken", "truth": T("Pneumokokken", "2017", cv=0.75, cd=0.7)},
    ], seed=33, messy=1.5, angle=3.0, blur=1.1,
        notes="Row 3 illegible (date and product)")
