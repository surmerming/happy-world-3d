import { tr } from "../../locale";
/* 5D 影院 DOM：闪白层、开场卡、播放条、结束卡与操作提示。 */
export interface CinemaDomRefs {
  flashEl: HTMLElement | null;
  elIntro: HTMLElement | null;
  elPlaybar: HTMLElement | null;
  elProgress: HTMLElement | null;
  elTime: HTMLElement | null;
  elPlayBtn: HTMLButtonElement | null;

  elEnd: HTMLElement | null;
}

export function fmtTime(s: number): string {
  const sec = Math.max(0, Math.floor(s));
  const pad = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(sec / 3600);
  return `${hours ? hours + ":" : ""}${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`;
}

export function buildCinemaDom(content: HTMLElement, film: { title: string; duration: number }): CinemaDomRefs {
  content.innerHTML = `
      <div class="interior-flash"></div>
      <div class="interior-intro">
        <p class="interior-kicker">5D CINEMA</p>
        <h2>${film.title}</h2>
        <p class="interior-sub">${tr("默认平稳观影，入座后可开启动感特效。", "Turn on motion effects after taking your seat.")}</p>
        <div class="interior-actions">
          <button type="button" class="btn-primary" data-act="seat">${tr("入座观影", "Take a seat")}</button>
          <button type="button" class="btn-ghost" data-act="exit">${tr("先看外观", "Back to map")}</button>
        </div>
      </div>
      <div class="interior-playbar cinema-bar" hidden>
        <button type="button" class="play-toggle" data-act="toggle">${tr("暂停", "Pause")}</button>
        <div class="play-progress"><div class="play-bar"></div></div>
        <span class="play-time">00:00 / ${fmtTime(film.duration)}</span>
        <button type="button" class="play-replay" data-act="replay">${tr("重播", "Replay")}</button>
        <button type="button" class="play-toggle" data-act="effects" aria-pressed="false">${tr("动感关", "Motion off")}</button>
        <button type="button" class="play-toggle" data-act="immerse">${tr("沉浸观影", "Cinema mode")}</button>
      </div>
      <div class="interior-end" hidden>
        <p>${tr("放映结束 · 感谢观看", "Thanks for watching ")}《${film.title}》</p>
        <div class="interior-actions">
          <button type="button" class="btn-primary" data-act="replay">${tr("再看一次", "Replay")}</button>
          <button type="button" class="btn-ghost" data-act="exit">${tr("退出影院", "Exit cinema")}</button>
        </div>
      </div>
      <button type="button" class="play-toggle cinema-return" data-act="return" title="Esc ${tr("返回影厅", "Back to theater")}">‹ ${tr("返回影厅", "Back to theater")}</button>
    `;
  return {
    flashEl: content.querySelector(".interior-flash"),
    elIntro: content.querySelector(".interior-intro"),
    elPlaybar: content.querySelector(".interior-playbar"),
    elProgress: content.querySelector(".play-bar"),
    elTime: content.querySelector(".play-time"),
    elPlayBtn: content.querySelector('[data-act="toggle"]'),

    elEnd: content.querySelector(".interior-end"),
  };
}