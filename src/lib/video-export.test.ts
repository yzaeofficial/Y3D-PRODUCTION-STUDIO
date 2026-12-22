import { describe, expect, it } from "vitest";
import { exportStillCompositionToMp4 } from "./video-export";

const base = {
  imageDataUrl: "data:image/png;base64,AA==",
  audioTracks: [],
  subtitles: [],
  fps: 30,
  width: 1920,
  height: 1080,
  durationFrames: 90,
};

describe("browser MP4 export validation", () => {
  it("requires a captured viewport frame", async () => {
    await expect(exportStillCompositionToMp4({
      ...base,
      imageDataUrl: "",
    })).rejects.toThrow("Capture a viewport frame");
  });

  it("limits the first still-frame export to 60 seconds", async () => {
    await expect(exportStillCompositionToMp4({
      ...base,
      durationFrames: 1801,
    })).rejects.toThrow("limited to 60 seconds");
  });

  it("rejects unsupported frame rates and output dimensions before loading FFmpeg", async () => {
    await expect(exportStillCompositionToMp4({
      ...base,
      fps: 90,
    })).rejects.toThrow("between 1 and 60 FPS");

    await expect(exportStillCompositionToMp4({
      ...base,
      width: 4096,
    })).rejects.toThrow("dimensions");
  });
});
