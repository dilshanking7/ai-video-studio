import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig, Video } from "remotion";
import { toneOf } from "./tones";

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
  durationInFrames: number;
  showCaption?: boolean;
}

export const SceneView: React.FC<SceneViewProps> = ({ scene, durationInFrames, showCaption = true }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tone = toneOf(scene.tone);

  const fadeIn = interpolate(frame, [0, Math.max(1, fps * 0.45)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [durationInFrames - Math.max(1, fps * 0.45), durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = Math.min(fadeIn, fadeOut);

  const progress = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
  const slide = interpolate(progress, [0, 1], scene.transition === "slide" ? [-46, 46] : [0, 0]);
  const zoom = interpolate(progress, [0, 1], scene.transition === "zoom" ? [1.08, 0.96] : [1, 1]);
  const float = Math.sin(frame / 22) * 6;
  const emotionalZoom = scene.zoom && scene.zoom > 1 ? scene.zoom : 1;

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(155deg, ${tone.from} 0%, ${tone.to} 55%, ${tone.from} 100%)`,
        opacity,
      }}
    >
      {scene.videoUrl ? (
        <AbsoluteFill style={{ background: "#0b0b0f" }}>
          <Video
            src={scene.videoUrl}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              filter: scene.filter && scene.filter !== "none" ? scene.filter : "none",
              transform: `scale(${emotionalZoom})`,
              transformOrigin: "50% 50%",
            }}
          />
          <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(0,0,0,0.65) 100%)" }} />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ background: `linear-gradient(155deg, ${tone.from} 0%, ${tone.to} 55%, ${tone.from} 100%)` }}>
          <AbsoluteFill style={{ background: `radial-gradient(circle at 28% 18%, ${tone.glow} 0%, transparent 58%)` }} />
          <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: "50% 55%" }}>
            <AbsoluteFill
              style={{
                width: "78%",
                aspectRatio: "1",
                borderRadius: "999px",
                background: tone.glow,
                filter: "blur(70px)",
                top: "8%",
                left: "-18%",
                opacity: 0.32,
                transform: `translateX(${slide * 0.4}%) translateY(${float * 0.4}px)`,
              }}
            />
            <AbsoluteFill
              style={{
                width: "64%",
                aspectRatio: "1",
                borderRadius: "999px",
                background: tone.glow,
                filter: "blur(80px)",
                bottom: "6%",
                right: "-22%",
                opacity: 0.24,
                transform: `translateX(${slide * 0.3}%) translateY(${-float * 0.5}px)`,
              }}
            />
          </AbsoluteFill>

          {scene.imageUrl ? (
            <AbsoluteFill style={{ opacity: opacity * 0.55 }}>
              <img
                src={scene.imageUrl}
                alt=""
                style={{ width: "100%", height: "100%", objectFit: "cover", filter: "saturate(1.1) contrast(1.05)" }}
              />
            </AbsoluteFill>
          ) : null}

          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "8%" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
              <div
                style={{
                  fontSize: Math.min(320, 1200 * 0.34),
                  lineHeight: 1,
                  transform: `translateY(${float}px) scale(${1 + Math.sin(frame / 30) * 0.03})`,
                  filter: "drop-shadow(0 24px 40px rgba(0,0,0,0.45))",
                }}
              >
                {scene.emoji}
              </div>
              <div
                style={{
                  marginTop: "5%",
                  fontSize: Math.min(76, 1200 * 0.075),
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                  color: tone.text,
                  maxWidth: "92%",
                  lineHeight: 1.12,
                  textShadow: "0 2px 24px rgba(0,0,0,0.45)",
                }}
              >
                {scene.title}
              </div>
              <div
                style={{
                  marginTop: "4%",
                  fontSize: Math.min(36, 1200 * 0.035),
                  color: tone.muted,
                  maxWidth: "86%",
                  lineHeight: 1.35,
                }}
              >
                {scene.prompt}
              </div>
            </div>
          </AbsoluteFill>
        </AbsoluteFill>
      )}

      {showCaption ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", padding: "7% 7% 9%" }}>
          <div
            style={{
              background: "rgba(0,0,0,0.35)",
              border: "1px solid rgba(255,255,255,0.16)",
              backdropFilter: "blur(10px)",
              borderRadius: 999,
              padding: "2.2% 5%",
              color: tone.text,
              fontSize: Math.min(40, 1200 * 0.038),
              fontWeight: 500,
              textAlign: "center",
              maxWidth: "92%",
              transform: `translateY(${interpolate(progress, [0, 1], [18, 0])}px)`,
            }}
          >
            {scene.caption}
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
