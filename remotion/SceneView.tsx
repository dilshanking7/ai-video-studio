import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Video } from "remotion";
import { toneOf } from "./tones";
import type { VisualData, VisualType } from "@/lib/types";

interface Word {
  word: string;
  startFrame: number;
  endFrame: number;
}

interface SceneViewProps {
  scene: {
    title: string;
    prompt: string;
    caption: string;
    emoji: string;
    tone: string;
    transition: "fade" | "slide" | "zoom";
    imageUrl?: string;
    videoUrl?: string;
    zoom?: number;
    filter?: string;
    visualType?: VisualType;
    visualData?: VisualData;
    narration?: string;
  };
  words?: Word[];
  clipStartFrame?: number;
  durationInFrames: number;
  progressStart?: number;
  showCaption?: boolean;
}

const TONES: Record<string, { from: string; to: string; glow: string; text: string; muted: string }> = {
  sunset: { from: "#1b1030", to: "#3b1d2e", glow: "#fb923c", text: "#fff7ed", muted: "rgba(255,255,255,0.66)" },
  mint: { from: "#06231f", to: "#0b2f2a", glow: "#34d399", text: "#ecfdf5", muted: "rgba(255,255,255,0.66)" },
  ocean: { from: "#071a2b", to: "#0b2540", glow: "#38bdf8", text: "#f0f9ff", muted: "rgba(255,255,255,0.66)" },
  sand: { from: "#1f1a12", to: "#2e2618", glow: "#fbbf24", text: "#fffbeb", muted: "rgba(255,255,255,0.66)" },
  night: { from: "#07070f", to: "#101024", glow: "#818cf8", text: "#f8fafc", muted: "rgba(255,255,255,0.66)" },
  rose: { from: "#1e0d16", to: "#33131f", glow: "#fb7185", text: "#fff1f2", muted: "rgba(255,255,255,0.66)" },
};

const tone = (name: string) => TONES[name] ?? TONES.sunset;

function Grid({ frame }: { frame: number }) {
  return (
    <AbsoluteFill style={{ opacity: 0.35 }}>
      <svg width="100%" height="100%" viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice">
        {Array.from({ length: 12 }).map((_, i) => (
          <line key={`v${i}`} x1={i * 100} y1="0" x2={i * 100} y2="1920" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
        ))}
        {Array.from({ length: 20 }).map((_, i) => (
          <line key={`h${i}`} x1="0" y1={i * 100} x2="1080" y2={i * 100} stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
        ))}
        <circle cx={180 + Math.sin(frame / 60) * 40} cy={240} r={120} fill="rgba(255,255,255,0.05)" />
        <circle cx={900} cy={520} r={90} fill="rgba(255,255,255,0.04)" />
        <circle cx={300} cy={1520} r={150} fill="rgba(255,255,255,0.035)" />
      </svg>
    </AbsoluteFill>
  );
}


