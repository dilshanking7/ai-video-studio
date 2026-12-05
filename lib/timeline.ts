import type {
  ColorFilter,
  EmotionTag,
  TransitionIn,
  VideoTimeline,
  ZoomEffect,
} from "@/types/timeline";
import type { Scene } from "@/lib/types";

type CaptionFrame = VideoTimeline["captions"][number];

export const FPS = 30;

const EMOJI_FOR_TAG: Record<EmotionTag, string> = {
  hype: "🔥",
  serious: "🎯",
  funny: "😂",
  emotional: "❤️",
};

const HIGHLIGHT_FOR_TAG: Record<EmotionTag, string> = {
  hype: "#F59E0B",
  serious: "#38BDF8",
  funny: "#F472B6",
  emotional: "#A78BFA",
};

const FALLBACK_FILTER: Record<ColorFilter, string> = {
  none: "none",
  "cinematic-warm": "saturate(0.85) sepia(0.22) contrast(1.05)",
  "moody-dark": "saturate(0.55) brightness(0.78) contrast(1.12)",
  "vibrant-pop": "saturate(1.45) contrast(1.12)",
};

const ZOOM_FOR_EFFECT: Record<ZoomEffect, number> = {
  none: 1,
  "punch-in": 1.12,
  "slow-zoom-in": 1.06,
  "zoom-out": 0.94,
};

const TRANSITION_FOR_SCENE: Record<TransitionIn, Scene["transition"]> = {
  cut: "fade",
  fade: "fade",
  "slide-up": "slide",
  glitch: "zoom",
  "zoom-blur": "zoom",
};

const FILTER_FOR_TAG: Record<EmotionTag, string> = {
  hype: "saturate(1.15) contrast(1.05)",
  serious: "saturate(0.9) contrast(1.05)",
  funny: "saturate(1.1)",
  emotional: "saturate(0.75) brightness(0.95)",
};

export function durationFrames(clips: VideoTimeline["clips"]): number {
  return clips.reduce((total, clip) => total + Math.max(1, clip.endFrame - clip.startFrame), 0);
}

export function createTimeline(aspectRatio: "9:16" | "16:9", durationInFrames: number): VideoTimeline {
  return {
    aspectRatio,
    fps: 30,
    durationInFrames: Math.max(FPS, durationInFrames),
    backgroundConfig: { type: "original", value: "" },
    clips: [],
    captions: [],
    audioTracks: [],
  };
}

export function emotionTagForText(text: string): EmotionTag {
  const value = text.toLowerCase();
  if (/(haha|lol|funny|meme|dil|love|comment|share)/.test(value)) return "funny";
  if (/(sad|sorry|miss|tear|heartbreak|story)/.test(value)) return "emotional";
  if (/(wait|shocking|no way|stop|watch|important|tip|hack|secret|bro)/.test(value)) return "hype";
  return "serious";
}

export function filterFor(clip: VideoTimeline["clips"][number]): string {
  return FALLBACK_FILTER[clip.colorFilter] ?? "none";
}

export function zoomFor(clip: VideoTimeline["clips"][number]): number {
  return ZOOM_FOR_EFFECT[clip.zoomEffect] ?? 1;
}

export function transitionFor(clip: VideoTimeline["clips"][number]): TransitionIn {
  return clip.transitionIn;
}

export function captionText(captions: CaptionFrame[]): string {
  return captions.map((caption) => caption.word).join(" ");
}

/**
 * Auto-edit (silence cuts + Whisper transcript) se timeline banao.
 * Har clip ek kept segment hai, captions words ko us clip ke frame range me
 * distribute hote hain (Whisper chunk timestamps ke aas-paas).
 */
