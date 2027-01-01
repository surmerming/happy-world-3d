import { residentByKey } from "./residents";
import { tr } from "../../locale";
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

const mantaStudy = tr("慢看胸鳍起伏", "Watch the fins ripple");
const grazingStudy = tr("慢看咀嚼", "Watch chewing");
const studies: Record<string, string> = {
  "aquarium/manta": mantaStudy,
  "ocean/manta": mantaStudy,
  "aquarium/turtle": tr("慢看前鳍划水", "Watch front flippers"),
  "farm/sheep": grazingStudy,
  "farm/pony": grazingStudy,
  "farm/alpaca": grazingStudy,
  "farm/duck": tr("慢看探水", "Watch dabbling"),
};

const tourHint = tr("跟着小柚走就会一个个介绍 · 拖动画面环顾 · V 切换自由行走", "Follow Yuzu · Drag to look · V to walk freely");
const THEME_TEXT: Record<WalkTheme, ThemeText> = {
  aquarium: {
    kicker: tr("讲解点", "Guide"),
    tip: tr("继续往前走，还有更多海洋朋友等你发现。", "Keep exploring to meet more sea creatures."),
    hint: tourHint,
  },
  aviary: {
    kicker: tr("讲解点", "Guide"),
    tip: tr("仔细听，树梢上还有鸟鸣声。", "Listen for birds in the treetops."),
    hint: tourHint,
  },
  savanna: {
    kicker: tr("草原观察", "Savanna field notes"),
    tip: tr("沿木栈道寻找下一位草原朋友。", "Follow the boardwalk to your next animal."),
    hint: tourHint,
  },
  farm: {
    kicker: tr("萌宠档案", "Animal profile"),
    tip: tr("点上面的按钮，还能给它们喂点好吃的。", "Tap to feed your new friend."),
    hint: tourHint,
    action: {
      label: tr("喂点好吃的", "Feed"),
      busyLabel: tr("吃得真开心！", "Yum!"),
      againLabel: tr("再喂一次", "Feed again"),
      doneTip: (title) => `${title} ${tr("注意到食物了，看看它怎么回应。", "noticed the food. Watch how it responds!")}`,
    },
  },
  ocean: {
    kicker: tr("海洋奇遇", "Ocean Wonder"),
    tip: tr("沿着环形路线继续向前，从浅海一路探索到深海。", "Follow the loop from the shallows to the deep sea."),
    hint: tourHint,
  },
  polar: {
    kicker: tr("小柚讲解", "Yuzu’s guide"),
    tip: tr("继续往前走，还能看到更多极地朋友。", "Keep going to meet more polar animals."),
    hint: tourHint,
  },
  gate: {
    kicker: tr("入口打卡", "Photo spot"),
    tip: tr("站在广场中央，看看哪座拱门最高。", "Which arch is tallest?"),
    hint: tourHint,
    action: {
      label: tr("拍照打卡", "Take a photo"),
      busyLabel: tr("茄子！拍好啦", "Got it!"),
      againLabel: tr("再拍一张", "Take another"),
      doneTip: (title) => `${tr("闪光灯亮起，", "Photo taken at ")}${title} ${tr("的打卡照拍好啦！", "!")}`,
    },
  },
  restaurant: {
    kicker: tr("餐厅探秘", "Dining guide"),
    tip: tr("转过头看看南侧入口，遮阳伞餐位就在门外。", "Look for umbrellas outside the south entrance."),
    hint: tourHint,
    action: {
      label: tr("点儿童套餐", "Order kids’ meal"),
      busyLabel: tr("马上就好～", "Coming up!"),
      againLabel: tr("再来一份", "Order again"),
      doneTip: (title) => `${title} ${tr("香喷喷的儿童套餐端上来啦，还有小鱼饼干！", "Your meal is ready, with fish crackers!")}`,
    },
  },
  forest: {
    kicker: tr("森林笔记", "Forest notes"),
    tip: tr("林间还藏着萤火虫和蝴蝶，放慢脚步找一找。", "Look for fireflies and butterflies."),
    hint: tourHint,
    action: {
      label: tr("点亮萤火灯", "Light lantern"),
      busyLabel: tr("萤火虫飞起来啦", "Fireflies!"),
      againLabel: tr("再点一次", "Light again"),
      doneTip: () => tr("灯笼亮起来，萤火虫在林间闪闪飞舞。", "Fireflies sparkle among the trees."),
    },
  },
  splash: {
    kicker: tr("戏水小知识", "Splash tips"),
    tip: tr("记得给小朋友带一套替换衣服再来玩水。", "Bring a change of clothes for water play."),
    hint: tourHint,
    action: {
      label: tr("踩水花", "Splash"),
      busyLabel: tr("水花四溅！", "Splish splash!"),
      againLabel: tr("再踩一次", "Splash again"),
      doneTip: (title) => `${title} ${tr("清凉的水花溅了满身，真凉快！", "· What a refreshing splash!")}`,
    },
  },
  playland: {
    kicker: tr("游玩指南", "Play tips"),
    tip: tr("玩滑梯要排队，记得抓稳扶手慢慢滑。", "Wait your turn and hold the handrails."),
    hint: tourHint,
    action: {
      label: tr("一起玩球", "Play ball"),
      busyLabel: tr("球池下起彩球雨！", "It’s raining balls!"),
      againLabel: tr("再玩一次", "Play again"),
      doneTip: (title) => `${title} ${tr("彩球蹦得高高的，笑声传遍乐园。", "· The balls bounce high in the air!")}`,
    },
  },
  fossil: {
    kicker: tr("考古笔记", "Dig notes"),
    tip: tr("刷沙子要轻轻的，别把骨头刷坏啦。", "Brush gently to protect the bones."),
    hint: tourHint,
    action: {
      label: tr("拿起刷子刷一刷", "Brush sand"),
      busyLabel: tr("轻轻刷开沙子…", "Brushing…"),
      againLabel: tr("再刷一刷", "Brush again"),
      doneTip: (title) => `${title} ${tr("沙土被轻轻刷开，化石露出了更多秘密。", "· More fossils appear under the sand.")}`,
    },
  },
  service: {
    kicker: tr("贴心服务", "Family services"),
    tip: tr("需要帮助就来找服务台，走失广播随时可以播报。", "Visit the desk for help or a missing child announcement."),
    hint: tourHint,
    action: {
      label: tr("领取童车", "Get stroller"),
      busyLabel: tr("童车推出来啦", "Ready!"),
      againLabel: tr("再借一辆", "Get another"),
      doneTip: (title) => `${title} ${tr("一辆轻便童车已经推到门口啦。", "· Your stroller is at the entrance.")}`,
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
        <div class="walk-dpad" aria-label="${tr("行走控制", "Movement")}">
          <button type="button" class="dp-fwd" data-move="fwd">${tr("前", "↑")}</button>
          <button type="button" class="dp-left" data-move="left">${tr("左", "←")}</button>
          <button type="button" class="dp-back" data-move="back">${tr("后", "↓")}</button>
          <button type="button" class="dp-right" data-move="right">${tr("右", "→")}</button>
        </div>
        <button type="button" class="walk-reset" data-act="reset">${tr("回到入口", "Entrance")}</button>
        <button type="button" class="walk-tour" data-act="tour" aria-pressed="true">${tr("自由行走", "Free walk")}</button>
        <button type="button" class="walk-sound" data-act="sound" aria-pressed="false">${tr("声音 开", "Sound on")}</button>
      </div>
      ${theme === "playland" ? `
        <button type="button" class="swing-start" data-act="swing">${tr("荡秋千", "Swing ride")}</button>
        <div class="swing-controls">
          <button type="button" data-act="swing-view">${tr("第一人称", "Rider view")}</button>
          <button type="button" data-act="swing-height">${tr("荡高一点", "Go higher")}</button>
          <button type="button" data-act="swing-exit">${tr("下秋千", "Get off")}</button>
        </div>` : ""}
      <div class="walk-card" hidden>
        <button type="button" class="walk-card-close" data-act="close-card" aria-label="${tr("关闭", "Close")}">×</button>
        <p class="walk-card-kicker">${text.kicker}</p>
        <button hidden class="listen" data-act="listen" type="button" aria-label="${tr("重听讲解", "Replay narration")}">${tr("重听", "Listen")}</button>
        <button hidden class="listen study" data-act="study" type="button"></button>
        <span class="slow" hidden>${tr("慢放 ×0.5", "Slow ×0.5")}</span>
        <h3 data-card-title></h3>
        <p data-card-desc></p>
        <div class="observe" aria-live="polite"></div>
        <button type="button" class="walk-feed-btn" data-act="action" ${hasAction ? "" : "hidden"}>${text.action?.label ?? ""}</button>
        <p class="walk-card-tip">${text.tip}</p>
      </div>
      <div class="interior-hint show">${text.hint} · ESC ${tr("离开", "Exit")}</div>`,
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
      this.elHint.textContent = on ? tr("跟着小柚逛深海长廊 · 拖动画面环顾", "Follow Yuzu · Drag to look around") : tr("方向键行走 · 拖动环顾 · 点标签看特写", "Arrows to walk · Drag to look · Tap a label");
      this.elHint.classList.add("show");
      window.clearTimeout(this.hintTimer);
      this.hintTimer = window.setTimeout(() => this.elHint?.classList.remove("show"), 4500);
    }
    if (!this.tourBtn) return;
    this.tourBtn.setAttribute("aria-pressed", String(on));
    this.tourBtn.textContent = on ? tr("自由行走", "Free walk") : tr("自动带游", "Guided tour");
  }

  /** 讲解语音 / 环境音的开关状态 */
  setSound(muted: boolean): void {
    if (!this.soundBtn) return;
    this.soundBtn.setAttribute("aria-pressed", String(muted));
    this.soundBtn.textContent = muted ? tr("声音 关", "Sound off") : tr("声音 开", "Sound on");
  }

  open(h: HotspotConfig, theme: WalkTheme, onAnswer: (correct: boolean) => void, replay: () => void = () => {}): void {
    if (!this.elCard) return;
    const text = THEME_TEXT[theme];
    const title = this.elCard.querySelector("[data-card-title]");
    const desc = this.elCard.querySelector("[data-card-desc]");
    if (title) title.textContent = h.title;
    if (desc) desc.textContent = h.desc;
    const swing = theme === "playland" && h.id === "swing";
    if (this.actionBtn) {
      this.actionBtn.hidden = !text.action || residentByKey.has(theme + "/" + h.id);
      this.actionBtn.disabled = false;
      this.actionBtn.textContent = swing ? tr("荡秋千", "Swing ride") : text.action?.label ?? "";
    }
    const key = theme + "/" + h.id;
    if (this.cardTip) {
      this.cardTip.classList.toggle("watch-motion", ["farm/duck", "aquarium/turtle", "aquarium/manta"].includes(key));
      this.cardTip.textContent = residentByKey.has(key) ? tr("拖动画面，仔细看看。", "Drag to look around.") : key === "aquarium/turtle" || key === "aquarium/manta"
        ? tr("停下划鳍时，它还会向前滑多远？", "How far does it glide when its fins stop moving?")
        : key === "farm/duck"
        ? tr("小鸭低头时，水纹从哪里冒出来？看看嘴边，再看看身后。", "When the duck dips, where do ripples start? Watch its bill and its wake.")
        : swing ? tr("坐稳抓好，试试第一人称视角吧！", "Hold on and try the rider view!") : text.tip;
    }
    const study = this.elCard.querySelector<HTMLButtonElement>(".study")!;
    study.hidden = !studies[key] || !!lessons[key];
    study.textContent = studies[key] ?? "";
    showLesson(this.elCard.querySelector(".observe")!, key, onAnswer, replay);
    this.elCard.hidden = false;
  }

  award(name: string) {
    const ribbon = document.createElement("strong");
    ribbon.className = "award";
    ribbon.innerText = "★ " + tr("获得「", "Earned “") + name + tr("」徽章", "” badge");
    this.elCard?.append(ribbon);
  }
  setSlow(slow: boolean) {
    if (!this.elCard) return;
    this.elCard.querySelector<HTMLElement>(".slow")!.hidden = !slow;
    this.elCard.querySelector<HTMLElement>(".study")!.setAttribute("aria-pressed", String(slow));
  }
  playback(listen: boolean, slow: boolean) {
    if (!this.elCard) return;
    this.elCard.querySelector(".award")?.remove();
    this.elCard.querySelector<HTMLElement>(".listen")!.hidden = !listen;
    this.setSlow(slow);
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
    if (this.cardTip && !this.cardTip.classList.contains("watch-motion")) this.cardTip.textContent = action.doneTip(title);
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
