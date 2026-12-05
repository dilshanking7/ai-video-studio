import type { VideoTimeline } from "@/types/timeline";
import { applyRuleBasedPatch, validateTimeline } from "./timeline";

export type ProviderName = "groq" | "gemini";

export interface ChatEditInput {
  timeline: VideoTimeline;
  instruction: string;
  history: Array<{ role: "user" | "assistant"; text: string }>;
  provider?: ProviderName | null;
  apiKey?: string;
}

export interface ChatEditResult {
  timeline: VideoTimeline;
  source: "ai" | "rules";
  message: string;
}

function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < text.length; index++) {
    const char = text[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth++;
    else if (char === "}") {
      depth--;
      if (depth === 0) return JSON.parse(text.slice(start, index + 1));
    }
  }
  return null;
}

function normalizeTimeline(value: any): VideoTimeline | null {
  if (!value || !Array.isArray(value.clips) || !Array.isArray(value.captions)) return null;
  const timeline: VideoTimeline = {
    aspectRatio: value.aspectRatio === "16:9" ? "16:9" : "9:16",
    fps: 30 as const,
    durationInFrames: Number(value.durationInFrames) || 0,
    backgroundConfig: {
      type: ["original", "blur", "gradient", "image"].includes(value.backgroundConfig?.type)
        ? value.backgroundConfig.type
        : "original",
      value: String(value.backgroundConfig?.value ?? ""),
    },
    clips: value.clips.map((clip: any) => ({
      id: String(clip.id ?? `clip_${Math.random().toString(36).slice(2, 7)}`),
      startFrame: Number(clip.startFrame) || 0,
      endFrame: Number(clip.endFrame) || 0,
      sourceStartSec: Number(clip.sourceStartSec) || 0,
      playbackRate: Number(clip.playbackRate) || 1,
      zoomEffect: ["none", "punch-in", "slow-zoom-in", "zoom-out"].includes(clip.zoomEffect)
        ? clip.zoomEffect
        : "none",
      transitionIn: ["cut", "fade", "slide-up", "glitch", "zoom-blur"].includes(clip.transitionIn)
        ? clip.transitionIn
        : "cut",
      colorFilter: ["none", "cinematic-warm", "moody-dark", "vibrant-pop"].includes(clip.colorFilter)
        ? clip.colorFilter
        : "none",
      emotionTag: ["hype", "serious", "funny", "emotional"].includes(clip.emotionTag)
        ? clip.emotionTag
        : "serious",
    })),
    captions: value.captions.map((caption: any) => ({
      word: String(caption.word ?? ""),
      startFrame: Number(caption.startFrame) || 0,
      endFrame: Number(caption.endFrame) || 0,
      highlightColor: String(caption.highlightColor ?? "#F59E0B"),
      ...(caption.emoji ? { emoji: String(caption.emoji) } : {}),
    })),
    audioTracks: Array.isArray(value.audioTracks)
      ? value.audioTracks.map((track: any) => ({
          type: track.type === "sfx" ? "sfx" : "bgm",
          url: String(track.url ?? ""),
          startFrame: Number(track.startFrame) || 0,
          volume: Math.min(1, Math.max(0, Number(track.volume) ?? 0.2)),
        }))
      : [],
  };

  if (validateTimeline(timeline)) return null;
  return timeline;
}

export async function requestTimelineEdit(input: ChatEditInput): Promise<ChatEditResult> {
  const ruleBased = applyRuleBasedPatch(input.timeline, input.instruction);

  if (!input.apiKey || !input.provider) {
    return {
      timeline: ruleBased,
      source: "rules",
      message:
        "Koi API key nahi hai, isliye rules se apply kar diya — timeline update ho gaya. AI se bhi karwana ho to Settings me key daalo.",
    };
  }

  try {
    const history = input.history.slice(-6).map((message) => ({
      role: message.role,
      content: message.text.slice(0, 600),
    }));

    const prompt = [
      "Tu ek video timeline director hai (Veed/Claude level). Neeche current JSON timeline aur user ka request hai.",
      "Explainer jaisa request ho to 4-5 distinct scenes banao: Hook, Problem, How it works, Future, Outro — har clip ka visualType alag (hero-title/stats-chart/step-cards/code-terminal/split-comparison).",
      "Har clip ke liye ek narration script likho jo captions me ho aur raw prompt ka copy-paste na ho.",
      "Sirf JSON ke bahar kuch mat likhna. User ke request ke hisaab se timeline ko update karo:",
      "- 'slow-mo' = playbackRate 0.5, 'punch-in/zoom' = zoomEffect, 'background blur' = backgroundConfig.type 'blur'",
      "- 'captions green' = captions ka highlightColor '#22C55E', 'captions off' = captions: []",
      "- 'clip 2 pe slow-mo' = sirf us clip ko badlo, baaki same rakho.",
      "- durationInFrames, startFrame/endFrame ko align rakho (fps 30).",
      "Poora updated VideoTimeline JSON return karo (koi naya data na banao, sirf edit).",
      "",
      `Current timeline: ${JSON.stringify(input.timeline).slice(0, 6000)}`,
      `User request: ${input.instruction.slice(0, 800)}`,
      `Chat history: ${JSON.stringify(history)}`,
    ].join("\n");

    let raw: string = "";

    if (input.provider === "groq") {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${input.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          response_format: { type: "json_object" },
          temperature: 0.1,
          messages: [
            { role: "system", content: "Tu JSON-only reply karta hai. Sirf VideoTimeline JSON." },
            { role: "user", content: prompt },
          ],
        }),
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`Groq HTTP ${response.status} ${response.statusText}: ${detail.slice(0, 300)}`);
      }
      const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
      raw = payload.choices?.[0]?.message?.content ?? "";
    } else {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          input.apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            generationConfig: { responseMimeType: "application/json" },
            contents: [
              {
                role: "user",
                parts: [{ text: prompt }],
              },
            ],
          }),
        }
      );
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`Gemini HTTP ${response.status} ${response.statusText}: ${detail.slice(0, 300)}`);
      }
      const payload = (await response.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      raw = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
    }

    const parsed = normalizeTimeline(extractJson(raw) as any);
    if (parsed) {
      return {
        timeline: parsed,
        source: "ai",
        message: "AI ne timeline update kar diya — preview naya hai.",
      };
    }

    return {
      timeline: ruleBased,
      source: "rules",
      message: "AI ka JSON samajh nahi aaya, isliye safe rules se update kar diya.",
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      timeline: ruleBased,
      source: "rules",
      message: `AI call fail ho gaya (${detail.slice(0, 120)}) — rules se update kar diya.`,
    };
  }
}
