import { toneOf } from "@/remotion/tones";
import type { Scene } from "@/lib/types";

export type ProgressHandler = (progress: number, label: string) => void;

const MIME_CANDIDATES = ["video/mp4;codecs=avc1.42E01E", "video/webm;codecs=vp9", "video/webm"];

function pickMimeType(): string {
  if (typeof window === "undefined" || typeof window.MediaRecorder === "undefined") return "";
  return MIME_CANDIDATES.find((mime) => window.MediaRecorder.isTypeSupported(mime)) ?? "";
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }

  if (line) lines.push(line);
  return lines;
}

function drawGlowCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  alpha: number
) {
  const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawScene(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  time: number,
  duration: number,
  width: number,
  height: number,
  showCaption: boolean
) {
  const tone = toneOf(scene.tone);
  const progress = duration > 0 ? Math.min(1, Math.max(0, time / duration)) : 0;

  const fadeIn = Math.min(1, time / 0.5);
  const fadeOut = Math.min(1, Math.max(0, duration - time) / 0.5);
  const opacity = Math.max(0, Math.min(fadeIn, fadeOut));

  ctx.save();
  ctx.globalAlpha = opacity;

  const background = ctx.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, tone.from);
  background.addColorStop(0.55, tone.to);
  background.addColorStop(1, tone.from);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  drawGlowCircle(ctx, width * 0.28, height * 0.18, width * 0.85, tone.glow, 0.9);
  drawGlowCircle(ctx, width * 0.8, height * 0.9, width * 0.7, tone.glow, 0.65);

  const drift = Math.sin(time * 0.9) * width * 0.03;
  ctx.save();
  ctx.translate(drift, Math.sin(time * 0.7) * height * 0.02);
  ctx.globalAlpha = opacity * 0.85;
  drawGlowCircle(ctx, width * 0.5, height * 0.5, width * 0.6, tone.glow, 0.35);
  ctx.restore();

  ctx.save();
  if (scene.transition === "slide") {
    ctx.translate(progress < 0.5 ? -width * 0.08 : width * 0.08, 0);
  }
  if (scene.transition === "zoom") {
    const scale = 1 + (1 - progress) * 0.06;
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-width / 2, -height / 2);
  }

  const float = Math.sin(time * 2.2) * height * 0.008;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.font = `${Math.round(width * 0.34)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.fillText(scene.emoji, width / 2, height * 0.3 + float);

  const titleSize = Math.round(width * 0.075);
  ctx.font = `700 ${titleSize}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.fillStyle = tone.text;
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = width * 0.02;
  const titleLines = wrapLines(ctx, scene.title, width * 0.92);
  const titleHeight = titleLines.length * titleSize * 1.15;
  const titleStart = height * 0.36 + float - titleHeight / 2;
  titleLines.forEach((line, index) => {
    ctx.fillText(line, width / 2, titleStart + index * titleSize * 1.15);
  });

  const promptSize = Math.round(width * 0.035);
  ctx.font = `400 ${promptSize}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.fillStyle = tone.muted;
  ctx.shadowBlur = 0;
  const promptLines = wrapLines(ctx, scene.prompt, width * 0.86);
  promptLines.forEach((line, index) => {
    ctx.fillText(line, width / 2, titleStart + titleHeight + promptSize * 1.5 + index * promptSize * 1.45);
  });

  if (showCaption) {
    const captionSize = Math.round(width * 0.038);
    ctx.font = `500 ${captionSize}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
    const captionLines = wrapLines(ctx, scene.caption, width * 0.82);
    const paddingX = width * 0.035;
    const paddingY = captionSize * 0.85;
    const boxWidth = Math.min(width * 0.92, ctx.measureText(captionLines[0] ?? "").width + paddingX * 2);
    const boxHeight = captionLines.length * captionSize * 1.45 + paddingY * 2;
    const boxX = (width - boxWidth) / 2;
    const boxY = height - height * 0.16 - boxHeight;

    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = Math.max(1, width * 0.0015);
    const radius = boxHeight / 2;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(boxX, boxY, boxWidth, boxHeight, radius);
    } else {
      ctx.rect(boxX, boxY, boxWidth, boxHeight);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = tone.text;
    captionLines.forEach((line, index) => {
      ctx.fillText(line, width / 2, boxY + paddingY + captionSize * 1.15 + index * captionSize * 1.45);
    });
  }

  ctx.restore();
  ctx.restore();
}

