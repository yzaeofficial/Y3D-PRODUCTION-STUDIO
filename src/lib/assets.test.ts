import { describe, expect, it } from "vitest";
import { filterLibraryAssets } from "./assets";
import type { LibraryAsset } from "../types/project";

const assets: LibraryAsset[] = [
  {
    format: "Y3D_ASSET", version: 1, id: "cube", name: "Starter Cube",
    createdAt: "2026-12-23T00:00:00.000Z", kind: "object",
    object: {
      id: "cube-object", name: "Cube", kind: "box",
      transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
      color: "#ffffff", roughness: 0.7, metalness: 0, visible: true,
    },
  },
  {
    format: "Y3D_ASSET", version: 1, id: "bronze", name: "Warm Bronze",
    createdAt: "2026-12-23T00:00:00.000Z", kind: "material",
    material: { color: "#b77a42", roughness: 0.55, metalness: 0.4 },
  },
  {
    format: "Y3D_ASSET", version: 1, id: "hero", name: "Hero",
    createdAt: "2026-12-23T00:00:00.000Z", kind: "character",
    appearance: {
      skinColor: "#c88f68", hairColor: "#35271f", hairStyle: "short",
      clothingColor: "#416b83", height: 1, bodyWidth: 1, headSize: 1,
      armLength: 1, legLength: 1,
    },
  },
];

describe("local asset search", () => {
  it("returns all assets for an empty query", () => {
    expect(filterLibraryAssets(assets, " ")).toEqual(assets);
  });

  it("searches asset names and types case-insensitively", () => {
    expect(filterLibraryAssets(assets, "BRONZE").map((asset) => asset.id)).toEqual(["bronze"]);
    expect(filterLibraryAssets(assets, "character").map((asset) => asset.id)).toEqual(["hero"]);
  });

  it("searches primitive object kinds and returns no false matches", () => {
    expect(filterLibraryAssets(assets, "box").map((asset) => asset.id)).toEqual(["cube"]);
    expect(filterLibraryAssets(assets, "glass")).toEqual([]);
  });
});
