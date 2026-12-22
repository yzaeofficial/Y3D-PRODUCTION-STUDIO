import type {
  CharacterDocument,
  MeshData,
  PrimitiveKind,
  ProjectDocument,
  SceneObject,
  Vec3,
} from "../types/project";

const FORMAT = "Y3D";
const PROJECT_VERSION = 3;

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

function isCharacterDocument(value: unknown): value is CharacterDocument {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    !Array.isArray(value.objectIds) ||
    !value.objectIds.every((id) => typeof id === "string") ||
    !isRecord(value.appearance)
  ) return false;

  const appearance = value.appearance;
  const colorFields = [appearance.skinColor, appearance.hairColor, appearance.clothingColor];
  return (
    colorFields.every((color) => typeof color === "string" && /^#[\da-fA-F]{6}$/.test(color)) &&
    (appearance.hairStyle === "short" || appearance.hairStyle === "long" || appearance.hairStyle === "spiky") &&
    ["height", "bodyWidth", "headSize", "armLength", "legLength"].every(
      (key) => typeof appearance[key] === "number" && Number.isFinite(appearance[key]) &&
        appearance[key] >= 0.4 && appearance[key] <= 1.8,
    )
  );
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
  if (projectVersion !== 1 && projectVersion !== 2 && projectVersion !== PROJECT_VERSION) {
    throw new Error(
      `Project version ${String(projectVersion)} is not supported. This version of Y3D supports versions 1, 2, and ${PROJECT_VERSION}.`,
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

    const characters = projectVersion < 3 ? [] : scene.characters;
    if (
      !Array.isArray(characters) ||
      !characters.every(isCharacterDocument) ||
      characters.some((character) =>
        character.objectIds.some((id) => !objects.some((object) => object.id === id)),
      )
    ) {
      throw new Error("The Y3D project contains an invalid character record.");
    }

    return { id: scene.id, name: scene.name, objects, characters };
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
