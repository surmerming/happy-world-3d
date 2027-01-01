import page from "./page.json";

const key = "park.language";
const query = new URLSearchParams(location.search).get("lang");
function language() {
  if (query === "zh" || query === "en") return query;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export const english = language() === "en";
export const tr = (zh: string, en: string) => (english ? en : zh);
export const voiceFolder = tr("", "en/");

export function setupLanguage() {
  document.documentElement.lang = tr("zh-CN", "en");
  if (english) {
    const labels: Record<string, string> = page;
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = node.textContent?.trim();
      if (text && Object.hasOwn(labels, text)) node.textContent = labels[text];
    }
    for (const el of document.querySelectorAll("[title],[aria-label]")) {
      for (const attr of ["title", "aria-label"]) {
        const text = el.getAttribute(attr);
        if (text && Object.hasOwn(labels, text))
          el.setAttribute(attr, labels[text]);
      }
    }
  }
  const button = document.createElement("button");
  button.className = "language-toggle";
  button.type = "button";
  button.textContent = tr("EN", "中文");
  button.lang = tr("en", "zh-CN");
  button.title = tr("Switch to English", "切换到中文");
  button.setAttribute("aria-label", button.title);
  button.onclick = () => {
    const next = tr("en", "zh");
    const url = new URL(location.href);
    try {
      localStorage.setItem(key, next);
      url.searchParams.delete("lang");
    } catch {
      url.searchParams.set("lang", next);
    }
    // Scene labels and narration are built once for each visit.
    location.replace(url.href);
  };
  document.querySelector(".top-actions")!.prepend(button);
}