export function timelineFromAutoEdit(params: {
  kept: Array<{ start: number; end: number }>;
  transcript: Array<{ text: string; start: number; end: number }>;
  words?: Array<{ word: string; start: number; end: number }>;
  aspectRatio?: "9:16" | "16:9";
  backgroundType?: "original" | "blur" | "gradient" | "image";
  backgroundValue?: string;
  backgroundUrl?: string;
  videoAssetId?: string;
}): { timeline: VideoTimeline; scenes: Scene[] } {
  const aspectRatio = params.aspectRatio ?? "9:16";
  const clips = params.kept.map((cut, index) => {
    const startFrame = Math.round(cut.start * FPS);
    const endFrame = Math.max(startFrame + FPS, Math.round(cut.end * FPS));
    const text = params.transcript
      .filter((segment) => segment.end > cut.start && segment.start < cut.end)
      .map((segment) => segment.text)
      .join(" ")
      .trim();
    const tag = emotionTagForText(text);

    return {
      id: `clip_${index}_${startFrame}`,
      startFrame,
      endFrame,
      sourceStartSec: Math.round(cut.start * 100) / 100,
      playbackRate: tag === "funny" ? 1.1 : tag === "emotional" ? 0.9 : 1,
      zoomEffect: tag === "hype" ? "punch-in" : tag === "emotional" ? "slow-zoom-in" : "none",
      transitionIn: (["cut", "fade", "slide-up", "glitch", "zoom-blur"] as const)[index % 5],
      colorFilter: tag === "emotional" ? "cinematic-warm" : tag === "hype" ? "vibrant-pop" : "none",
      emotionTag: tag,
    } satisfies VideoTimeline["clips"][number];
  });

  const totalFrames = clips.length === 0 ? FPS : clips[clips.length - 1].endFrame;
  const timeline: VideoTimeline = {
    aspectRatio,
    fps: FPS,
    durationInFrames: totalFrames,
    backgroundConfig: {
      type: params.backgroundType ?? "original",
      value: params.backgroundValue ?? (params.backgroundUrl ?? ""),
    },
    clips,
    captions: [],
    audioTracks: [
      { type: "bgm", url: "synth:bgm-calm", startFrame: 0, volume: 0.18 },
      ...clips.map((clip) => ({
        type: "sfx" as const,
        url: clip.emotionTag === "hype" ? "synth:whoosh" : "synth:pop",
        startFrame: clip.startFrame,
        volume: 0.22,
      })),
    ],
  };

  const wordSource =
    params.words && params.words.length > 0
      ? params.words.map((item) => ({ text: item.word, start: item.start, end: item.end }))
      : params.transcript.flatMap((segment) =>
          segment.text.split(/\s+/).filter(Boolean).map((word) => ({
            text: word,
            start: segment.start,
            end: segment.end,
          }))
        );

  for (const item of wordSource) {
    const clip = clips.find(
      (entry) => item.end > entry.startFrame / FPS && item.start < entry.endFrame / FPS
    );
    if (!clip) continue;
    timeline.captions.push({
      word: item.text,
      startFrame: Math.max(clip.startFrame, Math.round(item.start * FPS)),
      endFrame: Math.max(clip.startFrame + 1, Math.min(clip.endFrame, Math.round(item.end * FPS))),
      highlightColor: HIGHLIGHT_FOR_TAG[clip.emotionTag],
      emoji: clip.emotionTag === "hype" ? "🔥" : clip.emotionTag === "funny" ? "😂" : undefined,
    });
  }

  return { timeline, scenes: timelineToScenes(timeline, params.videoAssetId) };
}

export function timelineToScenes(timeline: VideoTimeline, videoAssetId?: string): Scene[] {
  const FALLBACK_VISUALS: Scene["visualType"][] = ["hero-title", "stats-chart", "step-cards", "code-terminal", "split-comparison"];
  return timeline.clips.map((clip, index) => ({
    id: clip.id,
    title: `Clip ${timeline.clips.indexOf(clip) + 1}`,
    prompt: captionText(timeline.captions.filter((c) => c.startFrame >= clip.startFrame && c.endFrame <= clip.endFrame)) ||
      clip.emotionTag,
    duration: Math.max(1, (clip.endFrame - clip.startFrame) / FPS),
    tone: "sunset",
    emoji: EMOJI_FOR_TAG[clip.emotionTag],
    caption: captionText(
      timeline.captions.filter((caption) => caption.startFrame >= clip.startFrame && caption.endFrame <= clip.endFrame)
    ),
    transition: TRANSITION_FOR_SCENE[clip.transitionIn],
    voiceover: "",
    assetId: videoAssetId,
    videoStart: clip.sourceStartSec,
    speed: clip.playbackRate,
    filter: filterFor(clip),
    sfx: clip.emotionTag === "hype" ? "whoosh" : clip.emotionTag === "emotional" ? "soft" : "none",
    zoom: zoomFor(clip),
    visualType: clip.visualType ?? FALLBACK_VISUALS[index % FALLBACK_VISUALS.length],
    visualData: clip.visualData,
  }));
}

