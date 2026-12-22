import { useEffect, useState } from "react";
import { useEditorStore } from "../store/editor-store";

export default function SceneManager() {
  const scenes = useEditorStore((state) => state.project.scenes);
  const activeSceneId = useEditorStore((state) => state.project.activeSceneId);
  const createScene = useEditorStore((state) => state.createScene);
  const duplicateActiveScene = useEditorStore((state) => state.duplicateActiveScene);
  const renameActiveScene = useEditorStore((state) => state.renameActiveScene);
  const deleteActiveScene = useEditorStore((state) => state.deleteActiveScene);
  const setActiveScene = useEditorStore((state) => state.setActiveScene);
  const activeScene = scenes.find((scene) => scene.id === activeSceneId);
  const [name, setName] = useState(activeScene?.name ?? "");

  useEffect(() => setName(activeScene?.name ?? ""), [activeScene?.id, activeScene?.name]);

  return (
    <section className="panel-section scene-manager-panel">
      <div className="panel-heading">
        <span>SCENES</span>
        <span className="panel-count">{scenes.length}</span>
      </div>
      <select
        className="scene-manager-select"
        aria-label="Active scene"
        value={activeSceneId}
        onChange={(event) => setActiveScene(event.target.value)}
      >
        {scenes.map((scene) => (
          <option key={scene.id} value={scene.id}>{scene.name}</option>
        ))}
      </select>
      <div className="scene-manager-actions">
        <button type="button" onClick={() => createScene()}>＋ New</button>
        <button type="button" disabled={!activeScene} onClick={duplicateActiveScene}>Duplicate</button>
        <button type="button" disabled={scenes.length <= 1} onClick={deleteActiveScene}>Delete</button>
      </div>
      {activeScene && (
        <label className="scene-manager-name">
          <span>SCENE NAME</span>
          <input
            value={name}
            aria-label="Scene name"
            onChange={(event) => setName(event.target.value)}
            onBlur={() => {
              const next = name.trim() || activeScene.name;
              setName(next);
              renameActiveScene(next);
            }}
            onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
          />
        </label>
      )}
    </section>
  );
}
