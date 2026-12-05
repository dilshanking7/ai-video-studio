import { analyzeAudioBuffer, type Cut } from "./audio-analysis";
import { captionForClip, detectEmotion, effectForEmotion } from "./emotion";
import { transcribeAudio, type TranscriptSegment, type WordTiming } from "./whisperClient";
import { uid, type Scene, type ToneId } from "./types";

const TONE_CYCLE: ToneId[] = ["sunset", "mint", "ocean", "sand", "night", "rose"];
const TRANSITIONS = ["fade", "slide", "zoom"] as const;

export interface AutoEditOptions {
  audioUrl: string;
  videoAssetId?: string;
  doTranscribe?: boolean;
  groqKey?: string;
  onProgress?: (message: string) => void;
}

export interface AutoEditResult {
  scenes: Scene[];
  keptCuts: Cut[];
  silences: Cut[];
  transcript: TranscriptSegment[];
  words: WordTiming[];
  warning?: string;
}

function titleFor(text: string, index: number): string {
  const cleaned = text.replace(/[.!?]+$/, "").trim();
  if (cleaned) {
    return cleaned
      .split(" ")
      .slice(0, 5)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  }
  return `Clip ${index + 1}`;
}

export function buildScenesFromCuts(
  kept: Cut[],
  transcript: TranscriptSegment[],
  videoAssetId?: string
): Scene[] {
  return kept.map((cut, index) => {
    const caption = captionForClip(transcript, cut.start, cut.end);
    const emotion = detectEmotion(caption);
    const effect = effectForEmotion(emotion, index);
    const duration = Math.max(1, Math.min(15, cut.end - cut.start));

    return {
      id: uid("s"),
      title: titleFor(caption, index),
      prompt: caption || `Talking head clip ${index + 1}`,
      duration: Math.round(duration * 10) / 10,
      tone: TONE_CYCLE[index % TONE_CYCLE.length],
      emoji:
        emotion === "happy" || emotion === "excited"
          ? "😄"
          : emotion === "sad"
            ? "😔"
            : emotion === "angry"
              ? "😠"
              : "🎬",
      caption: caption || "Caption unavailable",
      transition: TRANSITIONS[index % TRANSITIONS.length] as Scene["transition"],
      voiceover: caption || "Caption unavailable",
      assetId: videoAssetId,
      videoStart: cut.start,
      speed: effect.speed,
      filter: effect.filter,
      sfx: effect.sfx,
      zoom: effect.zoom,
    };
  });
}

export async function runAutoEdit(options: AutoEditOptions): Promise<AutoEditResult> {
  const { audioUrl, videoAssetId, doTranscribe = true, groqKey, onProgress } = options;

  onProgress?.("Audio analyze ho raha hai — silence check...");
  const AudioContextClass =
    window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioContext = new AudioContextClass();
  const response = await fetch(audioUrl);
  const decoded = await audioContext.decodeAudioData(await response.arrayBuffer());
  const { kept, silences } = analyzeAudioBuffer(decoded, {
    thresholdDb: -40,
    minSilenceMs: 350,
    minClipMs: 400,
  });

  if (kept.length === 0) {
    throw new Error("KOI USABLE AUDIO NAHI MILA — poora clip silent ya bahut chhota lag raha hai.");
  }

  let transcript: TranscriptSegment[] = [];
  let words: WordTiming[] = [];
  let warning: string | undefined;

  if (doTranscribe) {
    try {
      const result = await transcribeAudio({ audioUrl, groqKey: options.groqKey, allowSpeech: false, onProgress });
      transcript = result.segments;
      words = result.words;
      if (transcript.length === 0) {
        warning = "Koi speech nahi mili — captions ke liye video me awaaz chahiye.";
      }
    } catch (error) {
      const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      warning = `Transcription fail (${detail.slice(0, 220)}) — cuts bana hain, captions ke bina.`;
    }
  }

  onProgress?.("Scenes bana raha hai — emotion director lag raha hai...");
  const scenes = buildScenesFromCuts(kept, transcript, videoAssetId);

  onProgress?.("Khatam — studio me aa gaya");
  return { scenes, keptCuts: kept, silences, transcript, words, warning };
}
