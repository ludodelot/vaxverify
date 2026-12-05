import json, sys
import numpy as np
import librosa

path = sys.argv[1]
y, sr = librosa.load(path, sr=22050, mono=True)
dur = len(y) / sr
tempo, beats = librosa.beat.beat_track(y=y, sr=sr, units="time")
tempo = float(np.atleast_1d(tempo)[0])
onset_env = librosa.onset.onset_strength(y=y, sr=sr)

# Loudness curve per second
hop = 512
rms = librosa.feature.rms(y=y, hop_length=hop)[0]
t = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=hop)
per_sec = [float(np.mean(rms[(t >= s) & (t < s + 1)])) for s in range(int(dur) + 1)]
mx = max(per_sec)
per_sec = [round(v / mx, 2) for v in per_sec]

# Section boundaries from chroma + mfcc agglomerative segmentation
chroma = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=hop)
mfcc = librosa.feature.mfcc(y=y, sr=sr, hop_length=hop, n_mfcc=13)
feat = np.vstack([librosa.util.normalize(chroma, axis=1), librosa.util.normalize(mfcc, axis=1)])
bounds = librosa.segment.agglomerative(feat, 10)
btimes = [round(float(x), 2) for x in librosa.frames_to_time(bounds, sr=sr, hop_length=hop)]

# Downbeats estimate: every 4th beat starting at strongest phase
beats = np.array(beats)
bf = librosa.time_to_frames(beats, sr=sr, hop_length=hop)
strength = onset_env[np.clip(bf, 0, len(onset_env) - 1)]
phase = int(np.argmax([strength[p::4].mean() for p in range(4)]))
downbeats = beats[phase::4]

out = {
    "duration": round(dur, 2),
    "tempo": round(tempo, 1),
    "first_beat": round(float(beats[0]), 2),
    "n_beats": len(beats),
    "downbeats": [round(float(x), 2) for x in downbeats],
    "sections": btimes,
    "loudness_per_sec": per_sec,
}
json.dump(out, open(sys.argv[2], "w"), indent=1)
print("dur", out["duration"], "tempo", out["tempo"], "first beat", out["first_beat"], "beats", out["n_beats"])
print("sections", btimes)
print("loudness by 5s:", [round(float(np.mean(per_sec[i:i+5])), 2) for i in range(0, len(per_sec), 5)])
