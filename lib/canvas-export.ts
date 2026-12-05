import { Muxer, ArrayBufferTarget } from "mp4-muxer";
import { toneOf } from "@/remotion/tones";
import type { Asset, Scene } from "@/lib/types";

export type ProgressHandler = (progress: number, label: string) => void;
export type ExportFormat = "mp4" | "webm";

export interface ExportOptions {
  scenes: Scene[];
  assets: Asset[];
  showCaption: boolean;
  duration: number;
  onProgress: ProgressHandler;
  signal?: AbortSignal;
  format?: ExportFormat;
}

interface VideoSlot {
  asset: Asset;
  el: HTMLVideoElement;
  base: number;
  lastTick: number;
}

const MIME_CANDIDATES = ["video/webm;codecs=vp9", "video/webm"];

function pickMimeType(): string {
  if (typeof window === "undefined" || typeof window.MediaRecorder === "undefined") return "";
  return MIME_CANDIDATES.find((mime) => window.MediaRecorder.isTypeSupported(mime)) ?? "";
}

function waitMeta(video: HTMLVideoElement): Promise<void> {
  if (video.readyState >= 1) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      video.removeEventListener("loadedmetadata", done);
      video.removeEventListener("error", done);
      resolve();
    };
    video.addEventListener("loadedmetadata", done);
    video.addEventListener("error", done);
  });
}

function makeSlot(asset: Asset, start: number): VideoSlot {
  const el = document.createElement("video");
  el.src = asset.url;
  el.muted = true;
  el.playsInline = true;
  el.preload = "auto";
  el.style.display = "none";
  document.body.appendChild(el);
  const slot: VideoSlot = { asset, el, base: Math.max(0, start), lastTick: 0 };
  void waitMeta(el).then(() => {
    try {
      el.currentTime = slot.base;
    } catch {
      /* seek phir bhi ho sakta hai — loop me hoga */
    }
  });
  return slot;
}

