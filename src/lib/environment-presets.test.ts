import { describe, expect, it } from "vitest";
import { DEFAULT_SCENE_ENVIRONMENT } from "./project";
import { ENVIRONMENT_PRESETS, findEnvironmentPreset } from "./environment-presets";

describe("environment presets", () => {
  it("provides complete and bounded environment settings", () => {
    for (const preset of ENVIRONMENT_PRESETS) {
      expect(preset.environment.ambientIntensity).toBeGreaterThanOrEqual(0);
      expect(preset.environment.ambientIntensity).toBeLessThanOrEqual(3);
      expect(preset.environment.sunIntensity).toBeGreaterThanOrEqual(0);
      expect(preset.environment.sunIntensity).toBeLessThanOrEqual(5);
      expect(preset.environment.fogFar).toBeGreaterThan(preset.environment.fogNear);
    }
  });

  it("detects an exact preset and leaves customized environments unlabelled", () => {
    expect(findEnvironmentPreset(ENVIRONMENT_PRESETS[0].environment)?.id).toBe("studio");
    expect(findEnvironmentPreset(DEFAULT_SCENE_ENVIRONMENT)?.id).toBe("studio");
    expect(findEnvironmentPreset({ ...DEFAULT_SCENE_ENVIRONMENT, ambientIntensity: 0.91 })).toBeUndefined();
  });
});
