/* 剧场演出 DOM：开场卡、幕次提示、播放条、掌声与操作提示。 */
export interface ShowDomRefs {
  elIntro: HTMLElement | null;
  elBar: HTMLElement | null;
  elActChip: HTMLElement | null;
  elActText: HTMLElement | null;
  elProgress: HTMLElement | null;
  elViewBtn: HTMLButtonElement | null;
  elPauseBtn: HTMLButtonElement | null;
  elApplause: HTMLElement | null;
  elHint: HTMLElement | null;
}

export interface ShowDomOptions {
  title: string;
  kicker: string;
  intro: string;
}

export function buildShowDom(content: HTMLElement, opts: ShowDomOptions): ShowDomRefs {
  content.innerHTML = `
      <div class="interior-intro show-intro">
        <p class="interior-kicker">${opts.kicker}</p>
        <h2>${opts.title}</h2>
        <p class="interior-sub">${opts.intro}</p>
        <div class="interior-actions">
          <button type="button" class="btn-primary" data-act="seat">入座看表演</button>
          <button type="button" class="btn-ghost" data-act="exit">先看外观</button>
        </div>
      </div>
      <div class="show-act-chip" hidden><span data-actname></span></div>
      <div class="interior-playbar show-bar" hidden>
        <span class="show-now" data-actnow>准备开演</span>
        <div class="play-progress"><div class="play-bar" data-progress></div></div>
        <button type="button" class="play-toggle" data-act="view">全景视角</button>
        <button type="button" class="play-toggle" data-sound>静音</button>
        <button type="button" class="play-toggle" data-act="pause">暂停</button>
        <button type="button" class="play-replay" data-act="replay">重演</button>
      </div>
      <div class="show-applause" hidden>全场掌声雷动！</div>
      <div class="interior-hint">入座后拖动画面可环顾四周 · ESC 离开</div>`;
  const now = content.querySelector<HTMLElement>("[data-actnow]");
  if (now) now.textContent = opts.title;
  return {
    elIntro: content.querySelector(".show-intro"),
    elBar: content.querySelector(".show-bar"),
    elActChip: content.querySelector(".show-act-chip"),
    elActText: content.querySelector("[data-actname]"),
    elProgress: content.querySelector("[data-progress]"),
    elViewBtn: content.querySelector('[data-act="view"]'),
    elPauseBtn: content.querySelector('[data-act="pause"]'),
    elApplause: content.querySelector(".show-applause"),
    elHint: content.querySelector(".interior-hint"),
  };
}