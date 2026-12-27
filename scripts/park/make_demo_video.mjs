// 生成 5D 影院演示片《深海奇遇》: 用无头 Chrome 的 Canvas 动画录制 WebM，再转成 MP4。
// 用法: node scripts/park/make_demo_video.mjs
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = resolve(root, "prototype/park-3d/assets/media");
const webmPath = "/tmp/park-cinema-demo.webm";
const mp4Path = resolve(outDir, "cinema-demo.mp4");
mkdirSync(outDir, { recursive: true });

const DURATION = 12.0;

const pageHtml = `<!doctype html><html><body style="margin:0;background:#000">
<canvas id="c" width="1280" height="720"></canvas>
<script>
const W = 1280, H = 720;
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const DURATION = ${DURATION};
const start = performance.now();
const rnd = (() => { let s = 1234567; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const bubbles = Array.from({ length: 90 }, () => ({
  x: rnd() * W, y: rnd() * H, r: 3 + rnd() * 14, sp: 20 + rnd() * 60, ph: rnd() * 6.28
}));
const fish = Array.from({ length: 26 }, (_, i) => ({
  x: rnd() * W, y: 260 + rnd() * 320, sp: 40 + rnd() * 70, size: 10 + rnd() * 14, hue: 340 + rnd() * 40, ph: rnd() * 6.28
}));
const stars = Array.from({ length: 40 }, () => ({ x: rnd() * W, y: rnd() * H, r: 1 + rnd() * 2.4, ph: rnd() * 6.28 }));

function whale(t, x, y, scale, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  const g = ctx.createLinearGradient(0, -120, 0, 120);
  g.addColorStop(0, '#4f8fe8');
  g.addColorStop(1, '#2d5fbd');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, 190, 82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-150, 0, 70, 18, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-168, 6);
  ctx.quadraticCurveTo(-250, -70, -292, -40);
  ctx.quadraticCurveTo(-252, 0, -290, 48);
  ctx.quadraticCurveTo(-235, 40, -168, 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d8edff';
  ctx.beginPath();
  ctx.ellipse(20, 42, 150, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  // 眼睛与腮红
  ctx.fillStyle = '#17203c';
  ctx.beginPath(); ctx.arc(112, -18, 10, 0, 6.3); ctx.fill();
  ctx.fillStyle = 'rgba(255,170,190,0.85)';
  ctx.beginPath(); ctx.arc(140, 8, 12, 0, 6.3); ctx.fill();
  // 胸鳍
  ctx.fillStyle = '#3f7fdc';
  ctx.beginPath();
  ctx.ellipse(30, 58, 46, 15, 0.7 + Math.sin(t * 4) * 0.12, 0, Math.PI * 2);
  ctx.fill();
  // 喷水
  ctx.strokeStyle = 'rgba(220,246,255,0.9)';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(20, -78);
    ctx.quadraticCurveTo(20 + dir * 34, -140, 20 + dir * 58, -100);
    ctx.stroke();
  }
  ctx.restore();
}

function draw(t) {
  // 深海渐变背景
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0e3a78');
  bg.addColorStop(0.45, '#1463a6');
  bg.addColorStop(1, '#0a2548');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // 阳光光柱
  for (let i = 0; i < 6; i++) {
    const x = 160 + i * 200 + Math.sin(t * 0.6 + i) * 50;
    const g = ctx.createLinearGradient(x, 0, x + 140, H * 0.9);
    g.addColorStop(0, 'rgba(160,225,255,0.20)');
    g.addColorStop(1, 'rgba(160,225,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 30, 0); ctx.lineTo(x + 70, 0); ctx.lineTo(x + 190, H); ctx.lineTo(x + 20, H);
    ctx.closePath(); ctx.fill();
  }
  // 海底与海草
  ctx.fillStyle = '#0b2c50';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, 620);
  ctx.quadraticCurveTo(320, 560, 640, 610);
  ctx.quadraticCurveTo(980, 660, W, 580);
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 16; i++) {
    const bx = 40 + i * 80;
    ctx.strokeStyle = i % 2 ? '#2f8f6a' : '#3fb88a';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, H - 20);
    for (let k = 1; k <= 4; k++) {
      ctx.lineTo(bx + Math.sin(t * 1.6 + i + k) * 16, H - 20 - k * 34);
    }
    ctx.stroke();
  }
  // 远处小鱼群
  for (const f of fish) {
    const fx = (f.x + t * f.sp) % (W + 120) - 60;
    const fy = f.y + Math.sin(t * 1.8 + f.ph) * 16;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.fillStyle = 'hsl(' + (f.hue + Math.sin(t + f.ph) * 20) + ', 85%, 68%)';
    ctx.beginPath(); ctx.ellipse(0, 0, f.size, f.size * 0.55, 0, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-f.size, 0); ctx.lineTo(-f.size * 1.7, -f.size * 0.5); ctx.lineTo(-f.size * 1.7, f.size * 0.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // 鲸鱼：入场 → 跃起 → 摆尾
  if (t < 3.0) {
    const p = t / 3.0;
    whale(t, -260 + p * 520, 380 - Math.sin(p * Math.PI) * 90, 0.9, -0.12 + p * 0.2);
  } else if (t < 6.2) {
    const p = (t - 3.0) / 3.2;
    const x = 260 + p * 760;
    const y = 380 - Math.sin(p * Math.PI) * 260;
    whale(t, x, y, 1.0, -0.5 + p * 1.0);
    // 跃起水花
    if (p < 0.35) {
      ctx.fillStyle = 'rgba(220,246,255,0.75)';
      for (let i = 0; i < 22; i++) {
        const a = -Math.PI * (0.25 + i / 22 * 0.5);
        const r = 30 + p * 420;
        ctx.beginPath(); ctx.arc(260 + Math.cos(a) * r, 380 + Math.sin(a) * r + p * 120, 6 + (i % 3) * 3, 0, 6.3); ctx.fill();
      }
    }
  } else {
    const p = (t - 6.2) / (DURATION - 6.2);
    whale(t, 1020 - p * 520, 300 + Math.sin(t * 1.4) * 26, 0.95 + p * 0.12, 0.1);
  }
  // 气泡
  for (const b of bubbles) {
    const by = (b.y - t * b.sp + H * 4) % (H + 60) - 30;
    const bx = b.x + Math.sin(t * 2 + b.ph) * 18;
    ctx.strokeStyle = 'rgba(200,240,255,0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(bx, by, b.r, 0, 6.3);
    ctx.stroke();
    ctx.fillStyle = 'rgba(220,246,255,0.16)';
    ctx.fill();
  }
  // 结尾星光
  if (t > 9.4) {
    const a = Math.min(1, (t - 9.4) / 1.0);
    for (const s of stars) {
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 5 + s.ph));
      ctx.fillStyle = 'rgba(255,240,180,' + (a * tw * 0.9) + ')';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.6 + a * 0.6), 0, 6.3); ctx.fill();
    }
  }
  // 片头 / 片尾字卡
  ctx.textAlign = 'center';
  if (t < 2.6) {
    const a = Math.min(1, t / 0.5) * Math.min(1, (2.6 - t) / 0.5);
    ctx.fillStyle = 'rgba(8, 24, 52, ' + (a * 0.45) + ')';
    ctx.fillRect(0, 250, W, 220);
    ctx.fillStyle = 'rgba(255, 246, 220, ' + a + ')';
    ctx.font = 'bold 78px "PingFang SC", "Hiragino Sans GB", sans-serif';
    ctx.fillText('深 海 奇 遇', W / 2, 350);
    ctx.font = 'bold 30px "Avenir Next", "PingFang SC", sans-serif';
    ctx.fillStyle = 'rgba(255, 214, 102, ' + a + ')';
    ctx.fillText('欢乐天地 · 5D 动感影院', W / 2, 420);
  }
  if (t > 10.4) {
    const a = Math.min(1, (t - 10.4) / 0.6);
    ctx.fillStyle = 'rgba(255, 246, 220, ' + a + ')';
    ctx.font = 'bold 64px "PingFang SC", "Hiragino Sans GB", sans-serif';
    ctx.fillText('欢迎来到欢乐天地', W / 2, 360);
    ctx.font = 'bold 28px "Avenir Next", "PingFang SC", sans-serif';
    ctx.fillStyle = 'rgba(255, 214, 102, ' + a + ')';
    ctx.fillText('5D CINEMA · THE DEEP SEA ADVENTURE', W / 2, 420);
  }
  // 上下遮幅，模拟影院银幕
  ctx.fillStyle = '#070914';
  ctx.fillRect(0, 0, W, 26);
  ctx.fillRect(0, H - 26, W, 26);
}

window.recordVideo = async function () {
  const stream = canvas.captureStream(30);
  const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mimeType = types.find((m) => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise((res) => (rec.onstop = res));
  rec.start(200);
  await new Promise((resolve) => {
    function frame(now) {
      const t = Math.min(DURATION, (now - start) / 1000);
      draw(t);
      if (t >= DURATION) return resolve();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
  await new Promise((r) => setTimeout(r, 120));
  rec.stop();
  await done;
  const blob = new Blob(chunks, { type: mimeType });
  const buf = await blob.arrayBuffer();
  let bin = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return { mimeType, b64: btoa(bin) };
};
</script></body></html>`;

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => console.error("[video page]", e.message));
  await page.setContent(pageHtml);
  const { mimeType, b64 } = await page.evaluate(() => window.recordVideo());
  writeFileSync(webmPath, Buffer.from(b64, "base64"));
  console.log(`recorded ${mimeType}: ${(Buffer.from(b64, "base64").length / 1024).toFixed(0)} KB`);
} finally {
  await browser.close();
}

execFileSync(
  "ffmpeg",
  [
    "-y", "-i", webmPath,
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "medium", "-crf", "24",
    "-movflags", "+faststart", "-an", mp4Path,
  ],
  { stdio: "ignore" },
);
rmSync(webmPath, { force: true });
console.log("wrote", mp4Path);