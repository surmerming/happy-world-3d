#!/usr/bin/env python3
"""tighten-guide-voice.py —— 收紧已有讲解语音里的长停顿（后处理，不重新合成）。

Qwen3-TTS 输出里常带 0.5–1.2 s 的句中静默，连起来听像"说一句停半天"。本脚本把
内部静音统一压到 --keep（默认 0.28 s），首部留 0.05 s、尾部留 0.18 s，重编码原文件
并回写 index.json 的 dur。

    ~/AI/Qwen3-TTS/.venv/bin/python scripts/tighten-guide-voice.py            # 全部
    ... --only whale_shark,ocean_wonder --keep 0.3                            # 只做部分展区
    ... --dry-run                                                             # 只看会省多少秒
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SR = 24000
FRAME = 480  # 20 ms


def decode(path: Path) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", str(path),
         "-f", "s16le", "-ar", str(SR), "-ac", "1", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0


def encode(y: np.ndarray, out: Path) -> float:
    pcm = (np.clip(y, -1.0, 1.0) * 32767).astype("<i2").tobytes()
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(SR),
         "-ac", "1", "-i", "pipe:0", "-codec:a", "libmp3lame", "-b:a", "64k", str(out)],
        input=pcm, check=True,
    )
    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(out)],
        capture_output=True, text=True, check=True,
    )
    return round(float(probe.stdout.strip()), 2)


def frame_db(y: np.ndarray) -> np.ndarray:
    n = len(y) // FRAME
    if n == 0:
        return np.zeros(0, dtype=np.float32)
    f = y[: n * FRAME].reshape(n, FRAME)
    rms = np.sqrt(np.mean(f * f, axis=1)) + 1e-9
    return 20 * np.log10(rms)


def silence_runs(db: np.ndarray, thresh: float) -> list[tuple[int, int]]:
    """返回 [(start_frame, end_frame)) 的静音段。"""
    quiet = db < thresh
    runs: list[tuple[int, int]] = []
    i = 0
    while i < len(quiet):
        if quiet[i]:
            j = i
            while j < len(quiet) and quiet[j]:
                j += 1
            runs.append((i, j))
            i = j
        else:
            i += 1
    return runs


def fade(y: np.ndarray, ms: int = 4) -> np.ndarray:
    k = int(SR * ms / 1000)
    if k * 2 >= len(y):
        return y
    y = y.copy()
    y[:k] *= np.linspace(0, 1, k, dtype=np.float32)
    y[-k:] *= np.linspace(1, 0, k, dtype=np.float32)
    return y


def tighten(y: np.ndarray, keep: float, head: float, tail: float) -> tuple[np.ndarray, float]:
    db = frame_db(y)
    if not db.size:
        return y, 0.0
    peak = float(np.percentile(db, 95))
    thresh = max(-36.0, peak - 30.0)
    runs = silence_runs(db, thresh)
    if not runs:
        return y, 0.0

    keep_n = int(keep * SR)
    pieces: list[np.ndarray] = []
    cursor = 0
    for a, b in runs:
        s = a * FRAME
        e = min(len(y), b * FRAME)
        if b - a < 2:  # 小于 40 ms 的缝不动
            continue
        if a == 0:  # 开头
            cursor = max(cursor, min(e, s + int(head * SR)))
            continue
        if b >= len(db) - 1:  # 结尾：留 tail
            pieces.append(y[cursor: max(cursor, e - int(tail * SR) + int(tail * SR))])
            cursor = min(len(y), s + int(tail * SR))
            continue
        if e - s <= keep_n:
            continue
        # 内部静音：保留 keep_n，从中间裁掉多余部分
        center = (s + e) // 2
        half = keep_n // 2
        cut_a, cut_b = s, e
        keep_a, keep_b = center - half, center + half
        pieces.append(y[cursor:cut_a])
        pieces.append(fade(y[keep_a:keep_b]))
        cursor = cut_b
    pieces.append(y[cursor:])
    out = np.concatenate([p for p in pieces if p.size]) if pieces else y
    saved = len(y) / SR - len(out) / SR
    return out, saved


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--keep", type=float, default=0.28, help="句内停顿保留秒数")
    ap.add_argument("--head", type=float, default=0.05)
    ap.add_argument("--tail", type=float, default=0.18)
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--out", default=str(ROOT / "assets/guide-voice"))
    ap.add_argument("--folder", default="", help="直接处理某个目录下的全部 mp3（不读 index，如 assets/lesson-voice）")
    args = ap.parse_args()

    if args.folder:
        folder = Path(args.folder)
        total_saved = 0.0
        changed = 0
        for path in sorted(folder.glob("*.mp3")):
            y = decode(path)
            before = len(y) / SR
            z, saved = tighten(y, args.keep, args.head, args.tail)
            if saved < 0.15:
                continue
            changed += 1
            total_saved += saved
            if args.dry_run:
                print(f"{path.name:34s} {before:5.1f}s → {before - saved:5.1f}s")
                continue
            dur = encode(z, path)
            print(f"{path.name:34s} {before:5.1f}s → {dur:5.1f}s")
        print(f"\n{changed} 条被收紧，共省 {total_saved:.1f}s")
        return

    out_dir = Path(args.out)
    index_path = out_dir / "index.json"
    index = json.loads(index_path.read_text(encoding="utf-8"))
    only = {s for s in args.only.split(",") if s}

    total_saved = 0.0
    changed = 0
    for key, clip in sorted(index["clips"].items()):
        iid = key.split("/")[0]
        if only and iid not in only:
            continue
        path = out_dir / clip["file"]
        if not path.exists():
            print(f"跳过（缺文件）{key}")
            continue
        y = decode(path)
        before = len(y) / SR
        z, saved = tighten(y, args.keep, args.head, args.tail)
        if saved < 0.15:
            continue
        changed += 1
        total_saved += saved
        if args.dry_run:
            print(f"{key:34s} {before:5.1f}s → {before - saved:5.1f}s")
            continue
        dur = encode(z, path)
        clip["dur"] = dur
        print(f"{key:34s} {before:5.1f}s → {dur:5.1f}s")

    if not args.dry_run and changed:
        index_path.write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    total = sum(c["dur"] for c in index["clips"].values())
    print(f"\n{changed} 条被收紧，共省 {total_saved:.1f}s；索引总时长 {total / 60:.1f} 分钟")
    if not args.dry_run:
        print(f"已回写 {index_path}")


if __name__ == "__main__":
    main()
