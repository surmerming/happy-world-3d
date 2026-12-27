import { lessons, showLesson } from "./lessons";
/* 步行游览 HUD 与讲解卡：方向键、返回入口按钮、讲解卡与主题互动按钮。 */
import type { HotspotConfig, WalkConfig } from "../../core/types";

type WalkTheme = WalkConfig["theme"];

interface ThemeAction {
  label: string;
  busyLabel: string;
  againLabel: string;
  doneTip: (title: string) => string;
}

interface ThemeText {
  kicker: string;
  tip: string;
  hint: string;
  action?: ThemeAction;
}

const THEME_TEXT: Record<WalkTheme, ThemeText> = {
  aquarium: {
    kicker: "讲解点",
    tip: "继续往前走，还有更多海洋朋友等你发现。",
    hint: "跟着小柚走就会一个个介绍 · 拖动画面环顾 · V 切换自由行走",
  },
  aviary: {
    kicker: "讲解点",
    tip: "仔细听，树梢上还有鸟鸣声。",
    hint: "跟着小柚走就会一个个介绍 · 拖动画面环顾 · V 切换自由行走",
  },
  farm: {
    kicker: "萌宠档案",
    tip: "点上面的按钮，还能给它们喂点好吃的。",
    hint: "跟着小柚走就会一个个介绍 · 拖动画面环顾 · V 切换自由行走",
    action: {
      label: "喂点好吃的",
      busyLabel: "吃得真开心！",
      againLabel: "再喂一次",
      doneTip: (title) => `${title} 吃得津津有味，还开心地蹦了起来。`,
    },
  },
  ocean: {
    kicker: "海洋奇遇",
    tip: "沿着环形路线继续向前，从浅海一路探索到深海。",
    hint: "跟着小柚走就会一个个介绍 · 拖动画面环顾 · V 切换自由行走",
  },
  polar: {
    kicker: "小柚讲解",
    tip: "继续往前走，还能看到更多极地朋友。",
    hint: "跟着小柚走就会一个个介绍 · 拖动画面环顾 · V 切换自由行走",
  },
  gate: {
    kicker: "入口打卡",
    tip: "走到彩虹拱门下抬头看，太阳徽章正闪着光。",
    hint: "跟着小柚走就会一个个介绍 · 拖动画面环顾 · V 切换自由行走",
    action: {
      label: "拍照打卡",
      busyLabel: "茄子！拍好啦",
      againLabel: "再拍一张",
      doneTip: (title) => `闪光灯亮起，${title} 的打卡照拍好啦！`,
    },
  },
  restaurant: {
    kicker: "餐厅探秘",
    tip: "转过头看看南侧入口，遮阳伞餐位就在门外。",
    hint: "跟着小柚走就会一个个介绍 · 拖动画面环顾 · V 切换自由行走",
    action: {
      label: "点儿童套餐",
      busyLabel: "马上就好～",
      againLabel: "再来一份",
      doneTip: (title) => `${title} 香喷喷的儿童套餐端上来啦，还有小鱼饼干！`,
    },
  },
  forest: {
    kicker: "森林笔记",
    tip: "林间还藏着萤火虫和蝴蝶，放慢脚步找一找。",
    hint: "跟着小柚走就会一个个介绍 · 拖动画面环顾 · V 切换自由行走",
    action: {
      label: "点亮萤火灯",
      busyLabel: "萤火虫飞起来啦",
      againLabel: "再点一次",
      doneTip: () => "灯笼亮起来，萤火虫在林间闪闪飞舞。",
    },
  },
  splash: {
    kicker: "戏水小知识",
    tip: "记得给小朋友带一套替换衣服再来玩水。",
    hint: "跟着小柚走就会一个个介绍 · 拖动画面环顾 · V 切换自由行走",
    action: {
      label: "踩水花",
      busyLabel: "水花四溅！",
      againLabel: "再踩一次",
      doneTip: (title) => `${title} 清凉的水花溅了满身，真凉快！`,
    },
  },
  playland: {
    kicker: "游玩指南",
    tip: "玩滑梯要排队，记得抓稳扶手慢慢滑。",
    hint: "跟着小柚走就会一个个介绍 · 拖动画面环顾 · V 切换自由行走",
    action: {
      label: "一起玩球",
      busyLabel: "球池下起彩球雨！",
      againLabel: "再玩一次",
      doneTip: (title) => `${title} 彩球蹦得高高的，笑声传遍乐园。`,
    },
  },
  fossil: {
    kicker: "考古笔记",
    tip: "刷沙子要轻轻的，别把骨头刷坏啦。",
    hint: "跟着小柚走就会一个个介绍 · 拖动画面环顾 · V 切换自由行走",
    action: {
      label: "拿起刷子刷一刷",
      busyLabel: "轻轻刷开沙子…",
      againLabel: "再刷一刷",
      doneTip: (title) => `${title} 沙土被轻轻刷开，化石露出了更多秘密。`,
    },
  },
  service: {
    kicker: "贴心服务",
    tip: "需要帮助就来找服务台，走失广播随时可以播报。",
    hint: "跟着小柚走就会一个个介绍 · 拖动画面环顾 · V 切换自由行走",
    action: {
      label: "领取童车",
      busyLabel: "童车推出来啦",
      againLabel: "再借一辆",
      doneTip: (title) => `${title} 一辆轻便童车已经推到门口啦。`,
    },
  },
};

export function themeHasAction(theme: WalkTheme): boolean {
  return Boolean(THEME_TEXT[theme]?.action);
}

export class WalkCards {
  private root: HTMLElement;
  private hintTimer: number;
  dispose() {
    window.clearTimeout(this.hintTimer);
  }
  private elCard: HTMLElement | null;
  private elHint: HTMLElement | null;
  private actionBtn: HTMLButtonElement | null;
  private cardTip: HTMLElement | null;
  private tourBtn: HTMLButtonElement | null;
  private soundBtn: HTMLButtonElement | null;

