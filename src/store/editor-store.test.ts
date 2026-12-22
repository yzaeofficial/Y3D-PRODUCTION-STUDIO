import { beforeEach, describe, expect, it } from "vitest";
import { createDefaultProject } from "../lib/project";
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

  it("does not add history for selection changes", () => {
    const initial = useEditorStore.getState().project.scenes[0].objects[0];
    const historyLength = useEditorStore.getState().history.past.length;
    useEditorStore.getState().selectObject(initial.id);
    expect(useEditorStore.getState().history.past).toHaveLength(historyLength);
  });
});
