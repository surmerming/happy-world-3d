#!/usr/bin/env python3
"""gen-guide-voice.py —— 用本地 Qwen3-TTS（CustomVoice 预设音色）给 3D 导览的讲解点批量生成语音。

    ~/AI/Qwen3-TTS/.venv/bin/python scripts/gen-guide-voice.py                # 全部讲解点
    ... --only whale_shark,bird_paradise --force                              # 只做某几个展区
    ... --speaker vivian --instruct "..."                                     # 换音色/语气

产物：
    assets/guide-voice/<interiorId>/<hotspotId>.mp3     单声道 64 kbps
    assets/guide-voice/index.json                       { "<interiorId>/<hotspotId>": {file, dur, title} }

讲解词 = 讲解点标题 + 正文，语速按 4.2 字/秒估计时长，合成太长（模型复读）就重来。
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
# 讲解员语速：比绘本旁白稍快一点
RATE = 4.2


def spoken_len(text: str) -> int:
    return len(re.sub(r"[\s，。！？、,.!?…—～~：:；;（）()“”‘’\"'「」]", "", text))


def expected_secs(text: str) -> float:
    marks = len(re.findall(r"[，。！？、；：,.!?;:]", text))
    return spoken_len(text) / RATE + marks * 0.12


def trim(y: np.ndarray, thresh: float = 0.01, pad: int = 900) -> np.ndarray:
    if y.size == 0:
        return y
    idx = np.where(np.abs(y) > thresh)[0]
    if not idx.size:
        return y
    a = max(0, idx[0] - pad)
    b = min(len(y), idx[-1] + pad)
    return y[a:b]


def norm(y: np.ndarray, target_db: float = -17.0) -> np.ndarray:
    rms = float(np.sqrt(np.mean(y * y))) if y.size else 0.0
    if rms < 1e-6:
        return y
    gain = 10 ** (target_db / 20) / rms
    return np.clip(y * gain, -1.0, 1.0).astype(np.float32)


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
    ap.add_argument("--only", default="", help="逗号分隔的 interiorId")
    ap.add_argument("--speaker", default="vivian")
    ap.add_argument("--instruct", default=DEFAULT_INSTRUCT)
    ap.add_argument("--model", default=str(DEFAULT_MODEL))
    ap.add_argument("--device", default="mps")
    ap.add_argument("--out", default=str(ROOT / "assets/guide-voice"))
    ap.add_argument("--tempo", type=float, default=1.12, help="整体语速倍率（1.12 ≈ 4.7 字/秒，导游口播不拖沓）")
    ap.add_argument("--force", action="store_true", help="已存在也重新生成")
    args = ap.parse_args()

    out_dir = Path(args.out)
    data = json.loads((ROOT / "assets/facilities.json").read_text(encoding="utf-8"))
    only = {s for s in args.only.split(",") if s}

    tasks: list[tuple[str, str, str, str]] = []
    for iid, cfg in data["interiors"].items():
        if cfg.get("kind") != "walk":
            continue
        if only and iid not in only:
            continue
        for h in cfg.get("hotspots") or []:
            if h.get("title") and h.get("desc"):
                tasks.append((iid, h["id"], h["title"], h["desc"]))
    if not tasks:
        sys.exit("没有找到讲解点")

    index_path = out_dir / "index.json"
    index: dict = {"speaker": args.speaker, "clips": {}}
    if index_path.exists():
        try:
            index = json.loads(index_path.read_text(encoding="utf-8"))
            index.setdefault("clips", {})
        except Exception:
            pass

    todo = [t for t in tasks if args.force or not (out_dir / t[0] / f"{t[1]}.mp3").exists()]
    print(f"讲解点 {len(tasks)} 个，待生成 {len(todo)} 个（音色 {args.speaker}）")
    if not todo:
        return

    from qwen_tts import Qwen3TTSModel  # 延迟导入

    print(f"加载模型 {args.model} …")
    model = Qwen3TTSModel.from_pretrained(
        args.model, device_map=args.device, dtype="float32", attn_implementation="eager"
    )

    for n, (iid, hid, title, desc) in enumerate(todo, 1):
        text = f"{title}。{desc}"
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
            y = trim(y)
            got = len(y) / SR
            best = y
            if 0.6 * exp <= got <= 1.9 * exp:
                break
            print(f"  ! {iid}/{hid} 时长 {got:.1f}s 偏离预期 {exp:.1f}s，重生成（{attempt + 1}）")
        y = norm(best)
        out = out_dir / iid / f"{hid}.mp3"
        dur = to_mp3(y, out, args.tempo)
        index["clips"][f"{iid}/{hid}"] = {
            "file": f"{iid}/{hid}.mp3",
            "dur": dur,
            "title": title,
        }
        print(f"[{n}/{len(todo)}] {iid}/{hid} {dur:.1f}s  {title}")

    index_path.write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    total = sum(c["dur"] for c in index["clips"].values())
    print(f"完成，索引 {len(index['clips'])} 条，总时长 {total / 60:.1f} 分钟 → {index_path}")


if __name__ == "__main__":
    main()
