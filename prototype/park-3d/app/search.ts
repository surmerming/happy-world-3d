import { lessons } from "../interiors/walk/lessons";
/* 顶栏搜索框：按名称、简介与标签过滤设施。 */
import type { ParkConfig } from "../core/types";
import { esc } from "./dom";

export interface SearchDeps {
  config: ParkConfig;
  searchInput: HTMLInputElement;
  searchResults: HTMLElement;
  onPick(id: string, stop?: string): void;
}

export interface SearchApi {
  closeSearch(): void;
}

export function setupSearch(deps: SearchDeps): SearchApi {
  const { config, searchInput, searchResults } = deps;

  const names = config.facilities.map((f) => {
    const interior = f.interior ? config.interiors[f.interior] : undefined;
    const points = (interior?.hotspots ?? []).flatMap((h) => {
      if (interior?.walk?.theme === "restaurant" && h.id === "fish") return [h, { ...h, title: "鱼群" }, { ...h, title: "小鱼" }];
      return [h];
    });
    const terms = [
      f.name,
      f.nameEn,
      f.summary,
      config.categories[f.category]?.name ?? "",
      ...f.tags,
      ...points.map((h) => h.title),
    ];
    return { f, points, theme: interior?.walk?.theme, terms: terms.join(" ").toLowerCase() };
  });
  function closeSearch(): void {
    searchResults.hidden = true;
    searchResults.innerHTML = "";
  }

  function renderSearch(): void {
    const term = searchInput.value.trim().toLowerCase();
    if (!term) {
      closeSearch();
      return;
    }
    function rank(hit: { theme?: string; point?: { title: string; id: string } }) {
      if (!hit.point) return 0;
      return (hit.point.title === term ? 3 : 1) + Number(!!lessons[hit.theme + "/" + hit.point.id]);
    }
    const hits = names
      .filter(({ terms }) => terms.includes(term))
      .map(({ f, points, theme }) => ({
        theme,
        f,
        point: points.find((h) => h.title === term) ?? points.find((h) => term.includes(h.title) || h.title.includes(term)),
      }))
      .sort((a, b) => rank(b) - rank(a))
      .slice(0, 8);
    searchResults.hidden = false;
    if (!hits.length) {
      searchResults.innerHTML = `<div class="search-empty">没有找到“${esc(searchInput.value.trim())}”，试试“鲸鱼”“漂流”“5D”</div>`;
      return;
    }
    searchResults.innerHTML = hits
      .map(({ f, point }) => {
        const cat = config.categories[f.category];
        return `<button class="search-item" type="button" data-id="${f.id}" data-stop="${point?.id ?? ""}" style="--cat:${cat.color}"><span class="si-dot"></span><span class="si-name"><b>${esc(f.name)}</b><i>${esc(f.nameEn)}</i></span><span class="si-sum">${esc(point ? "观察点 · " + point.title : f.summary)}</span></button>`;
      })
      .join("");
  }

  searchInput.placeholder = config.park.searchPlaceholder;
  searchInput.addEventListener("input", renderSearch);
  searchInput.addEventListener("focus", () => {
    if (searchInput.value.trim()) renderSearch();
  });
  searchInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      const first = searchResults.querySelector<HTMLElement>(".search-item");
      if (first?.dataset.id) deps.onPick(first.dataset.id, first.dataset.stop);
    } else if (ev.key === "Escape") {
      searchInput.blur();
      closeSearch();
    }
  });
  searchResults.addEventListener("click", (ev) => {
    const btn = (ev.target as HTMLElement).closest(".search-item") as HTMLElement | null;
    if (btn?.dataset.id) deps.onPick(btn.dataset.id, btn.dataset.stop);
  });
  document.addEventListener("pointerdown", (ev) => {
    const t = ev.target as Node;
    if (!searchResults.contains(t) && t !== searchInput && !searchInput.parentElement?.contains(t)) closeSearch();
  });

  return { closeSearch };
}
