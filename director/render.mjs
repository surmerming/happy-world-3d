import { chromium } from "playwright-core";
import { createServer } from "vite";
import { duration } from "./shots.js";
import fs from "node:fs";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5197, hmr: false, watch: null },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    "--disable-background-timer-throttling",
  ],
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e));
  page.on("console", (m) => {
    if (m.type() != "warning") console.log(m.text().slice(0, 1200));
  });
  await page.goto(
    server.resolvedUrls.local[0] +
      "director/?export&quality=high&w=" +
      process.argv[2],
  );
  await page.waitForFunction(() => window.draw !== undefined, null, {
    timeout: 90000,
  });
  console.time("frames");
  const update = process.argv[3] === "retake";
  const full = process.argv[3] === "full" || update;
  const ranges = update
    ? process.argv.slice(4).map((spec) => spec.split("-").map(Number))
    : [
        [
          Number(process.argv[4] || 0),
          Number(process.argv[5] || duration * 30),
        ],
      ];
  let cursor = 0;
  for (const [start, stop] of ranges) {
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(stop) ||
      start < cursor ||
      stop <= start ||
      stop > duration * 30
    )
      throw Error("Expected sorted non-overlapping frame ranges");
    cursor = stop;
  }
  const dir = "director/frames90";
  if (full) fs.mkdirSync(dir, { recursive: true });
  const times = full
    ? Array.from({ length: duration * 30 }, (_, i) => i / 30)
    : process.argv.slice(3);
  cursor = 0;
  for (const [start, stop] of ranges) {
    if (full && start > cursor)
      await page.evaluate(
        ([a, b]) => {
          for (let i = a; i < b; i++) window.draw(i / 30, false, true);
        },
        [cursor, start],
      );
    cursor = stop;
    for (const [i, t] of times.entries()) {
      if (full && (i < start || i >= stop)) continue;
      const b = await page.evaluate((t) => window.draw(+t), t);
      fs.writeFileSync(
        full
          ? dir + "/" + String(i).padStart(4, "0") + ".jpg"
          : "/tmp/hw" + t + ".jpg",
        Buffer.from(b, "base64"),
      );
      if (!full || i % 60 === 0) console.timeLog("frames", t);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
