export interface TranscriptSegment {
  text: string;
  start: number;
  end: number;
}

function parseChunks(output: unknown): TranscriptSegment[] {
  if (Array.isArray(output)) {
    return output
      .map((item: any) => ({
        text: String(item?.text ?? "").trim(),
        start: Number(item?.start ?? 0),
        end: Number(item?.end ?? 0),
      }))
      .filter((item: { text: string }) => item.text.length > 0);
  }

  const chunks = (output as { chunks?: any[] })?.chunks ?? [];
  return chunks
    .map((chunk: any) => {
      const timestamp = chunk?.timestamp ?? chunk?.timestamps ?? [0, 0];
      const start = Array.isArray(timestamp) ? Number(timestamp[0]) || 0 : 0;
      const end = Array.isArray(timestamp) ? Number(timestamp[1]) || start : start;
      return { text: String(chunk?.text ?? "").trim(), start, end };
    })
    .filter((item: { text: string }) => item.text.length > 0);
}

export async function transcribeUrl(
  url: string,
  onProgress?: (message: string) => void
): Promise<TranscriptSegment[]> {
  const { pipeline } = await import("@xenova/transformers");
  onProgress?.("Whisper tiny load ho raha hai — pehli baar thoda slow (model download)");

  const pipe = await pipeline("automatic-speech-recognition", "Xenova/whisper-tiny");
  const output = await pipe(url, { return_timestamps: true });
  const segments = parseChunks(output);

  if (segments.length > 0) return segments;

  const text = String((output as { text?: string })?.text ?? "").trim();
  return text ? [{ text, start: 0, end: 0 }] : [];
}
