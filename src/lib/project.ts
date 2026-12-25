import type {
  AnimationClip,
  BoneConstraint,
  CharacterDocument,
  SceneCamera,
  SceneEnvironment,
  MeshData,
  RigBone,
  SceneLight,
  SkinBinding,
  PrimitiveKind,
  ProjectDocument,
  SceneObject,
  Vec3,
  VideoTimelineDocument,
} from "../types/project";

const FORMAT = "Y3D";
const PROJECT_VERSION = 7;

export interface ProjectMigrationBackup {
  id: string;
  projectId: string;
  sourceVersion: number;
  createdAt: string;
  rawJson: string;
}

export interface ProjectMigrationResult {
  project: ProjectDocument;
  backup: ProjectMigrationBackup | null;
}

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

export const DEFAULT_VIDEO_TIMELINE: VideoTimelineDocument = {
  fps: 30,
  width: 1920,
  height: 1080,
  durationFrames: 0,
  clips: [],
  audioTracks: [],
  subtitles: [],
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

function isBoneConstraint(value: unknown): value is BoneConstraint {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    (value.type !== "copy-rotation" && value.type !== "limit-rotation") ||
    !isVec3(value.minRotation) ||
    !isVec3(value.maxRotation) ||
    typeof value.influence !== "number" ||
    !Number.isFinite(value.influence) ||
    value.influence < 0 ||
    value.influence > 1
  ) return false;
  return value.type === "copy-rotation"
    ? typeof value.targetBoneId === "string"
    : value.targetBoneId === null;
}

function isRigBone(value: unknown): value is RigBone {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.parentId === null || typeof value.parentId === "string") &&
    Array.isArray(value.objectIds) &&
    value.objectIds.every((id) => typeof id === "string") &&
    isVec3(value.pivot) &&
    isTransform(value.restTransform) &&
    Array.isArray(value.constraints) &&
    value.constraints.every(isBoneConstraint)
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
    colorFields.every((color) => typeof color === "string" && /^#[\da-fA-F]{6}$/.test(color)) &&
    (appearance.hairStyle === "short" || appearance.hairStyle === "long" || appearance.hairStyle === "spiky" || appearance.hairStyle === "curly" || appearance.hairStyle === "ponytail" || appearance.hairStyle === "bald") &&
    ["height", "bodyWidth", "headSize", "armLength", "legLength"].every(
      (key) => typeof appearance[key] === "number" && Number.isFinite(appearance[key]) &&
        appearance[key] >= 0.4 && appearance[key] <= 1.8,
    )
  );
}

function isVideoTimeline(
  value: unknown,
  sceneAnimationIds: Map<string, Set<string>>,
): value is VideoTimelineDocument {
  if (
    !isRecord(value) ||
    !Number.isInteger(value.fps) ||
    (value.fps as number) < 1 ||
    (value.fps as number) > 120 ||
    !Number.isInteger(value.width) ||
    (value.width as number) < 160 ||
    (value.width as number) > 3840 ||
    !Number.isInteger(value.height) ||
    (value.height as number) < 90 ||
    (value.height as number) > 2160 ||
    !Number.isInteger(value.durationFrames) ||
    (value.durationFrames as number) < 0 ||
    !Array.isArray(value.clips) ||
    !Array.isArray(value.audioTracks) ||
    !Array.isArray(value.subtitles)
  ) return false;

  const validRange = (start: unknown, duration: unknown) =>
    Number.isInteger(start) &&
    (start as number) >= 0 &&
    Number.isInteger(duration) &&
    (duration as number) > 0 &&
    (start as number) + (duration as number) <= 1_000_000;

  const clipsValid = value.clips.every((clip) =>
    isRecord(clip) &&
    typeof clip.id === "string" &&
    typeof clip.sceneId === "string" &&
    sceneAnimationIds.has(clip.sceneId) &&
    typeof clip.name === "string" &&
    (clip.animationId === null || (typeof clip.animationId === "string" && sceneAnimationIds.get(clip.sceneId)?.has(clip.animationId) === true)) &&
    validRange(clip.startFrame, clip.durationFrames),
  );
  const audioValid = value.audioTracks.every((track) =>
    isRecord(track) &&
    typeof track.id === "string" &&
    typeof track.name === "string" &&
    typeof track.sourceName === "string" &&
    typeof track.mimeType === "string" &&
    track.mimeType.startsWith("audio/") &&
    typeof track.dataUrl === "string" &&
    track.dataUrl.startsWith("data:audio/") &&
    validRange(track.startFrame, track.durationFrames) &&
    typeof track.volume === "number" &&
    Number.isFinite(track.volume) &&
    track.volume >= 0 &&
    track.volume <= 2,
  );
  const subtitlesValid = value.subtitles.every((cue) =>
    isRecord(cue) &&
    typeof cue.id === "string" &&
    Number.isInteger(cue.startFrame) &&
    (cue.startFrame as number) >= 0 &&
    Number.isInteger(cue.endFrame) &&
    (cue.endFrame as number) > (cue.startFrame as number) &&
    (cue.endFrame as number) <= 1_000_000 &&
    typeof cue.text === "string",
  );

  return clipsValid && audioValid && subtitlesValid;
}