  constructor(
    content: HTMLElement,
    private readonly theme: WalkTheme,
  ) {
    const text = THEME_TEXT[theme];
    const hasAction = Boolean(text.action);
    this.root = content;
    if (Object.keys(lessons).some((key) => key.startsWith(theme + "/"))) content.classList.add("observation-walk");
    content.insertAdjacentHTML(
      "beforeend",
      `
      <div class="walk-hud">
        <div class="walk-dpad" aria-label="行走控制">
          <button type="button" class="dp-fwd" data-move="fwd">前</button>
          <button type="button" class="dp-left" data-move="left">左</button>
          <button type="button" class="dp-back" data-move="back">后</button>
          <button type="button" class="dp-right" data-move="right">右</button>
        </div>
        <button type="button" class="walk-reset" data-act="reset">回到入口</button>
        <button type="button" class="walk-tour" data-act="tour" aria-pressed="true">自由行走</button>
        <button type="button" class="walk-sound" data-act="sound" aria-pressed="false">声音 开</button>
      </div>
      <div class="walk-card" hidden>
        <button type="button" class="walk-card-close" data-act="close-card" aria-label="关闭">×</button>
        <p class="walk-card-kicker">${text.kicker}</p>
        <button hidden class="listen" data-act="listen" type="button" aria-label="重听讲解">重听</button>
        <span class="slow" hidden>慢放 ×0.5</span>
        <h3 data-card-title></h3>
        <p data-card-desc></p>
        <div class="observe" aria-live="polite"></div>
        <button type="button" class="walk-feed-btn" data-act="action" ${hasAction ? "" : "hidden"}>${text.action?.label ?? ""}</button>
        <p class="walk-card-tip">${text.tip}</p>
      </div>
      <div class="interior-hint show">${text.hint} · ESC 离开</div>`,
    );
    this.elCard = content.querySelector(".walk-card");
    this.elHint = content.querySelector(".interior-hint");
    this.actionBtn = content.querySelector(".walk-feed-btn");
    this.cardTip = content.querySelector(".walk-card-tip");
    this.tourBtn = content.querySelector(".walk-tour");
    this.soundBtn = content.querySelector(".walk-sound");
    this.hintTimer = window.setTimeout(() => this.elHint?.classList.remove("show"), 6000);
  }

  /** 自动带游 / 自由行走切换后的按钮与 HUD 状态 */
  setTour(on: boolean): void {
    this.root.classList.toggle("tour-mode", on);
    if (this.elHint && this.theme === "ocean") {
      this.elHint.textContent = on ? "跟着小柚环游玻璃地球 · 拖动画面环顾" : "方向键行走 · 拖动环顾 · 点标签看特写";
      this.elHint.classList.add("show");
      window.clearTimeout(this.hintTimer);
      this.hintTimer = window.setTimeout(() => this.elHint?.classList.remove("show"), 4500);
    }
    if (!this.tourBtn) return;
    this.tourBtn.setAttribute("aria-pressed", String(on));
    this.tourBtn.textContent = on ? "自由行走" : "自动带游";
  }

  /** 讲解语音 / 环境音的开关状态 */
  setSound(muted: boolean): void {
    if (!this.soundBtn) return;
    this.soundBtn.setAttribute("aria-pressed", String(muted));
    this.soundBtn.textContent = muted ? "声音 关" : "声音 开";
  }

  open(h: HotspotConfig, theme: WalkTheme, onAnswer: (correct: boolean) => void, replay: () => void = () => {}): void {
    if (!this.elCard) return;
    const text = THEME_TEXT[theme];
    const title = this.elCard.querySelector("[data-card-title]");
    const desc = this.elCard.querySelector("[data-card-desc]");
    if (title) title.textContent = h.title;
    if (desc) desc.textContent = h.desc;
    if (this.actionBtn) {
      this.actionBtn.hidden = !text.action;
      this.actionBtn.disabled = false;
      this.actionBtn.textContent = text.action?.label ?? "";
    }
    if (this.cardTip) this.cardTip.textContent = text.tip;
    showLesson(this.elCard.querySelector(".observe")!, theme + "/" + h.id, onAnswer, replay);
    this.elCard.hidden = false;
  }

  award(name: string) {
    const ribbon = document.createElement("strong");
    ribbon.className = "award";
    ribbon.innerText = "★ 获得「" + name + "」徽章";
    this.elCard?.append(ribbon);
  }
  playback(listen: boolean, slow: boolean) {
    if (!this.elCard) return;
    this.elCard.querySelector(".award")?.remove();
    this.elCard.querySelector<HTMLElement>(".listen")!.hidden = !listen;
    this.elCard.querySelector<HTMLElement>(".slow")!.hidden = !slow;
  }
  close(): void {
    if (this.elCard) this.elCard.hidden = true;
  }

  beginAction(title: string, theme: WalkTheme): void {
    const action = THEME_TEXT[theme].action;
    if (!action) return;
    if (this.actionBtn) {
      this.actionBtn.disabled = true;
      this.actionBtn.textContent = action.busyLabel;
    }
    if (this.cardTip) this.cardTip.textContent = action.doneTip(title);
  }

  endAction(theme: WalkTheme): void {
    const action = THEME_TEXT[theme].action;
    if (!action || !this.actionBtn || this.actionBtn.hidden) return;
    this.actionBtn.disabled = false;
    this.actionBtn.textContent = action.againLabel;
  }

  beginFeed(title: string): void {
    this.beginAction(title, "farm");
  }

  endFeed(): void {
    this.endAction("farm");
  }
}
