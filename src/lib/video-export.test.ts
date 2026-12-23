import { describe, expect, it } from "vitest";
import {
  createVideoFilename,
  getVideoExportValidationError,
} from "./video-export";

const validSettings = {
  width: 1280,
  height: 720,
  fps: 30,
  durationInFrames: 90,
  clipCount: 1,
};

describe("video export validation", () => {
  it("accepts valid MP4 dimensions, frame rate, duration, and scene clips", () => {
    expect(getVideoExportValidationError(validSettings)).toBeNull();
  });

  it("requires at least one scene clip", () => {
    expect(
      getVideoExportValidationError({ ...validSettings, clipCount: 0 }),
    ).toContain("Add at least one scene clip");
  });

  it("rejects odd dimensions for H.264 MP4", () => {
    expect(
      getVideoExportValidationError({ ...validSettings, width: 1279 }),
    ).toContain("even video dimensions");
  });

  it("rejects invalid frame rates and empty sequences", () => {
    expect(
      getVideoExportValidationError({ ...validSettings, fps: 0 }),
    ).toContain("frame rate");
    expect(
      getVideoExportValidationError({ ...validSettings, durationInFrames: 0 }),
    ).toContain("no frames");
  });
});

describe("createVideoFilename", () => {
  it("creates a safe MP4 filename from the project name", () => {
    expect(createVideoFilename("My/Project: 01")).toBe("MyProject-01.mp4");
  });

  it("uses a fallback when the project name has no safe characters", () => {
    expect(createVideoFilename("///")).toBe("y3d-video.mp4");
  });
});