function isSceneLight(value: unknown): value is SceneLight {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.type === "point" || value.type === "spot") &&
    isVec3(value.position) &&
    typeof value.color === "string" &&
    /^#[\da-fA-F]{6}$/.test(value.color) &&
    typeof value.intensity === "number" &&
    Number.isFinite(value.intensity) &&
    value.intensity >= 0 &&
    value.intensity <= 10_000 &&
    typeof value.distance === "number" &&
    Number.isFinite(value.distance) &&
    value.distance >= 0 &&
    typeof value.decay === "number" &&
    Number.isFinite(value.decay) &&
    value.decay >= 0 &&
    value.decay <= 4 &&
    typeof value.angle === "number" &&
    Number.isFinite(value.angle) &&
    value.angle > 0 &&
    value.angle <= Math.PI / 2 &&
    typeof value.penumbra === "number" &&
    Number.isFinite(value.penumbra) &&
    value.penumbra >= 0 &&
    value.penumbra <= 1 &&
    typeof value.castShadow === "boolean"
  );
}

function isSceneEnvironment(value: unknown): value is SceneEnvironment {
  return (
    isRecord(value) &&
    typeof value.backgroundColor === "string" &&
    /^#[\da-fA-F]{6}$/.test(value.backgroundColor) &&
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
    /^#[\da-fA-F]{6}$/.test(value.fogColor) &&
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
  characterBoneIds: Map<string, Set<string>>,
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
    !Array.isArray(value.tracks) ||
    !Array.isArray(value.boneTracks)
  ) return false;

  const validKeyframes = (keyframes: unknown) => {
    if (!Array.isArray(keyframes)) return false;
    let previousFrame = -1;
    return keyframes.every((keyframe) => {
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
  };

  const objectTracksValid = value.tracks.every((track) =>
    isRecord(track) &&
    typeof track.id === "string" &&
    typeof track.targetObjectId === "string" &&
    objectIds.has(track.targetObjectId) &&
    validKeyframes(track.keyframes),
  );
  const boneTracksValid = value.boneTracks.every((track) =>
    isRecord(track) &&
    typeof track.id === "string" &&
    typeof track.characterId === "string" &&
    typeof track.boneId === "string" &&
    characterBoneIds.get(track.characterId)?.has(track.boneId) === true &&
    validKeyframes(track.keyframes),
  );
  return objectTracksValid && boneTracksValid;
}

function isSkinBinding(value: unknown, vertexCount: number): value is SkinBinding {
  if (
    !isRecord(value) ||
    typeof value.characterId !== "string" ||
    !Array.isArray(value.boneIds) ||
    value.boneIds.length === 0 ||
    !value.boneIds.every((id) => typeof id === "string") ||
    !Array.isArray(value.jointIndices) ||
    value.jointIndices.length !== vertexCount * 4 ||
    !value.jointIndices.every((index) => Number.isInteger(index) && index >= 0 && index < value.boneIds.length) ||
    !Array.isArray(value.jointWeights) ||
    value.jointWeights.length !== vertexCount * 4 ||
    !value.jointWeights.every((weight) => typeof weight === "number" && Number.isFinite(weight) && weight >= 0 && weight <= 1) ||
    !isFiniteNumberArray(value.inverseBindMatrices) ||
    value.inverseBindMatrices.length !== value.boneIds.length * 16
  ) return false;

  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    const start = vertex * 4;
    const total = value.jointWeights[start] + value.jointWeights[start + 1] + value.jointWeights[start + 2] + value.jointWeights[start + 3];
    if (Math.abs(total - 1) > 0.02) return false;
  }
  return true;
}

function isSceneObject(value: unknown): value is SceneObject {
  if (!isRecord(value) || !isRecord(value.transform)) return false;
  const transform = value.transform;
  const isMesh = value.kind === "mesh";
  const skinBindingValid = value.skinBinding === undefined ||
    (isMesh && isMeshData(value.meshData) && isSkinBinding(value.skinBinding, value.meshData.positions.length / 3));

  return (
    skinBindingValid &&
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
        lights: [],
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
    video: structuredClone(DEFAULT_VIDEO_TIMELINE),
  };
}

export function migrateProject(input: unknown): ProjectMigrationResult {
  if (!isRecord(input)) {
    throw new Error("This file is not a valid Y3D project.");
  }

  if (input.format !== FORMAT) {
    throw new Error("This file is not a Y3D project file.");
  }

  const projectVersion = input.version;
  if (projectVersion !== 1 && projectVersion !== 2 && projectVersion !== 3 && projectVersion !== 4 && projectVersion !== 5 && projectVersion !== 6 && projectVersion !== PROJECT_VERSION) {
    throw new Error(
      `Project version ${String(projectVersion)} is not supported. This version of Y3D supports versions 1 through ${PROJECT_VERSION}.`,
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
    const migratedCharacters = rawCharacters.map((character) => {
      if (!isRecord(character)) return character;
      const legacyBones = projectVersion < 4
        ? []
        : Array.isArray(character.bones)
          ? character.bones
          : [];
      if (projectVersion >= 7) return { ...character, bones: legacyBones };

      const pivots = new Map<string, Vec3>();
      for (const bone of legacyBones) {
        if (!isRecord(bone) || typeof bone.id !== "string") continue;
        const boundObjects = Array.isArray(bone.objectIds)
          ? bone.objectIds.map((id) => objects.find((object) => object.id === id)).filter(Boolean)
          : [];
        const pivot: Vec3 = boundObjects.length
          ? [
              boundObjects.reduce((sum, object) => sum + object.transform.position[0], 0) / boundObjects.length,
              boundObjects.reduce((sum, object) => sum + object.transform.position[1], 0) / boundObjects.length,
              boundObjects.reduce((sum, object) => sum + object.transform.position[2], 0) / boundObjects.length,
            ]
          : [0, 0, 0];
        pivots.set(bone.id, pivot);
      }
      const bones = legacyBones.map((bone) => {
        if (!isRecord(bone)) return bone;
        const pivot = typeof bone.id === "string" ? pivots.get(bone.id) ?? [0, 0, 0] : [0, 0, 0];
        const parentPivot = typeof bone.parentId === "string" ? pivots.get(bone.parentId) ?? [0, 0, 0] : [0, 0, 0];
        return {
          ...bone,
          pivot,
          restTransform: {
            position: [pivot[0] - parentPivot[0], pivot[1] - parentPivot[1], pivot[2] - parentPivot[2]],
            rotation: [0, 0, 0],
            scale: [1, 1, 1],
          },
          constraints: [],
        };
      });
      return { ...character, bones };
    });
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
            (bone.parentId !== null && !boneIds.has(bone.parentId)) ||
            bone.constraints.some((constraint) => constraint.type === "copy-rotation" && !boneIds.has(constraint.targetBoneId ?? "")),
          )
        );
      })
    ) {
      throw new Error("The Y3D project contains an invalid character or rig record.");
    }

    const objectIds = new Set(objects.map((object) => object.id));
    const characterBoneIds = new Map(characters.map((character) => [
      character.id,
      new Set(character.bones.map((bone) => bone.id)),
    ]));
    const rawAnimations = projectVersion < 4 ? [] : scene.animations;
    const migratedAnimations = Array.isArray(rawAnimations) && projectVersion < 7
      ? rawAnimations.map((animation) => isRecord(animation) ? { ...animation, boneTracks: [] } : animation)
      : rawAnimations;
    if (
      !Array.isArray(migratedAnimations) ||
      !migratedAnimations.every((animation) => isAnimationClip(animation, objectIds, characterBoneIds))
    ) {
      throw new Error("The Y3D project contains an invalid animation clip.");
    }

    if (objects.some((object) => {
      const binding = object.skinBinding;
      if (!binding) return false;
      const characterBones = characterBoneIds.get(binding.characterId);
      return !characterBones || binding.boneIds.some((boneId) => !characterBones.has(boneId));
    })) {
      throw new Error("The Y3D project contains a skin binding that references a missing character or bone.");
    }

    const lights = projectVersion < 7 ? [] : scene.lights;
    if (!Array.isArray(lights) || !lights.every(isSceneLight)) {
      throw new Error("The Y3D project contains an invalid scene light.");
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
      animations: migratedAnimations,
      lights,
      environment,
      camera,
    };
  });

  if (!scenes.some((scene) => scene.id === input.activeSceneId)) {
    throw new Error("The active scene referenced by this project does not exist.");
  }

  const rawVideo = projectVersion < 6 ? DEFAULT_VIDEO_TIMELINE : input.video;
  const video = projectVersion < 7 && isRecord(rawVideo) && Array.isArray(rawVideo.clips)
    ? {
        ...rawVideo,
        clips: rawVideo.clips.map((clip) => {
          if (!isRecord(clip)) return clip;
          const scene = scenes.find((candidate) => candidate.id === clip.sceneId);
          return { ...clip, animationId: scene?.animations[0]?.id ?? null };
        }),
      }
    : rawVideo;
  const sceneAnimationIds = new Map(scenes.map((scene) => [
    scene.id,
    new Set(scene.animations.map((animation) => animation.id)),
  ]));
  if (!isVideoTimeline(video, sceneAnimationIds)) {
    throw new Error("The Y3D project contains an invalid video timeline.");
  }

  const project = {
    ...(input as unknown as Omit<ProjectDocument, "scenes" | "version" | "video">),
    version: PROJECT_VERSION,
    scenes,
    video,
  } as ProjectDocument;
  const backup = projectVersion < PROJECT_VERSION
    ? {
        id: createId(),
        projectId: project.id,
        sourceVersion: projectVersion,
        createdAt: new Date().toISOString(),
        rawJson: JSON.stringify(input),
      }
    : null;
  return { project, backup };
}

export function parseProject(input: unknown): ProjectDocument {
  return migrateProject(input).project;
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
