#!/usr/bin/env python3
"""gen-lesson-voice.py —— 用本地 Qwen3-TTS（与小柚同一音色）生成展区问答卡的语音。

    ~/AI/Qwen3-TTS/.venv/bin/python scripts/gen-lesson-voice.py                 # 全部主题
    ... --themes polar                                                          # 只做极地世界
    ... --speaker serena --tempo 1.12 --force

问答文案取自 interiors/walk/lessons.ts：
    ask     = 「<问题> <选项A>，还是 <选项B>？」（让小朋友听清两个选项）
    explain = 正确答案的解释

产物：assets/lesson-voice/<theme>-<hotspot>-ask.mp3 / -explain.mp3（单声道 64 kbps）
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SR = 24000
DEFAULT_MODEL = Path.home() / "AI/Qwen3-TTS/models/CustomVoice"
DEFAULT_INSTRUCT = "像儿童乐园里的卡通导游在给小朋友讲解，声音明亮亲切、带一点笑意，吐字清晰，语速平稳，句末轻微上扬"
RATE = 4.2


def spoken_len(text: str) -> int:
    return len(re.sub(r"[\s，。！？、,.!?…—～~：:；;（）()“”‘’\"'「」]", "", text))


def expected_secs(text: str) -> float:
    marks = len(re.findall(r"[，。！？、；：,.!?;:]", text))
    return spoken_len(text) / RATE + marks * 0.12


def _split_top(body: str) -> list[str]:
    """把数组体按顶层逗号切开（忽略字符串与嵌套数组里的逗号）。"""
    items: list[str] = []
    buf = ""
    depth = 0
    in_str = False
    esc = False
    for c in body:
        if in_str:
            buf += c
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                in_str = False
            continue
        if c == '"':
            in_str = True
            buf += c
            continue
        if c in "[{":
            depth += 1
        elif c in "]}":
            depth -= 1
        if c == "," and depth == 0:
            items.append(buf.strip())
            buf = ""
        else:
            buf += c
    if buf.strip():
        items.append(buf.strip())
    return items


def _quoted(text: str) -> list[str]:
    return [m.replace('\\"', '"') for m in re.findall(r'"((?:[^"\\\\]|\\\\.)*)"', text)]


def parse_lessons() -> dict[str, tuple[str, str, list[str], int, str]]:
    """从 lessons.ts 读出 { "theme/id": (zone, question, answers, correct, why) }"""
    src = (ROOT / "interiors/walk/lessons.ts").read_text(encoding="utf-8")
    out: dict[str, tuple[str, str, list[str], int, str]] = {}
    for m in re.finditer(r'"([a-z_]+)/([a-z_0-9]+)"\s*:\s*\[', src):
        start = m.end() - 1
        depth = 0
        end = start
        for j in range(start, len(src)):
            if src[j] == "[":
                depth += 1
            elif src[j] == "]":
                depth -= 1
                if depth == 0:
                    end = j
                    break
        items = _split_top(src[start + 1 : end])
        if len(items) < 5:
            continue
        answers = _quoted(items[2])
        if len(answers) < 2:
            continue
        try:
            correct = int(re.sub(r"[^0-9]", "", items[3]) or 0)
        except ValueError:
            correct = 0
        out[f"{m.group(1)}/{m.group(2)}"] = (
            (_quoted(items[0]) or [""])[0],
            (_quoted(items[1]) or [""])[0],
            answers,
            correct,
            (_quoted(items[4]) or [""])[0],
        )
    return out


def trim(y: np.ndarray, thresh: float = 0.01, pad: int = 900) -> np.ndarray:
    if y.size == 0:
        return y
    idx = np.where(np.abs(y) > thresh)[0]
    if not idx.size:
        return y
    return y[max(0, idx[0] - pad) : min(len(y), idx[-1] + pad)]


def norm(y: np.ndarray, target_db: float = -17.0) -> np.ndarray:
    rms = float(np.sqrt(np.mean(y * y))) if y.size else 0.0
    if rms < 1e-6:
        return y
    gain = 10 ** (target_db / 20) / rms
    return np.clip(y * gain, -1.0, 1.0).astype(np.float32)


def compress_pauses(y: np.ndarray, keep: float = 0.28) -> np.ndarray:
    """把句中静默压到 keep 秒（Qwen 输出常在逗号处插长静默）。"""
    if y.size < SR // 2:
        return y
    step = 480
    n = len(y) // step
    f = y[: n * step].reshape(n, step)
    db = 20 * np.log10(np.sqrt((f * f).mean(axis=1)) + 1e-9)
    thresh = max(-36.0, float(np.percentile(db, 95)) - 30.0)
    quiet = db < thresh
    keep_n = int(keep * SR)
    pieces: list[np.ndarray] = []
    cursor = 0
    i = 0
    while i < n:
        if not quiet[i]:
            i += 1
            continue
        j = i
        while j < n and quiet[j]:
            j += 1
        s, e = i * step, min(len(y), j * step)
        if j - i >= 2 and s > 0 and j < n - 1 and e - s > keep_n:
            mid = (s + e) // 2
            pieces.append(y[cursor : mid - keep_n // 2])
            pieces.append(y[mid - keep_n // 2 : mid + keep_n // 2])
            cursor = mid + keep_n // 2
        i = j
    pieces.append(y[cursor:])
    return np.concatenate(pieces) if pieces else y


def to_mp3(y: np.ndarray, out: Path, tempo: float = 1.0) -> float:
    out.parent.mkdir(parents=True, exist_ok=True)
    pcm = (y.astype(np.float32) * 32767).astype("<i2").tobytes()
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "1",
         "-i", "pipe:0", "-filter:a", f"atempo={tempo:.3f}", "-codec:a", "libmp3lame", "-b:a", "64k", str(out)],
        input=pcm,
        check=True,
    )
    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(out)],
        capture_output=True, text=True, check=True,
    )
    return round(float(probe.stdout.strip()), 2)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--themes", default="", help="逗号分隔的主题，如 polar；空=全部")
    ap.add_argument("--speaker", default="vivian")
    ap.add_argument("--instruct", default=DEFAULT_INSTRUCT)
    ap.add_argument("--model", default=str(DEFAULT_MODEL))
    ap.add_argument("--device", default="mps")
    ap.add_argument("--out", default=str(ROOT / "assets/lesson-voice"))
    ap.add_argument("--tempo", type=float, default=1.12)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    lessons = parse_lessons()
    themes = {s for s in args.themes.split(",") if s}
    if themes:
        lessons = {k: v for k, v in lessons.items() if k.split("/")[0] in themes}
    if not lessons:
        sys.exit("没有匹配的问答点")

    out_dir = Path(args.out)
    jobs: list[tuple[str, str]] = []
    for key in sorted(lessons):
        theme, hid = key.split("/")
        zone, question, answers, correct, why = lessons[key]
        ask = f"{question} {answers[0]}，还是 {answers[1]}？"
        for part, text in (("ask", ask), ("explain", why)):
            path = out_dir / f"{theme}-{hid}-{part}.mp3"
            if args.force or not path.exists():
                jobs.append((f"{theme}/{hid}", part + "\x00" + text))
    print(f"问答点 {len(lessons)} 个，待生成 {len(jobs)} 条（音色 {args.speaker}）")
    if not jobs:
        return

    from qwen_tts import Qwen3TTSModel

    print(f"加载模型 {args.model} …")
    model = Qwen3TTSModel.from_pretrained(
        args.model, device_map=args.device, dtype="float32", attn_implementation="eager"
    )

    durations: dict[str, float] = {}
    for n, (key, spec) in enumerate(jobs, 1):
        part, text = spec.split("\x00")
        theme, hid = key.split("/")
        exp = expected_secs(text)
        best = None
        for attempt in range(4):
            wavs, sr = model.generate_custom_voice(
                text=text, speaker=args.speaker, language="Chinese", instruct=args.instruct
            )
            y = np.asarray(wavs[0], dtype=np.float32)
            if sr != SR:
                k = int(len(y) * SR / sr)
                y = np.interp(np.linspace(0, len(y) - 1, k), np.arange(len(y)), y).astype(np.float32)
            y = compress_pauses(trim(y))
            got = len(y) / SR
            best = y
            if 0.6 * exp <= got <= 1.9 * exp:
                break
            print(f"  ! {key}-{part} 时长 {got:.1f}s 偏离预期 {exp:.1f}s，重生成（{attempt + 1}）")
        out = out_dir / f"{theme}-{hid}-{part}.mp3"
        dur = to_mp3(norm(best), out, args.tempo)
        durations[f"{theme}-{hid}-{part}"] = dur
        print(f"[{n}/{len(jobs)}] {theme}-{hid}-{part} {dur:.1f}s  {text[:28]}")

    manifest = out_dir / "index.json"
    data = json.loads(manifest.read_text(encoding="utf-8")) if manifest.exists() else {"clips": {}}
    data.setdefault("clips", {})
    data["speaker"] = args.speaker
    for k, dur in durations.items():
        theme, hid, part = k.rsplit("-", 2)
        data["clips"][k] = {"file": f"{k}.mp3", "dur": dur, "theme": theme, "id": hid, "part": part}
    manifest.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"完成，共 {len(durations)} 条 → {manifest}")


if __name__ == "__main__":
    main()
