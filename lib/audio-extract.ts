function audioMimeType(): string {
  if (typeof window === "undefined" || typeof window.MediaRecorder === "undefined") return "";
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  return candidates.find((mime) => window.MediaRecorder.isTypeSupported(mime)) ?? "";
}

function loadMetadata(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve, reject) => {
    if (video.readyState >= 1) {
      resolve();
      return;
    }
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("VIDEO_LOAD_FAILED"));
    };
    const cleanup = () => {
      video.removeEventListener("loadedmetadata", onLoaded);
      video.removeEventListener("error", onError);
    };
    video.addEventListener("loadedmetadata", onLoaded);
    video.addEventListener("error", onError);
  });
}

export async function extractAudioTrack(
  videoUrl: string,
  onProgress?: (message: string) => void
): Promise<{ url: string; duration: number }> {
  const video = document.createElement("video");
  video.src = videoUrl;
  video.playsInline = true;
  video.muted = false;
  video.preload = "auto";

  await loadMetadata(video);
  const duration = Number.isFinite(video.duration) ? video.duration : 0;

  const AudioContextClass =
    window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioContext = new AudioContextClass();
  const source = audioContext.createMediaElementSource(video);
  const destination = audioContext.createMediaStreamDestination();
  source.connect(destination);
  source.connect(audioContext.destination);

  const mimeType = audioMimeType();
  const recorder = new MediaRecorder(destination.stream, mimeType ? { mimeType } : undefined);
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };
  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start(200);
  onProgress?.("Video se audio nikal raha hai...");
  video.currentTime = 0;
  await video.play();

  await new Promise<void>((resolve) => {
    video.addEventListener("ended", () => resolve(), { once: true });
  });

  recorder.stop();
  await stopped;

  const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
  video.pause();
  video.removeAttribute("src");
  video.load();
  void audioContext.close().catch(() => undefined);

  if (blob.size < 1000) throw new Error("AUDIO_NAHI_MILA");

  return { url: URL.createObjectURL(blob), duration: duration || video.duration || 0 };
}
