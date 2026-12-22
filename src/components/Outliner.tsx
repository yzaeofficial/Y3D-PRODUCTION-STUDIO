import { useEditorStore } from "../store/editor-store";
import type { SceneObjectKind } from "../types/project";

const objectIcons: Record<SceneObjectKind, string> = {
  box: "cube", sphere: "sphere", cylinder: "cylinder", cone: "cone",
  plane: "square", mesh: "mesh",
};

function objectGlyph(kind: SceneObjectKind): string {
  switch (kind) {
    case "box": return "◇";
    case "sphere": return "○";
    case "cylinder": return "▤";
    case "cone": return "△";
    case "plane": return "□";
    case "mesh": return "⬡";
  }
}

export default function Outliner() {
  const scene = useEditorStore((state) =>
    state.project.scenes.find((candidate) => candidate.id === state.project.activeSceneId),
  );
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const selectObject = useEditorStore((state) => state.selectObject);

  return (
    <section className="panel-section outliner-panel">
      <div className="panel-heading">
        <span>SCENE HIERARCHY</span>
        <span className="panel-count">{scene?.objects.length ?? 0}</span>
      </div>
      <div className="hierarchy-root">
        <div className="hierarchy-scene">
          <span className="disclosure">⌄</span>
          <span className="scene-icon">◈</span>
          <span>{scene?.name ?? "Scene"}</span>
        </div>
        <div className="hierarchy-items">
          {scene?.objects.map((object) => (
            <button
              className={`hierarchy-item ${selectedIds.includes(object.id) ? "selected" : ""}`}
              key={object.id}
              type="button"
              onClick={(event) => selectObject(object.id, event.shiftKey)}
              title={object.name}
            >
              <span className={`object-icon icon-${objectIcons[object.kind]}`}>
                {objectGlyph(object.kind)}
              </span>
              <span className="hierarchy-name">{object.name}</span>
              <span className={`visibility-dot ${object.visible ? "" : "hidden"}`} />
            </button>
          ))}
          {scene?.objects.length === 0 && <p className="empty-hint">This scene has no objects.</p>}
        </div>
      </div>
    </section>
  );
}
