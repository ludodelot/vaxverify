"""Voice-over: ElevenLabs TTS per line → placement → ducked mix → SRT + caps.json.

python vo.py gen   <keyfile>       generate missing lines into vo/ (key read from file, never printed)
python vo.py build                 place lines, mix with the song, write vo/mix.wav, ../../pitch_video/*.srt, caps.json

Mix: song normalised later by loudnorm (−14 LUFS on the final mix); music ducked −8 dB under speech
(300 ms attack, 600 ms release); fade out on the last bar.
"""
import base64
import json
import os
import subprocess
import sys
import urllib.request

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
VO = os.path.join(HERE, 'vo')
CFG = json.load(open(os.path.join(HERE, 'vo-lines.json')))
SR = 48000
SONG = os.path.join(HERE, '..', 'audio', 'song.mp3')
OUT_DIR = os.path.join(HERE, '..', '..', 'pitch_video')


def gen(keyfile):
    key = open(keyfile).read().strip()
    os.makedirs(VO, exist_ok=True)
    for ln in CFG['lines']:
        mp3 = os.path.join(VO, f"{ln['id']}.mp3")
        js = os.path.join(VO, f"{ln['id']}.json")
        if os.path.exists(mp3) and os.path.exists(js):
            continue
        body = json.dumps({
            'text': ln['text'],
            'model_id': CFG['model_id'],
            'voice_settings': {'stability': 0.55, 'similarity_boost': 0.8, 'style': 0.15, 'use_speaker_boost': True, 'speed': ln.get('speed', 1.0)},
        }).encode()
        req = urllib.request.Request(
            f"https://api.elevenlabs.io/v1/text-to-speech/{CFG['voice_id']}/with-timestamps?output_format=mp3_44100_192",
            data=body, headers={'xi-api-key': key, 'Content-Type': 'application/json'}, method='POST')
        with urllib.request.urlopen(req, timeout=120) as r:
            res = json.loads(r.read())
        open(mp3, 'wb').write(base64.b64decode(res['audio_base64']))
        json.dump(res.get('alignment') or res.get('normalized_alignment'), open(js, 'w'))
        print('generated', ln['id'], flush=True)


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()


def chunks(text, al, t0):
    """Split a line into subtitle events (≤ 2 × 42 chars), timed from the character alignment."""
    chars, st, en = al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']
    s = ''.join(chars)
    # sentence/clause boundaries
    parts, cur, idx0 = [], '', 0
    words = []
    i = 0
    while i < len(s):
        j = i
        while j < len(s) and s[j] != ' ':
            j += 1
        words.append((i, j))
        i = j + 1
    ev, start_i = [], 0
    line = ''
    for wi, (a, b) in enumerate(words):
        w = s[a:b]
        cand = (line + ' ' + w).strip()
        brk = len(cand) > 80 or (len(line) > 30 and line.endswith(('.', '?', ':')))
        if brk and line:
            ev.append((start_i, words[wi - 1][1]))
            start_i, line = a, w
        else:
            line = cand
    ev.append((start_i, len(s)))
    out = []
    for a, b in ev:
        txt = s[a:b].strip()
        if not txt:
            continue
        out.append([round(t0 + st[a], 3), round(t0 + en[b - 1] + 0.25, 3), txt])
    return out


def build():
    song = load(SONG)
    n = len(song)
    voice = np.zeros_like(song)
    caps, mask = [], np.zeros(n, dtype=np.float32)
    last_end = 0
    for ln in CFG['lines']:
        a = load(os.path.join(VO, f"{ln['id']}.mp3"))
        al = json.load(open(os.path.join(VO, f"{ln['id']}.json")))
        t0 = ln['start']
        if t0 < last_end + 0.15:
            print(f"WARN {ln['id']} starts {t0:.2f}s but previous line ends {last_end:.2f}s", flush=True)
        i0 = int(t0 * SR)
        i1 = min(n, i0 + len(a))
        voice[i0:i1] += a[:i1 - i0]
        mask[i0:i1] = 1
        last_end = t0 + len(a) / SR
        caps += chunks(ln['text'], al, t0)
        print(f"{ln['id']} {t0:7.2f} → {last_end:7.2f}  ({len(a)/SR:.2f}s)", flush=True)
    # duck envelope: −8 dB, 300 ms attack, 600 ms release (one-pole smoothing on the speech mask)
    g_low = 10 ** (-8 / 20)
    target = np.where(mask > 0, g_low, 1.0).astype(np.float32)
    env = np.empty_like(target)
    att, rel = np.exp(-1 / ((0.3 / 2.2) * SR)), np.exp(-1 / ((0.6 / 2.2) * SR))
    e = 1.0
    for k in range(n):
        tg = target[k]
        c = att if tg < e else rel
        e = tg + (e - tg) * c
        env[k] = e
    # fade out over the last bar after the final hit (song ends ≈160.3 s)
    fade_a, fade_b = int(159.9 * SR), int(161.2 * SR)
    fade = np.ones(n, dtype=np.float32)
    fade[fade_a:fade_b] = np.linspace(1, 0, fade_b - fade_a)
    fade[fade_b:] = 0
    music = song * (env * fade)[:, None]
    mix = music * 0.9 + voice * 1.0
    peak = np.abs(mix).max()
    if peak > 0.98:
        mix *= 0.98 / peak
    os.makedirs(VO, exist_ok=True)
    wav = os.path.join(VO, 'mix.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', wav], input=mix.astype(np.float32).tobytes(), check=True)
    # captions for the film engine and the SRT
    json.dump(caps, open(os.path.join(HERE, 'caps.json'), 'w'), ensure_ascii=False, indent=0)
    os.makedirs(OUT_DIR, exist_ok=True)
    def ts(x):
        h, r = divmod(x, 3600); m, s = divmod(r, 60)
        return f"{int(h):02d}:{int(m):02d}:{int(s):02d},{int(round((s - int(s)) * 1000)):03d}"
    with open(os.path.join(OUT_DIR, 'vax-verify-film.srt'), 'w') as f:
        for i, (a, b, t) in enumerate(caps, 1):
            f.write(f"{i}\n{ts(a)} --> {ts(b)}\n{t}\n\n")
    print('mix', wav, 'caps', len(caps), flush=True)


if __name__ == '__main__':
    if sys.argv[1] == 'gen':
        gen(sys.argv[2])
    else:
        build()