function makeAudioBed(audioContext: AudioContext, destination: MediaStreamAudioDestinationNode): () => void {
  const master = audioContext.createGain();
  master.gain.value = 0.05;
  master.connect(destination);

  const oscillators = [220, 277.18, 329.63].map((freq, index) => {
    const osc = audioContext.createOscillator();
    osc.type = index === 1 ? "triangle" : "sine";
    osc.frequency.value = freq;
    const gain = audioContext.createGain();
    gain.gain.value = 0.55 / (index + 1);
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    return osc;
  });

  const lfo = audioContext.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = audioContext.createGain();
  lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain);
  lfoGain.connect(master.gain);
  lfo.start();

  return () => {
    oscillators.forEach((osc) => {
      try {
        osc.stop();
      } catch {
        /* already stopped */
      }
    });
    try {
      lfo.stop();
    } catch {
      /* already stopped */
    }
  };
}

export async function recordCanvasVideo(params: {
  scenes: Scene[];
  showCaption: boolean;
  duration: number;
  onProgress: ProgressHandler;
  signal?: AbortSignal;
}): Promise<Blob> {
  const { scenes, showCaption, duration, onProgress, signal } = params;
  const width = 1080;
  const height = 1920;
  const mimeType = pickMimeType();

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("EXPORT_NO_STREAM");

  const stream = canvas.captureStream(30);
  const audioContext = new AudioContext();
  const destination = audioContext.createMediaStreamDestination();
  const stopAudio = makeAudioBed(audioContext, destination);
  stream.addTrack(destination.stream.getAudioTracks()[0]);

  const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 6_000_000 } : { videoBitsPerSecond: 6_000_000 });
  const log = (message: string) => {
    const holder = window as unknown as { __exportLog?: string[] };
    holder.__exportLog = holder.__exportLog ?? [];
    holder.__exportLog.push(`${Math.round(performance.now())} ${message}`);
  };
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };

  const totalSeconds = Math.max(1, duration);
  const started = Date.now();

  log("about to start recorder");
  try {
    recorder.start(250);
  } catch (error) {
    log(`start threw: ${String(error)}`);
    throw error;
  }
  log("recorder started");

  onProgress(0.02, "Video record ho raha hai — screen band na karo");

  await new Promise<void>((resolve, reject) => {
    log("loop promise start");
    let finished = false;
    let frames = 0;
    const finish = () => {
      if (finished) return;
      finished = true;
      log("finish called");
      window.clearInterval(timer);
      window.clearTimeout(safety);
      try {
        if (recorder.state !== "inactive") recorder.stop();
      } catch {
        /* noop */
      }
      resolve();
    };

    const drawFrame = () => {
      if (finished) return;
      frames += 1;
      if (frames < 4) log(`frame ${frames} elapsed=${((Date.now() - started) / 1000).toFixed(2)}`);
      if (signal?.aborted) {
        finish();
        reject(new Error("EXPORT_CANCELLED"));
        return;
      }

      const elapsed = (Date.now() - started) / 1000;

      let cursor = 0;
      for (const scene of scenes) {
        const sceneDuration = Math.max(1, scene.duration);
        if (elapsed >= cursor) {
          try {
            drawScene(ctx, scene, Math.min(sceneDuration, elapsed - cursor), sceneDuration, width, height, showCaption);
          } catch {
            /* ek frame fail ho to video rehne de, poora export mat rok */
          }
        }
        cursor += sceneDuration;
      }
      if (scenes.length === 0) {
        ctx.fillStyle = "#09090b";
        ctx.fillRect(0, 0, width, height);
      }

      onProgress(Math.min(0.98, elapsed / totalSeconds), "Record ho raha hai — ruko");

      if (elapsed >= totalSeconds) {
        const lastScene = scenes[scenes.length - 1];
        if (lastScene) {
          try {
            drawScene(ctx, lastScene, Math.max(0, lastScene.duration - 0.05), lastScene.duration, width, height, showCaption);
          } catch {
            /* noop */
          }
        }
        onProgress(1, "Ready hai!");
        window.setTimeout(finish, 150);
      }
    };

    if (signal?.aborted) {
      reject(new Error("EXPORT_CANCELLED"));
      return;
    }

    const timer = window.setInterval(drawFrame, 32);
    const safety = window.setTimeout(finish, totalSeconds * 1000 + 1500);
    drawFrame();
  });
  stopAudio();
  const blob = new Blob(chunks, { type: mimeType || "video/webm" });
  window.setTimeout(() => audioContext.close().catch(() => undefined), 300);

  if (blob.size < 1000) throw new Error("EXPORT_NO_STREAM");

  onProgress(1, "Ready hai!");
  return blob;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}