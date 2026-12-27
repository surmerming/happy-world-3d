/* 5D 时间轴事件：预计算结束时间，按当前播放进度计算震动 / 水雾强度。 */
import type { TimelineEvent } from "../../core/types";

export type TimedEvent = TimelineEvent & { endAt: number };

export function buildEvents(timeline: TimelineEvent[] | undefined): TimedEvent[] {
  return (timeline ?? []).map((e) => ({ ...e, endAt: e.at + e.duration }));
}

export function activeShake(events: TimedEvent[], t: number): number {
  let amp = 0;
  for (const ev of events) {
    if (ev.type !== "shake") continue;
    if (t >= ev.at && t <= ev.endAt) {
      const p = (t - ev.at) / ev.duration;
      amp = Math.max(amp, (ev.intensity ?? 0.5) * Math.sin(p * Math.PI));
    }
  }
  return amp;
}

export function activeMist(events: TimedEvent[], t: number): number {
  let amp = 0;
  for (const ev of events) {
    if (ev.type !== "mist") continue;
    if (t >= ev.at && t <= ev.endAt) {
      const p = (t - ev.at) / ev.duration;
      amp = Math.max(amp, Math.sin(Math.min(1, p * 1.15) * Math.PI) * (p < 0.12 ? p / 0.12 : 1));
    }
  }
  return amp;
}