// Local macOS offline export. Keep guide narration and classroom prompts separate.
import { lessons } from "../../prototype/park-3d/interiors/walk/lessons-zh.ts";
import { mkdirSync, mkdtempSync, statSync, unlinkSync, rmdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const dir = mkdtempSync("/tmp/park-classroom-"),
  file = dir + "/voice.aiff";
const out = "prototype/park-3d/assets/lesson-voice";
mkdirSync(out, { recursive: true });
for (const [key, [name, q, choices, , why]] of Object.entries(lessons)) {
  for (const [part, line] of [
    ["ask", name.replace("·", "，") + "。" + q + "是" + choices[0] + "，还是" + choices[1] + "？"],
    ["explain", why],
  ]) {
    execFileSync("say", ["-v", "Tingting", "-r", "170", "-o", file, line]);
    if (statSync(file).size <= 4096) throw new Error("Missing speech: " + key);
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-y",
      "-i",
      file,
      "-af",
      "loudnorm=I=-18:TP=-2:LRA=9",
      "-ar",
      "24000",
      "-b:a",
      "64k",
      out + "/" + key.replace("/", "-") + "-" + part + ".mp3",
    ]);
    unlinkSync(file);
  }
  console.log(key);
}
rmdirSync(dir);
