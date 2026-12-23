import { describe, expect, it } from "vitest";
import { createTerrainObject } from "./terrain";

describe("procedural terrain", () => {
  it("creates indexed terrain geometry with normals and UV coordinates", () => {
    const terrain = createTerrainObject({ size: 40, segments: 8, height: 5, seed: 42 });
    expect(terrain.kind).toBe("mesh");
    expect(terrain.meshData?.positions).toHaveLength(9 * 9 * 3);
    expect(terrain.meshData?.indices).toHaveLength(8 * 8 * 6);
    expect(terrain.meshData?.normals).toHaveLength(terrain.meshData?.positions.length ?? 0);
    expect(terrain.meshData?.uvs).toHaveLength(9 * 9 * 2);
  });

  it("is deterministic for a fixed seed", () => {
    const first = createTerrainObject({ size: 40, segments: 12, height: 6, seed: 7 });
    const second = createTerrainObject({ size: 40, segments: 12, height: 6, seed: 7 });
    expect(first.meshData?.positions).toEqual(second.meshData?.positions);
  });

  it("changes its elevation field when the seed changes", () => {
    const first = createTerrainObject({ size: 40, segments: 12, height: 6, seed: 7 });
    const second = createTerrainObject({ size: 40, segments: 12, height: 6, seed: 8 });
    expect(first.meshData?.positions).not.toEqual(second.meshData?.positions);
  });

  it("clamps unsafe size, segment, and height settings", () => {
    const terrain = createTerrainObject({ size: 500, segments: 300, height: 100, seed: 1 });
    expect(terrain.meshData?.positions.length).toBe((129 * 129) * 3);
    expect(Math.max(...terrain.meshData!.positions.filter((_, index) => index % 3 === 0))).toBeLessThanOrEqual(100);
  });
});
