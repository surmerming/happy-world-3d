// Run on macOS with Samantha and ffmpeg installed, from the project root.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import stops from "../../prototype/park-3d/locale/stops.json" with { type: "json" };
import questions from "../../prototype/park-3d/locale/questions.json" with { type: "json" };

const root = "prototype/park-3d/assets/";
const temp = mkdtempSync(tmpdir() + "/happy-voice-");
const clips = {};
function render(path, text) {
  const wav = temp + "/speech.aiff";
  execFileSync("say", ["-v", "Samantha", "-r", "158", "-o", wav, text]);
  const duration = Number(
    execFileSync("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "csv=p=0",
      wav,
    ]),
  );
  if (!(duration > 0)) throw Error("Empty narration for " + path);
  mkdirSync(root + path.slice(0, path.lastIndexOf("/")), { recursive: true });
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-i",
    wav,
    "-af",
    "loudnorm=I=-18:TP=-2:LRA=9",
    "-ar",
    "24000",
    "-b:a",
    "64k",
    root + path,
  ]);
  return +duration.toFixed(2);
}
try {
  for (const [key, [title, desc]] of Object.entries(stops)) {
    const file = key + ".mp3";
    clips[key] = {
      file,
      title,
      dur: render("guide-voice/en/" + file, title + ". " + desc),
    };
  }
  writeFileSync(
    root + "guide-voice/en/index.json",
    JSON.stringify({ speaker: "Samantha", clips }, null, 2) + "\n",
  );
  for (const [key, [, ask, a, b, why]] of Object.entries(questions)) {
    const prefix = "lesson-voice/en/" + key.replace("/", "-");
    render(prefix + "-ask.mp3", ask + " " + a + ", or " + b + "?");
    render(prefix + "-explain.mp3", why);
  }
} finally {
  rmSync(temp, { recursive: true });
}
