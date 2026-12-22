import { afterEach, describe, expect, it, vi } from "vitest";
import { createDefaultProject } from "./project";
import {
  listRecentProjects,
  loadProject,
  loadProjectById,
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

    expect(migrated?.version).toBe(2);
    expect(migrated?.name).toBe("Legacy project");
    expect(storage.getItem("y3d.activeProject.v1")).toBeNull();
    expect((await listRecentProjects()).map((project) => project.id)).toContain(current.id);
  });
});
