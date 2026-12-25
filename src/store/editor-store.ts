import { create } from "zustand";
import { createDefaultProject, createPrimitive, DEFAULT_SCENE_CAMERA, DEFAULT_SCENE_ENVIRONMENT } from "../lib/project";
import { getMeshEdges } from "../lib/mesh";
import { poseRigidBoneParts } from "../lib/rig";
import { buildCharacter, DEFAULT_CHARACTER_APPEARANCE } from "../lib/character";
import {
  createAnimationClip,
  removeKeyframe as removeClipKeyframe,
  upsertKeyframe,
} from "../lib/animation";
import type {
  CharacterAppearance,
  AnimationClip,
  EditableObjectPatch,
  SceneCamera,
  SceneEnvironment,
  PrimitiveKind,
  ProjectDocument,
  MeshData,
  SceneObject,
  Transform,
  TransformMode,
  SubtitleCue,
  VideoAudioTrack,
  VideoSceneClip,
  AnimationInterpolation,
} from "../types/project";

const HISTORY_LIMIT = 60;

interface History {
  past: ProjectDocument[];
  future: ProjectDocument[];
}

type SaveState = "saved" | "saving" | "error";

interface EditorState {
  project: ProjectDocument;
  selectedId: string | null;
  selectedIds: string[];
  activeTool: TransformMode | "select";
  saveState: SaveState;
  hydrated: boolean;
  editMode: boolean;
  selectedVertexIndices: number[];
  selectedEdgeIndices: number[];
  selectedFaceIndices: number[];
  activeCharacterId: string | null;
  activeAnimationId: string | null;
  currentFrame: number;
  isPlaying: boolean;
  history: History;
  addObject: (kind: PrimitiveKind) => void;
  addImportedObjects: (objects: SceneObject[], animations?: AnimationClip[]) => void;
  createCharacter: (name?: string, appearance?: CharacterAppearance) => void;
  selectCharacter: (id: string | null) => void;
  updateCharacter: (id: string, appearance: CharacterAppearance) => void;
  poseBone: (characterId: string, boneId: string, rotationDelta: [number, number, number]) => void;
  renameCharacter: (id: string, name: string) => void;
  deleteCharacter: (id: string) => void;
  createAnimation: (name?: string) => void;
  setActiveAnimation: (id: string | null) => void;
  setCurrentFrame: (frame: number) => void;
  setPlaying: (playing: boolean) => void;
  addKeyframe: () => void;
  updateKeyframeInterpolation: (clipId: string, objectId: string, frame: number, interpolation: AnimationInterpolation) => void;
  removeKeyframeAtCurrentFrame: () => void;
  deleteAnimation: (id: string) => void;
  createScene: (name?: string) => void;
  duplicateActiveScene: () => void;
  renameActiveScene: (name: string) => void;
  deleteActiveScene: () => void;
  setActiveScene: (id: string) => void;
  updateSceneEnvironment: (patch: Partial<SceneEnvironment>) => void;
  updateSceneCamera: (patch: Partial<SceneCamera>) => void;
  addSceneClip: (durationFrames?: number) => void;
  updateSceneClip: (id: string, patch: Partial<Pick<VideoSceneClip, "name" | "startFrame" | "durationFrames">>) => void;
  removeSceneClip: (id: string) => void;
  addAudioTrack: (track: VideoAudioTrack) => void;
  removeAudioTrack: (id: string) => void;
  updateAudioTrack: (id: string, patch: Partial<Pick<VideoAudioTrack, "name" | "volume" | "startFrame">>) => void;
  addSubtitleCues: (cues: SubtitleCue[]) => void;
  updateSubtitleCue: (id: string, patch: Partial<Pick<SubtitleCue, "startFrame" | "endFrame" | "text">>) => void;
  removeSubtitleCue: (id: string) => void;
  setGridVisible: (visible: boolean) => void;
  setEditMode: (enabled: boolean) => void;
  toggleSelectedVertex: (index: number) => void;
  toggleSelectedEdge: (index: number) => void;
  setSelectedFace: (index: number, additive?: boolean) => void;
  setSelectedFaces: (indices: number[]) => void;
  clearMeshSelection: () => void;
  convertObjectToMesh: (id: string, meshData: MeshData) => void;
  updateMeshData: (id: string, meshData: MeshData) => void;
  duplicateSelection: () => void;
  deleteSelection: () => void;
  selectObject: (id: string | null, additive?: boolean) => void;
  setActiveTool: (tool: TransformMode | "select") => void;
  updateObject: (id: string, patch: EditableObjectPatch) => void;
  updateTransform: (id: string, transform: Transform) => void;
  updateProjectName: (name: string) => void;
  replaceProject: (project: ProjectDocument) => void;
  undo: () => void;
  redo: () => void;
  setSaveState: (state: SaveState) => void;
  setHydrated: () => void;
}

