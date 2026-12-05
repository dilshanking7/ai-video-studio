import React from "react";
import { AbsoluteFill, Sequence, useVideoConfig } from "remotion";
import type { Project } from "@/lib/types";
import { SceneView } from "./SceneView";

interface VideoCompositionProps {
  project: Project;
  showCaptions?: boolean;
}

export const VideoComposition: React.FC<VideoCompositionProps> = ({ project, showCaptions = true }) => {
  const { fps } = useVideoConfig();

  let cursor = 0;
  const blocks = project.scenes.map((scene) => {
    const start = cursor;
    const durationInFrames = Math.max(1, Math.round(scene.duration * fps));
    cursor += durationInFrames;
    return { scene, start, durationInFrames };
  });

  return (
    <AbsoluteFill style={{ background: "#09090b" }}>
      {blocks.map(({ scene, start, durationInFrames }) => (
        <Sequence key={scene.id} from={start} durationInFrames={durationInFrames}>
          <SceneView
            scene={{
              title: scene.title,
              prompt: scene.prompt,
              caption: scene.caption,
              emoji: scene.emoji,
              tone: scene.tone,
              transition: scene.transition,
              imageUrl: scene.imageUrl,
            }}
            durationInFrames={durationInFrames}
            showCaption={showCaptions}
          />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

export function compositionDurationFrames(project: Project, fps: number): number {
  return project.scenes.reduce((sum, scene) => sum + Math.max(1, Math.round(scene.duration * fps)), 0);
}
