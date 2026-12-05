export type Emotion = "happy" | "excited" | "calm" | "sad" | "angry" | "neutral";

export interface EmotionEffect {
  zoom: number;
  speed: number;
  filter: string;
  sfx: "pop" | "whoosh" | "soft" | "none";
}

const LEXICON: [RegExp, Emotion][] = [
  [/haha|lol|funny|love|happy|excited|yay|thanks|thank you|wonderful|amazing|great|best/i, "happy"],
  [/wait what|no way|shocking|wow|hold on|eureka|surprise|oh my/i, "excited"],
  [/calm|relax|quiet|peaceful|slow|mellow|chill/i, "calm"],
  [/sad|sorry|miss|tear|sadness|unfortunate|pain/i, "sad"],
  [/angry|furious|hate|annoy|frustrat|shout|mad|rage/i, "angry"],
];

export function detectEmotion(text: string): Emotion {
  const value = text ?? "";
  for (const [pattern, emotion] of LEXICON) {
    if (pattern.test(value)) return emotion;
  }
  return "neutral";
}

const EFFECTS: Record<Emotion, EmotionEffect> = {
  happy: { zoom: 1.05, speed: 1.05, filter: "saturate(1.05)", sfx: "pop" },
  excited: { zoom: 1.12, speed: 1.18, filter: "saturate(1.2) contrast(1.05)", sfx: "whoosh" },
  calm: { zoom: 1.0, speed: 0.92, filter: "saturate(0.92) brightness(1.02)", sfx: "soft" },
  sad: { zoom: 0.98, speed: 0.85, filter: "saturate(0.65) brightness(0.95)", sfx: "soft" },
  angry: { zoom: 1.08, speed: 1.12, filter: "contrast(1.18) saturate(1.25)", sfx: "whoosh" },
  neutral: { zoom: 1.0, speed: 1, filter: "none", sfx: "none" },
};

export function effectForEmotion(emotion: Emotion, index = 0): EmotionEffect {
  const base = EFFECTS[emotion] ?? EFFECTS.neutral;
  return index % 3 === 2 ? { ...base, zoom: base.zoom + 0.03 } : base;
}

export function captionForClip(
  transcript: { text: string; start: number; end: number }[],
  clipStart: number,
  clipEnd: number
): string {
  const parts = transcript
    .filter((segment) => segment.end > clipStart && segment.start < clipEnd)
    .map((segment) => segment.text.trim())
    .filter(Boolean);
  const joined = parts.join(" ").trim();
  if (!joined) return "";
  return joined.length > 160 ? `${joined.slice(0, 157)}...` : joined;
}