function withDocumentEdit(
  state: EditorState,
  edit: (project: ProjectDocument) => ProjectDocument,
): Pick<EditorState, "project" | "history"> {
  const updated = edit(state.project);
  return {
    project: { ...updated, updatedAt: new Date().toISOString() },
    history: {
      past: [...state.history.past, state.project].slice(-HISTORY_LIMIT),
      future: [],
    },
  };
}

function updateActiveScene(
  project: ProjectDocument,
  update: (objects: ProjectDocument["scenes"][number]["objects"]) => ProjectDocument["scenes"][number]["objects"],
): ProjectDocument {
  return {
    ...project,
    scenes: project.scenes.map((scene) => {
      if (scene.id !== project.activeSceneId) return scene;
      const objects = update(scene.objects);
      const liveIds = new Set(objects.map((object) => object.id));
      return {
        ...scene,
        objects,
        characters: scene.characters.filter((character) =>
          character.objectIds.every((id) => liveIds.has(id)),
        ),
      };
    }),
  };
}

export const useEditorStore = create<EditorState>((set) => ({
  project: createDefaultProject(),
  selectedId: null,
  selectedIds: [],
  activeTool: "select",
  saveState: "saved",
  hydrated: false,
  editMode: false,
  selectedVertexIndices: [],
  selectedEdgeIndices: [],
  selectedFaceIndices: [],
  activeCharacterId: null,
  activeAnimationId: null,
  currentFrame: 0,
  isPlaying: false,
  history: { past: [], future: [] },

  addObject: (kind) =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      const object = createPrimitive(kind, scene?.objects.length ?? 0);
      return {
        ...withDocumentEdit(state, (project) =>
          updateActiveScene(project, (objects) => [...objects, object]),
        ),
        selectedId: object.id,
        selectedIds: [object.id],
      };
    }),

  addImportedObjects: (objects, animations = []) =>
    set((state) => {
      if (objects.length === 0) return state;
      const edited = withDocumentEdit(state, (project) => {
        const withObjects = updateActiveScene(project, (current) => [...current, ...objects]);
        return {
          ...withObjects,
          scenes: withObjects.scenes.map((scene) =>
            scene.id === withObjects.activeSceneId
              ? { ...scene, animations: [...scene.animations, ...animations] }
              : scene,
          ),
        };
      });
      return {
        ...edited,
        selectedId: objects[0].id,
        selectedIds: objects.map((object) => object.id),
        ...(animations[0]
          ? { activeAnimationId: animations[0].id, currentFrame: 0, isPlaying: false }
          : {}),
      };
    }),

  createCharacter: (name, appearance = DEFAULT_CHARACTER_APPEARANCE) =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      if (!scene) return state;
      const characterName = name?.trim() || `Character ${scene.characters.length + 1}`;
      const built = buildCharacter(characterName, appearance);
      return {
        ...withDocumentEdit(state, (project) => ({
          ...project,
          scenes: project.scenes.map((candidate) =>
            candidate.id === project.activeSceneId
              ? {
                  ...candidate,
                  objects: [...candidate.objects, ...built.objects],
                  characters: [...candidate.characters, built.character],
                }
              : candidate,
          ),
        })),
        activeCharacterId: built.character.id,
        selectedId: built.objects[0]?.id ?? null,
        selectedIds: built.objects[0] ? [built.objects[0].id] : [],
      };
    }),

  selectCharacter: (activeCharacterId) => set({ activeCharacterId }),

  updateCharacter: (id, appearance) =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      const character = scene?.characters.find((candidate) => candidate.id === id);
      if (!scene || !character) return state;
      const existingObjects = scene.objects.filter((object) =>
        character.objectIds.includes(object.id),
      );
      const built = buildCharacter(character.name, appearance, character, existingObjects);
      const oldIds = new Set(character.objectIds);

      return {
        ...withDocumentEdit(state, (project) => ({
          ...project,
          scenes: project.scenes.map((candidate) =>
            candidate.id === project.activeSceneId
              ? {
                  ...candidate,
                  objects: [
                    ...candidate.objects.filter((object) => !oldIds.has(object.id)),
                    ...built.objects,
                  ],
                  characters: candidate.characters.map((entry) =>
                    entry.id === id ? built.character : entry,
                  ),
                }
              : candidate,
          ),
        })),
      };
    }),

  poseBone: (characterId, boneId, rotationDelta) =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      const character = scene?.characters.find((candidate) => candidate.id === characterId);
      const bone = character?.bones.find((candidate) => candidate.id === boneId);
      if (!scene || !bone) return state;

      let objects: SceneObject[];
      try {
        objects = poseRigidBoneParts(scene.objects, bone, rotationDelta);
      } catch {
        return state;
      }
      if (objects.every((object, index) => object === scene.objects[index])) return state;

      return withDocumentEdit(state, (project) => ({
        ...project,
        scenes: project.scenes.map((candidate) =>
          candidate.id === scene.id ? { ...candidate, objects } : candidate,
        ),
      }));
    }),

  renameCharacter: (id, name) =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      const character = scene?.characters.find((candidate) => candidate.id === id);
      const nextName = name.trim();
      if (!scene || !character || !nextName || nextName === character.name) return state;

      const existingObjects = scene.objects.filter((object) =>
        character.objectIds.includes(object.id),
      );
      const built = buildCharacter(nextName, character.appearance, character, existingObjects);
      const oldIds = new Set(character.objectIds);

      return {
        ...withDocumentEdit(state, (project) => ({
          ...project,
          scenes: project.scenes.map((candidate) =>
            candidate.id === project.activeSceneId
              ? {
                  ...candidate,
                  objects: [
                    ...candidate.objects.filter((object) => !oldIds.has(object.id)),
                    ...built.objects,
                  ],
                  characters: candidate.characters.map((entry) =>
                    entry.id === id ? built.character : entry,
                  ),
                }
              : candidate,
          ),
        })),
      };
    }),

  deleteCharacter: (id) =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      const character = scene?.characters.find((candidate) => candidate.id === id);
      if (!scene || !character) return state;
      const ids = new Set(character.objectIds);

      return {
        ...withDocumentEdit(state, (project) => ({
          ...project,
          scenes: project.scenes.map((candidate) =>
            candidate.id === project.activeSceneId
              ? {
                  ...candidate,
                  objects: candidate.objects.filter((object) => !ids.has(object.id)),
                  characters: candidate.characters.filter((entry) => entry.id !== id),
                }
              : candidate,
          ),
        })),
        activeCharacterId: state.activeCharacterId === id ? null : state.activeCharacterId,
        selectedId: null,
        selectedIds: [],
      };
    }),

  createAnimation: (name) =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      if (!scene) return state;
      const clip = createAnimationClip(
        name?.trim() || `Animation ${scene.animations.length + 1}`,
      );
      return {
        ...withDocumentEdit(state, (project) => ({
          ...project,
          scenes: project.scenes.map((candidate) =>
            candidate.id === project.activeSceneId
              ? { ...candidate, animations: [...candidate.animations, clip] }
              : candidate,
          ),
        })),
        activeAnimationId: clip.id,
        currentFrame: 0,
        isPlaying: false,
      };
    }),

  setActiveAnimation: (id) =>
    set({ activeAnimationId: id, currentFrame: 0, isPlaying: false }),

  setCurrentFrame: (frame) =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      const clip = scene?.animations.find((candidate) => candidate.id === state.activeAnimationId);
      if (!clip || !Number.isFinite(frame)) return state;
      return { currentFrame: Math.max(0, Math.min(clip.durationFrames - 1, Math.round(frame))) };
    }),

  setPlaying: (isPlaying) => set({ isPlaying }),

  addKeyframe: () =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      const clip = scene?.animations.find((candidate) => candidate.id === state.activeAnimationId);
      if (!scene || !clip) return state;
      const targetIds = state.selectedIds.length > 0
        ? state.selectedIds
        : state.selectedId ? [state.selectedId] : [];
      if (targetIds.length === 0) return state;

      const objectsById = new Map(scene.objects.map((object) => [object.id, object]));
      let updatedClip = clip;
      let changed = false;
      try {
        for (const id of targetIds) {
          const object = objectsById.get(id);
          if (!object) continue;
          updatedClip = upsertKeyframe(updatedClip, object.id, state.currentFrame, object.transform);
          changed = true;
        }
      } catch {
        return state;
      }
      if (!changed) return state;

      return {
        ...withDocumentEdit(state, (project) => ({
          ...project,
          scenes: project.scenes.map((candidate) =>
            candidate.id === project.activeSceneId
              ? {
                  ...candidate,
                  animations: candidate.animations.map((animation) =>
                    animation.id === clip.id ? updatedClip : animation,
                  ),
                }
              : candidate,
          ),
        })),
      };
    }),

  updateKeyframeInterpolation: (clipId, objectId, frame, interpolation) =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      const clip = scene?.animations.find((candidate) => candidate.id === clipId);
      const track = clip?.tracks.find((candidate) => candidate.targetObjectId === objectId);
      const keyframe = track?.keyframes.find((candidate) => candidate.frame === frame);
      if (!scene || !clip || !track || !keyframe || keyframe.interpolation === interpolation) return state;

      const updatedClip = {
        ...clip,
        tracks: clip.tracks.map((candidate) =>
          candidate.id === track.id
            ? {
                ...candidate,
                keyframes: candidate.keyframes.map((entry) =>
                  entry.id === keyframe.id ? { ...entry, interpolation } : entry,
                ),
              }
            : candidate,
        ),
      };
      return withDocumentEdit(state, (project) => ({
        ...project,
        scenes: project.scenes.map((candidate) =>
          candidate.id === scene.id
            ? {
                ...candidate,
                animations: candidate.animations.map((animation) =>
                  animation.id === clip.id ? updatedClip : animation,
                ),
              }
            : candidate,
        ),
      }));
    }),

  removeKeyframeAtCurrentFrame: () =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      const clip = scene?.animations.find((candidate) => candidate.id === state.activeAnimationId);
      if (!scene || !clip) return state;
      const targetIds = state.selectedIds.length > 0
        ? state.selectedIds
        : state.selectedId ? [state.selectedId] : [];
      const idsWithKey = targetIds.filter((id) =>
        clip.tracks.some((track) =>
          track.targetObjectId === id &&
          track.keyframes.some((keyframe) => keyframe.frame === state.currentFrame),
        ),
      );
      if (idsWithKey.length === 0) return state;

      const updatedClip = idsWithKey.reduce(
        (current, id) => removeClipKeyframe(current, id, state.currentFrame),
        clip,
      );
      return {
        ...withDocumentEdit(state, (project) => ({
          ...project,
          scenes: project.scenes.map((candidate) =>
            candidate.id === project.activeSceneId
              ? {
                  ...candidate,
                  animations: candidate.animations.map((animation) =>
                    animation.id === clip.id ? updatedClip : animation,
                  ),
                }
              : candidate,
          ),
        })),
      };
    }),

  deleteAnimation: (id) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) => ({
        ...project,
        scenes: project.scenes.map((candidate) =>
          candidate.id === project.activeSceneId
            ? {
                ...candidate,
                animations: candidate.animations.filter((animation) => animation.id !== id),
              }
            : candidate,
        ),
      })),
      activeAnimationId: state.activeAnimationId === id ? null : state.activeAnimationId,
      currentFrame: 0,
      isPlaying: false,
    })),

  duplicateSelection: () =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      if (!scene) return state;
      const selected = scene.objects.filter((object) =>
        state.selectedIds.includes(object.id),
      );
      if (selected.length === 0) return state;

      const duplicates = selected.map((object) => ({
        ...structuredClone(object),
        id: globalThis.crypto?.randomUUID?.() ?? `copy-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: `${object.name} Copy`,
        transform: {
          ...object.transform,
          position: [
            object.transform.position[0] + 0.7,
            object.transform.position[1],
            object.transform.position[2] + 0.7,
          ] as [number, number, number],
        },
      }));
      return {
        ...withDocumentEdit(state, (project) =>
          updateActiveScene(project, (objects) => [...objects, ...duplicates]),
        ),
        selectedId: duplicates[duplicates.length - 1].id,
        selectedIds: duplicates.map((object) => object.id),
        editMode: false,
        selectedVertexIndices: [],
        selectedEdgeIndices: [],
        selectedFaceIndices: [],
      };
    }),

  deleteSelection: () =>
    set((state) => {
      if (state.selectedIds.length === 0) return state;
      const ids = new Set(state.selectedIds);
      return {
        ...withDocumentEdit(state, (project) =>
          updateActiveScene(project, (objects) =>
            objects.filter((object) => !ids.has(object.id)),
          ),
        ),
        selectedId: null,
        selectedIds: [],
        activeCharacterId: null,
        editMode: false,
        selectedVertexIndices: [],
        selectedEdgeIndices: [],
        selectedFaceIndices: [],
      };
    }),

  selectObject: (id, additive = false) =>
    set((state) => {
      if (id === null) {
        return {
          selectedId: null,
          selectedIds: [],
          editMode: false,
          selectedVertexIndices: [],
          selectedEdgeIndices: [],
          selectedFaceIndices: [],
        };
      }
      if (!additive) {
        return {
          selectedId: id,
          selectedIds: [id],
          ...(id !== state.selectedId
            ? { editMode: false, selectedVertexIndices: [], selectedEdgeIndices: [], selectedFaceIndices: [] }
            : {}),
        };
      }
      const selected = new Set(state.selectedIds);
      if (selected.has(id)) selected.delete(id);
      else selected.add(id);
      const selectedIds = [...selected];
      return {
        selectedIds,
        selectedId: selected.has(id) ? id : selectedIds.at(-1) ?? null,
        editMode: false,
        selectedVertexIndices: [],
        selectedEdgeIndices: [],
        selectedFaceIndices: [],
      };
    }),

  setActiveTool: (activeTool) => set({ activeTool }),

  setEditMode: (enabled) =>
    set({
      editMode: enabled,
      selectedVertexIndices: [],
      selectedEdgeIndices: [],
      selectedFaceIndices: [],
    }),

  toggleSelectedVertex: (index) =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      const object = scene?.objects.find((candidate) => candidate.id === state.selectedId);
      if (
        !state.editMode ||
        object?.kind !== "mesh" ||
        !object.meshData ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= object.meshData.positions.length / 3
      ) return state;
      const selected = new Set(state.selectedVertexIndices);
      if (selected.has(index)) selected.delete(index);
      else selected.add(index);
      return { selectedVertexIndices: [...selected] };
    }),

  toggleSelectedEdge: (index) =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      const object = scene?.objects.find((candidate) => candidate.id === state.selectedId);
      if (!state.editMode || object?.kind !== "mesh" || !object.meshData) return state;
      const edges = getMeshEdges(object.meshData);
      if (!Number.isInteger(index) || index < 0 || index >= edges.length) return state;
      const selected = new Set(state.selectedEdgeIndices);
      if (selected.has(index)) selected.delete(index);
      else selected.add(index);
      return { selectedEdgeIndices: [...selected] };
    }),

  setSelectedFace: (index, additive = false) =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      const object = scene?.objects.find((candidate) => candidate.id === state.selectedId);
      if (
        !state.editMode ||
        object?.kind !== "mesh" ||
        !object.meshData ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= object.meshData.indices.length / 3
      ) return state;
      if (!additive) return { selectedFaceIndices: [index] };
      const selected = new Set(state.selectedFaceIndices);
      if (selected.has(index)) selected.delete(index);
      else selected.add(index);
      return { selectedFaceIndices: [...selected] };
    }),

  setSelectedFaces: (indices) =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      const object = scene?.objects.find((candidate) => candidate.id === state.selectedId);
      if (!state.editMode || object?.kind !== "mesh" || !object.meshData) return state;
      const faceCount = object.meshData.indices.length / 3;
      const selectedFaceIndices = [...new Set(indices)].filter(
        (index) => Number.isInteger(index) && index >= 0 && index < faceCount,
      ).sort((left, right) => left - right);
      return {
        selectedVertexIndices: [],
        selectedEdgeIndices: [],
        selectedFaceIndices,
      };
    }),

  clearMeshSelection: () =>
    set({ selectedVertexIndices: [], selectedEdgeIndices: [], selectedFaceIndices: [] }),

  convertObjectToMesh: (id, meshData) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) =>
        updateActiveScene(project, (objects) =>
          objects.map((object) =>
            object.id === id
              ? { ...object, kind: "mesh", meshData: structuredClone(meshData) }
              : object,
          ),
        ),
      ),
      selectedId: id,
      selectedIds: [id],
      editMode: true,
      selectedVertexIndices: [],
      selectedEdgeIndices: [],
      selectedFaceIndices: [],
    })),

  updateMeshData: (id, meshData) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) =>
        updateActiveScene(project, (objects) =>
          objects.map((object) =>
            object.id === id && object.kind === "mesh"
              ? { ...object, meshData: structuredClone(meshData) }
              : object,
          ),
        ),
      ),
      selectedVertexIndices: [],
      selectedEdgeIndices: [],
      selectedFaceIndices: [],
    })),

  createScene: (name) =>
    set((state) => {
      const next = createDefaultProject(name?.trim() || `Scene ${state.project.scenes.length + 1}`);
      const scene = {
        ...next.scenes[0],
        name: name?.trim() || `Scene ${state.project.scenes.length + 1}`,
        objects: [],
        characters: [],
        animations: [],
        environment: structuredClone(DEFAULT_SCENE_ENVIRONMENT),
        camera: structuredClone(DEFAULT_SCENE_CAMERA),
      };
      return {
        ...withDocumentEdit(state, (project) => ({
          ...project,
          activeSceneId: scene.id,
          scenes: [...project.scenes, scene],
        })),
        selectedId: null,
        selectedIds: [],
        activeCharacterId: null,
        activeAnimationId: null,
        currentFrame: 0,
        isPlaying: false,
        editMode: false,
        selectedVertexIndices: [],
        selectedEdgeIndices: [],
        selectedFaceIndices: [],
      };
    }),

  duplicateActiveScene: () =>
    set((state) => {
      const source = state.project.scenes.find(
        (scene) => scene.id === state.project.activeSceneId,
      );
      if (!source) return state;

      const newSceneId = globalThis.crypto?.randomUUID?.() ?? `scene-${Date.now()}`;
      const objectIds = new Map(source.objects.map((object) => [
        object.id,
        globalThis.crypto?.randomUUID?.() ?? `object-${Math.random().toString(36).slice(2)}`,
      ]));
      const characterIds = new Map(source.characters.map((character) => [
        character.id,
        globalThis.crypto?.randomUUID?.() ?? `character-${Math.random().toString(36).slice(2)}`,
      ]));
      const boneIds = new Map(source.characters.flatMap((character) =>
        character.bones.map((bone) => [
          bone.id,
          globalThis.crypto?.randomUUID?.() ?? `bone-${Math.random().toString(36).slice(2)}`,
        ] as [string, string]),
      ));
      const animationIds = new Map(source.animations.map((animation) => [
        animation.id,
        globalThis.crypto?.randomUUID?.() ?? `animation-${Math.random().toString(36).slice(2)}`,
      ]));

      const duplicated = {
        ...structuredClone(source),
        id: newSceneId,
        name: `${source.name} Copy`,
        objects: source.objects.map((object) => ({
          ...structuredClone(object),
          id: objectIds.get(object.id)!,
        })),
        characters: source.characters.map((character) => ({
          ...structuredClone(character),
          id: characterIds.get(character.id)!,
          objectIds: character.objectIds.map((id) => objectIds.get(id)!).filter(Boolean),
          bones: character.bones.map((bone) => ({
            ...structuredClone(bone),
            id: boneIds.get(bone.id)!,
            parentId: bone.parentId ? boneIds.get(bone.parentId) ?? null : null,
            objectIds: bone.objectIds.map((id) => objectIds.get(id)!).filter(Boolean),
          })),
        })),
        animations: source.animations.map((animation) => ({
          ...structuredClone(animation),
          id: animationIds.get(animation.id)!,
          tracks: animation.tracks.map((track) => ({
            ...structuredClone(track),
            id: globalThis.crypto?.randomUUID?.() ?? `track-${Math.random().toString(36).slice(2)}`,
            targetObjectId: objectIds.get(track.targetObjectId)!,
            keyframes: track.keyframes.map((keyframe) => ({
              ...structuredClone(keyframe),
              id: globalThis.crypto?.randomUUID?.() ?? `key-${Math.random().toString(36).slice(2)}`,
            })),
          })),
        })),
      };

      return {
        ...withDocumentEdit(state, (project) => ({
          ...project,
          activeSceneId: duplicated.id,
          scenes: [...project.scenes, duplicated],
        })),
        selectedId: null,
        selectedIds: [],
        activeCharacterId: null,
        activeAnimationId: duplicated.animations[0]?.id ?? null,
        currentFrame: 0,
        isPlaying: false,
        editMode: false,
        selectedVertexIndices: [],
        selectedEdgeIndices: [],
        selectedFaceIndices: [],
      };
    }),

  renameActiveScene: (name) =>
    set((state) => {
      const nextName = name.trim();
      const active = state.project.scenes.find(
        (scene) => scene.id === state.project.activeSceneId,
      );
      if (!active || !nextName || active.name === nextName) return state;
      return {
        ...withDocumentEdit(state, (project) => ({
          ...project,
          scenes: project.scenes.map((scene) =>
            scene.id === project.activeSceneId ? { ...scene, name: nextName } : scene,
          ),
        })),
      };
    }),

  deleteActiveScene: () =>
    set((state) => {
      if (state.project.scenes.length <= 1) return state;
      const removedSceneId = state.project.activeSceneId;
      const remaining = state.project.scenes.filter(
        (scene) => scene.id !== removedSceneId,
      );
      const activeScene = remaining[0];
      return {
        ...withDocumentEdit(state, (project) => {
          const clips = project.video.clips.filter((clip) => clip.sceneId !== removedSceneId);
          const clipEnd = clips.reduce((end, clip) => Math.max(end, clip.startFrame + clip.durationFrames), 0);
          const audioEnd = project.video.audioTracks.reduce((end, track) => Math.max(end, track.startFrame + track.durationFrames), 0);
          const subtitleEnd = project.video.subtitles.reduce((end, cue) => Math.max(end, cue.endFrame), 0);
          return {
            ...project,
            activeSceneId: activeScene.id,
            scenes: remaining,
            video: {
              ...project.video,
              clips,
              durationFrames: Math.max(clipEnd, audioEnd, subtitleEnd),
            },
          };
        }),
        selectedId: null,
        selectedIds: [],
        activeCharacterId: null,
        activeAnimationId: activeScene.animations[0]?.id ?? null,
        currentFrame: 0,
        isPlaying: false,
        editMode: false,
        selectedVertexIndices: [],
        selectedEdgeIndices: [],
        selectedFaceIndices: [],
      };
    }),

  setActiveScene: (id) =>
    set((state) => {
      if (!state.project.scenes.some((scene) => scene.id === id)) return state;
      return {
        ...withDocumentEdit(state, (project) => ({ ...project, activeSceneId: id })),
        selectedId: null,
        selectedIds: [],
        activeCharacterId: null,
        activeAnimationId: state.project.scenes.find((scene) => scene.id === id)?.animations[0]?.id ?? null,
        currentFrame: 0,
        isPlaying: false,
        editMode: false,
        selectedVertexIndices: [],
        selectedEdgeIndices: [],
        selectedFaceIndices: [],
      };
    }),

  updateSceneEnvironment: (patch) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) => ({
        ...project,
        scenes: project.scenes.map((scene) =>
          scene.id === project.activeSceneId
            ? { ...scene, environment: { ...scene.environment, ...patch } }
            : scene,
        ),
      })),
    })),

  updateSceneCamera: (patch) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) => ({
        ...project,
        scenes: project.scenes.map((scene) =>
          scene.id === project.activeSceneId
            ? { ...scene, camera: { ...scene.camera, ...patch } }
            : scene,
        ),
      })),
    })),

  addSceneClip: (durationFrames = 150) =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      if (!scene) return state;
      const startFrame = state.project.video.clips.reduce(
        (end, clip) => Math.max(end, clip.startFrame + clip.durationFrames),
        0,
      );
      const safeDuration = Math.max(1, Math.min(100_000, Math.floor(durationFrames)));
      const clip = {
        id: globalThis.crypto?.randomUUID?.() ?? `video-clip-${Date.now()}`,
        sceneId: scene.id,
        name: scene.name,
        startFrame,
        durationFrames: safeDuration,
      };
      return {
        ...withDocumentEdit(state, (project) => ({
          ...project,
          video: {
            ...project.video,
            clips: [...project.video.clips, clip],
            durationFrames: Math.max(project.video.durationFrames, startFrame + safeDuration),
          },
        })),
      };
    }),

  updateSceneClip: (id, patch) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) => {
        const clips = project.video.clips.map((clip) =>
          clip.id === id
            ? {
                ...clip,
                ...patch,
                startFrame: patch.startFrame === undefined
                  ? clip.startFrame
                  : Math.max(0, Math.min(1_000_000, Math.floor(Number(patch.startFrame) || 0))),
                durationFrames: patch.durationFrames === undefined
                  ? clip.durationFrames
                  : Math.max(1, Math.min(100_000, Math.floor(Number(patch.durationFrames) || 1))),
              }
            : clip,
        );
        const clipEnd = clips.reduce((end, clip) => Math.max(end, clip.startFrame + clip.durationFrames), 0);
        const audioEnd = project.video.audioTracks.reduce((end, track) => Math.max(end, track.startFrame + track.durationFrames), 0);
        const subtitleEnd = project.video.subtitles.reduce((end, cue) => Math.max(end, cue.endFrame), 0);
        return {
          ...project,
          video: {
            ...project.video,
            clips,
            durationFrames: Math.max(clipEnd, audioEnd, subtitleEnd),
          },
        };
      }),
    })),

  removeSceneClip: (id) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) => {
        const clips = project.video.clips.filter((clip) => clip.id !== id);
        const clipEnd = clips.reduce((end, clip) => Math.max(end, clip.startFrame + clip.durationFrames), 0);
        const audioEnd = project.video.audioTracks.reduce((end, track) => Math.max(end, track.startFrame + track.durationFrames), 0);
        const subtitleEnd = project.video.subtitles.reduce((end, cue) => Math.max(end, cue.endFrame), 0);
        return {
          ...project,
          video: {
            ...project.video,
            clips,
            durationFrames: Math.max(clipEnd, audioEnd, subtitleEnd),
          },
        };
      }),
    })),

  addAudioTrack: (track) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) => ({
        ...project,
        video: {
          ...project.video,
          audioTracks: [...project.video.audioTracks, track],
          durationFrames: Math.max(
            project.video.durationFrames,
            track.startFrame + track.durationFrames,
          ),
        },
      })),
    })),

  removeAudioTrack: (id) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) => {
        const audioTracks = project.video.audioTracks.filter((track) => track.id !== id);
        const clipEnd = project.video.clips.reduce((end, clip) => Math.max(end, clip.startFrame + clip.durationFrames), 0);
        const audioEnd = audioTracks.reduce((end, track) => Math.max(end, track.startFrame + track.durationFrames), 0);
        const subtitleEnd = project.video.subtitles.reduce((end, cue) => Math.max(end, cue.endFrame), 0);
        return {
          ...project,
          video: {
            ...project.video,
            audioTracks,
            durationFrames: Math.max(clipEnd, audioEnd, subtitleEnd),
          },
        };
      }),
    })),

  updateAudioTrack: (id, patch) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) => {
        const audioTracks = project.video.audioTracks.map((track) =>
          track.id === id
            ? {
                ...track,
                ...patch,
                startFrame: patch.startFrame === undefined
                  ? track.startFrame
                  : Math.max(0, Math.min(1_000_000, Math.floor(Number(patch.startFrame) || 0))),
              }
            : track,
        );
        const clipEnd = project.video.clips.reduce((end, clip) => Math.max(end, clip.startFrame + clip.durationFrames), 0);
        const audioEnd = audioTracks.reduce((end, track) => Math.max(end, track.startFrame + track.durationFrames), 0);
        const subtitleEnd = project.video.subtitles.reduce((end, cue) => Math.max(end, cue.endFrame), 0);
        return {
          ...project,
          video: {
            ...project.video,
            audioTracks,
            durationFrames: Math.max(clipEnd, audioEnd, subtitleEnd),
          },
        };
      }),
    })),

  addSubtitleCues: (cues) =>
    set((state) => {
      if (cues.length === 0) return state;
      return {
        ...withDocumentEdit(state, (project) => ({
          ...project,
          video: {
            ...project.video,
            subtitles: [...project.video.subtitles, ...cues].sort((a, b) => a.startFrame - b.startFrame),
            durationFrames: Math.max(
              project.video.durationFrames,
              ...cues.map((cue) => cue.endFrame),
            ),
          },
        })),
      };
    }),

  updateSubtitleCue: (id, patch) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) => ({
        ...project,
        video: {
          ...project.video,
          subtitles: project.video.subtitles.map((cue) =>
            cue.id === id ? { ...cue, ...patch } : cue,
          ),
        },
      })),
    })),

  removeSubtitleCue: (id) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) => {
        const subtitles = project.video.subtitles.filter((cue) => cue.id !== id);
        const clipEnd = project.video.clips.reduce((end, clip) => Math.max(end, clip.startFrame + clip.durationFrames), 0);
        const audioEnd = project.video.audioTracks.reduce((end, track) => Math.max(end, track.startFrame + track.durationFrames), 0);
        const subtitleEnd = subtitles.reduce((end, cue) => Math.max(end, cue.endFrame), 0);
        return {
          ...project,
          video: {
            ...project.video,
            subtitles,
            durationFrames: Math.max(clipEnd, audioEnd, subtitleEnd),
          },
        };
      }),
    })),

  setGridVisible: (visible) =>
    set((state) => {
      if (state.project.settings.gridVisible === visible) return state;
      return {
        ...withDocumentEdit(state, (project) => ({
          ...project,
          settings: { ...project.settings, gridVisible: visible },
        })),
      };
    }),

  updateObject: (id, patch) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) =>
        updateActiveScene(project, (objects) =>
          objects.map((object) =>
            object.id === id
              ? {
                  ...object,
                  ...patch,
                  transform: patch.transform
                    ? structuredClone(patch.transform)
                    : object.transform,
                }
              : object,
          ),
        ),
      ),
    })),

  updateTransform: (id, transform) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) =>
        updateActiveScene(project, (objects) =>
          objects.map((object) =>
            object.id === id
              ? { ...object, transform: structuredClone(transform) }
              : object,
          ),
        ),
      ),
    })),

  updateProjectName: (name) =>
    set((state) => ({
      ...withDocumentEdit(state, (project) => ({ ...project, name })),
    })),

  replaceProject: (project) =>
    set({
      project,
      selectedId: null,
      selectedIds: [],
      activeCharacterId: null,
      editMode: false,
      selectedVertexIndices: [],
      selectedEdgeIndices: [],
      selectedFaceIndices: [],
      history: { past: [], future: [] },
      saveState: "saved",
    }),

  undo: () =>
    set((state) => {
      const previous = state.history.past.at(-1);
      if (!previous) return state;
      return {
        project: previous,
        history: {
          past: state.history.past.slice(0, -1),
          future: [state.project, ...state.history.future],
        },
        selectedId: null,
        selectedIds: [],
        editMode: false,
        selectedVertexIndices: [],
        selectedEdgeIndices: [],
        selectedFaceIndices: [],
      };
    }),

  redo: () =>
    set((state) => {
      const next = state.history.future[0];
      if (!next) return state;
      return {
        project: next,
        history: {
          past: [...state.history.past, state.project].slice(-HISTORY_LIMIT),
          future: state.history.future.slice(1),
        },
        selectedId: null,
        selectedIds: [],
        editMode: false,
        selectedVertexIndices: [],
        selectedEdgeIndices: [],
        selectedFaceIndices: [],
      };
    }),

  setSaveState: (saveState) => set({ saveState }),
  setHydrated: () => set({ hydrated: true }),
}));
