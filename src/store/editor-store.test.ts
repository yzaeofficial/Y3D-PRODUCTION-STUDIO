import { beforeEach, describe, expect, it } from "vitest";
import { createDefaultProject } from "../lib/project";
import { primitiveToMeshData } from "../lib/mesh";
import { useEditorStore } from "./editor-store";

describe("editor document history", () => {
  beforeEach(() => {
    useEditorStore.getState().replaceProject(createDefaultProject());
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

  it("does not add history for selection changes", () => {
    const initial = useEditorStore.getState().project.scenes[0].objects[0];
    const historyLength = useEditorStore.getState().history.past.length;
    useEditorStore.getState().selectObject(initial.id);
    expect(useEditorStore.getState().history.past).toHaveLength(historyLength);
  });
});
