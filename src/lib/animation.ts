import type {
  AnimationClip,
  AnimationKeyframe,
  AnimationTrack,
  Transform,
} from "../types/project";

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `key-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createAnimationClip(name: string, durationFrames = 240, fps = 24): AnimationClip {
  return {
    id: createId(),
    name,
    durationFrames: Math.max(1, Math.floor(durationFrames)),
    fps: Math.max(1, Math.min(120, fps)),
    tracks: [],
  };
}

export function upsertKeyframe(
  clip: AnimationClip,
  targetObjectId: string,
  frame: number,
  transform: Transform,
): AnimationClip {
  if (!Number.isInteger(frame) || frame < 0 || frame >= clip.durationFrames) {
    throw new Error("Keyframe position must be inside the animation range.");
  }
  if (!targetObjectId) throw new Error("Select an object before adding a keyframe.");

  const currentTrack = clip.tracks.find((track) => track.targetObjectId === targetObjectId);
  const existing = currentTrack?.keyframes.find((keyframe) => keyframe.frame === frame);
  const keyframe: AnimationKeyframe = {
    id: existing?.id ?? createId(),
    frame,
    transform: structuredClone(transform),
    interpolation: existing?.interpolation ?? "linear",
  };

  const nextKeyframes = [
    ...(currentTrack?.keyframes.filter((key) => key.frame !== frame) ?? []),
    keyframe,
  ].sort((left, right) => left.frame - right.frame);

  const track: AnimationTrack = currentTrack
    ? { ...currentTrack, keyframes: nextKeyframes }
    : { id: createId(), targetObjectId, keyframes: nextKeyframes };

  return {
    ...clip,
    tracks: currentTrack
      ? clip.tracks.map((candidate) => candidate.id === currentTrack.id ? track : candidate)
      : [...clip.tracks, track],
  };
}

export function removeKeyframe(
  clip: AnimationClip,
  targetObjectId: string,
  frame: number,
): AnimationClip {
  return {
    ...clip,
    tracks: clip.tracks
      .map((track) =>
        track.targetObjectId === targetObjectId
          ? { ...track, keyframes: track.keyframes.filter((key) => key.frame !== frame) }
          : track,
      )
      .filter((track) => track.keyframes.length > 0),
  };
}

function interpolateTransform(
  left: Transform,
  right: Transform,
  amount: number,
): Transform {
  const blend = (a: number, b: number) => a + (b - a) * amount;
  return {
    position: left.position.map((value, index) => blend(value, right.position[index])) as Transform["position"],
    rotation: left.rotation.map((value, index) => blend(value, right.rotation[index])) as Transform["rotation"],
    scale: left.scale.map((value, index) => blend(value, right.scale[index])) as Transform["scale"],
  };
}

export function evaluateTrack(
  track: AnimationTrack,
  frame: number,
): Transform | undefined {
  const keys = track.keyframes;
  if (keys.length === 0) return undefined;
  if (frame <= keys[0].frame) return structuredClone(keys[0].transform);
  if (frame >= keys[keys.length - 1].frame) {
    return structuredClone(keys[keys.length - 1].transform);
  }

  for (let index = 0; index < keys.length - 1; index += 1) {
    const left = keys[index];
    const right = keys[index + 1];
    if (frame < left.frame || frame > right.frame) continue;

    let amount = (frame - left.frame) / (right.frame - left.frame);
    if (left.interpolation === "ease") {
      amount = amount * amount * (3 - 2 * amount);
    }
    return interpolateTransform(left.transform, right.transform, amount);
  }

  return structuredClone(keys[keys.length - 1].transform);
}

export function evaluateClip(
  clip: AnimationClip,
  frame: number,
): Map<string, Transform> {
  const result = new Map<string, Transform>();
  for (const track of clip.tracks) {
    const transform = evaluateTrack(track, frame);
    if (transform) result.set(track.targetObjectId, transform);
  }
  return result;
}
