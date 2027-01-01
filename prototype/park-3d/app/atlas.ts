import { residentByKey } from "../interiors/walk/residents";
import { tr } from "../locale";
import { lessons } from "../interiors/walk/lessons";
import type { ParkConfig } from "../core/types";

const stages = [tr("去发现", "Discover"), tr("已发现", "Found"), tr("已观察", "Observed"), tr("已掌握", "Mastered")];
const storageKey = "park.fieldbook.v2";
const progress = new Map<string, number>();
const level = (key: string) => progress.get(key) ?? 0;
const badges = [
  { name: tr("草原巡游", "Safari scout"), icon: "☀", keys: Object.keys(lessons).filter(k => k.startsWith("savanna/")) },
  { name: tr("极地足迹", "Polar tracks"), icon: "❄", keys: ["polar/penguin", "polar/bear", "polar/seal"] },
  { name: tr("辨尾高手", "Tail expert"), icon: "≈", keys: ["beluga/beluga", "aquarium/whale_shark"] },
  { name: tr("观鸟达人", "Birdwatcher"), icon: "✦", keys: Object.keys(lessons).filter((k) => k.startsWith("aviary/")) },
  { name: tr("草地寻踪", "Meadow explorer"), icon: "✿", keys: ["farm/goat", "farm/rabbit", "forest/butterfly"] },
  { name: tr("水下探秘", "Ocean explorer"), icon: "◌", keys: ["restaurant/fish", "ocean/nettle"] },
];
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
  const migrate = (key: string) => key === "polar/beluga" ? "beluga/beluga" : key === "ocean/jelly" ? "ocean/nettle" : key;
  for (const key of Object.keys(saved ?? {})) {
    if ([1, 2, 3].includes(saved[key]) && Object.hasOwn(lessons, migrate(key)))
      progress.set(migrate(key), Math.max(level(migrate(key)), saved[key]));
  }
  // Legacy records prove an attempt but contain no correctness information.
  const previous = JSON.parse(localStorage.getItem("park.observed.v1") ?? "[]");
  if (Array.isArray(previous))
    for (const key of previous.map(migrate)) if (Object.hasOwn(lessons, key) && level(key) < 2) progress.set(key, 2);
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
  dialog.setAttribute("aria-label", tr("小柚的观察图鉴", "Yuzu’s field guide"));
  document.body.append(dialog);
  document.getElementById("atlas")!.onclick = () => {
    const count = (stage: number) => [...progress.values()].filter((v) => v >= stage).length;
    const total = Object.keys(lessons).length;
    dialog.innerHTML = `<form method="dialog"><button aria-label="${tr("关闭图鉴", "Close guide")}">×</button></form>
 <h2>${tr("小柚的观察图鉴", "Yuzu’s field guide")}</h2><p>${tr("发现 ", "Found ")}${count(1)}　·　${tr("观察 ", "Observed ")}${count(2)}　·　${tr("掌握 ", "Mastered ")}${count(3)} / ${total}</p>
 <progress aria-label="${tr("已掌握", "Mastered")}" value="${count(3)}" max="${total}"></progress>
 <section class="badges">${badges
   .map(({ name, icon, keys }) => {
     const n = keys.filter((k) => level(k) === 3).length;
     return `<article class="${n === keys.length ? "earned" : ""}"><i aria-hidden="true">${icon}</i><strong>${name}</strong><small>${n === keys.length ? tr("已获得", "Earned") : n + " / " + keys.length}</small></article>`;
   })
   .join("")}</section>
 <nav aria-label="${tr("图鉴筛选", "Filter lessons")}"><button aria-pressed="true">${tr("全部", "All")}</button><button aria-pressed="false">${tr("待复习", "Review")}</button><button aria-pressed="false">${tr("未发现", "Unseen")}</button><button aria-pressed="false">${tr("已掌握", "Mastered")}</button></nav>`;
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
        const f = config.facilities.find((f) => {
          if (!f.interior) return false;
          const room = config.interiors[f.interior];
          return (room?.walk?.theme ?? room?.show?.type) === key.split("/")[0];
        });
        if (!f) continue;
        const button = document.createElement("button");
        button.classList.toggle("seen", stage >= 2);
        button.classList.toggle("mastered", stage === 3);
        button.dataset.lesson = key;
        button.innerHTML = `<small>${stage === 3 ? "✓ " : ""}${stages[stage]}　${f.name}</small><b>${name}</b><span>${stage === 3 ? why : question}</span>`;
        const resident = residentByKey.get(key);
        if (resident) {
          const img = new Image(64, 64);
          img.alt = "";
          img.loading = "lazy";
          img.src = resident.photo;
          button.prepend(img);
        }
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
        grid.textContent = ["", tr("暂时没有待复习的题目。", "No lessons to review."), tr("你已经找到所有动物啦！", "You found all the animals!"), tr("答对一道观察题，它就会出现在这里。", "Answer correctly to see your discoveries here.")][filter];
    }
    tabs.forEach((b, i) => b.addEventListener("click", () => render(i)));
    render(0);
    dialog.showModal();
    dialog.scrollTop = 0;
  };
}
