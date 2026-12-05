interface LivePreviewProps {
  emoji: string;
  tone: "sunset" | "mint" | "ocean" | "sand" | "night" | "rose";
  className?: string;
}

const TONE_BG: Record<LivePreviewProps["tone"], string> = {
  sunset: "linear-gradient(150deg,#7c2d12,#1a0e08)",
  mint: "linear-gradient(150deg,#064e3b,#04120e)",
  ocean: "linear-gradient(150deg,#0c2a4a,#05121f)",
  sand: "linear-gradient(150deg,#4a2c14,#1b1009)",
  night: "linear-gradient(150deg,#111827,#070a12)",
  rose: "linear-gradient(150deg,#4a0e2a,#1b0710)",
};

const GLOW: Record<LivePreviewProps["tone"], string> = {
  sunset: "rgba(245,158,11,0.55)",
  mint: "rgba(16,185,129,0.5)",
  ocean: "rgba(56,189,248,0.5)",
  sand: "rgba(232,176,107,0.45)",
  night: "rgba(129,140,248,0.55)",
  rose: "rgba(251,113,133,0.5)",
};

export function LivePreview({ emoji, tone, className = "" }: LivePreviewProps) {
  return (
    <div className={`live-preview ${className}`} style={{ background: TONE_BG[tone] }} aria-hidden>
      <div
        className="blob"
        style={{ width: "70%", aspectRatio: "1", background: GLOW[tone], top: "-18%", left: "-16%" }}
      />
      <div
        className="blob blob-b"
        style={{ width: "62%", aspectRatio: "1", background: GLOW[tone], bottom: "-20%", right: "-18%" }}
      />
      <div className="scanline" />
      <div className="absolute inset-0 grid place-items-center">
        <span className="float-emoji text-[44%] drop-shadow-[0_18px_30px_rgba(0,0,0,0.55)]">{emoji}</span>
      </div>
      <div className="shimmer" />
    </div>
  );
}
