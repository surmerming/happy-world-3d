import { lessons } from "../interiors/walk/lessons";
import type { ParkConfig } from "../core/types";

const stages = ["去发现", "已发现", "已观察", "已掌握"];
const storageKey = "park.fieldbook.v2";
const progress = new Map<string, number>();
const level = (key: string) => progress.get(key) ?? 0;
const badges = [
  { name: "极地足迹", icon: "❄", keys: ["polar/penguin", "polar/bear", "polar/seal"] },
  { name: "辨尾高手", icon: "≈", keys: ["polar/beluga", "aquarium/whale_shark"] },
  { name: "观鸟达人", icon: "✦", keys: Object.keys(lessons).filter((k) => k.startsWith("aviary/")) },
  { name: "草地寻踪", icon: "✿", keys: ["farm/goat", "farm/rabbit", "forest/butterfly"] },
  { name: "水下探秘", icon: "◌", keys: ["restaurant/fish", "ocean/jelly"] },
];
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
  for (const key of Object.keys(lessons)) {
    if ([1, 2, 3].includes(saved?.[key])) progress.set(key, saved[key]);
  }
  // Legacy records prove an attempt but contain no correctness information.
  const previous = JSON.parse(localStorage.getItem("park.observed.v1") ?? "[]");
  if (Array.isArray(previous))
    for (const key of previous) if (Object.hasOwn(lessons, key) && level(key) < 2) progress.set(key, 2);
} catch {
  /* The notebook remains available in this tab. */
}

export function recordObservation(key: string, next: 1 | 2 | 3) {
  if (!Object.hasOwn(lessons, key) || level(key) >= next) return;
  progress.set(key, next);
  try {
    localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(progress)));
  } catch {
    /* session only */
  }
  if (next === 3) return badges.find((b) => b.keys.includes(key) && b.keys.every((k) => level(k) === 3))?.name;
}

export function setupAtlas(
  config: ParkConfig,
  select: (id: string, stop: string) => void,
  enter: (id: string, stop: string) => void,
) {
  const dialog = document.createElement("dialog");
  dialog.className = "field-book";
  dialog.setAttribute("aria-label", "小柚的观察图鉴");
  document.body.append(dialog);
  document.getElementById("atlas")!.onclick = () => {
    const count = (stage: number) => [...progress.values()].filter((v) => v >= stage).length;
    const total = Object.keys(lessons).length;
    dialog.innerHTML = `<form method="dialog"><button aria-label="关闭图鉴">×</button></form>
 <h2>小柚的观察图鉴</h2><p>发现 ${count(1)}　·　观察 ${count(2)}　·　掌握 ${count(3)} / ${total}</p>
 <progress aria-label="已掌握" value="${count(3)}" max="${total}"></progress>
 <section class="badges">${badges
   .map(({ name, icon, keys }) => {
     const n = keys.filter((k) => level(k) === 3).length;
     return `<article class="${n === keys.length ? "earned" : ""}"><i aria-hidden="true">${icon}</i><strong>${name}</strong><small>${n === keys.length ? "已获得" : n + " / " + keys.length}</small></article>`;
   })
   .join("")}</section>
 <nav aria-label="图鉴筛选"><button aria-pressed="true">全部</button><button aria-pressed="false">待复习</button><button aria-pressed="false">未发现</button><button aria-pressed="false">已掌握</button></nav>`;
    const grid = document.createElement("div");
    dialog.append(grid);
    const tabs = dialog.querySelectorAll("nav button");
    function render(filter: number) {
      tabs.forEach((b, i) => b.setAttribute("aria-pressed", String(i === filter)));
      grid.replaceChildren();
      for (const [key, [name, question, , , why]] of Object.entries(lessons).sort(([a], [b]) => level(b) - level(a))) {
        const stage = level(key);
        if ((filter === 1 && (stage === 0 || stage === 3)) || (filter === 2 && stage !== 0) || (filter === 3 && stage !== 3))
          continue;
        const f = config.facilities.find((f) => f.interior && config.interiors[f.interior]?.walk?.theme === key.split("/")[0]);
        if (!f) continue;
        const button = document.createElement("button");
        button.classList.toggle("seen", stage >= 2);
        button.classList.toggle("mastered", stage === 3);
        button.dataset.lesson = key;
        button.innerHTML = `<small>${stage === 3 ? "✓ " : ""}${stages[stage]}　${f.name}</small><b>${name}</b><span>${stage === 3 ? why : question}</span>`;
        button.onclick = () => {
          dialog.close();
          select(f.id, key.split("/")[1]);
        };
        button.ondblclick = () => {
          dialog.close();
          enter(f.id, key.split("/")[1]);
        };
        grid.append(button);
      }
      if (!grid.children.length)
        grid.textContent = ["", "暂时没有待复习的题目。", "你已经找到所有动物啦！", "答对一道观察题，它就会出现在这里。"][filter];
    }
    tabs.forEach((b, i) => b.addEventListener("click", () => render(i)));
    render(0);
    dialog.showModal();
    dialog.scrollTop = 0;
  };
}
