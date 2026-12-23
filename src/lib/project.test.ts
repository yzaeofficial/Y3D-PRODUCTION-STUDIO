import { describe, expect, it } from "vitest";
import { createDefaultProject, parseProject, serializeProject } from "./project";

describe("Y3D project documents", () => {
  it("round-trips the current project format through JSON", () => {
    const project = createDefaultProject();
    const parsed = parseProject(JSON.parse(serializeProject(project)) as unknown);

    expect(parsed.format).toBe("Y3D");
    expect(parsed.version).toBe(6);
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
    expect(migrated.version).toBe(6);
    expect(migrated.scenes[0].characters).toEqual([]);
    expect(migrated.scenes[0].animations).toEqual([]);
    expect(migrated.scenes[0].objects[0].roughness).toBe(0.72);
    expect(migrated.scenes[0].objects[0].metalness).toBe(0.08);
  });

  it("migrates version 2 scenes by initializing character records", () => {
    const project = createDefaultProject();
    const versionTwo = {
      ...project,
      version: 2,
      scenes: project.scenes.map(({ characters: _characters, ...scene }) => scene),
    };

    const migrated = parseProject(versionTwo);
    expect(migrated.version).toBe(6);
    expect(migrated.scenes[0].characters).toEqual([]);
  });

  it("rejects malformed character records", () => {
    const project = createDefaultProject();
    const invalid = structuredClone(project);
    invalid.scenes[0].characters.push({
      id: "bad-character",
      name: "Bad",
      objectIds: ["missing-object"],
      appearance: {
        skinColor: "#ffffff",
        hairColor: "#000000",
        hairStyle: "short",
        clothingColor: "#ffffff",
        height: 1,
        bodyWidth: 1,
        headSize: 1,
        armLength: 1,
        legLength: 1,
      },
      bones: [],
    });
    expect(() => parseProject(invalid)).toThrow("invalid character");
  });

  it("round-trips procedural character appearance and object references", () => {
    const project = createDefaultProject();
    project.scenes[0].characters.push({
      id: "character-1",
      name: "Mira",
      objectIds: [project.scenes[0].objects[0].id],
      bones: [],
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
    });

    const parsed = parseProject(JSON.parse(serializeProject(project)) as unknown);
    expect(parsed.scenes[0].characters[0].name).toBe("Mira");
    expect(parsed.scenes[0].characters[0].appearance.hairStyle).toBe("long");
  });

  it("round-trips all v6 character hair style values", () => {
    const styles = ["short", "long", "spiky", "curly", "ponytail", "bald"] as const;

    for (const hairStyle of styles) {
      const project = createDefaultProject();
      const objectId = project.scenes[0].objects[0].id;
      project.scenes[0].characters.push({
        id: "character-" + hairStyle,
        name: "Hair " + hairStyle,
        objectIds: [objectId],
        bones: [],
        appearance: {
          skinColor: "#c88f68",
          hairColor: "#35271f",
          hairStyle,
          clothingColor: "#416b83",
          height: 1,
          bodyWidth: 1,
          headSize: 1,
          armLength: 1,
          legLength: 1,
        },
      });

      const parsed = parseProject(JSON.parse(serializeProject(project)) as unknown);
      expect(parsed.version).toBe(6);
      expect(parsed.scenes[0].characters[0].appearance.hairStyle).toBe(hairStyle);
    }
  });

  it("migrates version 3 character records by adding an empty rigid rig", () => {
    const project = createDefaultProject();
    const object = project.scenes[0].objects[0];
    const versionThree = {
      ...project,
      version: 3,
      scenes: [{
        ...project.scenes[0],
        animations: undefined,
        characters: [{
          id: "character-v3",
          name: "Legacy Character",
          objectIds: [object.id],
          appearance: {
            skinColor: "#c88f68",
            hairColor: "#35271f",
            hairStyle: "short",
            clothingColor: "#416b83",
            height: 1,
            bodyWidth: 1,
            headSize: 1,
            armLength: 1,
            legLength: 1,
          },
        }],
      }],
    };

    const migrated = parseProject(versionThree);
    expect(migrated.version).toBe(6);
    expect(migrated.scenes[0].characters[0].bones).toEqual([]);
    expect(migrated.scenes[0].animations).toEqual([]);
  });

  it("round-trips animation clips and validates object keyframe references", () => {
    const project = createDefaultProject();
    const object = project.scenes[0].objects[0];
    project.scenes[0].animations.push({
      id: "walk-clip",
      name: "Walk",
      durationFrames: 48,
      fps: 24,
      tracks: [{
        id: "object-track",
        targetObjectId: object.id,
        keyframes: [{
          id: "start-key",
          frame: 0,
          transform: structuredClone(object.transform),
          interpolation: "linear",
        }],
      }],
    });

    const parsed = parseProject(JSON.parse(serializeProject(project)) as unknown);
    expect(parsed.scenes[0].animations[0].name).toBe("Walk");

    const invalid = structuredClone(project);
    invalid.scenes[0].animations[0].tracks[0].targetObjectId = "missing-object";
    expect(() => parseProject(invalid)).toThrow("invalid animation");
  });

  it("migrates version 4 scenes with default environment and camera settings", () => {
    const project = createDefaultProject();
    const versionFour = {
      ...project,
      version: 4,
      scenes: project.scenes.map(({ environment: _environment, camera: _camera, ...scene }) => scene),
    };

    const migrated = parseProject(versionFour);
    expect(migrated.version).toBe(6);
    expect(migrated.scenes[0].environment.backgroundColor).toBe("#11151b");
    expect(migrated.scenes[0].camera.fov).toBe(42);
  });

  it("rejects invalid scene environment values", () => {
    const project = createDefaultProject();
    const invalid = structuredClone(project);
    invalid.scenes[0].environment.fogFar = invalid.scenes[0].environment.fogNear;
    expect(() => parseProject(invalid)).toThrow("environment or camera");
  });

  it("persists scene world and camera settings", () => {
    const project = createDefaultProject("Camera test");
    project.scenes[0].environment = {
      backgroundColor: "#1a2b3c",
      ambientIntensity: 1.1,
      sunIntensity: 2.8,
      fogEnabled: true,
      fogColor: "#778899",
      fogNear: 10,
      fogFar: 90,
    };
    project.scenes[0].camera = {
      position: [4, 5, 6],
      target: [1, 0, -2],
      fov: 55,
    };

    const parsed = parseProject(JSON.parse(serializeProject(project)) as unknown);
    expect(parsed.scenes[0].environment.fogEnabled).toBe(true);
    expect(parsed.scenes[0].environment.fogFar).toBe(90);
    expect(parsed.scenes[0].camera.position).toEqual([4, 5, 6]);
    expect(parsed.scenes[0].camera.fov).toBe(55);
  });

  it("rejects invalid camera field of view", () => {
    const project = createDefaultProject();
    const invalid = structuredClone(project);
    invalid.scenes[0].camera.fov = 180;
    expect(() => parseProject(invalid)).toThrow("environment or camera");
  });

  it("migrates version 5 projects with an empty video timeline", () => {
    const project = createDefaultProject();
    const versionFive = { ...project, version: 5, video: undefined };
    const migrated = parseProject(versionFive);

    expect(migrated.version).toBe(6);
    expect(migrated.video.fps).toBe(30);
    expect(migrated.video.clips).toEqual([]);
    expect(migrated.video.audioTracks).toEqual([]);
  });

  it("round-trips scene clips and subtitle cues", () => {
    const project = createDefaultProject();
    project.video.clips.push({
      id: "clip-1",
      sceneId: project.scenes[0].id,
      name: "Opening",
      startFrame: 0,
      durationFrames: 90,
    });
    project.video.subtitles.push({
      id: "subtitle-1",
      startFrame: 0,
      endFrame: 45,
      text: "The story begins.",
    });
    const parsed = parseProject(JSON.parse(serializeProject(project)) as unknown);
    expect(parsed.video.clips[0].sceneId).toBe(project.scenes[0].id);
    expect(parsed.video.subtitles[0].text).toBe("The story begins.");
  });

  it("rejects clips that reference a missing scene", () => {
    const project = createDefaultProject();
    project.video.clips.push({
      id: "bad-clip",
      sceneId: "missing-scene",
      name: "Broken",
      startFrame: 0,
      durationFrames: 45,
    });
    expect(() => parseProject(project)).toThrow("invalid video timeline");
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
