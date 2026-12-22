import { describe, expect, it } from "vitest";
import {
  createAnimationClip,
  evaluateClip,
  evaluateTrack,
  removeKeyframe,
  upsertKeyframe,
} from "./animation";
import type { Transform } from "../types/project";

const transform = (x: number): Transform => ({
  position: [x, 0, 0],
  rotation: [0, 0, 0],
  scale: [1, 1, 1],
});

describe("keyframe animation", () => {
  it("creates clips with bounded frame rate and duration", () => {
    const clip = createAnimationClip("Walk", 0, 240);
    expect(clip.durationFrames).toBe(1);
    expect(clip.fps).toBe(120);
  });

  it("inserts keyframes in frame order and replaces a key at the same frame", () => {
    let clip = createAnimationClip("Move", 48, 24);
    clip = upsertKeyframe(clip, "object-1", 24, transform(4));
    clip = upsertKeyframe(clip, "object-1", 0, transform(0));
    const keyId = clip.tracks[0].keyframes[0].id;
    clip = upsertKeyframe(clip, "object-1", 0, transform(1));

    expect(clip.tracks[0].keyframes.map((key) => key.frame)).toEqual([0, 24]);
    expect(clip.tracks[0].keyframes[0].id).toBe(keyId);
    expect(clip.tracks[0].keyframes[0].transform.position[0]).toBe(1);
  });

  it("linearly interpolates object transforms between keys", () => {
    let clip = createAnimationClip("Move", 48, 24);
    clip = upsertKeyframe(clip, "object-1", 0, transform(0));
    clip = upsertKeyframe(clip, "object-1", 24, transform(10));
    const track = clip.tracks[0];

    expect(evaluateTrack(track, 12)?.position[0]).toBe(5);
    expect(evaluateTrack(track, -4)?.position[0]).toBe(0);
    expect(evaluateTrack(track, 60)?.position[0]).toBe(10);
  });

  it("supports eased interpolation", () => {
    let clip = createAnimationClip("Ease", 48, 24);
    clip = upsertKeyframe(clip, "object-1", 0, transform(0));
    clip = upsertKeyframe(clip, "object-1", 24, transform(10));
    clip = {
      ...clip,
      tracks: [{
        ...clip.tracks[0],
        keyframes: clip.tracks[0].keyframes.map((key, index) =>
          index === 0 ? { ...key, interpolation: "ease" as const } : key,
        ),
      }],
    };

    expect(evaluateTrack(clip.tracks[0], 12)?.position[0]).toBe(5);
    expect(evaluateTrack(clip.tracks[0], 6)?.position[0]).toBeCloseTo(1.5625);
  });

  it("removes a key and prunes an empty track", () => {
    let clip = createAnimationClip("Move", 48, 24);
    clip = upsertKeyframe(clip, "object-1", 0, transform(0));
    clip = removeKeyframe(clip, "object-1", 0);
    expect(clip.tracks).toHaveLength(0);
  });

  it("samples every track from a clip", () => {
    let clip = createAnimationClip("Two Objects", 48, 24);
    clip = upsertKeyframe(clip, "object-1", 0, transform(0));
    clip = upsertKeyframe(clip, "object-1", 24, transform(10));
    clip = upsertKeyframe(clip, "object-2", 0, transform(8));
    const sampled = evaluateClip(clip, 12);

    expect(sampled.get("object-1")?.position[0]).toBe(5);
    expect(sampled.get("object-2")?.position[0]).toBe(8);
  });
});
