export type ProgressHandler = (progress: number, label: string) => void;

const MIME_CANDIDATES = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];

function pickMimeType(): string {
  if (typeof window === "undefined" || typeof window.MediaRecorder === "undefined") return "";
  return MIME_CANDIDATES.find((mime) => window.MediaRecorder.isTypeSupported(mime)) ?? "";
}

function waitForPlay(video: HTMLVideoElement, timeoutMs = 4000): Promise<void> {
  if (!video.paused) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("EXPORT_NO_VIDEO"));
    }, timeoutMs);
    const onPlaying = () => {
      cleanup();
      resolve();
    };
    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener("playing", onPlaying);
    };
    video.addEventListener("playing", onPlaying, { once: true });
    video.play().catch(() => reject(new Error("EXPORT_NO_VIDEO")));
  });
}

function makeAudioBed(audioContext: AudioContext, destination: MediaStreamAudioDestinationNode): () => void {
  const master = audioContext.createGain();
  master.gain.value = 0.05;
  master.connect(destination);

  const notes = [220, 277.18, 329.63];
  const oscillators = notes.map((freq, index) => {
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

export async function recordProjectVideo(params: {
  getVideoElement: () => HTMLVideoElement | null;
  duration: number;
  onProgress: (progress: number, label: string) => void;
  signal?: AbortSignal;
}): Promise<Blob> {
  const { getVideoElement, duration, onProgress, signal } = params;
  const mimeType = pickMimeType();

  const video = getVideoElement();
  if (!video) throw new Error("EXPORT_NO_VIDEO");

  const captureSource = video as unknown as {
    captureStream?: (fps?: number) => MediaStream;
    mozCaptureStream?: (fps?: number) => MediaStream;
  };
  const capture = captureSource.captureStream?.bind(captureSource) ?? captureSource.mozCaptureStream?.bind(captureSource);
  if (!capture) throw new Error("EXPORT_NO_STREAM");

  const sourceStream = capture(30);
  const audioContext = new AudioContext();
  const destination = audioContext.createMediaStreamDestination();
  const stopAudio = makeAudioBed(audioContext, destination);
  sourceStream.addTrack(destination.stream.getAudioTracks()[0]);

  const combined = new MediaStream([
    ...sourceStream.getVideoTracks(),
    ...destination.stream.getAudioTracks(),
  ]);

  const recorder = new MediaRecorder(combined, mimeType ? { mimeType, videoBitsPerSecond: 5_000_000 } : { videoBitsPerSecond: 5_000_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };

  const started = Date.now();
  const totalMs = Math.max(1000, duration * 1000);

  await new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error("EXPORT_NO_STREAM"));
    recorder.start(250);
  });

  onProgress(0.02, "Video record ho raha hai — screen band na karo");

  let tick = 0;
  const interval = window.setInterval(() => {
    tick += 1;
    const elapsed = Date.now() - started;
    const progress = Math.min(0.98, elapsed / totalMs);
    onProgress(progress, "Record ho raha hai, thoda sa zyada bhari hai — ruko");
  }, 250);

  video.currentTime = 0;
  try {
    await waitForPlay(video);
  } catch (error) {
    clearInterval(interval);
    try {
      recorder.stop();
    } catch {
      /* noop */
    }
    stopAudio();
    await audioContext.close().catch(() => undefined);
    throw error;
  }

  await new Promise((resolve) => window.setTimeout(resolve, totalMs));

  try {
    if (recorder.state !== "inactive") recorder.stop();
  } catch {
    /* noop */
  }

  await new Promise<void>((resolve) => {
    if (recorder.state === "inactive") resolve();
    else recorder.onstop = () => resolve();
  });

  clearInterval(interval);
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
