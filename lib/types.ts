export type Ratio = "9:16" | "16:9";

export type ToneId = "sunset" | "mint" | "ocean" | "sand" | "night" | "rose";

export type Transition = "fade" | "slide" | "zoom";

export type SfxType = "pop" | "whoosh" | "soft" | "none";

export type BackgroundMode = "none" | "blur" | "cutout";

export type VisualType = "hero-title" | "stats-chart" | "step-cards" | "code-terminal" | "split-comparison";

export interface VisualData {
  items?: { label: string; value: string | number; note?: string }[];
  lines?: string[];
  before?: string;
  after?: string;
  metric?: number;
  metricLabel?: string;
}

export interface Scene {
  id: string;
  title: string;
  prompt: string;
  duration: number;
  tone: ToneId;
  emoji: string;
  caption: string;
  transition: Transition;
  voiceover: string;
  imageUrl?: string;
  assetId?: string;
  videoStart?: number;
  speed?: number;
  filter?: string;
  sfx?: SfxType;
  zoom?: number;
  visualType?: VisualType;
  visualData?: VisualData;
}

export interface Asset {
  id: string;
  kind: "video" | "audio" | "image";
  name: string;
  url: string;
  size: number;
  duration?: number;
}

import type { VideoTimeline } from "@/types/timeline";

export interface Project {
  id: string;
  name: string;
  ratio: Ratio;
  prompt: string;
  scenes: Scene[];
  timeline?: VideoTimeline;
  autoCaptions: boolean;
  createdAt: number;
  updatedAt: number;
  background?: BackgroundMode;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  at: number;
  model?: string;
}

export const TONE_IDS: ToneId[] = ["sunset", "mint", "ocean", "sand", "night", "rose"];

export function uid(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}
