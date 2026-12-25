import { describe, expect, it } from "vitest";
import {
  createVideoFilename,
  getVideoExportErrorMessage,
  getVideoExportValidationError,
  selectVideoEncodingTarget,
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

  it("leaves codec-specific dimension handling to browser capability checks", () => {
    expect(
      getVideoExportValidationError({ ...validSettings, width: 1279 }),
    ).toBeNull();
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

describe("getVideoExportErrorMessage", () => {
  it("provides recovery guidance for browser memory failures", () => {
    expect(getVideoExportErrorMessage(new RangeError("Simulated encoder memory limit"))).toContain(
      "lower resolution or a shorter sequence",
    );
    expect(getVideoExportErrorMessage({ name: "QuotaExceededError", message: "Quota exceeded" })).toContain(
      "ran out of memory",
    );
  });

  it("preserves useful details for other export failures", () => {
    expect(getVideoExportErrorMessage(new Error("Codec initialization failed"))).toBe(
      "Video export failed: Codec initialization failed",
    );
  });
});

describe("createVideoFilename", () => {
  it("creates a safe MP4 filename from the project name", () => {
    expect(createVideoFilename("My/Project: 01")).toBe("MyProject-01.mp4");
  });

  it("uses a fallback when the project name has no safe characters", () => {
    expect(createVideoFilename("///")).toBe("y3d-video.mp4");
  });

  it("uses the matching extension for a WebM fallback", () => {
    expect(createVideoFilename("Scene Test", "webm")).toBe("Scene-Test.webm");
  });
});

describe("selectVideoEncodingTarget", () => {
  it("prefers MP4 when H.264/AAC is supported", () => {
    expect(selectVideoEncodingTarget([true, true, true])).toEqual({
      container: "mp4",
      videoCodec: "h264",
      audioCodec: "aac",
    });
  });

  it("falls back from MP4 to VP9 WebM, then VP8 WebM", () => {
    expect(selectVideoEncodingTarget([false, true, true])?.videoCodec).toBe("vp9");
    expect(selectVideoEncodingTarget([false, false, true])?.videoCodec).toBe("vp8");
  });

  it("returns no target when no browser codec combination is supported", () => {
    expect(selectVideoEncodingTarget([false, false, false])).toBeNull();
  });
});
