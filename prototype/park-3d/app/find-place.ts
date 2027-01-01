import { lessons } from "../interiors/walk/lessons";
import { tr } from "../locale";
import { regionById } from "../world/realm/landmarks";
import type { LegendDeps } from "./legend";

export function findPlace({
  config,
  legendList,
  onPick,
  onFilter,
  legend,
}: LegendDeps) {
  const box = document.createElement("div"),
    input = document.createElement("input"),
    results = document.createElement("div");
  box.className = "find-place";
  input.type = "search";
  input.id = "search";
  input.autocomplete = "off";
  input.placeholder = tr("设施、动物或主题区", "Place, animal or area");
  input.setAttribute("aria-label", input.placeholder);
  input.setAttribute("aria-controls", "searchResults");
  results.id = "searchResults";
  const category = document.createElement("select");
  category.id = "placeCategory";
  category.setAttribute("aria-label", tr("设施分类", "Filter by category"));
  category.add(
    new Option(
      tr("全部项目", "All places") + " · " + config.facilities.length,
      "",
    ),
  );
  for (const [key, cat] of Object.entries(config.categories)) {
    const count = config.facilities.filter((f) => f.category === key).length;
    if (count) category.add(new Option(cat.name + " · " + count, key));
  }
  const reset = document.createElement("button");
  reset.type = "button";
  reset.className = "clear-category";
  reset.hidden = true;
  legend.append(reset);
  let allowed: Set<string> | null = null;
  category.onchange = () => {
    const key = category.value;
    allowed = key
      ? new Set(
          config.facilities.filter((f) => f.category === key).map((f) => f.id),
        )
      : null;
    for (const row of legendList.querySelectorAll<HTMLElement>(
      ".legend-item, .legend-cat",
    )) {
      row.hidden =
        !!allowed &&
        (row.dataset.category
          ? row.dataset.category !== key
          : !allowed.has(row.dataset.id!));
    }
    reset.hidden = !key;
    reset.textContent = key ? config.categories[key].name + " ×" : "";
    reset.setAttribute(
      "aria-label",
      tr("清除分类筛选", "Clear category filter"),
    );
    legendList.scrollTop = 0;
    onFilter(allowed);
    render();
  };
  reset.onclick = () => {
    category.value = "";
    category.dispatchEvent(new Event("change"));
  };
  box.append(category, input, results);
  legendList.before(box);
  const index = config.facilities.map((f) => {
    const room = f.interior ? config.interiors[f.interior] : null;
    const points = (room?.hotspots ?? []).map((h) => ({
      ...h,
      hasLesson: !!lessons[room?.walk?.theme + "/" + h.id],
      terms: (
        h.title +
        (room?.walk?.theme === "restaurant" && h.id === "fish"
          ? " 鱼群 小鱼 fish"
          : "")
      ).toLowerCase(),
    }));
    const title = f.name.toLowerCase();
    return {
      f,
      title,
      points,
      description: [
        f.nameEn,
        config.categories[f.category].name,
        regionById.get(f.id),
        f.summary,
        ...f.tags,
        f.id === "family_service" ? "family center" : "",
      ]
        .join(" ")
        .toLowerCase(),
    };
  });
  function clear() {
    input.value = "";
    results.replaceChildren();
    legendList.style.display = "";
  }
  function render() {
    const query = input.value.trim().toLowerCase();
    if (!query) return clear();
    legendList.style.display = "none";
    results.replaceChildren();
    const matches = index
      .filter(({ f }) => !allowed || allowed.has(f.id))
      .map(({ f, title, points, description }) => {
        const point = points.find((h) => h.terms.includes(query));
        const rank =
          title === query || f.nameEn.toLowerCase() === query
            ? 5
            : title.startsWith(query)
              ? 4
              : title.includes(query)
                ? 3
                : point
                  ? 2
                  : description.includes(query)
                    ? 1
                    : 0;
        return {
          f,
          rank: rank === 2 && point?.hasLesson ? 2.5 : rank,
          point: rank === 2 ? point : undefined,
        };
      })
      .filter((m) => m.rank)
      .sort((a, b) => b.rank - a.rank);
    for (const { f, point } of matches) {
      const button = document.createElement("button"),
        name = document.createElement("span"),
        title = document.createElement("b");
      button.type = "button";
      button.className = "search-item";
      button.dataset.id = f.id;
      button.dataset.stop = point?.id ?? "";
      name.className = "si-name";
      title.textContent = f.name;
      name.append(title);
      button.append(name);
      if (point) button.append(" · " + point.title);
      button.onclick = () => {
        clear();
        onPick(f.id, point?.id);
      };
      results.append(button);
    }
    if (!matches.length && allowed) {
      const all = document.createElement("button");
      all.type = "button";
      all.className = "search-item";
      all.textContent = tr(
        "此分类无结果，搜索全园",
        "No match · Search all places",
      );
      all.onclick = () => reset.click();
      results.append(all);
    } else if (!matches.length)
      results.textContent = tr(
        "没有找到，试试其他名称",
        "Try a different name",
      );
  }
  input.oninput = render;
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing)
      results.querySelector("button")?.click();
    if (e.key === "Escape") {
      clear();
      input.blur();
      e.stopPropagation();
    }
  };
  legend.querySelector("#legendToggle")?.addEventListener("click", clear);
}
