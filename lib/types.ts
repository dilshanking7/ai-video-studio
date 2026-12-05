export type Ratio = "9:16" | "16:9";

export type ToneId = "sunset" | "mint" | "ocean" | "sand" | "night" | "rose";

export type Transition = "fade" | "slide" | "zoom";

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
}

export interface Project {
  id: string;
  name: string;
  ratio: Ratio;
  prompt: string;
  scenes: Scene[];
  autoCaptions: boolean;
  createdAt: number;
  updatedAt: number;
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
