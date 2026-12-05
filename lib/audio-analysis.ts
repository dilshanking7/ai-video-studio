export interface Cut {
  start: number;
  end: number;
}

export interface SilenceOptions {
  thresholdDb?: number;
  minSilenceMs?: number;
  minClipMs?: number;
  windowMs?: number;
}

export const DEFAULT_SILENCE_OPTIONS: Required<SilenceOptions> = {
  thresholdDb: -40,
  minSilenceMs: 350,
  minClipMs: 400,
  windowMs: 10,
};

export function dbToLinear(db: number): number {
  return Math.pow(10, db / 20);
}

export function computeRms(
  channels: Float32Array[],
  sampleRate: number,
  windowMs = 10
): { times: number[]; rms: number[] } {
  const channelCount = channels.length;
  if (channelCount === 0 || sampleRate <= 0) return { times: [], rms: [] };

  const size = Math.max(1, Math.round((sampleRate * windowMs) / 1000));
  const frames = Math.floor(channels[0].length / size);
  const times = new Array<number>(frames);
  const rms = new Array<number>(frames);

  for (let i = 0; i < frames; i++) {
    const start = i * size;
    let sum = 0;
    for (let c = 0; c < channelCount; c++) {
      const channel = channels[c];
      for (let j = 0; j < size; j++) {
        const value = channel[start + j] ?? 0;
        sum += value * value;
      }
    }
    times[i] = (start + size / 2) / sampleRate;
    rms[i] = Math.sqrt(sum / (size * channelCount));
  }

  return { times, rms };
}

export function findSilentRanges(times: number[], rms: number[], options: SilenceOptions = {}): Cut[] {
  const threshold = dbToLinear(options.thresholdDb ?? DEFAULT_SILENCE_OPTIONS.thresholdDb);
  const windowSec = (options.windowMs ?? DEFAULT_SILENCE_OPTIONS.windowMs) / 1000;
  const minSilenceMs = options.minSilenceMs ?? DEFAULT_SILENCE_OPTIONS.minSilenceMs;

  const ranges: Cut[] = [];
  let startedAt: number | null = null;

  times.forEach((time, index) => {
    const isSilent = (rms[index] ?? 1) < threshold;
    if (isSilent && startedAt === null) startedAt = time;
    if (!isSilent && startedAt !== null) {
      ranges.push({ start: Math.max(0, startedAt - windowSec), end: time });
      startedAt = null;
    }
  });

  if (startedAt !== null && times.length > 0) {
    ranges.push({ start: startedAt, end: times[times.length - 1] + windowSec });
  }

  return ranges.filter((range) => range.end - range.start >= minSilenceMs / 1000);
}

export function buildKeptSegments(duration: number, silences: Cut[], minClipMs = 400): Cut[] {
  const minClip = minClipMs / 1000;
  const kept: Cut[] = [];
  let cursor = 0;

  for (const silence of silences) {
    if (silence.start - cursor >= minClip) kept.push({ start: cursor, end: silence.start });
    cursor = Math.max(cursor, silence.end);
  }

  if (duration - cursor >= minClip) kept.push({ start: cursor, end: duration });

  return kept.filter((cut) => cut.end - cut.start > 0.05);
}

export function analyzeAudioBuffer(
  audioBuffer: AudioBuffer,
  options: SilenceOptions = {}
): { kept: Cut[]; silences: Cut[]; duration: number } {
  const channels: Float32Array[] = [audioBuffer.getChannelData(0)];
  for (let c = 1; c < audioBuffer.numberOfChannels; c++) {
    channels.push(audioBuffer.getChannelData(c));
  }

  const { times, rms } = computeRms(
    channels,
    audioBuffer.sampleRate,
    options.windowMs ?? DEFAULT_SILENCE_OPTIONS.windowMs
  );
  const silences = findSilentRanges(times, rms, options);
  const kept = buildKeptSegments(
    audioBuffer.duration,
    silences,
    options.minClipMs ?? DEFAULT_SILENCE_OPTIONS.minClipMs
  );

  return { kept, silences, duration: audioBuffer.duration };
}
