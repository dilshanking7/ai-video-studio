 "use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { compositionDurationFrames, VideoComposition } from "@/remotion/VideoComposition";
import type { Asset, Project } from "@/lib/types";

interface StudioPlayerProps {
  project: Project;
  playerRef: RefObject<PlayerRef | null>;
  assets: Asset[];
}

export function StudioPlayer({ project, playerRef, assets }: StudioPlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const fps = 30;

  useEffect(() => {
    const element = hostRef.current;
    if (!element) return;

    const update = () => setWidth(Math.floor(element.getBoundingClientRect().width));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  if (project.scenes.length === 0) {
    return (
      <div className="glass flex w-full flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-400/10 text-amber-300">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11Z" />
            <path d="M9 9l6 3-6 3V9Z" fill="currentColor" stroke="none" />
          </svg>
        </span>
        <p className="max-w-xs text-sm text-white/60">
          Pehle ek scene banao — prompt bhejo ya video upload karo.
        </p>
      </div>
    );
  }

  const vertical = project.ratio === "9:16";
  const measured = vertical ? Math.min(width, 440) : width;
  const height = Math.round((measured * 9) / 16);

  return (
    <div ref={hostRef} className="flex w-full justify-center">
      {width === 0 ? null : (
        <Player
          ref={playerRef}
          component={VideoComposition}
          inputProps={{ project, showCaptions: project.autoCaptions, assets }}
          durationInFrames={compositionDurationFrames(project, fps)}
          compositionWidth={vertical ? 1080 : 1920}
          compositionHeight={vertical ? 1920 : 1080}
          fps={fps}
          controls
          loop={false}
          clickToPlay
          style={{ width: measured, height }}
          className="overflow-hidden rounded-2xl border border-white/10 shadow-2xl shadow-black/60"
        />
      )}
    </div>
  );
}
