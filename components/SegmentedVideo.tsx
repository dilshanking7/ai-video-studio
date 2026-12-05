 "use client";

import { useEffect, useRef, useState } from "react";
import { SelfieSegmentation, type Results } from "@mediapipe/selfie_segmentation";

type Background = "original" | "blur" | "gradient" | "image";

interface SegmentedVideoProps {
  src: string;
  background?: Background;
  backgroundValue?: string;
  className?: string;
}

export function SegmentedVideo({
  src,
  background = "original",
  backgroundValue = "",
  className,
}: SegmentedVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"idle" | "cutout" | "fallback" | "original">("original");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (background === "original") {
      setStatus("original");
      setError(null);
      return;
    }

    let cancelled = false;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const base = `${import.meta.env.BASE_URL}mediapipe/`;
    const segmenter = new SelfieSegmentation({ locateFile: (file: string) => `${base}${file}` });
    const offscreen = document.createElement("canvas");
    const offContext = offscreen.getContext("2d");
    let frame = 0;
    let raf = 0;

    const segmenterWithResults = segmenter as unknown as {
      onResults: (callback: (results: Results) => void) => void;
    };
    segmenterWithResults.onResults((results: Results) => {
      const context = canvas.getContext("2d");
      if (!context || !results.segmentationMask) return;
      if (frame++ % 2 !== 0) return;

      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth || 360;
        canvas.height = video.videoHeight || 640;
      }
      const width = canvas.width;
      const height = canvas.height;
      if (!offContext) return;

      offscreen.width = width;
      offscreen.height = height;
      offContext.clearRect(0, 0, width, height);
      offContext.drawImage(video, 0, 0, width, height);
      offContext.globalCompositeOperation = "destination-in";
      offContext.drawImage(results.segmentationMask, 0, 0, width, height);
      offContext.globalCompositeOperation = "source-over";

      context.save();
      if (background === "gradient") {
        const gradient = context.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, backgroundValue || "#0f172a");
        gradient.addColorStop(1, "#020617");
        context.fillStyle = gradient;
        context.fillRect(0, 0, width, height);
      } else if (background === "image" && backgroundValue) {
        const image = new Image();
        if (image.complete && image.naturalWidth > 0) {
          context.drawImage(image, 0, 0, width, height);
        } else {
          image.onload = () => {
            if (!cancelled) context.drawImage(image, 0, 0, width, height);
          };
          image.src = backgroundValue;
        }
      } else {
        context.filter = "blur(26px) brightness(0.85)";
        const videoWidth = video.videoWidth || width;
        const videoHeight = video.videoHeight || height;
        const scale = Math.max(width / videoWidth, height / videoHeight);
        context.drawImage(video, (width - videoWidth * scale) / 2, (height - videoHeight * scale) / 2, videoWidth * scale, videoHeight * scale);
        context.filter = "none";
      }
      context.drawImage(offscreen, 0, 0);
      context.restore();
      setStatus("cutout");
    });

    const start = async () => {
      try {
        await segmenter.initialize();
        if (cancelled) return;
        setStatus("cutout");
        const tick = () => {
          if (!cancelled && video.readyState >= 2 && !video.paused) {
            segmenter.send({ image: video });
          }
          raf = window.requestAnimationFrame(tick);
        };
        tick();
      } catch {
        if (!cancelled) {
          setStatus("fallback");
          setError("Selfie model load nahi hua — blur background pe chal raha hai.");
        }
      }
    };

    void start();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      try {
        segmenter.close();
      } catch {
        /* noop */
      }
    };
  }, [src, background, backgroundValue]);

  return (
    <div className={`relative overflow-hidden bg-black ${className ?? ""}`}>
      <video
        ref={videoRef}
        src={src}
        className="h-full w-full object-cover"
        muted
        playsInline
        loop
        autoPlay={background !== "original"}
      />
      <canvas
        ref={canvasRef}
        className="h-full w-full"
        style={{ display: background === "original" ? "none" : "block" }}
      />
      {error ? (
        <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white/70">
          {error}
        </span>
      ) : null}
      {status === "fallback" && !error ? (
        <span className="absolute bottom-1 right-1 rounded bg-black/50 px-1.5 py-0.5 text-[10px] text-white/60">
          cutout unavailable
        </span>
      ) : null}
    </div>
  );
}
