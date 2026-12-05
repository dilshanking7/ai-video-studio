"use client";

import { Plus } from "lucide-react";
import type { Project } from "@/lib/types";

interface SceneTimelineProps {
  project: Project;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddScene: () => void;
}

const TONE_DOT: Record<string, string> = {
  sunset: "bg-amber-500",
  mint: "bg-emerald-400",
  ocean: "bg-sky-400",
  sand: "bg-yellow-300",
  night: "bg-indigo-400",
  rose: "bg-rose-400",
};

export function SceneTimeline({ project, selectedId, onSelect, onAddScene }: SceneTimelineProps) {
  return (
    <div className="glass-soft p-2.5">
      <div className="mb-2 flex items-center justify-between px-1">
        <p className="text-[11px] font-medium uppercase tracking-wider text-white/40">
          Scenes · {project.scenes.length}
        </p>
        <button
          type="button"
          onClick={onAddScene}
          className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-[11px] text-white/70 transition-colors hover:bg-amber-400/15 hover:text-amber-200"
        >
          <Plus className="h-3.5 w-3.5" /> Add scene
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {project.scenes.length === 0 ? (
          <p className="w-full py-3 text-center text-[11px] text-white/35">
            Abhi koi scene nahi — prompt bhejo.
          </p>
        ) : null}

        {project.scenes.map((scene, index) => (
          <button
            key={scene.id}
            type="button"
            onClick={() => onSelect(scene.id)}
            className={`group relative w-[132px] shrink-0 rounded-xl border p-2 text-left transition-all ${
              selectedId === scene.id
                ? "border-amber-400/50 bg-amber-400/10"
                : "border-white/10 bg-white/[0.03] hover:border-white/20"
            }`}
          >
            <span className={`absolute left-2 top-2 h-1.5 w-1.5 rounded-full ${TONE_DOT[scene.tone] ?? "bg-white/40"}`} />
            <p className="truncate text-[11px] font-medium text-white/85">{scene.title}</p>
            <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-white/40">{scene.prompt}</p>
            <p className="mt-1 text-[9px] uppercase tracking-wider text-white/30">
              {index + 1} · {scene.duration}s
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
