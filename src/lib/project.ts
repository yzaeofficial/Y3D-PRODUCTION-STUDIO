import type {
  AnimationClip,
  CharacterDocument,
  SceneCamera,
  SceneEnvironment,
  MeshData,
  RigBone,
  PrimitiveKind,
  ProjectDocument,
  SceneObject,
  Vec3,
} from "../types/project";

const FORMAT = "Y3D";
const PROJECT_VERSION = 5;

export const DEFAULT_SCENE_ENVIRONMENT: SceneEnvironment = {
  backgroundColor: "#11151b",
  ambientIntensity: 0.72,
  sunIntensity: 2.1,
  fogEnabled: false,
  fogColor: "#11151b",
  fogNear: 18,
  fogFar: 80,
};

export const DEFAULT_SCENE_CAMERA: SceneCamera = {
  position: [7, 6, 8],
  target: [0, 0, 0],
  fov: 42,
};

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `y3d-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isVec3(value: unknown): value is Vec3 {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((part) => typeof part === "number" && Number.isFinite(part))
  );
}

function isPrimitiveKind(value: unknown): value is PrimitiveKind {
  return (
    value === "box" ||
    value === "sphere" ||
    value === "cylinder" ||
    value === "cone" ||
    value === "plane"
  );
}

function isFiniteNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) &&
    value.every((part) => typeof part === "number" && Number.isFinite(part));
}

function isMeshData(value: unknown): value is MeshData {
  if (!isRecord(value)) return false;
  const positions = value.positions;
  const indices = value.indices;
  if (
    !isFiniteNumberArray(positions) ||
    positions.length < 9 ||
    positions.length % 3 !== 0 ||
    !Array.isArray(indices) ||
    indices.length < 3 ||
    indices.length % 3 !== 0 ||
    !indices.every(
      (index) =>
        Number.isInteger(index) &&
        index >= 0 &&
        index < positions.length / 3,
    )
  ) {
    return false;
  }

  if (
    value.normals !== undefined &&
    (!isFiniteNumberArray(value.normals) ||
      value.normals.length !== positions.length)
  ) {
    return false;
  }

  if (
    value.uvs !== undefined &&
    (!isFiniteNumberArray(value.uvs) ||
      value.uvs.length !== (positions.length / 3) * 2)
  ) {
    return false;
  }

  return true;
}

function isRigBone(value: unknown): value is RigBone {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.parentId === null || typeof value.parentId === "string") &&
    Array.isArray(value.objectIds) &&
    value.objectIds.every((id) => typeof id === "string")
  );
}

function isCharacterDocument(value: unknown): value is CharacterDocument {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    !Array.isArray(value.objectIds) ||
    !value.objectIds.every((id) => typeof id === "string") ||
    !isRecord(value.appearance) ||
    !Array.isArray(value.bones) ||
    !value.bones.every(isRigBone)
  ) return false;

  const appearance = value.appearance;
  const colorFields = [appearance.skinColor, appearance.hairColor, appearance.clothingColor];
  return (
    colorFields.every((color) => typeof color === "string" && /^#[\\da-fA-F]{6}$/.test(color)) &&
    (appearance.hairStyle === "short" || appearance.hairStyle === "long" || appearance.hairStyle === "spiky") &&
    ["height", "bodyWidth", "headSize", "armLength", "legLength"].every(
      (key) => typeof appearance[key] === "number" && Number.isFinite(appearance[key]) &&
        appearance[key] >= 0.4 && appearance[key] <= 1.8,
    )
  );
}

function isSceneEnvironment(value: unknown): value is SceneEnvironment {
  return (
    isRecord(value) &&
    typeof value.backgroundColor === "string" &&
    /^#[\\da-fA-F]{6}$/.test(value.backgroundColor) &&
    typeof value.ambientIntensity === "number" &&
    Number.isFinite(value.ambientIntensity) &&
    value.ambientIntensity >= 0 &&
    value.ambientIntensity <= 5 &&
    typeof value.sunIntensity === "number" &&
    Number.isFinite(value.sunIntensity) &&
    value.sunIntensity >= 0 &&
    value.sunIntensity <= 10 &&
    typeof value.fogEnabled === "boolean" &&
    typeof value.fogColor === "string" &&
    /^#[\\da-fA-F]{6}$/.test(value.fogColor) &&
    typeof value.fogNear === "number" &&
    Number.isFinite(value.fogNear) &&
    value.fogNear >= 0 &&
    typeof value.fogFar === "number" &&
    Number.isFinite(value.fogFar) &&
    value.fogFar > value.fogNear
  );
}

function isSceneCamera(value: unknown): value is SceneCamera {
  return (
    isRecord(value) &&
    isVec3(value.position) &&
    isVec3(value.target) &&
    typeof value.fov === "number" &&
    Number.isFinite(value.fov) &&
    value.fov >= 10 &&
    value.fov <= 120
  );
}

function isTransform(value: unknown): boolean {
  return (
    isRecord(value) &&
    isVec3(value.position) &&
    isVec3(value.rotation) &&
    isVec3(value.scale)
  );
}

function isAnimationClip(
  value: unknown,
  objectIds: Set<string>,
): value is AnimationClip {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    !Number.isInteger(value.durationFrames) ||
    (value.durationFrames as number) < 1 ||
    (value.durationFrames as number) > 100_000 ||
    typeof value.fps !== "number" ||
    !Number.isFinite(value.fps) ||
    value.fps < 1 ||
    value.fps > 120 ||
    !Array.isArray(value.tracks)
  ) return false;

  return value.tracks.every((track) => {
    if (
      !isRecord(track) ||
      typeof track.id !== "string" ||
      typeof track.targetObjectId !== "string" ||
      !objectIds.has(track.targetObjectId) ||
      !Array.isArray(track.keyframes)
    ) return false;

    let previousFrame = -1;
    return track.keyframes.every((keyframe) => {
      if (
        !isRecord(keyframe) ||
        typeof keyframe.id !== "string" ||
        !Number.isInteger(keyframe.frame) ||
        (keyframe.frame as number) < 0 ||
        (keyframe.frame as number) >= (value.durationFrames as number) ||
        (keyframe.frame as number) <= previousFrame ||
        !isTransform(keyframe.transform) ||
        (keyframe.interpolation !== "linear" && keyframe.interpolation !== "ease")
      ) return false;
      previousFrame = keyframe.frame as number;
      return true;
    });
  });
}

function isSceneObject(value: unknown): value is SceneObject {
  if (!isRecord(value) || !isRecord(value.transform)) return false;
  const transform = value.transform;
  const isMesh = value.kind === "mesh";

  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (isPrimitiveKind(value.kind) || (isMesh && isMeshData(value.meshData))) &&
    isVec3(transform.position) &&
    isVec3(transform.rotation) &&
    isVec3(transform.scale) &&
    typeof value.color === "string" &&
    /^#[\da-fA-F]{6}$/.test(value.color) &&
    typeof value.visible === "boolean" &&
    typeof value.roughness === "number" &&
    Number.isFinite(value.roughness) &&
    value.roughness >= 0 &&
    value.roughness <= 1 &&
    typeof value.metalness === "number" &&
    Number.isFinite(value.metalness) &&
    value.metalness >= 0 &&
    value.metalness <= 1
  );
}

export function createDefaultProject(name = "Untitled Project"): ProjectDocument {
  const now = new Date().toISOString();
  const sceneId = createId();

  return {
    format: FORMAT,
    version: PROJECT_VERSION,
    id: createId(),
    name,
    createdAt: now,
    updatedAt: now,
    activeSceneId: sceneId,
    scenes: [
      {
        id: sceneId,
        name: "Scene",
        characters: [],
        animations: [],
        environment: { ...DEFAULT_SCENE_ENVIRONMENT },
        camera: { ...DEFAULT_SCENE_CAMERA },
        objects: [
          {
            id: createId(),
            name: "Cube",
            kind: "box",
            transform: {
              position: [0, 0.5, 0],
              rotation: [0, 0, 0],
              scale: [1, 1, 1],
            },
            color: "#c18a52",
            roughness: 0.72,
            metalness: 0.08,
            visible: true,
          },
        ],
      },
    ],
    settings: { gridVisible: true },
  };
}

export function parseProject(input: unknown): ProjectDocument {
  if (!isRecord(input)) {
    throw new Error("This file is not a valid Y3D project.");
  }

  if (input.format !== FORMAT) {
    throw new Error("This file is not a Y3D project file.");
  }

  const projectVersion = input.version;
  if (projectVersion !== 1 && projectVersion !== 2 && projectVersion !== 3 && projectVersion !== 4 && projectVersion !== PROJECT_VERSION) {
    throw new Error(
      `Project version ${String(projectVersion)} is not supported. This version of Y3D supports versions 1, 2, 3, 4, and ${PROJECT_VERSION}.`,
    );
  }

  if (
    typeof input.id !== "string" ||
    typeof input.name !== "string" ||
    typeof input.createdAt !== "string" ||
    typeof input.updatedAt !== "string" ||
    typeof input.activeSceneId !== "string" ||
    !Array.isArray(input.scenes) ||
    input.scenes.length === 0 ||
    !isRecord(input.settings) ||
    typeof input.settings.gridVisible !== "boolean"
  ) {
    throw new Error("The Y3D project is missing required document fields.");
  }

  const scenes = input.scenes.map((scene) => {
    if (
      !isRecord(scene) ||
      typeof scene.id !== "string" ||
      typeof scene.name !== "string" ||
      !Array.isArray(scene.objects)
    ) {
      throw new Error("The Y3D project contains an invalid scene or object.");
    }

    const objects = scene.objects.map((object) => {
      if (!isRecord(object)) {
        throw new Error("The Y3D project contains an invalid scene or object.");
      }

      const migrated =
        projectVersion === 1
          ? { ...object, roughness: 0.72, metalness: 0.08 }
          : object;

      if (!isSceneObject(migrated)) {
        throw new Error("The Y3D project contains an invalid scene or object.");
      }
      return migrated;
    });

    const rawCharacters = projectVersion < 3 ? [] : scene.characters;
    if (!Array.isArray(rawCharacters)) {
      throw new Error("The Y3D project contains an invalid character record.");
    }
    const migratedCharacters = rawCharacters.map((character) =>
      projectVersion < 4 && isRecord(character)
        ? { ...character, bones: [] }
        : character,
    );
    const characters = migratedCharacters;
    if (
      !characters.every(isCharacterDocument) ||
      characters.some((character) => {
        const characterObjects = new Set(character.objectIds);
        const boneIds = new Set(character.bones.map((bone) => bone.id));
        return (
          character.objectIds.some((id) => !objects.some((object) => object.id === id)) ||
          character.bones.some((bone) =>
            bone.objectIds.some((id) => !characterObjects.has(id)) ||
            (bone.parentId !== null && !boneIds.has(bone.parentId)),
          )
        );
      })
    ) {
      throw new Error("The Y3D project contains an invalid character or rig record.");
    }

    const objectIds = new Set(objects.map((object) => object.id));
    const rawAnimations = projectVersion < 4 ? [] : scene.animations;
    if (
      !Array.isArray(rawAnimations) ||
      !rawAnimations.every((animation) => isAnimationClip(animation, objectIds))
    ) {
      throw new Error("The Y3D project contains an invalid animation clip.");
    }

    const environment = projectVersion < 5 ? DEFAULT_SCENE_ENVIRONMENT : scene.environment;
    const camera = projectVersion < 5 ? DEFAULT_SCENE_CAMERA : scene.camera;
    if (!isSceneEnvironment(environment) || !isSceneCamera(camera)) {
      throw new Error("The Y3D project contains invalid scene environment or camera settings.");
    }

    return {
      id: scene.id,
      name: scene.name,
      objects,
      characters,
      animations: rawAnimations,
      environment,
      camera,
    };
  });

  if (!scenes.some((scene) => scene.id === input.activeSceneId)) {
    throw new Error("The active scene referenced by this project does not exist.");
  }

  return {
    ...(input as unknown as Omit<ProjectDocument, "scenes" | "version">),
    version: PROJECT_VERSION,
    scenes,
  };
}

export function serializeProject(project: ProjectDocument): string {
  return JSON.stringify(project, null, 2);
}

export function createPrimitive(
  kind: PrimitiveKind,
  index: number,
): SceneObject {
  const labels: Record<PrimitiveKind, string> = {
    box: "Cube",
    sphere: "Sphere",
    cylinder: "Cylinder",
    cone: "Cone",
    plane: "Plane",
  };
  const position: Vec3 = [((index % 5) - 2) * 1.4, 0.5, Math.floor(index / 5) * 1.4];

  return {
    id: createId(),
    name: labels[kind],
    kind,
    transform: {
      position: kind === "plane" ? [position[0], 0, position[2]] : position,
      rotation: kind === "plane" ? [-Math.PI / 2, 0, 0] : [0, 0, 0],
      scale: [1, 1, 1],
    },
    color: kind === "plane" ? "#555d69" : "#c18a52",
    roughness: 0.72,
    metalness: 0.08,
    visible: true,
  };
}
