import { tr } from "../locale";
import { months } from "../world/realm/calendar";
import type { ParkScene } from "../world/scene";
import { audio } from "../core/audio";

const tales = [
  [
    "雪峰的冰桥碎了，找齐三片雪花。",
    "Mend the ice bridge with three snowflakes.",
    "雪桥又能通车了！",
    "The snow train can cross again!",
    "❄",
    "polar_world",
  ],
  [
    "巡游就要出发，点亮三盏灯笼。",
    "Light three lanterns for the parade.",
    "小猫花车出发了！",
    "The cat parade is on its way!",
    "🏮",
    "gate",
  ],
  [
    "风筝飞过云桥，帮飞行员收回三只。",
    "Rescue three kites above the bridge.",
    "风筝都平安回家了。",
    "The kites are home.",
    "🪁",
    "ridge_bridge",
  ],
  [
    "大橘猫醒了，捡三朵花做花冠。",
    "Gather three flowers for the sleepy cat.",
    "花冠刚好合适。",
    "The crown fits perfectly.",
    "🌸",
    "kitty",
  ],
  [
    "蜜蜂迷路了，找到三朵向日葵。",
    "Show the bees three sunflowers.",
    "蜜蜂找到午餐了！",
    "The bees found lunch!",
    "🌻",
    "flower_wheel",
  ],
  [
    "泡泡机漏气了，接住三个泡泡。",
    "Catch three escaping bubbles.",
    "泡泡机又转起来了！",
    "The bubble machine is spinning again!",
    "🫧",
    "cheer_playland",
  ],
  [
    "潮水退了，送三只海星回海里。",
    "Return three stranded starfish to the sea.",
    "海星游回珊瑚礁了。",
    "The starfish are safe on the reef.",
    "⭐",
    "aquarium",
  ],
  [
    "星图缺了三颗星，帮天文馆找回来。",
    "Restore three missing stars to the chart.",
    "星图亮了，鲸鱼出现了！",
    "The sky whale follows the stars!",
    "✦",
    "tide_eye",
  ],
  [
    "收集三弯月光，给灯塔引路。",
    "Catch three moons to guide the lighthouse.",
    "归港的小船看见光了。",
    "The boats can see the harbour.",
    "🌙",
    "lighthouse",
  ],
  [
    "找到三个南瓜，送给牧场的小猪。",
    "Gather three pumpkins for the piglet.",
    "牧场晚餐开饭了！",
    "Dinner is served at the farm!",
    "🎃",
    "petting_zoo",
  ],
  [
    "松鼠要过冬，找三片枫叶铺床。",
    "Find three maple leaves for a squirrel nest.",
    "小松鼠暖和多了。",
    "The squirrel is cosy now.",
    "🍁",
    "forest",
  ],
  [
    "找三棵小树，装饰冬日树屋。",
    "Find three firs for the winter treehouse.",
    "冬日花园开门了！",
    "The winter garden is open!",
    "🌲",
    "treehouse",
  ],
] as const;
const key = "park.festival.v1";
export function festivals(
  w: ParkScene,
  hud: HTMLElement,
  bar: HTMLElement,
  msg: HTMLOutputElement,
) {
  const air = w.sky!,
    before = air.festival,
    earned = new Set<number>();
  let index = before < 2 ? new Date().getMonth() : before - 2;
  try {
    for (const i of JSON.parse(localStorage.getItem(key) ?? "[]"))
      if (Number.isInteger(i) && i >= 0 && i < 12) earned.add(i);
  } catch {}
  const next = document.createElement("button");
  next.id = "monthNext";
  next.textContent = tr("下个月", "Next month");
  bar.append(next);
  const replay = document.createElement("button");
  replay.id = "monthReplay";
  replay.textContent = tr("重玩", "Replay");
  replay.onclick = () => start();
  bar.append(replay);
  const panel = document.createElement("aside");
  panel.className = "festival-story";
  panel.setAttribute("aria-live", "polite");
  hud.append(panel);
  const tokens: HTMLButtonElement[] = [];
  let time = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function start() {
    tokens.splice(0).forEach((b) => b.remove());
    const [zh, en, result, done, icon, id] = tales[index];
    air.festival = index + 2;
    w.focusFacility(id);
    time = 0;
    let count = 0;
    const title = tr(months[index][0], months[index][1]);
    msg.textContent = title + " · " + earned.size + "/12";
    const game = index % 4;
    const hint = [
      tr(zh, en),
      tr(zh, en) + tr(" 按 1、2、3 的顺序。", " Follow 1, 2, 3."),
      tr(zh, en) + tr(" 找出三对相同的图案。", " Match three pairs."),
      tr(zh, en) + tr(" 记住三个位置。", " Remember their positions.") + icon,
    ][game];
    panel.textContent = hint;
    panel.dataset.game = ["hunt", "order", "pairs", "memory"][game];
    const order = [0, 1, 2, 3, 4, 5];
    for (let i = 5; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    let selected: HTMLButtonElement | undefined;
    let remembering = game === 3;
    function cover() {
      remembering = false;
      for (const b of tokens) {
        b.textContent = "?";
        b.disabled = false;
      }
      panel.textContent = tr("翻出三个 ", "Find three ") + icon;
    }
    if (remembering) {
      const ready = document.createElement("button");
      ready.id = "remembered";
      ready.textContent = tr("记好了", "Ready");
      ready.onclick = cover;
      panel.append(ready);
    }
    for (let i = 0; i < 6; i++) {
      const slot = order[i],
        target = slot < 3;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "festival-token";
      b.disabled = remembering;
      b.textContent =
        game === 2
          ? tales[(index + (slot % 3)) % 12][4]
          : target
            ? icon
            : tales[(index + slot) % 12][4];
      if (game === 1 && target) {
        const number = document.createElement("small");
        number.textContent = String(slot + 1);
        b.append(number);
      }
      b.onclick = () => {
        if (b.hidden || remembering) return;
        if (game === 2) {
          if (!selected) {
            selected = b;
            b.setAttribute("aria-pressed", "true");
            return;
          }
          const previous = selected;
          selected = undefined;
          previous.removeAttribute("aria-pressed");
          if (previous === b) return;
          if (previous.textContent !== b.textContent) {
            panel.textContent = tr("再找找 · ", "Try again · ") + hint;
            return;
          }
          previous.hidden = true;
        } else if (!target || (game === 1 && slot !== count)) {
          panel.textContent =
            tr("再找找 ", "Try again ") +
            icon +
            (game === 1 ? " " + (count + 1) : "") +
            " · " +
            hint;
          if (game === 3) b.textContent = "×";
          return;
        }
        b.hidden = true;
        audio.ballTap();
        count++;
        if (count < 3) {
          panel.textContent =
            (game === 3 ? tr("翻出 ", "Find ") + icon : hint) +
            " · " +
            count +
            "/3";
          return;
        }
        tokens.forEach((el) => (el.hidden = true));
        earned.add(index);
        msg.textContent = title + " · " + earned.size + "/12";
        panel.textContent = tr(result, done);
        try {
          localStorage.setItem(key, JSON.stringify([...earned]));
        } catch {
          panel.textContent += tr("（仅本次）", " (session only)");
        }
        if (index === 7) {
          air.launch();
          w.playTide();
        } else audio.cheer(0.42);
      };
      b.style.left = 50 + Math.cos((i * Math.PI) / 3) * 28 + "%";
      b.style.top = 48 + Math.sin((i * Math.PI) / 3) * 20 + "%";
      hud.append(b);
      tokens.push(b);
    }
  }
  next.onclick = () => {
    index = (index + 1) % 12;
    start();
  };
  start();
  return {
    end() {
      air.festival = before;
    },
    update(dt: number) {
      if (
        index % 4 === 0 &&
        !tokens.some((b) => b.matches(":hover,:focus-visible"))
      )
        time += dt;
      tokens.forEach((b, i) => {
        const a = (i * Math.PI) / 3 + (reduced.matches ? 0 : time * 0.19);
        b.style.left = 50 + Math.cos(a) * 28 + "%";
        b.style.top = 48 + Math.sin(a) * 20 + "%";
      });
    },
  };
}
