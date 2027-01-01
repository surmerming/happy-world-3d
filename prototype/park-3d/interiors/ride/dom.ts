import { tr } from "../../locale";
/* 乘骑类 DOM：开场卡、状态播放条（视角切换 / 音效开关 / 结束）与操作提示。 */
export interface RideDomRefs {
  elIntro: HTMLElement | null;
  elBar: HTMLElement | null;
  elStatus: HTMLElement | null;
  elViewBtn: HTMLButtonElement | null;
  elHint: HTMLElement | null;
  elSoundBtn: HTMLButtonElement | null;
}

export interface RideDomOptions {
  title: string;
  kicker: string;
  sub: string;
  startLabel: string;
  /** 旧参数：是否为轨道类乘骑（保留兼容，视角按钮现在始终显示） */
  canChase?: boolean;
  hint: string;
  /** 音效默认是否开启（跟随全局静音状态） */
  soundOn?: boolean;
}

export function buildRideDom(content: HTMLElement, opts: RideDomOptions): RideDomRefs {
  const soundOn = opts.soundOn !== false;
  content.innerHTML = `
      <div class="interior-intro ride-intro">
        <p class="interior-kicker">${opts.kicker}</p>
        <h2>${opts.title}</h2>
        <p class="interior-sub">${opts.sub}</p>
        <div class="interior-actions">
          <button type="button" class="btn-primary" data-act="start">${opts.startLabel}</button>
          <button type="button" class="btn-ghost" data-act="exit">${tr("先看外观", "Back to map")}</button>
        </div>
      </div>
      <div class="interior-playbar ride-bar" hidden>
        <span class="ride-bar-status" data-status>${tr("准备出发", "Ready")}</span>
        <button type="button" class="play-toggle ride-view" data-act="view" ${opts.canChase === false ? "hidden" : ""}>${tr("座位视角", "Seat view")}</button>
        <button type="button" class="play-toggle icon-only" data-act="sound" aria-pressed="${soundOn ? "false" : "true"}">${soundOn ? tr("音效 开", "Sound on") : tr("音效 关", "Sound off")}</button>
        <button type="button" class="play-replay" data-act="stop">${tr("结束乘坐", "End ride")}</button>
      </div>
      <div class="interior-hint">${opts.hint}</div>`;
  return {
    elIntro: content.querySelector(".ride-intro"),
    elBar: content.querySelector(".ride-bar"),
    elStatus: content.querySelector("[data-status]"),
    elViewBtn: content.querySelector('[data-act="view"]'),
    elHint: content.querySelector(".interior-hint"),
    elSoundBtn: content.querySelector('[data-act="sound"]'),
  };
}
