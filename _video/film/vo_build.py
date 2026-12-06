"""Build the voice-over from ElevenLabs take B (one take of the whole script, 1.2 s breaks between lines).

Cuts the take into the 32 script lines, trims two low-value phrases at natural pauses, tightens long
internal pauses, applies a gentle per-line tempo (≤ 1.10×) only where a line would collide with the next,
places each line on its picture time, ducks the song −8 dB under speech (300 ms attack / 600 ms release),
fades the music out after the last hit, and writes:
  vo/mix.wav · caps.json (subtitles for the film engine) · ../../pitch_video/vax-verify-film.srt
"""
import json
import os
import subprocess

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000
TAKE = os.path.join(HERE, 'vo', 'takeB.mp3')
SONG = os.path.join(HERE, '..', 'audio', 'song.mp3')
OUT_DIR = os.path.join(HERE, '..', '..', 'pitch_video')
CFG = json.load(open(os.path.join(HERE, 'vo-lines.json')))

# line segments in take B (seconds), from silence detection of the 1.2 s breaks
SEG = [(0.00, 0.82), (2.34, 6.60), (8.01, 11.97), (13.52, 21.35), (22.78, 25.37), (26.67, 27.32), (28.68, 32.18),
       (33.66, 41.66), (43.11, 48.00), (49.49, 50.85), (52.31, 57.03), (58.63, 63.94), (65.51, 71.53), (72.95, 76.42),
       (77.94, 80.65), (82.11, 86.83), (88.32, 93.69), (95.12, 99.95), (101.59, 104.98), (106.50, 114.67),
       (116.10, 125.06), (126.44, 128.96), (130.52, 136.87), (138.30, 142.62), (144.12, 151.11), (152.56, 156.37),
       (157.86, 163.10), (164.53, 166.15), (168.36, 172.45), (173.81, 176.64), (178.09, 181.38), (183.03, 184.41)]
# edits (approved direction: cut redundancy rather than cram): id → (new end in take, new text) or None to drop
EDITS = {
    '27': (160.12, 'And the rules, to learn with Dosi.'),
    '28': None,
}
# picture targets that move after the edits
RETARGET = {'12': 53.20, '13': 58.60, '17': 86.40, '18': 93.10, '26': 140.05, '29': 148.05, '30': 153.10, '31': 156.40, '32': 161.90}
# 2026-12-06: ElevenLabs gets heard as part of the product, not only as the narrator.
# id → (file in vo/, text for the caption, exact start or None, 'speaker' EQ). Replacements keep the id; inserts get a new id.
EXTERN = {
    '11': ('n11-kiosk.mp3', 'It starts at the kiosk. In her language.', None, False),
    '11k': ('kiosk-de.mp3', 'Kiosk voice: \u00abW\u00e4hlen Sie die Impfungen, zu denen Sie Fragen haben.\u00bb', 50.05, True),
    '27': ('dosi-en.mp3', 'Dosi: \u201cHi, I\u2019m Dosi. I help you learn the vaccination rules.\u201d', 143.95, True),
}
INSERT_AFTER = {'11': '11k'}
GAP, SMAX, LEAD = 0.28, 1.10, 0.5


def load(path, ss=None, to=None):
    cmd = ['ffmpeg', '-v', 'error']
    if ss is not None:
        cmd += ['-ss', f'{ss:.3f}', '-to', f'{to:.3f}']
    cmd += ['-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()


def tighten(a, keep=0.30, thr_db=-36, min_len=0.32):
    """Shorten internal silences longer than min_len to `keep` seconds (10 ms crossfades)."""
    win = int(0.01 * SR)
    env = np.sqrt(np.convolve((a ** 2).mean(1), np.ones(win) / win, mode='same'))
    quiet = env < 10 ** (thr_db / 20)
    out, i, n = [], 0, len(a)
    k = 0
    while k < n:
        if quiet[k]:
            j = k
            while j < n and quiet[j]:
                j += 1
            if k > 0 and j < n and (j - k) / SR > min_len:
                cut0, cut1 = k + int(keep * SR / 2), j - int(keep * SR / 2)
                out.append(a[i:cut0])
                i = cut1
            k = j
        else:
            k += 1
    out.append(a[i:])
    # crossfade joins
    res = out[0]
    xf = int(0.01 * SR)
    for seg in out[1:]:
        if len(res) > xf and len(seg) > xf:
            ramp = np.linspace(0, 1, xf)[:, None]
            res = np.concatenate([res[:-xf], res[-xf:] * (1 - ramp) + seg[:xf] * ramp, seg[xf:]])
        else:
            res = np.concatenate([res, seg])
    return res


def tempo(a, s):
    if abs(s - 1) < 1e-3:
        return a
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', f'atempo={s:.4f}', '-f', 'f32le', '-'],
                         input=a.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()


def split_caption(text):
    """≤ ~80 chars per event, broken at sentence/clause ends."""
    parts, cur = [], ''
    for tok in text.replace('? ', '?|').replace('. ', '.|').replace(': ', ':|').split('|'):
        cand = (cur + ' ' + tok).strip()
        if len(cand) > 80 and cur:
            parts.append(cur)
            cur = tok
        else:
            cur = cand
    if cur:
        parts.append(cur)
    out = []
    for p in parts:
        while len(p) > 84:
            mid = len(p) // 2
            cut = min((i for i in range(len(p)) if p[i] in ' ' and abs(i - mid) < 30), key=lambda i: (0 if p[i - 1] in ',;' else 1, abs(i - mid)))
            out.append(p[:cut].strip())
            p = p[cut:].strip()
        out.append(p)
    return [q.replace("'", "\u2019") for q in out]


def rms(a):
    v = a.mean(1)
    v = v[np.abs(v) > 0.01]
    return float(np.sqrt((v ** 2).mean())) if len(v) else 1.0


def extern(i, target, ref_audio):
    f, text, exact, speaker = EXTERN[i]
    a = load(os.path.join(HERE, 'vo', f))
    if speaker:   # small in-room loudspeaker: band-limited, a touch quieter than the narrator
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'highpass=f=220,lowpass=f=7500,equalizer=f=2500:t=q:w=1:g=3', '-f', 'f32le', '-'],
                             input=a.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
        a = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
    a = a * (rms(ref_audio) / rms(a)) * (0.85 if speaker else 1.0)
    return {'id': i, 'text': text, 'target': exact if exact is not None else target, 'exact': exact is not None, 'audio': a}


