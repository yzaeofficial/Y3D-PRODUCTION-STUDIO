import { afterEach, describe, expect, it, vi } from "vitest";
import { createDefaultProject } from "./project";
import type { LibraryAsset } from "../types/project";
import {
  listRecentProjects,
  loadProject,
  loadProjectById,
  listLibraryAssets,
  deleteLibraryAsset,
  saveLibraryAsset,
  saveProject,
} from "./persistence";

class MemoryStorage implements Storage {
  private values = new Map<string, string>();

  get length(): number {
    return this.values.size;
  }

  clear(): void {
    this.values.clear();
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }

  setItem(key: string, value: string): void {
    this.values.set(String(key), String(value));
  }
}

describe("local project persistence fallback", () => {
  const storage = new MemoryStorage();

  afterEach(() => {
    storage.clear();
    vi.unstubAllGlobals();
  });

  function useLocalStorageFallback() {
    vi.stubGlobal("indexedDB", undefined);
    vi.stubGlobal("localStorage", storage);
  }

  it("stores multiple projects and restores the active project", async () => {
    useLocalStorageFallback();
    const first = createDefaultProject("First Scene");
    first.updatedAt = "2026-12-20T00:00:00.000Z";
    const second = createDefaultProject("Second Scene");
    second.updatedAt = "2026-12-22T00:00:00.000Z";

    await saveProject(first);
    await saveProject(second);

    expect((await loadProject())?.id).toBe(second.id);
    expect((await loadProjectById(first.id))?.name).toBe("First Scene");
    expect((await listRecentProjects()).map((project) => project.name)).toEqual([
      "Second Scene",
      "First Scene",
    ]);
  });

  it("saves and deletes reusable object and material assets", async () => {
    useLocalStorageFallback();
    const project = createDefaultProject("Asset test");
    const object = project.scenes[0].objects[0];
    const objectAsset: LibraryAsset = {
      format: "Y3D_ASSET",
      version: 1,
      id: "asset-object",
      name: "Starter Cube",
      createdAt: "2026-12-22T00:00:00.000Z",
      kind: "object",
      object,
    };
    const characterAsset: LibraryAsset = {
      format: "Y3D_ASSET",
      version: 1,
      id: "asset-character",
      name: "Mira",
      createdAt: "2026-12-21T00:00:00.000Z",
      kind: "character",
      appearance: {
        skinColor: "#c88f68",
        hairColor: "#35271f",
        hairStyle: "long",
        clothingColor: "#416b83",
        height: 1.1,
        bodyWidth: 1,
        headSize: 1,
        armLength: 0.95,
        legLength: 1.05,
      },
    };
    const materialAsset: LibraryAsset = {
      format: "Y3D_ASSET",
      version: 1,
      id: "asset-material",
      name: "Warm Bronze",
      createdAt: "2026-12-23T00:00:00.000Z",
      kind: "material",
      material: { color: "#b77a42", roughness: 0.55, metalness: 0.4 },
    };

    await saveLibraryAsset(objectAsset);
    await saveLibraryAsset(materialAsset);
    await saveLibraryAsset(characterAsset);
    expect((await listLibraryAssets()).map((asset) => asset.name)).toEqual([
      "Warm Bronze",
      "Starter Cube",
      "Mira",
    ]);

    await deleteLibraryAsset(objectAsset.id);
    expect((await listLibraryAssets()).map((asset) => asset.id)).toEqual([
      materialAsset.id,
      characterAsset.id,
    ]);
  });

  it("rejects invalid local material asset values", async () => {
    useLocalStorageFallback();
    const invalid = {
      format: "Y3D_ASSET",
      version: 1,
      id: "invalid",
      name: "Broken",
      createdAt: new Date().toISOString(),
      kind: "material",
      material: { color: "red", roughness: 2, metalness: 0 },
    } as unknown as LibraryAsset;

    await expect(saveLibraryAsset(invalid)).rejects.toThrow("invalid");
  });

  it("migrates the original single-project localStorage record", async () => {
    useLocalStorageFallback();
    const current = createDefaultProject("Legacy project");
    const legacy = {
      ...current,
      version: 1,
      scenes: current.scenes.map((scene) => ({
        ...scene,
        objects: scene.objects.map(({ roughness: _roughness, metalness: _metalness, ...object }) => object),
      })),
    };
    storage.setItem("y3d.activeProject.v1", JSON.stringify(legacy));

    const migrated = await loadProject();

    expect(migrated?.version).toBe(4);
    expect(migrated?.name).toBe("Legacy project");
    expect(storage.getItem("y3d.activeProject.v1")).toBeNull();
    expect((await listRecentProjects()).map((project) => project.id)).toContain(current.id);
  });
});
