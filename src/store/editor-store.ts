import { create } from "zustand";
import { createDefaultProject, createPrimitive } from "../lib/project";
import { getMeshEdges } from "../lib/mesh";
import { buildCharacter, DEFAULT_CHARACTER_APPEARANCE } from "../lib/character";
import {
  createAnimationClip,
  removeKeyframe as removeClipKeyframe,
  upsertKeyframe,
} from "../lib/animation";
import type {
  AnimationClip,
  CharacterAppearance,
  EditableObjectPatch,
  PrimitiveKind,
  ProjectDocument,
  MeshData,
  SceneObject,
  Transform,
  TransformMode,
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
  addImportedObjects: (objects: SceneObject[]) => void;
  createCharacter: (name?: string, appearance?: CharacterAppearance) => void;
  selectCharacter: (id: string | null) => void;
  updateCharacter: (id: string, appearance: CharacterAppearance) => void;
  renameCharacter: (id: string, name: string) => void;
  deleteCharacter: (id: string) => void;
  createAnimation: (name?: string) => void;
  setActiveAnimation: (id: string | null) => void;
  setCurrentFrame: (frame: number) => void;
  setPlaying: (playing: boolean) => void;
  addKeyframe: () => void;
  removeKeyframeAtCurrentFrame: () => void;
  deleteAnimation: (id: string) => void;
  setGridVisible: (visible: boolean) => void;
  setEditMode: (enabled: boolean) => void;
  toggleSelectedVertex: (index: number) => void;
  toggleSelectedEdge: (index: number) => void;
  setSelectedFace: (index: number, additive?: boolean) => void;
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

  addImportedObjects: (objects) =>
    set((state) => {
      if (objects.length === 0) return state;
      return {
        ...withDocumentEdit(state, (project) =>
          updateActiveScene(project, (current) => [...current, ...objects]),
        ),
        selectedId: objects[0].id,
        selectedIds: objects.map((object) => object.id),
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
      const object = scene?.objects.find((candidate) => candidate.id === state.selectedId);
      if (!scene || !clip || !object) return state;
      let updatedClip: AnimationClip;
      try {
        updatedClip = upsertKeyframe(clip, object.id, state.currentFrame, object.transform);
      } catch {
        return state;
      }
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

  removeKeyframeAtCurrentFrame: () =>
    set((state) => {
      const scene = state.project.scenes.find(
        (candidate) => candidate.id === state.project.activeSceneId,
      );
      const clip = scene?.animations.find((candidate) => candidate.id === state.activeAnimationId);
      const object = scene?.objects.find((candidate) => candidate.id === state.selectedId);
      if (!scene || !clip || !object) return state;
      const track = clip.tracks.find((candidate) => candidate.targetObjectId === object.id);
      if (!track?.keyframes.some((keyframe) => keyframe.frame === state.currentFrame)) return state;
      const updatedClip = removeClipKeyframe(clip, object.id, state.currentFrame);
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