function drawCover(ctx: CanvasRenderingContext2D, source: CanvasImageSource, width: number, height: number) {
  const video = source as HTMLVideoElement;
  const sw = video.videoWidth || width;
  const sh = video.videoHeight || height;
  const scale = Math.max(width / sw, height / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(video, (width - dw) / 2, (height - dh) / 2, dw, dh);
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

function drawCaptionCard(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
  height: number,
  accent: string
) {
  const captionSize = Math.round(width * 0.038);
  ctx.font = `500 ${captionSize}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
  const lines = wrapLines(ctx, text, width * 0.8);
  const paddingX = width * 0.035;
  const paddingY = captionSize * 0.85;
  const widest = Math.max(...lines.map((line) => ctx.measureText(line).width), 0);
  const boxWidth = Math.min(width * 0.92, widest + paddingX * 2);
  const boxHeight = lines.length * captionSize * 1.45 + paddingY * 2;
  const boxX = (width - boxWidth) / 2;
  const boxY = height - height * 0.16 - boxHeight;

  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(1, width * 0.0015);
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(boxX, boxY, boxWidth, boxHeight, boxHeight / 2);
  else ctx.rect(boxX, boxY, boxWidth, boxHeight);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  lines.forEach((line, index) => {
    ctx.fillText(line, width / 2, boxY + paddingY + captionSize * 1.15 + index * captionSize * 1.45);
  });
}

function drawGradientScene(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  local: number,
  duration: number,
  width: number,
  height: number,
  showCaption: boolean
) {
  const tone = toneOf(scene.tone);
  const progress = duration > 0 ? Math.min(1, Math.max(0, local / duration)) : 0;
  const fadeIn = Math.min(1, local / 0.5);
  const fadeOut = Math.min(1, Math.max(0, duration - local) / 0.5);
  const opacity = Math.max(0, Math.min(fadeIn, fadeOut));

  ctx.globalAlpha = opacity;

  const background = ctx.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, tone.from);
  background.addColorStop(0.55, tone.to);
  background.addColorStop(1, tone.from);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  drawGlowCircle(ctx, width * 0.28, height * 0.18, width * 0.85, tone.glow, 0.9);
  drawGlowCircle(ctx, width * 0.8, height * 0.9, width * 0.7, tone.glow, 0.65);

  const drift = Math.sin(local * 0.9) * width * 0.03;
  ctx.save();
  ctx.translate(drift, Math.sin(local * 0.7) * height * 0.02);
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

  const float = Math.sin(local * 2.2) * height * 0.008;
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
    ctx.fillText(
      line,
      width / 2,
      titleStart + titleHeight + promptSize * 1.5 + index * promptSize * 1.45
    );
  });

  if (showCaption && scene.caption) {
    ctx.fillStyle = "#ffffff";
    ctx.shadowBlur = 0;
    ctx.font = `500 ${Math.round(width * 0.038)}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
    drawCaptionCard(ctx, scene.caption, width, height, "rgba(255,255,255,0.22)");
  }

  ctx.restore();
  ctx.globalAlpha = 1;
}

function locateScene(scenes: Scene[], elapsed: number) {
  let cursor = 0;
  for (const scene of scenes) {
    const duration = Math.max(0.1, scene.duration);
    if (elapsed < cursor + duration) {
      return { scene, local: elapsed - cursor, sceneStart: cursor };
    }
    cursor += duration;
  }
  const last = scenes[scenes.length - 1];
  if (!last) return null;
  const duration = Math.max(0.1, last.duration);
  return { scene: last, local: duration - 0.05, sceneStart: Math.max(0, cursor - duration) };
}

interface Renderer {
  (elapsed: number, now: number): void;
}

function makeRenderer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scenes: Scene[],
  slots: VideoSlot[],
  showCaption: boolean
): Renderer {
  const slotByAsset = new Map(slots.map((slot) => [slot.asset.id, slot]));
  let activeKey = "";
  let lastNow = 0;

  return (elapsed: number, now: number) => {
    const found = locateScene(scenes, elapsed);
    if (!found) return;
    const { scene, local } = found;
    const slot = scene.assetId ? slotByAsset.get(scene.assetId) : undefined;

    if (scene.id !== activeKey) {
      activeKey = scene.id;
      if (slot) {
        slot.base = Math.max(0, scene.videoStart ?? 0);
        slot.lastTick = now;
        try {
          slot.el.currentTime = slot.base;
        } catch {
          /* seek loop me dobara hoga */
        }
      }
    }

    ctx.save();
    ctx.filter = "none";

    if (slot) {
      if (lastNow && now - lastNow > 0) {
        const delta = (now - lastNow) / 1000;
        const speed = scene.speed && scene.speed > 0 ? scene.speed : 1;
        const duration = slot.el.duration || slot.base + local + 1;
        try {
          slot.el.currentTime = Math.min(duration, slot.base + local + delta * speed);
        } catch {
          /* seeking blocked — current frame freeze rahega, video wahi */
        }
      }
      lastNow = now;

      const zoom = scene.zoom && scene.zoom > 1 ? scene.zoom : 1;
      ctx.save();
      ctx.filter = scene.filter && scene.filter !== "none" ? scene.filter : "none";
      ctx.translate(width / 2, height / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-width / 2, -height / 2);
      try {
        drawCover(ctx, slot.el, width, height);
      } catch {
        ctx.fillStyle = "#111114";
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();

      const shade = ctx.createLinearGradient(0, height * 0.5, 0, height);
      shade.addColorStop(0, "rgba(0,0,0,0)");
      shade.addColorStop(1, "rgba(0,0,0,0.6)");
      ctx.fillStyle = shade;
      ctx.fillRect(0, height * 0.5, width, height * 0.5);
    } else {
      drawGradientScene(ctx, scene, local, scene.duration, width, height, showCaption);
    }

    if (showCaption && scene.caption && !slot) {
      drawCaptionCard(ctx, scene.caption, width, height, "rgba(255,255,255,0.22)");
    }

    ctx.restore();
  };
}

function makeSfxEngine(audioContext: AudioContext, destination: MediaStreamAudioDestinationNode) {
  const master = audioContext.createGain();
  master.gain.value = 0.12;
  master.connect(destination);

  return function play(type: "pop" | "whoosh" | "soft" | "none") {
    if (type === "none") return;
    const now = audioContext.currentTime;
    if (type === "whoosh") {
      const length = 0.28;
      const buffer = audioContext.createBuffer(1, audioContext.sampleRate * length, audioContext.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = audioContext.createBufferSource();
      source.buffer = buffer;
      const filter = audioContext.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(300, now);
      filter.frequency.exponentialRampToValueAtTime(2400, now + length);
      const gain = audioContext.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.6, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
      source.connect(filter).connect(gain).connect(master);
      source.start(now);
      source.stop(now + length);
      return;
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(type === "pop" ? 620 : 320, now);
    oscillator.frequency.exponentialRampToValueAtTime(type === "pop" ? 240 : 200, now + 0.12);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.5, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    oscillator.connect(gain).connect(master);
    oscillator.start(now);
    oscillator.stop(now + 0.16);
  };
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

  return () => oscillators.forEach((osc) => osc.stop());
}

interface LoopOptions {
  scenes: Scene[];
  assets: Asset[];
  showCaption: boolean;
  duration: number;
  onProgress: ProgressHandler;
  signal?: AbortSignal;
}

async function withMediaRecorder(options: LoopOptions): Promise<Blob> {
  const { scenes, assets, showCaption, duration, onProgress, signal } = options;
  const width = 1080;
  const height = 1920;
  const mimeType = pickMimeType();

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("EXPORT_NO_STREAM");

  const slots: VideoSlot[] = [];
  for (const scene of scenes) {
    const asset = scene.assetId ? assets.find((item) => item.id === scene.assetId) : undefined;
    if (asset?.kind === "video" && !slots.some((slot) => slot.asset.id === asset.id)) {
      slots.push(makeSlot(asset, scene.videoStart ?? 0));
    }
  }
  await Promise.all(slots.map((slot) => waitMeta(slot.el)));

  const stream = canvas.captureStream(30);
  const audioContext = new AudioContext();
  const destination = audioContext.createMediaStreamDestination();
  const stopBed = makeAudioBed(audioContext, destination);
  const sfx = makeSfxEngine(audioContext, destination);
  stream.addTrack(destination.stream.getAudioTracks()[0]);

  const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 6_000_000 } : { videoBitsPerSecond: 6_000_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };

  const render = makeRenderer(ctx, width, height, scenes, slots, showCaption);
  const totalSeconds = Math.max(1, duration);
  const started = Date.now();
  let lastSceneId = "";

  try {
    recorder.start(250);
  } catch {
    throw new Error("EXPORT_NO_STREAM");
  }

  onProgress(0.02, "Video record ho raha hai — screen band na karo");

  await new Promise<void>((resolve, reject) => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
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
      if (signal?.aborted) {
        finish();
        reject(new Error("EXPORT_CANCELLED"));
        return;
      }

      const elapsed = (Date.now() - started) / 1000;
      render(elapsed, Date.now());

      const found = locateScene(scenes, elapsed);
      if (found && found.scene.id !== lastSceneId) {
        lastSceneId = found.scene.id;
        sfx(found.scene.sfx ?? "none");
      }

      onProgress(Math.min(0.98, elapsed / totalSeconds), "Record ho raha hai — ruko");

      if (elapsed >= totalSeconds) {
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

  stopBed();
  const blob = new Blob(chunks, { type: mimeType || "video/webm" });
  window.setTimeout(() => audioContext.close().catch(() => undefined), 300);

  if (blob.size < 1000) throw new Error("EXPORT_NO_STREAM");

  onProgress(1, "Ready hai!");
  return blob;
}

async function withWebCodecs(options: LoopOptions): Promise<Blob> {
  const { scenes, assets, showCaption, duration, onProgress, signal } = options;
  const width = 1080;
  const height = 1920;
  const fps = 30;

  const slots: VideoSlot[] = [];
  for (const scene of scenes) {
    const asset = scene.assetId ? assets.find((item) => item.id === scene.assetId) : undefined;
    if (asset?.kind === "video" && !slots.some((slot) => slot.asset.id === asset.id)) {
      slots.push(makeSlot(asset, scene.videoStart ?? 0));
    }
  }
  await Promise.all(slots.map((slot) => waitMeta(slot.el)));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("EXPORT_NO_STREAM");

  const render = makeRenderer(ctx, width, height, scenes, slots, showCaption);

  const config = { codec: "avc1.42001f", width, height, bitrate: 6_000_000, framerate: fps };
  const supported = await VideoEncoder.isConfigSupported(config);
  if (!supported.supported) throw new Error("MP4_UNSUPPORTED");

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: "avc", width, height, frameRate: fps },
    fastStart: "in-memory",
  });

  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (error) => {
      throw error;
    },
  });
  encoder.configure(config);

  const totalSeconds = Math.max(1, duration);
  const started = Date.now();
  let lastEncodedFrame = -1;
  let lastNow = 0;

  await new Promise<void>((resolve, reject) => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearInterval(timer);
      window.clearTimeout(safety);
      resolve();
    };

    const drawFrame = () => {
      if (finished) return;
      if (signal?.aborted) {
        finish();
        reject(new Error("EXPORT_CANCELLED"));
        return;
      }

      const now = Date.now();
      const elapsed = (now - started) / 1000;
      render(elapsed, now);

      const frameIndex = Math.floor(elapsed * fps);
      if (frameIndex > lastEncodedFrame) {
        lastEncodedFrame = frameIndex;
        const frame = new VideoFrame(canvas, { timestamp: Math.round((frameIndex / fps) * 1_000_000) });
        encoder.encode(frame, { keyFrame: frameIndex % 15 === 0 });
        frame.close();
      }

      onProgress(Math.min(0.98, elapsed / totalSeconds), "MP4 ban raha hai — ruko");

      if (elapsed >= totalSeconds) {
        onProgress(1, "MP4 ready!");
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

  await encoder.flush();
  muxer.finalize();
  const blob = new Blob([muxer.target.buffer], { type: "video/mp4" });

  if (blob.size < 1000) throw new Error("EXPORT_NO_STREAM");

  onProgress(1, "MP4 ready!");
  return blob;
}

export async function exportVideo(options: ExportOptions): Promise<{ blob: Blob; mimeType: string; format: ExportFormat }> {
  const format = options.format ?? "webm";

  try {
    if (format === "mp4") {
      const blob = await withWebCodecs(options);
      return { blob, mimeType: "video/mp4", format: "mp4" };
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    if (reason === "EXPORT_CANCELLED" || reason === "MP4_UNSUPPORTED") {
      if (reason === "EXPORT_CANCELLED") throw error;
      // MP4 nahi ban paya to WebM fallback — user ko pata ho
      const blob = await withMediaRecorder(options);
      return { blob, mimeType: "video/webm", format: "webm" };
    }
    throw error;
  }

  const blob = await withMediaRecorder(options);
  return { blob, mimeType: "video/webm", format: "webm" };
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
