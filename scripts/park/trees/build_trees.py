"""批量生成全部树种资产并写出 manifest。

用法：
  python3 scripts/park/trees/build_trees.py [--skip-atlas] [--only oak,pine] [--variants 3]

产物：
  art/trees/leaf_atlas.png（母版，不部署）
  prototype/park-3d/assets/trees/leaf_atlas.webp
  prototype/park-3d/assets/trees/{species}_v{variant}_lod{lod}.glb
  prototype/park-3d/assets/trees/manifest.json

远景档（LOD2）只生成变体 0：远距离看不出个体差异，省下载量。
"""
import argparse
import json
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
HERE = os.path.dirname(os.path.abspath(__file__))
BLENDER = os.environ.get("BLENDER", "/Applications/Blender.app/Contents/MacOS/Blender")
OUT = os.path.join(ROOT, "prototype", "park-3d", "assets", "trees")
SPECIES = ["oak", "blossom", "pine", "acacia", "shrub"]
# 全部树种已迁移到「设计驱动 + 三层树冠」新管线；gen_tree.py 为旧管线，仅保留作对照
# 每树种变体数：花树与灌木实例少、体量小，2 个变体足够，省下载量
VARIANTS = {"blossom": 2, "shrub": 2}
SCRIPTS = {name: "gen_tree2.py" for name in SPECIES}

LINE = re.compile(
    r"^TREE (?P<species>\w+) v (?P<variant>\d+) lod (?P<lod>\d+) tris (?P<tris>\d+) cards (?P<cards>\d+) clumps (?P<all>\d+).*?bytes (?P<bytes>\d+)",
    re.S | re.M,
)


def run_blender(script, *args):
    result = subprocess.run(
        [BLENDER, "--background", "--factory-startup", "--python", os.path.join(HERE, script), "--", *args],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        sys.exit(f"Blender 失败：{script} {' '.join(args)}\n{result.stdout[-2000:]}\n{result.stderr[-2000:]}")
    return result.stdout


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-atlas", action="store_true")
    ap.add_argument("--only", default="")
    ap.add_argument("--variants", type=int, default=3)
    args = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)

    if not args.skip_atlas:
        out = run_blender(
            "bake_leaf_atlas.py",
            "--out",
            os.path.join(ROOT, "art", "trees", "leaf_atlas.png"),
            "--webp",
            os.path.join(OUT, "leaf_atlas.webp"),
            "--size",
            "2048",
        )
        for line in out.splitlines():
            if line.startswith(("ATLAS", "WEBP")):
                print(line)

    species = [s for s in args.only.split(",") if s] or SPECIES
    manifest_path = os.path.join(OUT, "manifest.json")
    manifest = {"atlas": "leaf_atlas.webp", "species": {}}
    if os.path.exists(manifest_path):
        with open(manifest_path, encoding="utf8") as fh:
            manifest = json.load(fh)

    for name in species:
        files = {}
        count = VARIANTS.get(name, args.variants)
        jobs = [(v, lod) for v in range(count) for lod in (0, 1)] + [(0, 2)]
        for variant, lod in jobs:
            rel = f"{name}_v{variant}_lod{lod}.glb"
            out = run_blender(
                SCRIPTS.get(name, "gen_tree.py"),
                "--species",
                name,
                "--variant",
                str(variant),
                "--lod",
                str(lod),
                "--out",
                os.path.join(OUT, rel),
            )
            match = LINE.search(out)
            if not match:
                sys.exit(f"无法解析生成结果：{name} v{variant} lod{lod}\n{out[-1500:]}")
            files[f"v{variant}_lod{lod}"] = {
                "tris": int(match.group("tris")),
                "cards": int(match.group("cards")),
                "bytes": int(match.group("bytes")),
            }
            print(
                f"{name:8s} v{variant} lod{lod}  tris {match.group('tris'):>5s}  cards {match.group('cards'):>4s}  "
                f"{int(match.group('bytes')) / 1024:6.1f} KB"
            )
        manifest["species"][name] = {"variants": count, "lods": [0, 1, 2], "farVariant": 0, "files": files}
        # 清掉上一轮多生成的变体，避免残留文件继续被引用
        for v in range(count, 8):
            for lod in (0, 1):
                stale = os.path.join(OUT, f"{name}_v{v}_lod{lod}.glb")
                if os.path.exists(stale):
                    os.remove(stale)

    with open(manifest_path, "w", encoding="utf8") as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=2)
    total = sum(f["bytes"] for s in manifest["species"].values() for f in s["files"].values())
    print(f"manifest: {len(manifest['species'])} 树种，合计 {total / 1024:.1f} KB")


main()
