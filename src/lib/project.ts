import type {
  PrimitiveKind,
  ProjectDocument,
  SceneObject,
  Vec3,
} from "../types/project";

const FORMAT = "Y3D";
const PROJECT_VERSION = 1;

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

function isSceneObject(value: unknown): value is SceneObject {
  if (!isRecord(value) || !isRecord(value.transform)) return false;
  const transform = value.transform;

  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    isPrimitiveKind(value.kind) &&
    isVec3(transform.position) &&
    isVec3(transform.rotation) &&
    isVec3(transform.scale) &&
    typeof value.color === "string" &&
    /^#[\da-fA-F]{6}$/.test(value.color) &&
    typeof value.visible === "boolean"
  );
}

export function createDefaultProject(): ProjectDocument {
  const now = new Date().toISOString();
  const sceneId = createId();

  return {
    format: FORMAT,
    version: PROJECT_VERSION,
    id: createId(),
    name: "Untitled Project",
    createdAt: now,
    updatedAt: now,
    activeSceneId: sceneId,
    scenes: [
      {
        id: sceneId,
        name: "Scene",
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

  if (input.version !== PROJECT_VERSION) {
    throw new Error(
      `Project version ${String(input.version)} is not supported. This version of Y3D supports version ${PROJECT_VERSION}.`,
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

  const scenes = input.scenes;
  for (const scene of scenes) {
    if (
      !isRecord(scene) ||
      typeof scene.id !== "string" ||
      typeof scene.name !== "string" ||
      !Array.isArray(scene.objects) ||
      !scene.objects.every(isSceneObject)
    ) {
      throw new Error("The Y3D project contains an invalid scene or object.");
    }
  }

  if (!scenes.some((scene) => isRecord(scene) && scene.id === input.activeSceneId)) {
    throw new Error("The active scene referenced by this project does not exist.");
  }

  return input as unknown as ProjectDocument;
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
    visible: true,
  };
}
