export interface TranscriptSegment {
  text: string;
  start: number;
  end: number;
}

export interface WordTiming {
  word: string;
  start: number;
  end: number;
}

export interface TranscriptionResult {
  segments: TranscriptSegment[];
  words: WordTiming[];
  source: "groq" | "speech" | "none";
}

function normalizeGroq(payload: any): TranscriptionResult {
  const segments: TranscriptSegment[] = [];
  const words: WordTiming[] = [];

  const pushSegment = (text: string, start: number, end: number, wordTimings?: any[]) => {
    const clean = String(text ?? "").trim();
    if (!clean) return;
    segments.push({ text: clean, start, end });
    if (wordTimings?.length) {
      for (const item of wordTimings) {
        const word = String(item?.word ?? item?.text ?? "").trim();
        if (!word) continue;
        words.push({
          word,
          start: Number(item?.start ?? start),
          end: Number(item?.end ?? end),
        });
      }
    }
  };

  const rawSegments = Array.isArray(payload?.segments) ? payload.segments : [];
  for (const segment of rawSegments) {
    pushSegment(segment.text, Number(segment.start ?? 0), Number(segment.end ?? 0), segment.words);
  }

  if (segments.length === 0 && typeof payload?.text === "string") {
    pushSegment(payload.text, 0, Number(payload.duration ?? 0));
  }

  if (words.length === 0 && rawSegments.length > 0) {
    for (const segment of rawSegments) {
      const wordsInSegment = String(segment.text ?? "").split(/\s+/).filter(Boolean);
      const start = Number(segment.start ?? 0);
      const end = Number(segment.end ?? start);
      const span = Math.max(0.1, end - start);
      const perWord = span / Math.max(1, wordsInSegment.length);
      wordsInSegment.forEach((word, index) => {
        words.push({ word, start: start + index * perWord, end: start + (index + 1) * perWord });
      });
    }
  }

  return { segments, words, source: "groq" };
}

export async function transcribeWithGroq(
  audioBlob: Blob,
  apiKey: string,
  onProgress?: (message: string) => void
): Promise<TranscriptionResult> {
  onProgress?.("Groq Whisper bhej raha hai (word-level timestamps)...");

  const formData = new FormData();
  formData.append("file", new File([audioBlob], "audio.wav", { type: "audio/wav" }));
  formData.append("model", "whisper-large-v3-turbo");
  formData.append("response_format", "verbose_json");
  formData.append("timestamp_granularities[]", "word");
  formData.append("timestamp_granularities[]", "segment");

  const response = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: formData,
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Groq transcription failed ${response.status}: ${detail.slice(0, 300)}`);
  }

  return normalizeGroq(await response.json());
}

function getSpeechRecognition(): any {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export async function transcribeWithSpeech(
  onProgress?: (message: string) => void
): Promise<TranscriptionResult> {
  const Recognition = getSpeechRecognition();
  if (!Recognition) {
    throw new Error("Browser me speech recognition available nahi hai — Groq key daalo.");
  }

  return new Promise((resolve, reject) => {
    const recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-IN";

    const segments: TranscriptSegment[] = [];
    const words: WordTiming[] = [];
    let startedAt = 0;

    recognition.onstart = () => {
      startedAt = Date.now();
      onProgress?.("Bolo — sun raha hai (Web Speech fallback)...");
    };
    recognition.onresult = (event: any) => {
      for (let index = 0; index < event.results.length; index++) {
        const result = event.results[index];
        if (!result.isFinal) continue;
        const text = String(result[0]?.transcript ?? "").trim();
        if (!text) continue;
        const start = Math.max(0, (Date.now() - startedAt) / 1000 - 0.5);
        segments.push({ text, start, end: start + 0.5 });
      }
    };
    recognition.onerror = (event: any) => {
      reject(new Error(`Speech recognition error: ${event?.message ?? "unknown"}`));
    };
    recognition.onend = () => {
      if (segments.length === 0) {
        reject(new Error("Koi speech recorded nahi hua."));
        return;
      }
      const perWord = segments.flatMap((segment) =>
        segment.text.split(/\s+/).filter(Boolean).map((word, index) => ({
          word,
          start: segment.start + (index * (segment.end - segment.start)) / Math.max(1, segment.text.split(/\s+/).length),
          end: segment.start + ((index + 1) * (segment.end - segment.start)) / Math.max(1, segment.text.split(/\s+/).length),
        }))
      );
      resolve({ segments, words: perWord, source: "speech" });
    };

    try {
      recognition.start();
    } catch (error) {
      reject(error instanceof Error ? error : new Error("Speech recognition start nahi hui"));
    }
  });
}

export async function transcribeAudio(params: {
  audioUrl: string;
  groqKey?: string;
  allowSpeech?: boolean;
  onProgress?: (message: string) => void;
}): Promise<TranscriptionResult> {
  if (params.groqKey) {
    const response = await fetch(params.audioUrl);
    if (!response.ok) throw new Error(`Audio download fail ${response.status}`);
    return transcribeWithGroq(await response.blob(), params.groqKey, params.onProgress);
  }

  if (params.allowSpeech !== false && getSpeechRecognition()) {
    return transcribeWithSpeech(params.onProgress);
  }

  return { segments: [], words: [], source: "none" };
}
