import { useEffect, useState } from "react";
import { useEditorStore } from "../store/editor-store";
import type { Transform, Vec3 } from "../types/project";

const axes = ["X", "Y", "Z"] as const;

function VectorFields({
  label, value, onCommit, rotation = false,
}: {
  label: string; value: Vec3; onCommit: (next: Vec3) => void; rotation?: boolean;
}) {
  const displayed = rotation ? value.map((part) => (part * 180) / Math.PI) as Vec3 : value;

  return (
    <div className="vector-property">
      <div className="field-label">
        <span>{label}</span>
        {rotation && <span className="field-unit">DEG</span>}
      </div>
      <div className="vector-inputs">
        {axes.map((axis, index) => (
          <label className={`axis-field axis-${axis.toLowerCase()}`} key={axis}>
            <span>{axis}</span>
            <input
              aria-label={`${label} ${axis}`}
              type="number"
              step={rotation ? 1 : 0.1}
              value={Number(displayed[index].toFixed(2))}
              onChange={(event) => {
                const next = [...displayed] as Vec3;
                next[index] = Number(event.target.value);
                onCommit(rotation ? next.map((part) => (part * Math.PI) / 180) as Vec3 : next);
              }}
            />
          </label>
        ))}
      </div>
    </div>
  );
}

export default function Inspector() {
  const scene = useEditorStore((state) =>
    state.project.scenes.find((candidate) => candidate.id === state.project.activeSceneId),
  );
  const selectedId = useEditorStore((state) => state.selectedId);
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const updateObject = useEditorStore((state) => state.updateObject);
  const object = scene?.objects.find((candidate) => candidate.id === selectedId);
  const [name, setName] = useState(object?.name ?? "");

  useEffect(() => setName(object?.name ?? ""), [object?.id, object?.name]);

  if (!object) {
    return (
      <section className="panel-section inspector-panel">
        <div className="panel-heading">PROPERTIES</div>
        <div className="inspector-empty">
          <div className="empty-crosshair">⌖</div>
          <strong>{selectedIds.length > 1 ? `${selectedIds.length} objects selected` : "Nothing selected"}</strong>
          <p>Select an object in the viewport or scene hierarchy to edit its properties.</p>
        </div>
      </section>
    );
  }

  const commitTransform = (transform: Transform) => updateObject(object.id, { transform });

  return (
    <section className="panel-section inspector-panel">
      <div className="panel-heading">
        <span>PROPERTIES</span>
        <span className="property-type">{object.kind.toUpperCase()}</span>
      </div>
      <div className="property-block">
        <label className="field-label" htmlFor="object-name">OBJECT NAME</label>
        <input
          id="object-name"
          className="text-input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => {
            if (name.trim() && name !== object.name) updateObject(object.id, { name: name.trim() });
            else setName(object.name);
          }}
          onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
        />
        <label className="visibility-toggle">
          <input
            type="checkbox"
            checked={object.visible}
            onChange={(event) => updateObject(object.id, { visible: event.target.checked })}
          />
          <span>Visible in scene</span>
        </label>
      </div>
      <div className="property-block">
        <div className="property-title"><span className="property-symbol">↗</span> TRANSFORM</div>
        <VectorFields label="Position" value={object.transform.position}
          onCommit={(position) => commitTransform({ ...object.transform, position })} />
        <VectorFields label="Rotation" value={object.transform.rotation} rotation
          onCommit={(rotation) => commitTransform({ ...object.transform, rotation })} />
        <VectorFields label="Scale" value={object.transform.scale}
          onCommit={(scale) => commitTransform({ ...object.transform, scale })} />
      </div>
      <div className="property-block">
        <div className="property-title"><span className="property-symbol">◐</span> MATERIAL</div>
        <label className="color-property">
          <span>Base color</span>
          <span className="color-control">
            <span className="color-value">{object.color.toUpperCase()}</span>
            <input aria-label="Object base color" type="color" value={object.color}
              onChange={(event) => updateObject(object.id, { color: event.target.value })} />
          </span>
        </label>
        <label className="material-number">
          <span>Roughness</span>
          <input aria-label="Material roughness" type="number" min="0" max="1" step="0.05"
            value={object.roughness}
            onChange={(event) => updateObject(object.id, {
              roughness: Math.max(0, Math.min(1, Number(event.target.value))),
            })} />
        </label>
        <label className="material-number">
          <span>Metalness</span>
          <input aria-label="Material metalness" type="number" min="0" max="1" step="0.05"
            value={object.metalness}
            onChange={(event) => updateObject(object.id, {
              metalness: Math.max(0, Math.min(1, Number(event.target.value))),
            })} />
        </label>
        {object.kind === "mesh" && (
          <p className="property-note">Mesh geometry is embedded in this project. Texture maps are not supported yet.</p>
        )}
      </div>
    </section>
  );
}