export function clipAtFrame(timeline: VideoTimeline, frame: number) {
  return timeline.clips.find((clip) => frame >= clip.startFrame && frame < clip.endFrame) ?? null;
}

export function activeCaptionAtFrame(timeline: VideoTimeline, frame: number) {
  return timeline.captions.find((caption) => frame >= caption.startFrame && frame < caption.endFrame) ?? null;
}

export function validateTimeline(timeline: VideoTimeline): string | null {
  if (!timeline.clips.length) return "Timeline me koi clip nahi hai.";
  let previousEnd = 0;
  for (const clip of timeline.clips) {
    if (clip.startFrame < 0 || clip.endFrame <= clip.startFrame) return "Ek clip ke frames galat hain.";
    if (clip.startFrame < previousEnd) return "Clips ek doosre ke saath overlap kar rahe hain.";
    if (![0.25, 0.5, 0.75, 1, 1.25, 1.5].includes(clip.playbackRate)) {
      return "playbackRate 0.25–1.5 ke beech hona chahiye.";
    }
    previousEnd = clip.endFrame;
  }
  if (timeline.durationInFrames < previousEnd) return "durationInFrames clips se chhoti hai.";
  if (timeline.fps !== 30) return "fps 30 hona chahiye.";
  return null;
}

export function applyRuleBasedPatch(timeline: VideoTimeline, instruction: string): VideoTimeline {
  const text = instruction.toLowerCase();
  let next = timeline;

  if (/(background|bg)[^.]{0,20}(blur hata|blur hatao|remove|off|hatao|durâ?n)|blur[^.]{0,20}(hata|remove|off)/.test(text)) {
    next = { ...next, backgroundConfig: { type: "original", value: "" } };
  } else if (/background[^.]{0,20}(blur|blur karo|blur kijiye)/.test(text)) {
    next = { ...next, backgroundConfig: { type: "blur", value: "" } };
  } else if (/gradient/.test(text)) {
    next = { ...next, backgroundConfig: { type: "gradient", value: "#111827" } };
  }

  if (/(green|hara|hara?|hara?).{0,20}(caption|text)|caption[^.]{0,20}green/.test(text) || /caption.{0,10}green/.test(text)) {
    next = { ...next, captions: next.captions.map((caption) => ({ ...caption, highlightColor: "#22C55E" })) };
  }

  if (/captions (off|band|na)/.test(text)) {
    next = { ...next, captions: [] };
  }

  if (/slow.?mo|slow motion/.test(text)) {
    next = { ...next, clips: next.clips.map((clip, index) => (index === 0 ? { ...clip, playbackRate: 0.5 } : clip)) };
  }
  if (/(punch|zoom in|zoom-in)/.test(text)) {
    next = { ...next, clips: next.clips.map((clip, index) => (index === 0 ? { ...clip, zoomEffect: "punch-in" } : clip)) };
  }
  if (/(fast|speed up|1\.5)/.test(text)) {
    next = { ...next, clips: next.clips.map((clip, index) => (index === 0 ? { ...clip, playbackRate: 1.5 } : clip)) };
  }

  return validateTimeline(next) === null ? next : timeline;
}

export function applyClipPatch(
  timeline: VideoTimeline,
  clipId: string,
  patch: Partial<VideoTimeline["clips"][number]>
): VideoTimeline {
  const clips = timeline.clips.map((clip) => (clip.id === clipId ? { ...clip, ...patch } : clip));
  const next = { ...timeline, clips };
  return validateTimeline(next) ? timeline : next;
}

export function setBackground(timeline: VideoTimeline, type: VideoTimeline["backgroundConfig"]["type"], value = ""): VideoTimeline {
  return { ...timeline, backgroundConfig: { type, value } };
}

export function exportTimelineJson(timeline: VideoTimeline): string {
  return JSON.stringify(timeline, null, 2);
}