function emojiForChunk(chunk: Word[]): string {
  const text = chunk.map((word) => word.word).join(" ").toLowerCase();
  if (/1930|history|archive|ancient|past|vintage|old/i.test(text)) return "📜";
  if (/bacteri|medicin|doctor|health|clinic|hospital|vaccine|therapy|disease/i.test(text)) return "💊";
  if (/warning|miss|error|fail|alert|danger|careful|avoid|don't|never/i.test(text)) return "🚨";
  if (/follow|dm|subscribe|link in bio|contact|sale|offer|price|order/i.test(text)) return "🔥";
  return "✨";
}

export const SceneView: React.FC<SceneViewProps> = ({
  scene,
  words = [],
  clipStartFrame = 0,
  durationInFrames,
  progressStart = 0,
  showCaption = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pal = tone(scene.tone);
  const layout: VisualType = scene.visualType ?? "hero-title";
  const data = scene.visualData;

  const entry = spring({ frame, fps, config: { damping: 180, stiffness: 220, mass: 0.6 } });
  const exitStart = Math.max(0, durationInFrames - Math.floor(fps * 0.35));
  const exit = interpolate(frame, [exitStart, durationInFrames], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const opacity = interpolate(exit, [0, 1], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const pop = 0.97 + entry * 0.03;
  const slideY = (1 - entry) * 26;
  const blur = interpolate(entry, [0, 1], [10, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const progressValue = Math.min(1, Math.max(0, progressStart + (durationInFrames > 0 ? frame / durationInFrames : 0)));
  const activeIndex = words.findIndex((word) => frame >= word.startFrame - clipStartFrame && frame < word.endFrame - clipStartFrame);
  const active = activeIndex >= 0 ? activeIndex : -1;
  const float = Math.sin(frame / 22) * 6;
  const zoom = scene.zoom && scene.zoom > 1 ? scene.zoom : 1;

  const progress = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;

  const heroTitle = (title: string) => (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.02em", maxWidth: "92%" }}>
      {title.split(" ").map((word, index) => {
        const local = frame - index * 3;
        const s = spring({ frame: local, fps, config: { damping: 160, stiffness: 240 } });
        return (
          <span
            key={`${word}-${index}`}
            style={{
              fontSize: 118,
              fontWeight: 900,
              letterSpacing: "-0.03em",
              color: index === 0 ? "#fff" : "rgba(255,255,255,0.92)",
              textShadow: `0 0 40px ${pal.glow}66`,
              transform: `translateY(${(1 - s) * 40}px) scale(${0.9 + s * 0.1})`,
              opacity: s,
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );

  const stats = (d: VisualData | undefined) => {
    const items = d?.items?.length ? d.items : [
      { label: "Speed", value: "3.2x" },
      { label: "Cost", value: "$0" },
      { label: "Time", value: "2s" },
    ];
    const metric = d?.metric ?? 100;
    const metricLabel = d?.metricLabel ?? "SCALE";
    const count = interpolate(frame, [0, Math.min(60, Math.floor(durationInFrames / 2))], [0, metric], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return (
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: "6%" }}>
        <div style={{ position: "absolute", top: "16%", fontSize: 120, fontWeight: 900, color: "#fff", textShadow: `0 0 40px ${pal.glow}88` }}>
          {count.toFixed(0)}
          <span style={{ fontSize: 44, color: pal.muted }}>{d?.metricLabel ? "" : "%"}</span>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 28, height: "42%", marginTop: "12%" }}>
          {items.map((item, index) => {
            const target = typeof item.value === "number" ? item.value : 1;
            const height = interpolate(frame, [index * 8, 50 + index * 8], [0, Math.max(12, target)], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            return (
              <div key={item.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 96,
                    borderRadius: 14,
                    background: `linear-gradient(180deg, ${pal.glow}, ${pal.glow}66)`,
                    height: `${Math.max(8, (height / Math.max(1, metric)) * 100)}%`,
                    transform: `scaleY(${interpolate(frame, [index * 8, 50 + index * 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })})`,
                    transformOrigin: "bottom",
                  }}
                />
                <div style={{ color: pal.text, fontSize: 24, fontWeight: 700 }}>{item.label}</div>
              </div>
            );
          })}
        </div>
        <div style={{ position: "absolute", bottom: "24%", color: pal.muted, fontSize: 24 }}>{metricLabel}</div>
      </AbsoluteFill>
    );
  };

  const steps = (d: VisualData | undefined) => {
    const cards = d?.items?.length ? d.items : [
      { label: "Hook", value: "01" },
      { label: "How it works", value: "02" },
      { label: "Future", value: "03" },
    ];
    return (
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 26 }}>
        {cards.map((card, index) => {
          const s = spring({ frame: frame - index * 14, fps, config: { damping: 170, stiffness: 190 } });
          return (
            <div
              key={card.label}
              style={{
                width: 300,
                padding: "34px 28px",
                borderRadius: 22,
                background: "rgba(255,255,255,0.07)",
                border: "1px solid rgba(255,255,255,0.16)",
                backdropFilter: "blur(18px)",
                transform: `translateX(${(1 - s) * -90}px) translateY(${(1 - s) * 40}px) scale(${0.92 + s * 0.08})`,
                opacity: s,
                boxShadow: "0 24px 60px rgba(0,0,0,0.35)",
              }}
            >
              <div style={{ fontSize: 40, fontWeight: 900, color: pal.glow }}>{card.value}</div>
              <div style={{ marginTop: 12, fontSize: 32, fontWeight: 800, color: "#fff" }}>{card.label}</div>
              <div style={{ marginTop: 8, fontSize: 20, color: pal.muted }}>{card.note ?? "Auto-generated beat"}</div>
            </div>
          );
        })}
      </AbsoluteFill>
    );
  };

  const terminal = (d: VisualData | undefined) => {
    const lines = d?.lines?.length ? d.lines : ["const video = await ai.generate({", "  prompt: 'explain AI simply',", "  motion: 'cinematic'", "});", "// done"];
    const full = lines.join("\n");
    const visible = full.slice(0, Math.floor(progress * full.length));
    return (
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            width: "82%",
            borderRadius: 18,
            background: "rgba(8,10,16,0.92)",
            border: "1px solid rgba(120,160,255,0.25)",
            boxShadow: "0 30px 80px rgba(0,0,0,0.55), 0 0 60px rgba(90,140,255,0.12)",
            overflow: "hidden",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
        >
          <div style={{ display: "flex", gap: 8, padding: "14px 18px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
            <span style={{ width: 12, height: 12, borderRadius: 99, background: "#ff5f57" }} />
            <span style={{ width: 12, height: 12, borderRadius: 99, background: "#febc2e" }} />
            <span style={{ width: 12, height: 12, borderRadius: 99, background: "#28c840" }} />
            <span style={{ marginLeft: 12, color: "rgba(255,255,255,0.45)", fontSize: 18 }}>ai-studio — bash</span>
          </div>
          <div style={{ padding: "22px 24px", color: "#c9d6ff", fontSize: 26, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
            {visible}
            <span style={{ color: pal.glow }}>▍</span>
          </div>
        </div>
      </AbsoluteFill>
    );
  };

  const compare = (d: VisualData | undefined) => {
    const before = d?.before ?? "Old way";
    const after = d?.after ?? "AI way";
    const split = interpolate(frame, [0, Math.min(70, Math.floor(durationInFrames / 2))], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return (
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 0 }}>
        <AbsoluteFill style={{ width: `${50 - split * 48}%`, height: "80%", borderRadius: 20, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.12)", padding: 28 }}>
          <div style={{ color: "#fca5a5", fontSize: 26, fontWeight: 800 }}>BEFORE</div>
          <div style={{ color: "#fff", fontSize: 40, fontWeight: 900, marginTop: 12 }}>{before}</div>
        </AbsoluteFill>
        <AbsoluteFill style={{ position: "absolute", left: `${50 - split * 48}%`, top: "8%", bottom: "8%", width: 3, background: pal.glow }} />
        <AbsoluteFill style={{ width: `${50 - split * 48}%`, height: "80%", borderRadius: 20, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.14)", padding: 28, marginLeft: `${split * 48}%` }}>
          <div style={{ color: pal.glow, fontSize: 26, fontWeight: 800 }}>AFTER</div>
          <div style={{ color: "#fff", fontSize: 40, fontWeight: 900, marginTop: 12 }}>{after}</div>
        </AbsoluteFill>
      </AbsoluteFill>
    );
  };

  const renderLayout = () => {
    switch (layout) {
      case "stats-chart":
        return stats(data);
      case "step-cards":
        return steps(data);
      case "code-terminal":
        return terminal(data);
      case "split-comparison":
        return compare(data);
      default:
        return (
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 30 }}>
            {heroTitle(scene.title)}
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
              {(data?.items?.slice(0, 4).map((item) => item.label) ?? [
                "Real AI",
                "Zero cost",
                "100% browser",
              ]).map((badge, index) => {
                const s = spring({ frame: frame - index * 12, fps, config: { damping: 180, stiffness: 200 } });
                return (
                  <div
                    key={`${badge}-${index}`}
                    style={{
                      padding: "12px 22px",
                      borderRadius: 999,
                      background: "rgba(255,255,255,0.08)",
                      border: "1px solid rgba(255,255,255,0.18)",
                      color: pal.text,
                      fontSize: 24,
                      fontWeight: 600,
                      transform: `translateY(${(1 - s) * -30}px) scale(${0.9 + s * 0.1})`,
                      opacity: s,
                    }}
                  >
                    {badge}
                  </div>
                );
              })}
            </div>
          </AbsoluteFill>
        );
    }
  };

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(155deg, ${pal.from} 0%, ${pal.to} 55%, ${pal.from} 100%)`,
        opacity,
      }}
    >
      <Grid frame={frame} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at 30% 18%, ${pal.glow}33 0%, transparent 55%)` }} />

      {scene.videoUrl ? (
        <AbsoluteFill style={{ background: "#0b0b0f" }}>
          <Video
            src={scene.videoUrl}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              filter: scene.filter && scene.filter !== "none" ? scene.filter : "none",
              transform: `scale(${zoom})`,
              transformOrigin: "50% 50%",
            }}
          />
          <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0) 38%, rgba(0,0,0,0.72) 100%)" }} />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ transform: `scale(${0.96 + entry * 0.04})`, transformOrigin: "50% 55%" }}>
          {renderLayout()}
        </AbsoluteFill>
      )}

      <AbsoluteFill style={{ position: "absolute", top: 0, left: 0, right: 0, height: 6, background: "rgba(255,255,255,0.08)", zIndex: 30 }}>
        <AbsoluteFill
          style={{
            width: `${Math.max(0, Math.min(100, progressValue * 100))}%`,
            height: "100%",
            background: "linear-gradient(90deg, #F59E0B, #FBBF24)",
          }}
        />
      </AbsoluteFill>

      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", padding: "0 7% 24%", zIndex: 20 }}>
        <div
          style={{
            width: "100%",
            padding: "3% 4.5%",
            borderRa      {showCaption ? (() => {
        if (words.length === 0) {
          return (
            <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", padding: "0 7% 18%", zIndex: 21 }}>
              <div
                style={{
                  maxWidth: "85%",
                  background: "rgba(0,0,0,0.4)",
                  border: "1px solid rgba(255,255,255,0.16)",
                  borderRadius: 999,
                  padding: "2% 5%",
                  color: "#fff",
                  fontSize: 30,
                  fontWeight: 600,
                  textAlign: "center",
                }}
              >
                {scene.caption}
              </div>
            </AbsoluteFill>
          );
        }

        const CHUNK_WORDS = 3;
        const chunks: Word[][] = [];
        for (let index = 0; index < words.length; index += CHUNK_WORDS) {
          chunks.push(words.slice(index, index + CHUNK_WORDS));
        }

        const activeChunk = chunks.findIndex(
          (chunk) =>
            frame >= chunk[0].startFrame - clipStartFrame &&
            frame <= chunk[chunk.length - 1].endFrame - clipStartFrame
        );

        if (activeChunk < 0) return null;

        const chunk = chunks[activeChunk];
        const chunkStart = chunk[0].startFrame - clipStartFrame;
        const bounce = Math.sin((frame - chunkStart) / 9) * 3;
        const accent = activeChunk % 2 === 0 ? "#F59E0B" : "#10B981";

        return (
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", padding: "0 7% 18%", zIndex: 21 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, maxWidth: "85%" }}>
              <div
                style={{
                  fontSize: 56,
                  lineHeight: 1,
                  transform: `translateY(${bounce}px) scale(${1 + Math.sin((frame - chunkStart) / 12) * 0.1})`,
                  filter: "drop-shadow(0 10px 22px rgba(0,0,0,0.55))",
                }}
              >
                {emojiForChunk(chunk)}
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  gap: 6,
                  maxWidth: "85%",
                  padding: "10px 16px",
                  borderRadius: 16,
                  background: "rgba(9,9,11,0.45)",
                  border: "1px solid rgba(255,255,255,0.12)",
                  backdropFilter: "blur(10px)",
                }}
              >
                {chunk.map((word, index) => {
                  const isActive = frame >= word.startFrame - clipStartFrame && frame < word.endFrame - clipStartFrame;
                  return (
                    <span
                      key={`${word.word}-${index}`}
                      style={{
                        padding: "2% 4%",
                        borderRadius: 10,
                        fontSize: 34,
                        fontWeight: isActive ? 800 : 600,
                        color: isActive ? "#0b0b0f" : "rgba(255,255,255,0.9)",
                        background: isActive ? accent : "rgba(0,0,0,0.28)",
                        border: isActive ? "1px solid rgba(255,255,255,0.5)" : "1px solid rgba(255,255,255,0.08)",
                        transform: isActive ? "scale(1.15)" : "scale(1)",
                      }}
                    >
                      {word.word}
                    </span>
                  );
                })}
              </div>
            </div>
          </AbsoluteFill>
        );
      })() : null}
    </AbsoluteFill>
  );
};
