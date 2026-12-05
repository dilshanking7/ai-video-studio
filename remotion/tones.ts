import { ToneId } from "@/lib/types";

export interface Tone {
  from: string;
  via: string;
  to: string;
  glow: string;
  text: string;
  muted: string;
}

export const TONES: Record<ToneId, Tone> = {
  sunset: {
    from: "#7C2D12",
    via: "#F59E0B",
    to: "#1A0E08",
    glow: "rgba(245,158,11,0.55)",
    text: "#FFF7ED",
    muted: "rgba(255,247,237,0.72)",
  },
  mint: {
    from: "#064E3B",
    via: "#10B981",
    to: "#04120E",
    glow: "rgba(16,185,129,0.5)",
    text: "#ECFDF5",
    muted: "rgba(236,253,245,0.72)",
  },
  ocean: {
    from: "#0C2A4A",
    via: "#38BDF8",
    to: "#05121F",
    glow: "rgba(56,189,248,0.5)",
    text: "#F0F9FF",
    muted: "rgba(240,249,255,0.72)",
  },
  sand: {
    from: "#4A2C14",
    via: "#E8B06B",
    to: "#1B1009",
    glow: "rgba(232,176,107,0.45)",
    text: "#FFFDF7",
    muted: "rgba(255,253,247,0.72)",
  },
  night: {
    from: "#111827",
    via: "#6366F1",
    to: "#070A12",
    glow: "rgba(129,140,248,0.55)",
    text: "#F8FAFC",
    muted: "rgba(248,250,252,0.72)",
  },
  rose: {
    from: "#4A0E2A",
    via: "#FB7185",
    to: "#1B0710",
    glow: "rgba(251,113,133,0.5)",
    text: "#FFF1F2",
    muted: "rgba(255,241,242,0.72)",
  },
};

export function toneOf(tone: string) {
  return TONES[tone as ToneId] ?? TONES.sunset;
}
