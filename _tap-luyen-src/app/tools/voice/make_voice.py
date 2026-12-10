"""Make the Vietnamese coaching clips with VieNeu-TTS and write src/audio/ (MP3 files + voice.json).

    node tools/voice/phrases.mjs > /tmp/phrases.json
    python3 tools/voice/make_voice.py /tmp/phrases.json src/audio --voice "Mai Anh" --takes 6

Needs: pip install vieneu pyloudnorm faster-whisper, and ffmpeg with libmp3lame.
The first run downloads the VieNeu-TTS v3 Turbo model (about 600 MB) and, when --takes is above 1,
Whisper large-v3-turbo (about 1.6 GB) from huggingface.co.

VieNeu samples its speech, so a take can now and then slur or drop a word. With --takes above 1, Whisper
listens to every clip: clips are checked together in batches, a batch that does not read back exactly is
split in halves and checked again, and a clip that still reads back wrong is made again (up to --takes
times, each with its own fixed seed); the take Whisper understands best is kept. Names with English words
(Plank, Squat) seldom read back exactly, so they are checked one by one and usually get every take.
Each kept clip is trimmed, brought to -14 LUFS with its peaks limited to -1 dBFS, and saved as 64 kbps
mono MP3, which every phone browser can decode. A file name carries a hash of its MP3, so a clip that
changes gets a new name.
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import tempfile
import unicodedata
import zlib

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy.ndimage import minimum_filter1d, uniform_filter1d

TARGET_LUFS = -14.0
PEAK_DB = -1.0


def trim(x, sr, thresh_db=-45.0, lead=0.04, tail=0.15):
    # The tail keeps a short pause after the words, so clips played back to back do not run together.
    on = np.where(np.abs(x) > 10 ** (thresh_db / 20))[0]
    if not len(on):
        return x
    a, b = max(0, on[0] - int(lead * sr)), on[-1] + int(tail * sr)
    return np.concatenate([x[a:b], np.zeros(max(0, b - len(x)))])


def limit_peaks(x, sr, limit, look=0.003, release=0.05):
    """A look-ahead peak limiter: the gain dips just before each peak and comes back over about 50 ms."""
    need = np.minimum(1.0, limit / np.maximum(np.abs(x), 1e-9))
    if need.min() >= 1.0:
        return x
    n = max(1, int(look * sr))
    gain = uniform_filter1d(minimum_filter1d(need, 2 * n + 1), n)
    out, cur, a = np.empty_like(gain), 1.0, np.exp(-1.0 / (release * sr))
    for i, g in enumerate(gain):
        cur = g if g < cur else a * cur + (1 - a) * g
        out[i] = cur
    return x * out


def normalise(x, sr):
    """Bring a clip to -14 LUFS. Speech peaks above -1 dBFS are held down by the limiter, not by turning the
    whole clip down, so every clip ends up equally loud. A clip shorter than the 400 ms loudness window is
    measured by repeating it, which keeps its loudness."""
    meter = pyln.Meter(sr)
    limit = 10 ** (PEAK_DB / 20)
    for _ in range(5):
        loud = meter.integrated_loudness(np.tile(x, int(np.ceil(3 * sr / max(1, len(x))))))
        if not np.isfinite(loud) or abs(loud - TARGET_LUFS) < 0.1:
            break
        x = limit_peaks(x * 10 ** ((TARGET_LUFS - loud) / 20), sr, limit)
    return limit_peaks(x, sr, limit)


# ---- reading the clips back with Whisper -------------------------------------------------------

DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín']


def words(n):
    """Vietnamese number words, as in phrases.mjs (Whisper writes numbers as digits)."""
    if n < 10:
        return DIGITS[n]
    if n < 100:
        t, u = divmod(n, 10)
        head = 'mười' if t == 1 else DIGITS[t] + ' mươi'
        if not u:
            return head
        tail = 'mốt' if (u == 1 and t > 1) else 'lăm' if u == 5 else 'tư' if (u == 4 and t > 1) else DIGITS[u]
        return head + ' ' + tail
    h, r = divmod(n, 100)
    if not r:
        return DIGITS[h] + ' trăm'
    return DIGITS[h] + ' trăm ' + ('linh ' + DIGITS[r] if r < 10 else words(r))


# Initials that sound the same in the Hanoi accent, so Whisper cannot tell them apart: tr/ch, d/gi/r, s/x.
SAME_SOUND = [(re.compile(r'\btr'), 'ch'), (re.compile(r'\b(gi|r)'), 'd'), (re.compile(r'\bs'), 'x')]


def plain(s):
    s = unicodedata.normalize('NFC', s).lower()
    s = re.sub(r'\d+', lambda m: ' ' + words(int(m.group())) + ' ', s)
    s = ' '.join(re.sub(r'[^\w\s]', ' ', s).split())
    for pattern, initial in SAME_SOUND:
        s = pattern.sub(initial, s)
    return s


TONES = dict.fromkeys(map(ord, '\u0300\u0301\u0303\u0309\u0323'))
SYLLABLE = re.compile(r'^(ngh|ng|nh|ch|gh|gi|kh|ph|qu|th|tr|[bcdđghklmnprstvx])?[aăâeêioôơuưy]+(ch|ng|nh|[cmnptiouy])?$')


def foreign(text):
    """True when the text has a word that is not a Vietnamese syllable, such as Plank or Squat."""
    bare = unicodedata.normalize('NFC', unicodedata.normalize('NFD', plain(text)).translate(TONES))
    return any(not SYLLABLE.match(w) for w in bare.split())


def distance(a, b):
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def error(text, heard):
    """Character error rate of what Whisper heard against the text (0 = read back exactly)."""
    ref = plain(text)
    return distance(ref, plain(heard)) / max(1, len(ref))


class Listener:
    GAP = 1.2       # seconds of silence between clips checked together
    WINDOW = 26.0   # Whisper hears 30 s at a time

    def __init__(self):
        from faster_whisper import WhisperModel
        self.model = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8')

    @staticmethod
    def to16k(x, sr):
        import soxr
        return soxr.resample(x.astype(np.float32), sr, 16000)

    def hear(self, audio16):
        pad = np.zeros(8000, np.float32)
        segs, _ = self.model.transcribe(np.concatenate([pad, audio16, pad]), language='vi', beam_size=5,
                                        condition_on_previous_text=False, without_timestamps=True, vad_filter=False)
        return ' '.join(s.text.strip() for s in segs)

    def batches(self, clips):
        """Group clip indexes so that each group fits one Whisper window."""
        group, length = [], 0.0
        for i, c in enumerate(clips):
            d = len(c) / 16000 + self.GAP
            if group and length + d > self.WINDOW:
                yield group
                group, length = [], 0.0
            group.append(i)
            length += d
        if group:
            yield group

    def joined(self, clips):
        gap = np.zeros(int(self.GAP * 16000), np.float32)
        return np.concatenate([part for c in clips for part in (c, gap)])


# ---- main ---------------------------------------------------------------------------------------

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('phrases')
    ap.add_argument('out_dir')
    ap.add_argument('--voice', required=True, help='a VieNeu v3 Turbo preset voice')
    ap.add_argument('--takes', type=int, default=6, help='most takes per clip; 1 = no Whisper check')
    ap.add_argument('--report', help='write what Whisper heard for every clip to this JSON file')
    args = ap.parse_args()

    from vieneu import Vieneu
    phrases = json.load(open(args.phrases, encoding='utf-8'))
    tts = Vieneu()
    sr = tts.sample_rate

    def take(key, text, k):
        np.random.seed(zlib.crc32(f'{args.voice}|{text}|{k}'.encode()))
        x = np.asarray(tts.infer(text, voice=args.voice), dtype=np.float64)
        return normalise(trim(x, sr), sr)

    keys = list(phrases)
    clips = {key: take(key, phrases[key], 1) for key in keys}
    print(f'{len(keys)} clips read once, voice {args.voice}', flush=True)
    chosen = {key: 1 for key in keys}
    heard = {key: None for key in keys}
    if args.takes > 1:
        ear = Listener()
        small = {key: ear.to16k(clips[key], sr) for key in keys}
        first = {}                      # key -> (what Whisper heard, error) for the first take

        def check(names):
            got = ear.hear(ear.joined([small[k] for k in names]))
            err = error(' '.join(phrases[k] for k in names), got)
            if len(names) == 1:
                first[names[0]] = (got, err)
            elif err == 0:
                first.update({k: (phrases[k], 0.0) for k in names})
            else:
                half = len(names) // 2
                check(names[:half])
                check(names[half:])

        plain_keys = [k for k in keys if not foreign(phrases[k])]
        for group in ear.batches([small[k] for k in plain_keys]):
            check([plain_keys[i] for i in group])
            print(f'checked {group[-1] + 1} of {len(plain_keys)} clips in batches', flush=True)
        for key in keys:
            if key not in first:
                check([key])
        for key in keys:
            got, err = first[key]
            best = (err, 1, clips[key], got)
            for k in range(2, args.takes + 1):
                if best[0] == 0:
                    break
                x = take(key, phrases[key], k)
                got = ear.hear(ear.to16k(x, sr))
                if error(phrases[key], got) < best[0]:
                    best = (error(phrases[key], got), k, x, got)
            clips[key], chosen[key], heard[key] = best[2], best[1], (best[3], best[0])
            if best[0] > 0 or best[1] > 1:
                print(f'{key}: take {best[1]}, heard {best[3]!r} (error {best[0]:.2f})', flush=True)

    os.makedirs(args.out_dir, exist_ok=True)
    manifest = {}
    with tempfile.TemporaryDirectory() as tmp:
        for key in keys:
            clean, mp3 = os.path.join(tmp, 'clean.wav'), os.path.join(tmp, 'clip.mp3')
            sf.write(clean, clips[key], sr, subtype='PCM_16')
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', clean, '-ac', '1', '-codec:a', 'libmp3lame',
                            '-b:a', '64k', mp3], check=True)
            data = open(mp3, 'rb').read()
            name = f'{key}-{hashlib.sha1(data).hexdigest()[:8]}.mp3'
            with open(os.path.join(args.out_dir, name), 'wb') as f:
                f.write(data)
            manifest[key] = name
    # drop clips left from earlier runs
    keep = set(manifest.values()) | {'voice.json'}
    for f in os.listdir(args.out_dir):
        if f not in keep:
            os.remove(os.path.join(args.out_dir, f))
    with open(os.path.join(args.out_dir, 'voice.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=0, sort_keys=True)
    if args.report:
        report = {k: {'text': phrases[k], 'take': chosen[k], 'heard': (heard[k] or ('', None))[0],
                      'error': (heard[k] or ('', None))[1]} for k in keys}
        with open(args.report, 'w', encoding='utf-8') as f:
            json.dump(report, f, ensure_ascii=False, indent=1)
    print(f'{len(manifest)} clips in {args.out_dir}, voice {args.voice}')


if __name__ == '__main__':
    main()
