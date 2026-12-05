import { Project, Scene, ToneId, Transition, uid } from "./types";

const TONE_CYCLE: ToneId[] = ["sunset", "mint", "ocean", "sand", "night", "rose"];
const TRANSITIONS: Transition[] = ["fade", "slide", "zoom", "fade", "slide"];
const VISUAL_TYPES: Scene["visualType"][] = ["hero-title", "stats-chart", "step-cards", "code-terminal", "split-comparison"];

const EMOJI_HINTS: [RegExp, string][] = [
  [/coffee|tea|breakfast|break fast/i, "☕"],
  [/gym|workout|fitness|muscle|dumbbell/i, "💪"],
  [/puppy|dog|kitten|cat|animal/i, "🐶"],
  [/city|night|neon|traffic|street/i, "🌃"],
  [/food|recipe|cooking|cook|kitchen|ramen|pizza|biryani/i, "🍜"],
  [/forest|nature|river|water|rain|mountain|hill|beach|ocean/i, "🌊"],
  [/travel|vlog|trip|aero|plane|hotel|road trip/i, "✈️"],
  [/office|meeting|email|work|laptop/i, "💼"],
  [/quote|motivation|dream|success|goal/i, "✨"],
  [/music|song|concert|dance|party/i, "🎵"],
  [/birthday|celebrate|party|festival/i, "🎉"],
  [/health|sleep|meditation|wellness|yoga/i, "🧘"],
  [/game|esports|gamer/i, "🎮"],
  [/love|family|friend|people|crowd/i, "🤝"],
];

function emojiFor(text: string): string {
  for (const [pattern, emoji] of EMOJI_HINTS) {
    if (pattern.test(text)) return emoji;
  }
  return "✨";
}

export function splitBeats(...parts: (string | undefined | null)[]): string[] {
  const joined = parts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  if (!joined) return [];

  const sentences = joined.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 2);
  const pool = sentences.length > 1 ? sentences : joined.split(/,\s*/).map((s) => s.trim()).filter((s) => s.length > 2);

  const beats = pool.length > 1 ? pool : [joined];

  const out: string[] = [];
  for (const beat of beats) {
    if (beat.length <= 110) {
      out.push(beat);
    } else {
      const chunks = beat.match(/.{1,100}(\s+|$)/g) ?? [beat];
      out.push(...chunks.map((c) => c.trim()).filter(Boolean));
    }
  }

  if (out.length === 0) out.push(joined);
  return out.slice(0, 7);
}

function titleFrom(beat: string): string {
  return beat
    .replace(/[.!?]+$/, "")
    .split(" ")
    .slice(0, 5)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function buildScenes(basePrompt: string, userText: string, existing?: Scene[]): Scene[] {
  const beats = splitBeats(basePrompt, userText);
  const scenes: Scene[] = [];
  const startFrom = existing && existing.length > 0 ? existing.length : 0;

  beats.forEach((beat, index) => {
    if (scenes.length >= 6) return;
    const tone: ToneId = TONE_CYCLE[(index + startFrom) % TONE_CYCLE.length];
    const transition = TRANSITIONS[index % TRANSITIONS.length];
    const caption = beat.length > 96 ? `${beat.slice(0, 93)}...` : beat;

    scenes.push({
      id: uid("s"),
      title: titleFrom(beat),
      prompt: beat,
      duration: 3 + (index % 3),
      tone,
      emoji: emojiFor(beat),
      caption,
      transition,
      voiceover: caption,
      visualType: VISUAL_TYPES[index % VISUAL_TYPES.length],
      visualData: index === 1 ? { items: [{ label: "Before", value: "Manual" }, { label: "AI", value: "10s" }] } : index === 3 ? { lines: ["// ai explainer", "const scenes = director.plan(prompt);"] } : undefined,
    });
  });

  return scenes;
}

export function createProjectFromPrompt(name: string, prompt: string): Project {
  const now = Date.now();
  return {
    id: uid("p"),
    name: name.trim() || prompt.slice(0, 30) || "Naya video",
    ratio: "9:16",
    prompt,
    scenes: buildScenes(prompt, ""),
    autoCaptions: true,
    createdAt: now,
    updatedAt: now,
  };
}

export function templateProject(template: { prompt: string; ratio: "9:16" | "16:9" }, name: string): Project {
  const now = Date.now();
  return {
    id: uid("p"),
    name,
    ratio: template.ratio,
    prompt: template.prompt,
    scenes: buildScenes(template.prompt, ""),
    autoCaptions: true,
    createdAt: now,
    updatedAt: now,
  };
}

export function totalDuration(project: Project): number {
  return project.scenes.reduce((sum, scene) => sum + Math.max(1, scene.duration), 0);
}
