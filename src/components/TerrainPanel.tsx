import { useState } from "react";
import { createTerrainObject } from "../lib/terrain";
import { useEditorStore } from "../store/editor-store";

export default function TerrainPanel() {
  const addImportedObjects = useEditorStore((state) => state.addImportedObjects);
  const [size, setSize] = useState(40);
  const [segments, setSegments] = useState(32);
  const [height, setHeight] = useState(5);
  const [seed, setSeed] = useState(17);
  const [error, setError] = useState("");

  const create = () => {
    try {
      const terrain = createTerrainObject({ size, segments, height, seed });
      addImportedObjects([terrain]);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate terrain.");
    }
  };

  return (
    <section className="panel-section terrain-panel">
      <div className="panel-heading">
        <span>TERRAIN GENERATOR</span>
        <span className="property-type">STAGE 5</span>
      </div>
      <div className="terrain-content">
        <p className="terrain-description">Create a deterministic heightfield mesh. Use the same seed to reproduce the same terrain.</p>
        <label className="terrain-field">
          <span>World size</span>
          <input type="number" min="4" max="200" step="1" value={size}
            onChange={(event) => setSize(Number(event.target.value))} />
        </label>
        <label className="terrain-field">
          <span>Segments</span>
          <select value={segments} onChange={(event) => setSegments(Number(event.target.value))}>
            <option value={16}>16 × 16</option>
            <option value={32}>32 × 32</option>
            <option value={48}>48 × 48</option>
            <option value={64}>64 × 64</option>
            <option value={96}>96 × 96</option>
            <option value={128}>128 × 128</option>
          </select>
        </label>
        <label className="terrain-field">
          <span>Height</span>
          <input type="number" min="0" max="40" step="0.5" value={height}
            onChange={(event) => setHeight(Number(event.target.value))} />
        </label>
        <label className="terrain-field">
          <span>Seed</span>
          <input type="number" step="1" value={seed}
            onChange={(event) => setSeed(Math.floor(Number(event.target.value)))} />
        </label>
        <button className="terrain-create-button" type="button"
          disabled={!Number.isFinite(size) || !Number.isFinite(segments) || !Number.isFinite(height) || !Number.isFinite(seed)}
          onClick={create}>Generate terrain</button>
        {error && <p className="terrain-error" role="alert">{error}</p>}
        <p className="terrain-note">Generated terrain is a standard editable mesh and can be saved in a .y3d project or exported as GLB.</p>
      </div>
    </section>
  );
}
