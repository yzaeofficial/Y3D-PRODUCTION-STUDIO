import { beforeEach, describe, expect, it } from "vitest";
import { createDefaultProject } from "../lib/project";
import { createAnimationClip, upsertKeyframe } from "../lib/animation";
import { primitiveToMeshData } from "../lib/mesh";
import { DEFAULT_CHARACTER_APPEARANCE } from "../lib/character";
import { useEditorStore } from "./editor-store";

describe("editor document history", () => {
  beforeEach(() => {
    useEditorStore.getState().replaceProject(createDefaultProject());
  });

  it("imports GLB objects and animation clips in one undoable edit", () => {
    const base = createDefaultProject().scenes[0].objects[0];
    const importedObject = { ...base, id: "imported-animation-object", name: "Animated Mesh" };
    let clip = createAnimationClip("Imported Motion", 25, 24);
    clip = upsertKeyframe(clip, importedObject.id, 0, importedObject.transform);
    clip = upsertKeyframe(clip, importedObject.id, 24, {
      ...importedObject.transform,
      position: [2, 0, 0],
    });

    useEditorStore.getState().addImportedObjects([importedObject], [clip]);
    const scene = useEditorStore.getState().project.scenes[0];
    expect(scene.objects.some((object) => object.id === importedObject.id)).toBe(true);
    expect(scene.animations[0].id).toBe(clip.id);
    expect(useEditorStore.getState().activeAnimationId).toBe(clip.id);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().project.scenes[0].objects.some((object) => object.id === importedObject.id)).toBe(false);
    expect(useEditorStore.getState().project.scenes[0].animations).toHaveLength(0);
  });

  it("adds, undoes, and redoes a primitive", () => {
    const before = useEditorStore.getState().project.scenes[0].objects.length;
    useEditorStore.getState().addObject("sphere");
    expect(useEditorStore.getState().project.scenes[0].objects).toHaveLength(before + 1);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().project.scenes[0].objects).toHaveLength(before);

    useEditorStore.getState().redo();
    expect(useEditorStore.getState().project.scenes[0].objects).toHaveLength(before + 1);
  });

  it("undoes object transform changes", () => {
    const initial = useEditorStore.getState().project.scenes[0].objects[0];
    useEditorStore.getState().updateTransform(initial.id, {
      ...initial.transform,
      position: [4, 2, -1],
    });
    expect(useEditorStore.getState().project.scenes[0].objects[0].transform.position).toEqual([4, 2, -1]);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().project.scenes[0].objects[0].transform.position).toEqual([0, 0.5, 0]);
  });

  it("undoes and redoes grid visibility changes", () => {
    expect(useEditorStore.getState().project.settings.gridVisible).toBe(true);

    useEditorStore.getState().setGridVisible(false);
    expect(useEditorStore.getState().project.settings.gridVisible).toBe(false);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().project.settings.gridVisible).toBe(true);

    useEditorStore.getState().redo();
    expect(useEditorStore.getState().project.settings.gridVisible).toBe(false);
  });

  it("does not create history when the grid value is unchanged", () => {
    const historyLength = useEditorStore.getState().history.past.length;
    useEditorStore.getState().setGridVisible(true);
    expect(useEditorStore.getState().history.past).toHaveLength(historyLength);
  });

  it("converts a primitive to mesh data and can undo the conversion", () => {
    const object = useEditorStore.getState().project.scenes[0].objects[0];
    useEditorStore.getState().convertObjectToMesh(object.id, primitiveToMeshData("box"));

    const converted = useEditorStore.getState().project.scenes[0].objects[0];
    expect(converted.kind).toBe("mesh");
    expect(converted.meshData?.indices.length).toBeGreaterThan(0);
    expect(useEditorStore.getState().editMode).toBe(true);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().project.scenes[0].objects[0].kind).toBe("box");
    expect(useEditorStore.getState().editMode).toBe(false);
  });

  it("stores mesh edits in history", () => {
    const object = useEditorStore.getState().project.scenes[0].objects[0];
    const meshData = primitiveToMeshData("box");
    useEditorStore.getState().convertObjectToMesh(object.id, meshData);
    const edited = {
      ...meshData,
      positions: meshData.positions.map((value, index) => index === 0 ? value + 2 : value),
    };
    useEditorStore.getState().updateMeshData(object.id, edited);

    expect(useEditorStore.getState().project.scenes[0].objects[0].meshData?.positions[0]).toBe(edited.positions[0]);
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().project.scenes[0].objects[0].meshData?.positions[0]).toBe(meshData.positions[0]);
  });

  it("clears edit mode when changing the selected object", () => {
    const project = createDefaultProject();
    const first = project.scenes[0].objects[0];
    const second = { ...first, id: "second", name: "Second" };
    project.scenes[0].objects.push(second);
    useEditorStore.getState().replaceProject(project);
    useEditorStore.getState().convertObjectToMesh(first.id, primitiveToMeshData("box"));
    useEditorStore.getState().toggleSelectedVertex(0);
    expect(useEditorStore.getState().selectedVertexIndices).toEqual([0]);

    useEditorStore.getState().selectObject(second.id);
    expect(useEditorStore.getState().editMode).toBe(false);
    expect(useEditorStore.getState().selectedVertexIndices).toEqual([]);
  });

  it("creates a modular character and undoes the whole creation", () => {
    useEditorStore.getState().createCharacter("Mira");
    const scene = useEditorStore.getState().project.scenes[0];
    expect(scene.characters).toHaveLength(1);
    expect(scene.characters[0].name).toBe("Mira");
    expect(scene.characters[0].objectIds.length).toBeGreaterThan(10);
    expect(scene.objects.filter((object) => scene.characters[0].objectIds.includes(object.id))).toHaveLength(
      scene.characters[0].objectIds.length,
    );

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().project.scenes[0].characters).toHaveLength(0);
  });

  it("updates character geometry and appearance as one undoable edit", () => {
    useEditorStore.getState().createCharacter("Mira");
    const character = useEditorStore.getState().project.scenes[0].characters[0];
    const nextAppearance = {
      ...DEFAULT_CHARACTER_APPEARANCE,
      hairStyle: "long" as const,
      hairColor: "#e2c17a",
      height: 1.2,
    };
    useEditorStore.getState().updateCharacter(character.id, nextAppearance);

    const updated = useEditorStore.getState().project.scenes[0].characters[0];
    expect(updated.appearance.hairStyle).toBe("long");
    expect(updated.appearance.height).toBe(1.2);
    expect(updated.objectIds.length).toBeGreaterThan(character.objectIds.length - 1);

    useEditorStore.getState().undo();
    const restored = useEditorStore.getState().project.scenes[0].characters[0];
    expect(restored.appearance.hairStyle).toBe("short");
    expect(restored.appearance.height).toBe(1);
  });

  it("removes character parts and metadata together", () => {
    useEditorStore.getState().createCharacter("Mira");
    const scene = useEditorStore.getState().project.scenes[0];
    const count = scene.objects.length;
    const characterId = scene.characters[0].id;

    useEditorStore.getState().deleteCharacter(characterId);
    expect(useEditorStore.getState().project.scenes[0].characters).toHaveLength(0);
    expect(useEditorStore.getState().project.scenes[0].objects).toHaveLength(count - scene.characters[0].objectIds.length);
  });

  it("poses all parts bound to a bone as one undoable edit", () => {
    useEditorStore.getState().createCharacter("Pose Test");
    const scene = useEditorStore.getState().project.scenes[0];
    const character = scene.characters[0];
    const bone = character.bones.find((entry) => entry.name === "Left Arm")!;
    const before = scene.objects.filter((object) => bone.objectIds.includes(object.id));
    const historyBefore = useEditorStore.getState().history.past.length;

    useEditorStore.getState().poseBone(character.id, bone.id, [0, 0, Math.PI / 4]);

    const afterScene = useEditorStore.getState().project.scenes[0];
    const after = afterScene.objects.filter((object) => bone.objectIds.includes(object.id));
    expect(after).toHaveLength(before.length);
    expect(after.some((object, index) =>
      object.transform.position.some((value, axis) => value !== before[index].transform.position[axis]),
    )).toBe(true);
    expect(useEditorStore.getState().history.past).toHaveLength(historyBefore + 1);

    useEditorStore.getState().undo();
    const restored = useEditorStore.getState().project.scenes[0].objects.filter(
      (object) => bone.objectIds.includes(object.id),
    );
    expect(restored.map((object) => object.transform)).toEqual(before.map((object) => object.transform));
  });

  it("adds keyframes for every selected rigid bone part in one undoable edit", () => {
    useEditorStore.getState().createCharacter("Keyframe Test");
    const scene = useEditorStore.getState().project.scenes[0];
    const character = scene.characters[0];
    const bone = character.bones.find((entry) => entry.name === "Left Arm")!;
    useEditorStore.getState().selectObject(bone.objectIds[0]);
    bone.objectIds.slice(1).forEach((id) => useEditorStore.getState().selectObject(id, true));
    useEditorStore.getState().createAnimation("Arm Pose");
    const historyBefore = useEditorStore.getState().history.past.length;

    useEditorStore.getState().addKeyframe();

    const clip = useEditorStore.getState().project.scenes[0].animations[0];
    expect(clip.tracks.map((track) => track.targetObjectId).sort()).toEqual([...bone.objectIds].sort());
    expect(useEditorStore.getState().history.past).toHaveLength(historyBefore + 1);
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().project.scenes[0].animations[0].tracks).toHaveLength(0);
  });

  it("removes keyframes for every selected bone part in one undoable edit", () => {
    useEditorStore.getState().createCharacter("Remove Keys Test");
    const scene = useEditorStore.getState().project.scenes[0];
    const bone = scene.characters[0].bones.find((entry) => entry.name === "Right Arm")!;
    useEditorStore.getState().selectObject(bone.objectIds[0]);
    bone.objectIds.slice(1).forEach((id) => useEditorStore.getState().selectObject(id, true));
    useEditorStore.getState().createAnimation("Arm Motion");
    useEditorStore.getState().addKeyframe();
    useEditorStore.getState().setCurrentFrame(24);
    useEditorStore.getState().addKeyframe();
    useEditorStore.getState().setCurrentFrame(0);

    useEditorStore.getState().removeKeyframeAtCurrentFrame();
    const clip = useEditorStore.getState().project.scenes[0].animations[0];
    expect(clip.tracks.every((track) => track.keyframes.map((key) => key.frame).join(",") === "24")).toBe(true);

    useEditorStore.getState().undo();
    const restored = useEditorStore.getState().project.scenes[0].animations[0];
    expect(restored.tracks.every((track) => track.keyframes.map((key) => key.frame).join(",") === "0,24")).toBe(true);
  });

  it("creates an animation clip and records undoable object keyframes", () => {
    const object = useEditorStore.getState().project.scenes[0].objects[0];
    useEditorStore.getState().selectObject(object.id);
    useEditorStore.getState().createAnimation("Move");
    const clipId = useEditorStore.getState().activeAnimationId;
    expect(clipId).toBeTruthy();

    useEditorStore.getState().addKeyframe();
    useEditorStore.getState().updateTransform(object.id, {
      ...object.transform,
      position: [3, 0.5, 0],
    });
    useEditorStore.getState().setCurrentFrame(24);
    useEditorStore.getState().addKeyframe();

    const clip = useEditorStore.getState().project.scenes[0].animations[0];
    expect(clip.tracks).toHaveLength(1);
    expect(clip.tracks[0].keyframes.map((key) => key.frame)).toEqual([0, 24]);
    expect(clip.tracks[0].keyframes[1].transform.position[0]).toBe(3);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().project.scenes[0].animations[0].tracks[0].keyframes).toHaveLength(1);
  });

  it("edits keyframe interpolation with undo and redo", () => {
    const object = useEditorStore.getState().project.scenes[0].objects[0];
    useEditorStore.getState().selectObject(object.id);
    useEditorStore.getState().createAnimation("Interpolation");
    const clipId = useEditorStore.getState().activeAnimationId!;
    useEditorStore.getState().addKeyframe();

    useEditorStore.getState().updateKeyframeInterpolation(clipId, object.id, 0, "ease");
    expect(useEditorStore.getState().project.scenes[0].animations[0].tracks[0].keyframes[0].interpolation).toBe("ease");

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().project.scenes[0].animations[0].tracks[0].keyframes[0].interpolation).toBe("linear");
    useEditorStore.getState().redo();
    expect(useEditorStore.getState().project.scenes[0].animations[0].tracks[0].keyframes[0].interpolation).toBe("ease");
  });

  it("removes a keyframe at the current frame", () => {
    const object = useEditorStore.getState().project.scenes[0].objects[0];
    useEditorStore.getState().selectObject(object.id);
    useEditorStore.getState().createAnimation("Move");
    useEditorStore.getState().addKeyframe();
    useEditorStore.getState().removeKeyframeAtCurrentFrame();
    expect(useEditorStore.getState().project.scenes[0].animations[0].tracks).toHaveLength(0);
  });

  it("creates and switches scenes without losing the original scene", () => {
    const firstId = useEditorStore.getState().project.activeSceneId;
    useEditorStore.getState().createScene("Second Scene");
    const afterCreate = useEditorStore.getState().project;
    expect(afterCreate.scenes).toHaveLength(2);
    expect(afterCreate.scenes.find((scene) => scene.id === afterCreate.activeSceneId)?.name).toBe("Second Scene");

    useEditorStore.getState().setActiveScene(firstId);
    expect(useEditorStore.getState().project.activeSceneId).toBe(firstId);
    expect(useEditorStore.getState().selectedId).toBeNull();
  });

  it("duplicates scenes with remapped rig and animation references", () => {
    useEditorStore.getState().createCharacter("Rigged");
    const state = useEditorStore.getState();
    const scene = state.project.scenes.find((candidate) => candidate.id === state.project.activeSceneId)!;
    const character = scene.characters[0];
    state.createAnimation("Pose");
    const objectId = character.objectIds[0];
    state.selectObject(objectId);
    state.addKeyframe();

    const original = useEditorStore.getState().project.scenes.find(
      (candidate) => candidate.id === useEditorStore.getState().project.activeSceneId,
    )!;
    useEditorStore.getState().duplicateActiveScene();
    const duplicated = useEditorStore.getState().project.scenes.find(
      (candidate) => candidate.id === useEditorStore.getState().project.activeSceneId,
    )!;

    expect(duplicated.id).not.toBe(original.id);
    expect(duplicated.objects[0].id).not.toBe(original.objects[0].id);
    expect(duplicated.characters[0].id).not.toBe(original.characters[0].id);
    expect(duplicated.characters[0].bones[0].id).not.toBe(original.characters[0].bones[0].id);
    expect(duplicated.animations[0].tracks[0].targetObjectId).toBe(
      duplicated.objects.find((object) => object.name === original.objects.find((entry) => entry.id === original.animations[0].tracks[0].targetObjectId)?.name)?.id,
    );
    expect(duplicated.animations[0].tracks[0].targetObjectId).not.toBe(
      original.animations[0].tracks[0].targetObjectId,
    );
  });

  it("removes video clips referencing a deleted scene", () => {
    useEditorStore.getState().createScene("Temporary");
    const removedSceneId = useEditorStore.getState().project.activeSceneId;
    useEditorStore.getState().addSceneClip(60);
    expect(useEditorStore.getState().project.video.clips[0].sceneId).toBe(removedSceneId);

    useEditorStore.getState().deleteActiveScene();
    expect(useEditorStore.getState().project.scenes.some((scene) => scene.id === removedSceneId)).toBe(false);
    expect(useEditorStore.getState().project.video.clips.some((clip) => clip.sceneId === removedSceneId)).toBe(false);
  });

  it("does not delete the last remaining scene", () => {
    const id = useEditorStore.getState().project.activeSceneId;
    useEditorStore.getState().deleteActiveScene();
    expect(useEditorStore.getState().project.scenes).toHaveLength(1);
    expect(useEditorStore.getState().project.activeSceneId).toBe(id);
  });

  it("records scene environment edits in undo history", () => {
    useEditorStore.getState().updateSceneEnvironment({ backgroundColor: "#223344" });
    expect(useEditorStore.getState().project.scenes[0].environment.backgroundColor).toBe("#223344");
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().project.scenes[0].environment.backgroundColor).toBe("#11151b");
  });

  it("appends the active scene to the video sequence", () => {
    useEditorStore.getState().addSceneClip(90);
    useEditorStore.getState().addSceneClip(60);
    const clips = useEditorStore.getState().project.video.clips;
    expect(clips).toHaveLength(2);
    expect(clips[0].startFrame).toBe(0);
    expect(clips[0].durationFrames).toBe(90);
    expect(clips[1].startFrame).toBe(90);
    expect(clips[1].durationFrames).toBe(60);
    expect(useEditorStore.getState().project.video.durationFrames).toBe(150);
  });

  it("trims scene clips and repositions audio while recalculating sequence duration", () => {
    useEditorStore.getState().addSceneClip(90);
    const clip = useEditorStore.getState().project.video.clips[0];
    useEditorStore.getState().addAudioTrack({
      id: "audio-timing",
      name: "Narration",
      sourceName: "narration.wav",
      mimeType: "audio/wav",
      dataUrl: "data:audio/wav;base64,AAAA",
      startFrame: 0,
      durationFrames: 120,
      volume: 1,
    });

    useEditorStore.getState().updateSceneClip(clip.id, { startFrame: 5, durationFrames: 30 });
    expect(useEditorStore.getState().project.video.clips[0].startFrame).toBe(5);
    expect(useEditorStore.getState().project.video.clips[0].durationFrames).toBe(30);
    expect(useEditorStore.getState().project.video.durationFrames).toBe(120);

    useEditorStore.getState().updateAudioTrack("audio-timing", { startFrame: 40 });
    expect(useEditorStore.getState().project.video.audioTracks[0].startFrame).toBe(40);
    expect(useEditorStore.getState().project.video.durationFrames).toBe(160);

    useEditorStore.getState().updateAudioTrack("audio-timing", { startFrame: 0 });
    expect(useEditorStore.getState().project.video.durationFrames).toBe(120);
  });

  it("stores audio and subtitle edits in undoable project history", () => {
    useEditorStore.getState().addAudioTrack({
      id: "audio-1",
      name: "Narration",
      sourceName: "voice.wav",
      mimeType: "audio/wav",
      dataUrl: "data:audio/wav;base64,AAAA",
      startFrame: 0,
      durationFrames: 120,
      volume: 1,
    });
    useEditorStore.getState().addSubtitleCues([{
      id: "cue-1",
      startFrame: 0,
      endFrame: 60,
      text: "Hello.",
    }]);

    expect(useEditorStore.getState().project.video.audioTracks).toHaveLength(1);
    expect(useEditorStore.getState().project.video.subtitles[0].text).toBe("Hello.");
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().project.video.subtitles).toHaveLength(0);
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().project.video.audioTracks).toHaveLength(0);
  });

  it("updates audio volume and removes video timeline tracks", () => {
    useEditorStore.getState().addAudioTrack({
      id: "audio-1",
      name: "Music",
      sourceName: "music.wav",
      mimeType: "audio/wav",
      dataUrl: "data:audio/wav;base64,AAAA",
      startFrame: 0,
      durationFrames: 100,
      volume: 1,
    });
    useEditorStore.getState().updateAudioTrack("audio-1", { volume: 0.5 });
    expect(useEditorStore.getState().project.video.audioTracks[0].volume).toBe(0.5);
    useEditorStore.getState().removeAudioTrack("audio-1");
    expect(useEditorStore.getState().project.video.audioTracks).toHaveLength(0);
  });

  it("does not add history for selection changes", () => {
    const initial = useEditorStore.getState().project.scenes[0].objects[0];
    const historyLength = useEditorStore.getState().history.past.length;
    useEditorStore.getState().selectObject(initial.id);
    expect(useEditorStore.getState().history.past).toHaveLength(historyLength);
  });
});
