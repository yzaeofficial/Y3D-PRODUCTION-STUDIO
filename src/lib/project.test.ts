import { describe, expect, it } from "vitest";
import { createDefaultProject, parseProject, serializeProject } from "./project";

describe("Y3D project documents", () => {
  it("round-trips the current project format through JSON", () => {
    const project = createDefaultProject();
    const parsed = parseProject(JSON.parse(serializeProject(project)) as unknown);

    expect(parsed.format).toBe("Y3D");
    expect(parsed.version).toBe(2);
    expect(parsed.scenes[0].objects[0].kind).toBe("box");
  });

  it("migrates version 1 projects and adds PBR defaults", () => {
    const project = createDefaultProject();
    const versionOne = {
      ...project,
      version: 1,
      scenes: project.scenes.map((scene) => ({
        ...scene,
        objects: scene.objects.map(({ roughness: _roughness, metalness: _metalness, ...object }) => object),
      })),
    };

    const migrated = parseProject(versionOne);
    expect(migrated.version).toBe(2);
    expect(migrated.scenes[0].objects[0].roughness).toBe(0.72);
    expect(migrated.scenes[0].objects[0].metalness).toBe(0.08);
  });

  it("rejects unsupported document versions", () => {
    const project = createDefaultProject();
    expect(() => parseProject({ ...project, version: 99 })).toThrow("not supported");
  });

  it("rejects objects with non-finite transforms", () => {
    const project = createDefaultProject();
    const invalid = structuredClone(project);
    invalid.scenes[0].objects[0].transform.position[0] = Number.NaN;

    expect(() => parseProject(invalid)).toThrow("invalid scene or object");
  });

  it("rejects meshes with out-of-range indices", () => {
    const project = createDefaultProject();
    const meshProject = structuredClone(project);
    meshProject.scenes[0].objects[0] = {
      ...meshProject.scenes[0].objects[0],
      kind: "mesh",
      meshData: {
        positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
        indices: [0, 1, 8],
      },
    };

    expect(() => parseProject(meshProject)).toThrow("invalid scene or object");
  });
});
