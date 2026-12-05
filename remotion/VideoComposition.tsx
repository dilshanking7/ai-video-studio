import React from "react";
import { AbsoluteFill, Sequence, useVideoConfig } from "remotion";
import type { Asset, Project } from "@/lib/types";
import { SceneView } from "./SceneView";

interface VideoCompositionProps {
  project: Project;
  showCaptions?: boolean;
  assets?: Asset[];
}

export const VideoComposition: React.FC<VideoCompositionProps> = ({ project, showCaptions = true, assets = [] }) => {
  const { fps } = useVideoConfig();
  const urls = new Map(assets.map((asset) => [asset.id, asset.url]));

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
              videoUrl: scene.assetId ? urls.get(scene.assetId) : undefined,
              zoom: scene.zoom,
              filter: scene.filter,
              visualType: scene.visualType,
              visualData: scene.visualData,
              narration: scene.voiceover,
            }}
            words={
              project.timeline
                ? project.timeline.captions
                    .filter(
                      (caption) =>
                        caption.startFrame >= start * fps && caption.endFrame <= (start + durationInFrames) && caption.endFrame > caption.startFrame
                    )
                    .map((caption) => ({
                      word: caption.word,
                      startFrame: caption.startFrame - start * fps,
                      endFrame: caption.endFrame - start * fps,
                    }))
                : []
            }
            clipStartFrame={0}
            durationInFrames={durationInFrames}
            progressStart={start / Math.max(1, project.scenes.reduce((sum, item) => sum + Math.max(1, Math.round(item.duration * fps)), 0))}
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
