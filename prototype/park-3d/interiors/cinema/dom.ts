/* 5D 影院 DOM：闪白层、开场卡、播放条、结束卡与操作提示。 */
export interface CinemaDomRefs {
  flashEl: HTMLElement | null;
  elIntro: HTMLElement | null;
  elPlaybar: HTMLElement | null;
  elProgress: HTMLElement | null;
  elTime: HTMLElement | null;
  elPlayBtn: HTMLButtonElement | null;
  elHint: HTMLElement | null;
  elEnd: HTMLElement | null;
}

export function fmtTime(s: number): string {
  const sec = Math.max(0, Math.floor(s));
  return `00:${String(sec).padStart(2, "0")}`;
}

export function buildCinemaDom(content: HTMLElement, film: { title: string; duration: number }): CinemaDomRefs {
  content.innerHTML = `
      <div class="interior-flash"></div>
      <div class="interior-intro">
        <p class="interior-kicker">DOLBY · MOTION · MIST</p>
        <h2>${film.title}</h2>
        <p class="interior-sub">动感座椅 · 水雾 · 环境灯光已就绪，银幕正同步播放 3D 短片。</p>
        <div class="interior-actions">
          <button type="button" class="btn-primary" data-act="seat">入座观影</button>
          <button type="button" class="btn-ghost" data-act="exit">先看外观</button>
        </div>
      </div>
      <div class="interior-playbar" hidden>
        <button type="button" class="play-toggle" data-act="toggle">暂停</button>
        <div class="play-progress"><div class="play-bar"></div></div>
        <span class="play-time">00:00 / ${fmtTime(film.duration)}</span>
        <button type="button" class="play-replay" data-act="replay">重播</button>
      </div>
      <div class="interior-end" hidden>
        <p>放映结束 · 感谢观看《${film.title}》</p>
        <div class="interior-actions">
          <button type="button" class="btn-primary" data-act="replay">再看一次</button>
          <button type="button" class="btn-ghost" data-act="exit">退出影院</button>
        </div>
      </div>
      <div class="interior-hint">拖动画面可环顾影厅 · ESC 退出</div>
    `;
  return {
    flashEl: content.querySelector(".interior-flash"),
    elIntro: content.querySelector(".interior-intro"),
    elPlaybar: content.querySelector(".interior-playbar"),
    elProgress: content.querySelector(".play-bar"),
    elTime: content.querySelector(".play-time"),
    elPlayBtn: content.querySelector(".play-toggle"),
    elHint: content.querySelector(".interior-hint"),
    elEnd: content.querySelector(".interior-end"),
  };
}