def main():
    lines = []
    for ln, (a, b) in zip(CFG['lines'], SEG):
        e = EDITS.get(ln['id'], 'keep')
        if e is None:
            continue
        text = ln['text']
        if e != 'keep':
            b, text = e
        audio = tighten(load(TAKE, a - 0.03, b + 0.06))
        if ln['id'] in EXTERN:
            lines.append(extern(ln['id'], RETARGET.get(ln['id'], ln['start']), audio))
        else:
            lines.append({'id': ln['id'], 'text': text, 'target': RETARGET.get(ln['id'], ln['start']), 'audio': audio})
        if ln['id'] in INSERT_AFTER:
            lines.append(extern(INSERT_AFTER[ln['id']], None, audio))
    # placement
    prev_end = 0.0
    for i, L in enumerate(lines):
        D = len(L['audio']) / SR
        nxt = lines[i + 1]['target'] - LEAD if i + 1 < len(lines) else 166.4
        st = max(L['target'] - (LEAD if i else 0), prev_end + GAP)
        st = max(st, L['target'] - LEAD) if i else st
        if L.get('exact'):
            st = max(L['target'], prev_end + 0.12)
        room = nxt - GAP - st
        s = 1.0 if (D <= room or L.get('exact')) else min(SMAX, D / max(room, 0.1))
        L['audio'] = tempo(L['audio'], s)
        L['start'], L['tempo'] = st, s
        L['end'] = st + len(L['audio']) / SR
        prev_end = L['end']
        print(f"{L['id']} target {L['target']:7.2f} start {st:7.2f} end {L['end']:7.2f} tempo {s:.3f} late {st - L['target']:+.2f}", flush=True)
    song = load(SONG)
    n = len(song)
    voice = np.zeros_like(song)
    mask = np.zeros(n, dtype=np.float32)
    caps = []
    for L in lines:
        i0 = int(L['start'] * SR)
        i1 = min(n, i0 + len(L['audio']))
        voice[i0:i1] += L['audio'][:i1 - i0]
        mask[i0:i1] = 1
        parts = split_caption(L['text'])
        tot = sum(len(p) for p in parts)
        t = L['start']
        dur = L['end'] - L['start']
        for p in parts:
            d = dur * len(p) / tot
            caps.append([round(t, 3), round(t + d + 0.2, 3), p])
            t += d
    # avoid overlapping caption events
    for k in range(len(caps) - 1):
        caps[k][1] = min(caps[k][1], caps[k + 1][0] - 0.04)
    g_low = 10 ** (-10 / 20)   # duck under speech (voice was −24 LUFS vs song −9.2: rebalanced 2026-12-05)
    target = np.where(mask > 0, g_low, 1.0)
    att, rel = np.exp(-1 / ((0.3 / 2.2) * SR)), np.exp(-1 / ((0.6 / 2.2) * SR))
    env = np.empty(n, dtype=np.float32)
    e = 1.0
    for k in range(n):
        tg = target[k]
        e = tg + (e - tg) * (att if tg < e else rel)
        env[k] = e
    fade = np.ones(n, dtype=np.float32)
    fa, fb = int(159.95 * SR), int(161.3 * SR)
    fade[fa:fb] = np.linspace(1, 0, fb - fa)
    fade[fb:] = 0
    MUSIC, VOICE = 10 ** (-14 / 20), 10 ** (8 / 20)
    mix = song * (env * fade)[:, None] * MUSIC + voice * VOICE
    peak = np.abs(mix).max()
    if peak > 0.97:
        mix *= 0.97 / peak
    wav = os.path.join(HERE, 'vo', 'mix.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', wav], input=mix.astype(np.float32).tobytes(), check=True)
    vwav = os.path.join(HERE, 'vo', 'voice-only.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', vwav], input=voice.astype(np.float32).tobytes(), check=True)
    json.dump(caps, open(os.path.join(HERE, 'caps.json'), 'w'), ensure_ascii=False, indent=0)
    os.makedirs(OUT_DIR, exist_ok=True)

    def ts(x):
        ms = int(round(x * 1000))
        h, ms = divmod(ms, 3600000)
        m, ms = divmod(ms, 60000)
        s, ms = divmod(ms, 1000)
        return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'
    with open(os.path.join(OUT_DIR, 'vax-verify-film.srt'), 'w') as f:
        for i, (a, b, t) in enumerate(caps, 1):
            f.write(f'{i}\n{ts(a)} --> {ts(b)}\n{t}\n\n')
    print('caps', len(caps), 'mix', wav, flush=True)


if __name__ == '__main__':
    main()
