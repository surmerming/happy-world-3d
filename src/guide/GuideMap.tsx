import { useEffect, useRef } from "react";
import { mountGuide } from "./guide";
import "./guide.css";

interface Props {
  lang: number;
  catalogCount: number;
  onVisit: (animalId: number) => void;
  onOpenCatalog: () => void;
  onToggleLang: () => void;
}

/** 3D 导览图首页：舞台骨架由 React 渲染，交互与 Three.js 场景由 mountGuide 接管 */
export default function GuideMap(props: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<ReturnType<typeof mountGuide> | null>(null);
  const optsRef = useRef(props);
  optsRef.current = props;

  useEffect(() => {
    const root = rootRef.current!;
    let cancelled = false;
    let api: ReturnType<typeof mountGuide> | null = null;
    // 先让加载层完成绘制，再在下一帧搭建 3D 场景
    const raf = requestAnimationFrame(() => {
      if (cancelled) return;
      api = mountGuide(root, {
        lang: optsRef.current.lang,
        onVisit: (id: number) => optsRef.current.onVisit(id),
        onOpenCatalog: () => optsRef.current.onOpenCatalog(),
      });
      apiRef.current = api;
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      api?.dispose();
      apiRef.current = null;
    };
  }, []);

  useEffect(() => {
    apiRef.current?.setLang(props.lang);
  }, [props.lang]);

  return (
    <div id="app" ref={rootRef}>
      <div id="stage">
        <canvas id="gl" />
        <div className="pins" id="pins" />
      </div>

      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M4 20V9.5L12 4l8 5.5V20"
                stroke="#f6e7bd"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M9 20v-5.2h6V20"
                stroke="#f6e7bd"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="9.6" r="1.5" fill="#f6e7bd" />
            </svg>
          </div>
          <div>
            <h1 id="brandTitle" />
            <p id="brandSub" />
          </div>
        </div>
        <div className="top-spacer"></div>
        <div className="search-wrap">
          <div className="search-box">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" stroke="#5d6a58" strokeWidth="2" />
              <path
                d="m16 16 4.5 4.5"
                stroke="#5d6a58"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <input id="search" type="search" autoComplete="off" />
            <kbd>/</kbd>
          </div>
          <div className="search-results" id="searchResults" />
        </div>
        <div className="top-actions">
          <button
            className="tb-btn"
            id="guideBook"
            type="button"
            onClick={() => props.onOpenCatalog()}
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="tb-text" id="guideBookText" />
            <b>{props.catalogCount}</b>
          </button>
          <button
            className="tb-btn tb-lang"
            id="guideLang"
            type="button"
            onClick={() => props.onToggleLang()}
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M2 12h20 M12 2q-9 10 0 20q9-10 0-20"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="tb-text" id="guideLangText">
              {props.lang ? "EN" : "中文"}
            </span>
          </button>
        </div>
        <button className="train-btn" id="trainBtn" type="button">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="4"
              y="6"
              width="13"
              height="10"
              rx="2.2"
              stroke="#fff8ea"
              strokeWidth="1.7"
            />
            <path
              d="M17 9h2.2l1.8 3.2V16H17"
              stroke="#fff8ea"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <circle cx="8" cy="17.4" r="1.7" fill="#fff8ea" />
            <circle cx="14" cy="17.4" r="1.7" fill="#fff8ea" />
            <path
              d="M7 11h5M4 9V7.5h3"
              stroke="#fff8ea"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <span id="trainBtnLabel" />
        </button>
      </header>

      <aside className="legend" id="legend">
        <h3>
          <span id="legendTitle" />
          <button id="legendToggle" type="button" />
        </h3>
        <div className="legend-body">
          <div className="legend-list" id="legendList" />
          <div className="legend-divider" />
          <div className="legend-key">
            <svg viewBox="0 0 26 14">
              <path
                d="M2 7h22"
                stroke="#a83f2b"
                strokeWidth="2.2"
                strokeDasharray="5 3"
              />
              <circle cx="13" cy="7" r="2.6" fill="#a83f2b" />
            </svg>
            <span id="legendTrainKey" />
          </div>
          <div className="legend-key">
            <svg viewBox="0 0 26 14">
              <path
                d="M2 9c4-5 8 2 12-3s7 2 10-1"
                stroke="#8a6a3f"
                strokeWidth="2.4"
                fill="none"
                strokeLinecap="round"
              />
            </svg>
            <span id="legendWalkKey" />
          </div>
        </div>
      </aside>

      <div className="zoom-ctl">
        <button id="zoomIn" type="button">
          +
        </button>
        <button id="zoomOut" type="button">
          −
        </button>
        <button id="zoomReset" type="button">
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <button id="autoRotate" type="button">
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M20 12a8 8 0 1 1-2.6-5.9"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M20 4v4.5h-4.5"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      <div className="hint" id="hint" />

      <aside className="detail" id="detail" aria-live="polite" />

      <div className="view-switch" id="viewSwitch" role="group">
        <button type="button" data-view="fp" className="on" aria-pressed="true">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M3 13c2.5-4.5 5.5-6.5 9-6.5s6.5 2 9 6.5c-2.5 4.5-5.5 6.5-9 6.5S5.5 17.5 3 13Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <circle
              cx="12"
              cy="13"
              r="2.6"
              stroke="currentColor"
              strokeWidth="1.8"
            />
          </svg>
          <span id="viewFpLabel" />
        </button>
        <button type="button" data-view="overview" aria-pressed="false">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 3l8 4.2v8.4L12 20l-8-4.4V7.2L12 3Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M4.4 7.4 12 12l7.6-4.6M12 12v8"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
          <span id="viewOvLabel" />
        </button>
      </div>

      <div className="narration" id="narration">
        <img id="narImg" alt="" />
        <div>
          <small id="narKind" />
          <strong id="narTitle" />
          <p id="narText" />
        </div>
      </div>

      <div className="train-dock" id="trainDock">
        <div className="td-top">
          <div className="td-loco">
            <svg viewBox="0 0 40 40" fill="none">
              <rect x="4" y="12" width="20" height="15" rx="3" fill="#b5432e" />
              <rect
                x="7"
                y="15"
                width="6"
                height="5"
                rx="1.2"
                fill="#fbe9c4"
              />
              <rect
                x="15"
                y="15"
                width="6"
                height="5"
                rx="1.2"
                fill="#fbe9c4"
              />
              <path
                d="M24 17h5.5l4 5.5V27H24"
                fill="#d19a3f"
              />
              <rect
                x="27"
                y="19"
                width="4"
                height="4"
                rx="1"
                fill="#fbe9c4"
              />
              <rect
                x="18"
                y="8"
                width="5"
                height="6"
                rx="1.5"
                fill="#7a4a20"
              />
              <circle cx="10" cy="29" r="3.4" fill="#3a3226" />
              <circle cx="10" cy="29" r="1.4" fill="#f3e6c8" />
              <circle cx="21" cy="29" r="3.4" fill="#3a3226" />
              <circle cx="21" cy="29" r="1.4" fill="#f3e6c8" />
              <circle cx="31" cy="29" r="3.4" fill="#3a3226" />
              <circle cx="31" cy="29" r="1.4" fill="#f3e6c8" />
            </svg>
          </div>
          <div className="td-now">
            <small id="tdKind" />
            <strong id="tdNow" />
            <span id="tdSub" />
          </div>
          <div className="td-ctrls">
            <button className="td-icon" id="tdPlay" type="button">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1.2" />
                <rect x="14" y="5" width="4" height="14" rx="1.2" />
              </svg>
            </button>
            <button className="td-speed" id="tdSpeed" type="button" />
            <button className="td-icon td-exit" id="tdExit" type="button">
              <svg viewBox="0 0 24 24" fill="none">
                <path
                  d="M6 6l12 12M18 6 6 18"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </div>
        <div className="td-progress">
          <i id="tdBar" />
        </div>
        <div className="td-stations" id="tdStations" />
      </div>

      <div className="tip" id="tip" />

      <div id="loading">
        <div className="ld-card" id="loadingCard">
          <div className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M4 20V9.5L12 4l8 5.5V20"
                stroke="#f6e7bd"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M9 20v-5.2h6V20"
                stroke="#f6e7bd"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="9.6" r="1.5" fill="#f6e7bd" />
            </svg>
          </div>
          <strong id="loadingTitle" />
          <span id="loadingSub" />
          <div className="ld-bar">
            <i />
          </div>
        </div>
      </div>
    </div>
  );
}