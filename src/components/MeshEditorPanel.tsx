import { useEffect, useState } from "react";
import { useEditorStore } from "../store/editor-store";
import {
  deleteMeshFaces,
  deleteMeshVertices,
  extrudeMeshFaces,
  getMeshEdges,
  subdivideMesh,
  mergeMeshVertices,
  moveMeshVertices,
  primitiveToMeshData,
  smoothMesh,
  splitMeshEdge,
  insetMeshFace,
  getConnectedMeshFaces,
  moveMeshUVs,
  projectMeshUVs,
} from "../lib/mesh";
import type { PrimitiveKind, SceneObject } from "../types/project";

export default function MeshEditorPanel() {
  const scene = useEditorStore((state) =>
    state.project.scenes.find((candidate) => candidate.id === state.project.activeSceneId),
  );
  const selectedId = useEditorStore((state) => state.selectedId);
  const editMode = useEditorStore((state) => state.editMode);
  const selectedVertexIndices = useEditorStore((state) => state.selectedVertexIndices);
  const selectedEdgeIndices = useEditorStore((state) => state.selectedEdgeIndices);
  const selectedFaceIndices = useEditorStore((state) => state.selectedFaceIndices);
  const convertObjectToMesh = useEditorStore((state) => state.convertObjectToMesh);
  const updateMeshData = useEditorStore((state) => state.updateMeshData);
  const setEditMode = useEditorStore((state) => state.setEditMode);
  const setSelectedFaces = useEditorStore((state) => state.setSelectedFaces);
  const clearMeshSelection = useEditorStore((state) => state.clearMeshSelection);
  const object = scene?.objects.find((candidate) => candidate.id === selectedId);
  const meshEdges = object?.kind === "mesh" && object.meshData ? getMeshEdges(object.meshData) : [];
  const primitiveKind: PrimitiveKind | undefined = object && object.kind !== "mesh" ? object.kind : undefined;
  const [delta, setDelta] = useState<[number, number, number]>([0, 0.25, 0]);
  const [extrusion, setExtrusion] = useState(0.5);
  const [insetFactor, setInsetFactor] = useState(0.25);
  const [uvOffset, setUvOffset] = useState<[number, number]>([0, 0]);
  const [uvProjectionAxis, setUvProjectionAxis] = useState<"x" | "y" | "z">("z");
  const [mergeTolerance, setMergeTolerance] = useState(0.0001);
  const [smoothStrength, setSmoothStrength] = useState(0.35);
  const [smoothIterations, setSmoothIterations] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    if (object?.kind !== "mesh" && editMode) setEditMode(false);
  }, [object?.id, object?.kind, editMode, setEditMode]);

  const runMeshOperation = (operation: (mesh: NonNullable<SceneObject["meshData"]>) => NonNullable<SceneObject["meshData"]>) => {
    if (!object?.meshData) return;
    try {
      updateMeshData(object.id, operation(object.meshData));
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Mesh operation failed.");
    }
  };

  return (
    <section className="panel-section mesh-editor-panel">
      <div className="panel-heading">
        <span>MESH EDITOR</span>
        <span className="property-type">STAGE 2</span>
      </div>
      {!object ? (
        <p className="mesh-editor-empty">Select an object to convert it into editable mesh geometry.</p>
      ) : primitiveKind !== undefined ? (
        <div className="mesh-editor-content">
          <p className="mesh-editor-copy">
            Convert <strong>{object.name}</strong> into editable triangle geometry. This conversion is undoable.
          </p>
          <button
            className="mesh-primary-action"
            type="button"
            onClick={() => {
              try {
                convertObjectToMesh(object.id, primitiveToMeshData(primitiveKind));
                setError("");
              } catch (cause) {
                setError(cause instanceof Error ? cause.message : "Could not convert this object.");
              }
            }}
          >Convert to mesh</button>
        </div>
      ) : object.meshData ? (
        <div className="mesh-editor-content">
          <button
            className={`mesh-primary-action ${editMode ? "active" : ""}`}
            type="button"
            onClick={() => setEditMode(!editMode)}
          >{editMode ? "Exit edit mode" : "Enter edit mode"}</button>
          {editMode && (
            <>
              <div className="mesh-mode-switch">
                <span>VERTICES <strong>{selectedVertexIndices.length}</strong></span>
                <span>EDGES <strong>{selectedEdgeIndices.length}</strong></span>
                <span>FACES <strong>{selectedFaceIndices.length}</strong></span>
                <button type="button" onClick={clearMeshSelection}>Clear</button>
              </div>
              <p className="mesh-editor-copy">Click points to select vertices, edge midpoints to select edges, or triangles to select faces. Shift-click adds or removes selections.</p>
              <div className="mesh-tool-group">
                <div className="mesh-tool-title">MOVE SELECTED VERTICES</div>
                <div className="mesh-delta-fields">
                  {(["X", "Y", "Z"] as const).map((axis, index) => (
                    <label key={axis}>
                      <span>{axis}</span>
                      <input
                        aria-label={`Vertex move ${axis}`}
                        type="number"
                        step="0.1"
                        value={delta[index]}
                        onChange={(event) => setDelta((current) => current.map((part, partIndex) => partIndex === index ? Number(event.target.value) : part) as [number, number, number])}
                      />
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={selectedVertexIndices.length === 0 && selectedEdgeIndices.length === 0}
                  onClick={() => {
                    const edgeVertices = selectedEdgeIndices.flatMap((index) => meshEdges[index] ?? []);
                    const vertices = [...new Set([...selectedVertexIndices, ...edgeVertices])];
                    runMeshOperation((mesh) => moveMeshVertices(mesh, vertices, delta));
                  }}
                >Move vertices</button>
              </div>
              <div className="mesh-tool-group">
                <div className="mesh-tool-title">FACE SELECTION</div>
                <button
                  type="button"
                  disabled={selectedFaceIndices.length === 0}
                  onClick={() => {
                    if (!object.meshData) return;
                    setSelectedFaces(getConnectedMeshFaces(object.meshData, selectedFaceIndices));
                  }}
                >Select linked faces</button>
                <p className="mesh-editor-copy">Selects every triangle joined to the current face selection through shared edges.</p>
              </div>
              <div className="mesh-tool-group">
                <div className="mesh-tool-title">EDGE TOPOLOGY</div>
                <button
                  type="button"
                  disabled={selectedEdgeIndices.length !== 1}
                  onClick={() => {
                    const edge = meshEdges[selectedEdgeIndices[0]];
                    if (edge) runMeshOperation((mesh) => splitMeshEdge(mesh, edge));
                  }}
                >Split selected edge at midpoint</button>
                <p className="mesh-editor-copy">Splits every triangle connected to the edge and shares one midpoint vertex.</p>
              </div>
              <div className="mesh-tool-group">
                <div className="mesh-tool-title">DELETE SELECTED VERTICES</div>
                <button
                  type="button"
                  className="mesh-danger-action"
                  disabled={selectedVertexIndices.length === 0}
                  onClick={() => runMeshOperation((mesh) => deleteMeshVertices(mesh, selectedVertexIndices))}
                >Delete vertices and connected faces</button>
              </div>
              <div className="mesh-tool-group">
                <div className="mesh-tool-title">SUBDIVISION</div>
                <button type="button" onClick={() => runMeshOperation((mesh) => subdivideMesh(mesh))}>
                  Subdivide all triangles
                </button>
              </div>
              <div className="mesh-tool-group">
                <div className="mesh-tool-title">EXTRUDE SELECTED FACES</div>
                <label className="mesh-distance-field">
                  <span>Distance</span>
                  <input
                    aria-label="Extrusion distance"
                    type="number"
                    step="0.1"
                    value={extrusion}
                    onChange={(event) => setExtrusion(Number(event.target.value))}
                  />
                </label>
                <button
                  type="button"
                  disabled={selectedFaceIndices.length === 0 || !Number.isFinite(extrusion) || extrusion === 0}
                  onClick={() => runMeshOperation((mesh) => extrudeMeshFaces(mesh, selectedFaceIndices, extrusion))}
                >Extrude triangles</button>
                <button
                  type="button"
                  className="mesh-danger-action"
                  disabled={selectedFaceIndices.length === 0}
                  onClick={() => runMeshOperation((mesh) => deleteMeshFaces(mesh, selectedFaceIndices))}
                >Delete selected faces</button>
              </div>
              <div className="mesh-tool-group">
                <div className="mesh-tool-title">UV EDITING</div>
                <div className="mesh-delta-fields">
                  {(["U", "V"] as const).map((axis, index) => (
                    <label key={axis}>
                      <span>{axis}</span>
                      <input
                        aria-label={`UV offset ${axis}`}
                        type="number"
                        step="0.1"
                        value={uvOffset[index]}
                        onChange={(event) => setUvOffset((current) =>
                          current.map((part, partIndex) =>
                            partIndex === index ? Number(event.target.value) : part,
                          ) as [number, number],
                        )}
                      />
                    </label>
                  ))}
                </div>
                <label className="mesh-distance-field">
                  <span>Projection axis</span>
                  <select
                    aria-label="UV projection axis"
                    value={uvProjectionAxis}
                    onChange={(event) => setUvProjectionAxis(event.target.value as "x" | "y" | "z")}
                  >
                    <option value="x">X (YZ plane)</option>
                    <option value="y">Y (XZ plane)</option>
                    <option value="z">Z (XY plane)</option>
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => runMeshOperation((mesh) =>
                    projectMeshUVs(mesh, uvProjectionAxis),
                  )}
                >Project whole mesh</button>
                <button
                  type="button"
                  disabled={
                    selectedVertexIndices.length === 0 ||
                    !object.meshData?.uvs ||
                    !uvOffset.every(Number.isFinite)
                  }
                  onClick={() => runMeshOperation((mesh) =>
                    moveMeshUVs(mesh, selectedVertexIndices, uvOffset),
                  )}
                >Move selected UVs</button>
                <p className="mesh-editor-copy">Planar projection affects the whole mesh; it does not unwrap curved surfaces or create seams. Offsets UV coordinates for selected vertices. Values outside 0–1 are allowed for texture tiling.</p>
              </div>
              <div className="mesh-tool-group">
                <div className="mesh-tool-title">INSET TRIANGLE</div>
                <label className="mesh-distance-field">
                  <span>Inset factor</span>
                  <input
                    aria-label="Triangle inset factor"
                    type="number"
                    min="0.01"
                    max="0.49"
                    step="0.01"
                    value={insetFactor}
                    onChange={(event) => setInsetFactor(Number(event.target.value))}
                  />
                </label>
                <button
                  type="button"
                  disabled={selectedFaceIndices.length !== 1 || !Number.isFinite(insetFactor) || insetFactor <= 0 || insetFactor >= 0.5}
                  onClick={() => runMeshOperation((mesh) => insetMeshFace(mesh, selectedFaceIndices[0], insetFactor))}
                >Inset selected triangle</button>
                <p className="mesh-editor-copy">Creates a border and inner triangle. Select one face at a time.</p>
              </div>
              <div className="mesh-tool-group">
                <div className="mesh-tool-title">SMOOTH MESH</div>
                <label className="mesh-distance-field">
                  <span>Strength</span>
                  <input
                    aria-label="Mesh smoothing strength"
                    type="number"
                    min="0.05"
                    max="1"
                    step="0.05"
                    value={smoothStrength}
                    onChange={(event) => setSmoothStrength(Number(event.target.value))}
                  />
                </label>
                <label className="mesh-distance-field">
                  <span>Iterations</span>
                  <input
                    aria-label="Mesh smoothing iterations"
                    type="number"
                    min="1"
                    max="10"
                    step="1"
                    value={smoothIterations}
                    onChange={(event) => setSmoothIterations(Math.floor(Number(event.target.value)))}
                  />
                </label>
                <button
                  type="button"
                  disabled={!Number.isFinite(smoothStrength) || smoothStrength <= 0 || smoothStrength > 1 || !Number.isInteger(smoothIterations) || smoothIterations < 1 || smoothIterations > 10}
                  onClick={() => runMeshOperation((mesh) => smoothMesh(mesh, smoothStrength, smoothIterations))}
                >Smooth all interior vertices</button>
              </div>
              <div className="mesh-tool-group">
                <div className="mesh-tool-title">CLEANUP</div>
                <label className="mesh-distance-field">
                  <span>Merge tolerance</span>
                  <input
                    aria-label="Vertex merge tolerance"
                    type="number"
                    min="0.000001"
                    step="0.0001"
                    value={mergeTolerance}
                    onChange={(event) => setMergeTolerance(Number(event.target.value))}
                  />
                </label>
                <button
                  type="button"
                  disabled={!Number.isFinite(mergeTolerance) || mergeTolerance <= 0}
                  onClick={() => runMeshOperation((mesh) => mergeMeshVertices(mesh, mergeTolerance))}
                >Merge coincident vertices</button>
              </div>
            </>
          )}
          {!editMode && (
            <p className="mesh-editor-copy">
              {object.meshData?.positions.length ? object.meshData.positions.length / 3 : 0} vertices · {object.meshData?.indices.length ? object.meshData.indices.length / 3 : 0} triangle faces
            </p>
          )}
        </div>
      ) : (
        <p className="mesh-editor-empty">Mesh data is missing. Reconvert or reimport this object.</p>
      )}
      {error && <p className="mesh-editor-error" role="alert">{error}</p>}
    </section>
  );
}
