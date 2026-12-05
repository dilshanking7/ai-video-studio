export type AspectRatio = "9:16" | "16:9";

export type ZoomEffect = "none" | "punch-in" | "slow-zoom-in" | "zoom-out";

export type TransitionIn = "cut" | "fade" | "slide-up" | "glitch" | "zoom-blur";

export type ColorFilter = "none" | "cinematic-warm" | "moody-dark" | "vibrant-pop";

export type EmotionTag = "hype" | "serious" | "funny" | "emotional";

export interface VideoTimeline {
  aspectRatio: AspectRatio;
  fps: 30;
  durationInFrames: number;
  backgroundConfig: {
    type: "original" | "blur" | "gradient" | "image";
    value: string;
  };
  clips: Array<{
    id: string;
    startFrame: number;
    endFrame: number;
    sourceStartSec: number;
    playbackRate: number;
    zoomEffect: ZoomEffect;
    transitionIn: TransitionIn;
    colorFilter: ColorFilter;
    emotionTag: EmotionTag;
    visualType?: "hero-title" | "stats-chart" | "step-cards" | "code-terminal" | "split-comparison";
    visualData?: {
      items?: { label: string; value: string | number; note?: string }[];
      lines?: string[];
      before?: string;
      after?: string;
      metric?: number;
      metricLabel?: string;
    };
  }>;
  captions: Array<{
    word: string;
    startFrame: number;
    endFrame: number;
    highlightColor: string;
    emoji?: string;
  }>;
  audioTracks: Array<{
    type: "bgm" | "sfx";
    url: string;
    startFrame: number;
    volume: number;
  }>;
}
