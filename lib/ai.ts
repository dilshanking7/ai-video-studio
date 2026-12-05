import { Project, Scene, ToneId, TONE_IDS, uid } from "./types";
import { buildScenes } from "./storyboard";
import { friendlyError } from "./errors";

interface Keys {
  groq: string;
  gemini: string;
}

function readKeys(): Keys {
  if (typeof window === "undefined") return { groq: "", gemini: "" };
  return {
    groq: window.localStorage.getItem("avs.groq") ?? "",
    gemini: window.localStorage.getItem("avs.gemini") ?? "",
  };
}

export function readKeySummary(): { groq: boolean; gemini: boolean } {
  const keys = readKeys();
  return { groq: keys.groq.length > 0, gemini: keys.gemini.length > 0 };
}

function cleanJson(text: string): string {
  const noFences = text.replace(/```(?:json)?/gi, "").trim();
  const start = noFences.indexOf("{");
  const end = noFences.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("NO_JSON");
  return noFences.slice(start, end + 1);
}

function clampDuration(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(8, Math.max(1.5, Math.round(n * 2) / 2));
}

function validateScene(raw: unknown, index: number): Scene | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const title = typeof item.title === "string" ? item.title.trim() : "";
  const prompt = typeof item.prompt === "string" ? item.prompt.trim() : title;
  if (!title) return null;

  const tone = TONE_IDS.includes(item.tone as ToneId) ? (item.tone as ToneId) : TONE_IDS[index % TONE_IDS.length];
  const transition = ["fade", "slide", "zoom"].includes(item.transition as string) ? (item.transition as Scene["transition"]) : "fade";

  const visualTypes: Scene["visualType"][] = ["hero-title", "stats-chart", "step-cards", "code-terminal", "split-comparison"];
  const rawVisual = typeof item.visualType === "string" ? item.visualType : "";
  const visualType: Scene["visualType"] = visualTypes.includes(rawVisual as Scene["visualType"])
    ? (rawVisual as Scene["visualType"])
    : visualTypes[index % visualTypes.length];

  const items = Array.isArray(item.items)
    ? (item.items as { label?: string; value?: string | number; note?: string }[]).map((entry) => ({
        label: String(entry?.label ?? "").slice(0, 40),
        value: entry?.value ?? "",
        note: entry?.note ? String(entry.note).slice(0, 80) : undefined,
      })).filter((entry) => entry.label)
    : undefined;

  const narration =
    (typeof item.narration === "string" && item.narration ? item.narration : typeof item.voiceover === "string" ? item.voiceover : title)
      .slice(0, 300) || title;

  return {
    id: typeof item.id === "string" && item.id ? item.id : uid("s"),
    title: title.slice(0, 60),
    prompt: (prompt || title).slice(0, 300),
    duration: clampDuration(item.duration, 3 + (index % 3)),
    tone,
    emoji: typeof item.emoji === "string" && item.emoji ? item.emoji.slice(0, 8) : "✨",
    caption: (typeof item.caption === "string" && item.caption ? item.caption : title).slice(0, 140),
    transition,
    voiceover: narration,
    imageUrl: typeof item.imageUrl === "string" ? item.imageUrl : undefined,
    visualType,
    visualData: {
      items: items?.length ? items : undefined,
      lines: Array.isArray(item.lines) ? (item.lines as string[]).map((line) => String(line).slice(0, 120)).slice(0, 12) : undefined,
      before: typeof item.before === "string" ? item.before.slice(0, 80) : undefined,
      after: typeof item.after === "string" ? item.after.slice(0, 80) : undefined,
      metric: typeof item.metric === "number" ? item.metric : undefined,
      metricLabel: typeof item.metricLabel === "string" ? item.metricLabel.slice(0, 40) : undefined,
    },
  };
}

function validateScenes(raw: unknown): Scene[] {
  if (!Array.isArray(raw)) throw new Error("NO_JSON");
  const scenes = raw.slice(0, 8).map(validateScene).filter((s): s is Scene => s !== null);
  if (scenes.length === 0) throw new Error("NO_JSON");
  return scenes;
}

function buildSystemPrompt(project: Project): string {
  return [
    "Tu ek senior AI video director hai (Claude Artifacts / Veed level). User ke prompt ke hisaab se 4-5 dynamic motion-graphics scenes banao.",
  "Har scene ka visualType ek alag raho: hero-title | stats-chart | step-cards | code-terminal | split-comparison. Same type dobara mat use karo jab tak 5 options nahi khatam nahi hote.",
  "Scene ki narration alag likho (voiceover ke liye) — user ke raw prompt ko copy-paste mat karo. Hooks, numbers aur catchy Hinglish/English lines use karo.",
  "stats-chart ke liye items [{label, value, note?}], code-terminal ke liye lines [string], split-comparison ke liye before/after bhejo.",
    "",
    "Rules:",
    "- Max 8 scenes. Har scene 1.5-8 second ka.",
    "- Har scene ka title chhota (3-6 words), prompt vibe ke liye detailed, caption screen par dikhe wali line (max 140 chars).",
    `- tone sirf ek of: ${TONE_IDS.join(", ")}.`,
    "- transition sirf: fade, slide, zoom.",
    "- emoji ek hi word jo scene ka mood bataye.",
    "- Sirf JSON return karo, koi commentary nahi.",
    "",
    "Output format (strictly):",
    '{"message": "short Hinglish line kya banaya", "scenes": [{"title": "...", "prompt": "...", "duration": 4, "tone": "sunset", "emoji": "☕", "caption": "...", "transition": "fade", "visualType": "stats-chart", "voiceover": "narration line yahan", "items": [{"label": "AI", "value": "5x"}]}]}', "",
    "Current project:",
    `Name: ${project.name}`,
    `Ratio: ${project.ratio}`,
    `Base idea: ${project.prompt}`,
    `Existing scenes (${project.scenes.length}):`,
    project.scenes.length
      ? project.scenes.map((s, i) => `${i + 1}. [${s.tone}] ${s.title} — ${s.prompt}`).join("\n")
      : "kuch nahi",
  ].join("\n");
}

async function callGroq(key: string, content: string, signal?: AbortSignal): Promise<string> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      temperature: 0.65,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content }],
    }),
    signal,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`GROQ_${res.status}:${text.slice(0, 200)}`);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const contentText = data.choices?.[0]?.message?.content;
  if (!contentText) throw new Error("NO_JSON");
  return contentText;
}

async function callGemini(key: string, content: string, signal?: AbortSignal): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: content }] }],
        generationConfig: { temperature: 0.65, responseMimeType: "application/json" },
      }),
      signal,
    }
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`GEMINI_${res.status}:${text.slice(0, 200)}`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
  if (!text) throw new Error("NO_JSON");
  return text;
}

export interface AiResult {
  scenes: Scene[];
  message: string;
  model: string;
}

export async function requestScenes(
  project: Project,
  userText: string,
  history: { role: "user" | "assistant"; text: string }[],
  signal?: AbortSignal
): Promise<AiResult> {
  const keys = readKeys();
  const hasKey = keys.groq || keys.gemini;

  if (!hasKey) {
    return {
      scenes: buildScenes(project.prompt, userText, project.scenes),
      message: "Key nahi hai, isliye offline storyboard banaya — simple aur safe. Settings me key daalo to AI dubara se likhe.",
      model: "offline",
    };
  }

  const parts = [buildSystemPrompt(project)];
  for (const item of history.slice(-6)) {
    parts.push(`${item.role === "user" ? "User" : "Designer"}: ${item.text}`);
  }
  parts.push(`User keh raha hai: ${userText}`);

  const content = parts.join("\n\n");
  const model = keys.groq ? "groq" : "gemini";

  try {
    const raw = keys.groq ? await callGroq(keys.groq, content, signal) : await callGemini(keys.gemini, content, signal);
    const parsed = JSON.parse(cleanJson(raw)) as { scenes?: unknown; message?: string };
    const scenes = validateScenes(parsed.scenes);
    return {
      scenes,
      message: parsed.message?.toString().slice(0, 240) || "Scenes update ho gaye.",
      model,
    };
  } catch (error) {
    throw new Error(friendlyError(error, "ai"));
  }
}
