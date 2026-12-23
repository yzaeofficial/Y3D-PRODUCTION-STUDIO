import { describe, expect, it } from "vitest";
import { resolveVideoSceneAtFrame } from "./video-sequence";
import type { SceneDocument, VideoSceneClip } from "../types/project";

const scene = (id: string, fps = 24): SceneDocument => ({
  id,
  name: id,
  objects: [],
  characters: [],
  animations: [{
    id: `anim-${id}`,
    name: "Main",
    durationFrames: 120,
    fps,
    tracks: [],
  }],
  environment: {
    backgroundColor: "#11151b",
    ambientIntensity: 0.7,
    sunIntensity: 2,
    fogEnabled: false,
    fogColor: "#11151b",
    fogNear: 10,
    fogFar: 80,
  },
  camera: { position: [7, 6, 8], target: [0, 0, 0], fov: 42 },
});

const clips: VideoSceneClip[] = [
  { id: "clip-a", sceneId: "a", name: "A", startFrame: 0, durationFrames: 60 },
  { id: "clip-b", sceneId: "b", name: "B", startFrame: 90, durationFrames: 60 },
];

describe("resolveVideoSceneAtFrame", () => {
  it("resolves the scene and local animation frame at sequence FPS", () => {
    const result = resolveVideoSceneAtFrame([scene("a", 24)], clips, 30, 30);
    expect(result?.scene.id).toBe("a");
    expect(result?.localFrame).toBe(30);
    expect(result?.animationFrame).toBe(24);
  });

  it("switches scenes exactly at clip boundaries", () => {
    expect(resolveVideoSceneAtFrame([scene("a"), scene("b")], clips, 60, 30)).toBeNull();
    expect(resolveVideoSceneAtFrame([scene("a"), scene("b")], clips, 90, 30)?.scene.id).toBe("b");
  });

  it("returns null for missing scenes and invalid frame rates", () => {
    expect(resolveVideoSceneAtFrame([scene("a")], clips, 90, 30)).toBeNull();
    expect(resolveVideoSceneAtFrame([scene("a")], clips, 0, 0)).toBeNull();
  });

  it("uses the explicitly selected animation clip when it belongs to the scene", () => {
    const entry = scene("a");
    entry.animations.push({
      id: "anim-alternate",
      name: "Alternate",
      durationFrames: 120,
      fps: 60,
      tracks: [],
    });
    const result = resolveVideoSceneAtFrame([entry], clips, 30, 30, "anim-alternate");
    expect(result?.animation?.id).toBe("anim-alternate");
    expect(result?.animationFrame).toBe(60);
  });

  it("holds the last available animation frame when the scene clip is longer", () => {
    const result = resolveVideoSceneAtFrame([scene("a")], clips, 59, 30);
    expect(result?.animationFrame).toBe(47);
  });
});
