import { describe, expect, it } from "vitest";
import { createDefaultProject, parseProject, serializeProject } from "./project";

describe("Y3D project documents", () => {
  it("round-trips the initial project through JSON", () => {
    const project = createDefaultProject();
    const parsed = parseProject(JSON.parse(serializeProject(project)) as unknown);

    expect(parsed.format).toBe("Y3D");
    expect(parsed.version).toBe(1);
    expect(parsed.scenes[0].objects[0].kind).toBe("box");
  });

  it("rejects unsupported document versions", () => {
    const project = createDefaultProject();
    expect(() =>
      parseProject({ ...project, version: 99 }),
    ).toThrow("not supported");
  });

  it("rejects objects with non-finite transforms", () => {
    const project = createDefaultProject();
    const invalid = structuredClone(project);
    invalid.scenes[0].objects[0].transform.position[0] = Number.NaN;

    expect(() => parseProject(invalid)).toThrow("invalid scene or object");
  });
});
