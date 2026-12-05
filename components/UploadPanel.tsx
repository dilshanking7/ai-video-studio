 "use client";

import { useRef, useState, type DragEvent } from "react";
import { Film, ImagePlus, Music2, UploadCloud, Wand2, X } from "lucide-react";
import type { Asset } from "@/lib/types";

interface UploadPanelProps {
  assets: Asset[];
  busy: boolean;
  progressLabel?: string;
  autoEditBusy: boolean;
  hasVideo: boolean;
  onFiles: (files: File[]) => void;
  onRemoveAsset: (id: string) => void;
  onAutoEdit: () => void;
}

const kindIcon = (kind: Asset["kind"]) => {
  if (kind === "video") return <Film className="h-3.5 w-3.5" />;
  if (kind === "audio") return <Music2 className="h-3.5 w-3.5" />;
  return <ImagePlus className="h-3.5 w-3.5" />;
};

export function UploadPanel({
  assets,
  busy,
  progressLabel,
  autoEditBusy,
  hasVideo,
  onFiles,
  onRemoveAsset,
  onAutoEdit,
}: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length > 0) onFiles(files);
  };

  return (
    <div className="glass mb-3 p-3">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col gap-3 rounded-2xl border p-3 transition-colors sm:flex-row sm:items-center sm:justify-between ${
          dragging ? "border-amber-400/60 bg-amber-400/5" : "border-white/10 bg-white/[0.02]"
        }`}
      >
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-400/10 text-amber-300">
            <UploadCloud className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white/80">
              Video / audio / image upload karo
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-white/40">
              Phone se file chuno ya drag karo. Video upload karne par auto-edit khud chalta hai —
              silence cut, captions aur emotion effects.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="video/*,audio/*,image/*"
            multiple
            className="hidden"
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              if (files.length > 0) onFiles(files);
              event.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            <UploadCloud className="h-3.5 w-3.5" />
            Choose files
          </button>
          <button
            type="button"
            onClick={onAutoEdit}
            disabled={!hasVideo || autoEditBusy || busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-2.5 py-1.5 text-[11px] font-semibold text-stone-950 transition-colors hover:bg-amber-300 disabled:opacity-40"
          >
            {autoEditBusy ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-stone-900/30 border-t-transparent" /> : <Wand2 className="h-3.5 w-3.5" />}
            {autoEditBusy ? "Auto-edit chal raha hai" : "Auto-edit video"}
          </button>
        </div>
      </div>

      {busy && progressLabel ? (
        <p className="mt-2 px-1 text-[11px] text-amber-200/80">{progressLabel}</p>
      ) : null}

      {assets.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {assets.map((asset) => (
            <span
              key={asset.id}
              className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-white/70"
            >
              {kindIcon(asset.kind)}
              <span className="max-w-[180px] truncate">{asset.name}</span>
              <span className="text-white/30">{Math.round(asset.size / 1024)}KB</span>
              <button
                type="button"
                onClick={() => onRemoveAsset(asset.id)}
                aria-label={`${asset.name} hatayein`}
                className="text-white/40 transition-colors hover:text-rose-300"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
