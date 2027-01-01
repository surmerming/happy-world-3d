/* 讲解语音：scripts/park/qwen-voice.py 用本地 Qwen3-TTS 预生成的 mp3，按「展区 + 讲解点」取用。
   没有生成过语音（或离线）时安静退化为纯气泡，不报错。 */
import { voiceFolder } from "../../locale";
import type { InteriorContext } from "../common";

export interface GuideClip {
  url: string;
  dur: number;
}

/** key = 讲解点 id */
export type GuideVoiceMap = Map<string, GuideClip>;

interface VoiceIndex {
  speaker?: string;
  clips?: Record<string, { file: string; dur: number; title?: string }>;
}

/** 从 baseUrl 里取展区 id：interior 配置的 glb 名字和 interiors 的 key 是一致的 */
export function interiorIdOf(ctx: InteriorContext): string {
  const glb = ctx.cfg.glb ?? "";
  return (glb.split("/").pop() ?? "").replace(/\.glb$/i, "");
}

export async function loadGuideVoice(ctx: InteriorContext): Promise<GuideVoiceMap> {
  const map: GuideVoiceMap = new Map();
  try {
    const base = `${ctx.baseUrl}guide-voice/${voiceFolder}`;
    const res = await fetch(`${base}index.json`);
    if (!res.ok) return map;
    const data = (await res.json()) as VoiceIndex;
    const id = interiorIdOf(ctx);
    for (const [key, clip] of Object.entries(data.clips ?? {})) {
      const [interiorId, hotspotId] = key.split("/");
      if (interiorId !== id || !hotspotId) continue;
      map.set(hotspotId, { url: base + clip.file, dur: clip.dur });
    }
  } catch {
    // 没有语音资源就只出气泡
  }
  return map;
}
