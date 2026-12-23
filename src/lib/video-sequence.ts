import type {
  AnimationClip,
  SceneDocument,
  VideoSceneClip,
} from "../types/project";

export interface ResolvedVideoScene {
  scene: SceneDocument;
  clip: VideoSceneClip;
  localFrame: number;
  animation: AnimationClip | undefined;
  animationFrame: number;
}

export function resolveVideoSceneAtFrame(
  scenes: SceneDocument[],
  clips: VideoSceneClip[],
  frame: number,
  sequenceFps: number,
  activeAnimationId?: string | null,
): ResolvedVideoScene | null {
  if (!Number.isFinite(frame) || !Number.isFinite(sequenceFps) || sequenceFps <= 0) {
    return null;
  }

  const safeFrame = Math.max(0, Math.floor(frame));
  const clip = [...clips]
    .sort((left, right) => left.startFrame - right.startFrame)
    .find(
      (candidate) =>
        safeFrame >= candidate.startFrame &&
        safeFrame < candidate.startFrame + candidate.durationFrames,
    );
  if (!clip) return null;

  const scene = scenes.find((candidate) => candidate.id === clip.sceneId);
  if (!scene) return null;

  const localFrame = safeFrame - clip.startFrame;
  const animation = scene.animations.find((candidate) => candidate.id === activeAnimationId)
    ?? scene.animations[0];
  const animationFrame = animation
    ? Math.min(
        animation.durationFrames - 1,
        Math.floor((localFrame * animation.fps) / sequenceFps),
      )
    : 0;

  return { scene, clip, localFrame, animation, animationFrame };
}
