import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Video } from "remotion";
import { toneOf } from "./tones";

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
  };
  words?: Word[];
  clipStartFrame?: number;
  durationInFrames: number;
  progressStart?: number;
  showCaption?: boolean;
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
  const tone = toneOf(scene.tone);

  const entry = spring({
    frame,
    fps,
    config: { damping: 180, stiffness: 220, mass: 0.6 },
  });
  const exitStart = Math.max(0, durationInFrames - Math.floor(fps * 0.35));
  const exit = interpolate(frame, [exitStart, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = interpolate(exit, [0, 1], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pop = 0.97 + entry * 0.03;
  const slideY = (1 - entry) * 26;
  const blur = interpolate(entry, [0, 1], [10, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const float = Math.sin(frame / 22) * 6;
  const emotionalZoom = scene.zoom && scene.zoom > 1 ? scene.zoom : 1;

  const progressValue = Math.min(1, Math.max(0, progressStart + (durationInFrames > 0 ? frame / durationInFrames : 0)));
  const activeIndex = words.findIndex(
    (word) => frame >= word.startFrame - clipStartFrame && frame < word.endFrame - clipStartFrame
  );
  const activeIndexSafe = activeIndex >= 0 ? activeIndex : -1;
  const bounce = Math.sin(frame / 7) * 4;

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(155deg, ${tone.from} 0%, ${tone.to} 55%, ${tone.from} 100%)`,
        opacity,
      }}
    >
      {/* animated SVG shapes + bar chart */}
      <AbsoluteFill style={{ opacity: 0.55 }}>
        <svg width="100%" height="100%" viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice">
          <circle cx={180 + Math.sin(frame / 60) * 40} cy={240} r={120} fill="rgba(255,255,255,0.05)" />
          <circle cx={880} cy={560} r={80} fill="rgba(255,255,255,0.04)" />
          <circle cx={300} cy={1500} r={150} fill="rgba(255,255,255,0.035)" />
          <g opacity="0.16">
            {Array.from({ length: 7 }).map((_, index) => (
              <rect
                key={index}
                x={120 + index * 110}
                y={1600 - Math.sin((frame + index * 20) / 40) * 60}
                width={44}
                height={240 + Math.cos((frame + index * 17) / 50) * 90}
                rx={12}
                fill={index === activeIndexSafe ? "#F59E0B" : "#ffffff"}
              />
            ))}
          </g>
        </svg>
      </AbsoluteFill>

      {scene.videoUrl ? (
        <AbsoluteFill style={{ background: "#0b0b0f" }}>
          <Video
            src={scene.videoUrl}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              filter: scene.filter && scene.filter !== "none" ? scene.filter : "none",
              transform: `scale(${emotionalZoom * (1 + (entry - 0.5) * 0.01)})`,
              transformOrigin: "50% 50%",
            }}
          />
          <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0) 38%, rgba(0,0,0,0.72) 100%)" }} />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ background: `linear-gradient(155deg, ${tone.from} 0%, ${tone.to} 55%, ${tone.from} 100%)` }}>
          <AbsoluteFill style={{ background: `radial-gradient(circle at 28% 18%, ${tone.glow} 0%, transparent 58%)` }} />
          <AbsoluteFill style={{ transform: `scale(${0.96 + entry * 0.04})`, transformOrigin: "50% 55%" }}>
            <AbsoluteFill
              style={{
                width: "72%",
                aspectRatio: "1",
                borderRadius: "999px",
                background: tone.glow,
                filter: "blur(80px)",
                top: "4%",
                left: "-20%",
                opacity: 0.3,
                transform: `translateX(${float * 0.5}px)`,
              }}
            />
            <AbsoluteFill
              style={{
                width: "58%",
                aspectRatio: "1",
                borderRadius: "999px",
                background: tone.glow,
                filter: "blur(90px)",
                bottom: "4%",
                right: "-24%",
                opacity: 0.22,
                transform: `translateY(${-float * 0.5}px)`,
              }}
            />
          </AbsoluteFill>
          {scene.imageUrl ? (
            <AbsoluteFill style={{ opacity: 0.55 }}>
              <img
                src={scene.imageUrl}
                alt=""
                style={{ width: "100%", height: "100%", objectFit: "cover", filter: "saturate(1.1) contrast(1.05)" }}
              />
            </AbsoluteFill>
          ) : null}
        </AbsoluteFill>
      )}

      {/* Veed-style top progress bar */}
      <AbsoluteFill style={{ position: "absolute", top: 0, left: 0, right: 0, height: 6, background: "rgba(255,255,255,0.08)", zIndex: 30 }}>
        <AbsoluteFill
          style={{
            width: `${Math.max(0, Math.min(100, progressValue * 100))}%`,
            height: "100%",
            background: "linear-gradient(90deg, #F59E0B, #FBBF24)",
          }}
        />
      </AbsoluteFill>

      {/* bouncing emoji */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingTop: "10%", zIndex: 20 }}>
        <div
          style={{
            fontSize: 210,
            transform: `translateY(${bounce}px) scale(${pop})`,
            filter: `drop-shadow(0 24px 40px rgba(0,0,0,0.45)) blur(${blur}px)`,
          }}
        >
          {scene.emoji}
        </div>
      </AbsoluteFill>

      {/* Veed-style lower-third title card */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", padding: "0 7% 26%", zIndex: 20 }}>
        <div
          style={{
            width: "100%",
            padding: "3.5% 5%",
            borderRadius: 20,
            background: "rgba(9,9,11,0.55)",
            border: "1px solid rgba(255,255,255,0.14)",
            backdropFilter: "blur(14px)",
            transform: `translateY(${slideY}px) scale(${0.98 + entry * 0.02})`,
            opacity,
          }}
        >
          <div style={{ fontSize: 46, fontWeight: 800, color: "#fff", letterSpacing: "-0.02em", lineHeight: 1.1 }}>
            {scene.title}
          </div>
          <div style={{ marginTop: 6, fontSize: 22, color: "rgba(255,255,255,0.66)" }}>{scene.prompt}</div>
        </div>
      </AbsoluteFill>

      {/* kinetic captions: active word highlight box + emojis */}
      {showCaption ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", padding: "0 6% 12%", zIndex: 21 }}>
          {words.length > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 6, maxWidth: "94%" }}>
              {words.map((word, index) => {
                const isActive = index === activeIndexSafe;
                const isPast = index < activeIndexSafe;
                return (
                  <span
                    key={`${word.word}-${index}`}
                    style={{
                      position: "relative",
                      padding: "2% 4%",
                      borderRadius: 10,
                      fontSize: 34,
                      fontWeight: isActive ? 800 : 600,
                      color: isActive ? "#0b0b0f" : isPast ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.9)",
                      background: isActive ? "linear-gradient(180deg, #FBBF24, #F59E0B)" : "rgba(0,0,0,0.28)",
                      border: isActive ? "1px solid rgba(255,255,255,0.5)" : "1px solid rgba(255,255,255,0.08)",
                      transform: isActive ? `scale(${1.08 + Math.sin(frame / 9) * 0.03})` : "scale(1)",
                    }}
                  >
                    {word.word}
                  </span>
                );
              })}
            </div>
          ) : (
            <div
              style={{
                background: "rgba(0,0,0,0.4)",
                border: "1px solid rgba(255,255,255,0.16)",
                borderRadius: 999,
                padding: "2.2% 5%",
                color: "#fff",
                fontSize: 32,
                fontWeight: 600,
                textAlign: "center",
                maxWidth: "92%",
              }}
            >
              {scene.caption}
            </div>
          )}
          {activeIndexSafe >= 0 ? (
            <div style={{ marginTop: 6, fontSize: 40 }}>
              {activeIndexSafe % 3 === 0 ? "✨" : activeIndexSafe % 3 === 1 ? "🔥" : "👀"}
            </div>
          ) : null}
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
