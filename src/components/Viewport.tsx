import { useEffect, useMemo, useRef } from "react";
import type { ElementRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, TransformControls } from "@react-three/drei";
import * as THREE from "three";
import { getMeshEdges } from "../lib/mesh";
import { evaluateTrack } from "../lib/animation";
import { useEditorStore } from "../store/editor-store";
import type { SceneObject } from "../types/project";

function SceneMesh({ object, selected }: { object: SceneObject; selected: boolean }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const activeTool = useEditorStore((state) => state.activeTool);
  const editMode = useEditorStore((state) => state.editMode);
  const selectedVertexIndices = useEditorStore((state) => state.selectedVertexIndices);
  const selectedEdgeIndices = useEditorStore((state) => state.selectedEdgeIndices);
  const selectedFaceIndices = useEditorStore((state) => state.selectedFaceIndices);
  const selectObject = useEditorStore((state) => state.selectObject);
  const setEditMode = useEditorStore((state) => state.setEditMode);
  const toggleSelectedVertex = useEditorStore((state) => state.toggleSelectedVertex);
  const toggleSelectedEdge = useEditorStore((state) => state.toggleSelectedEdge);
  const setSelectedFace = useEditorStore((state) => state.setSelectedFace);

  useFrame(() => {
    const state = useEditorStore.getState();
    const currentScene = state.project.scenes.find(
      (candidate) => candidate.id === state.project.activeSceneId,
    );
    const clip = currentScene?.animations.find(
      (animation) => animation.id === state.activeAnimationId,
    );
    const track = clip?.tracks.find((candidate) => candidate.targetObjectId === object.id);
    if (
      !meshRef.current ||
      (state.selectedId === object.id && state.activeTool !== "select")
    ) return;

    const animated = track ? evaluateTrack(track, state.currentFrame) : undefined;
    const transform = animated ?? object.transform;
    meshRef.current.position.set(...transform.position);
    meshRef.current.rotation.set(...transform.rotation);
    meshRef.current.scale.set(...transform.scale);
  });

  const importedGeometry = useMemo(() => {
    if (object.kind !== "mesh" || !object.meshData) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(object.meshData.positions, 3),
    );
    geometry.setIndex(object.meshData.indices);
    if (object.meshData.normals) {
      geometry.setAttribute(
        "normal",
        new THREE.Float32BufferAttribute(object.meshData.normals, 3),
      );
    } else {
      geometry.computeVertexNormals();
    }
    if (object.meshData.uvs) {
      geometry.setAttribute(
        "uv",
        new THREE.Float32BufferAttribute(object.meshData.uvs, 2),
      );
    }
    geometry.computeBoundingSphere();
    return geometry;
  }, [object.kind, object.meshData]);

  const meshEdges = useMemo(
    () => object.kind === "mesh" && object.meshData ? getMeshEdges(object.meshData) : [],
    [object.kind, object.meshData],
  );

  const selectedFaceGeometry = useMemo(() => {
    if (object.kind !== "mesh" || !object.meshData || selectedFaceIndices.length === 0) {
      return null;
    }
    const positions: number[] = [];
    for (const face of selectedFaceIndices) {
      const offset = face * 3;
      if (offset + 2 >= object.meshData.indices.length) continue;
      for (let corner = 0; corner < 3; corner += 1) {
        const vertex = object.meshData.indices[offset + corner];
        positions.push(
          object.meshData.positions[vertex * 3],
          object.meshData.positions[vertex * 3 + 1],
          object.meshData.positions[vertex * 3 + 2],
        );
      }
    }
    if (positions.length === 0) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    return geometry;
  }, [object.kind, object.meshData, selectedFaceIndices]);

  useEffect(() => () => importedGeometry?.dispose(), [importedGeometry]);
  useEffect(() => () => selectedFaceGeometry?.dispose(), [selectedFaceGeometry]);

  const mesh = (
    <mesh
      ref={meshRef}
      geometry={importedGeometry ?? undefined}
      position={object.transform.position}
      rotation={object.transform.rotation}
      scale={object.transform.scale}
      visible={object.visible}
      castShadow
      receiveShadow
      onClick={(event) => {
        event.stopPropagation();
        if (editMode && object.kind === "mesh" && event.faceIndex !== null && event.faceIndex !== undefined) {
          selectObject(object.id);
          setSelectedFace(event.faceIndex, event.nativeEvent.shiftKey);
          return;
        }
        if (editMode && object.kind !== "mesh") setEditMode(false);
        selectObject(object.id, event.nativeEvent.shiftKey);
      }}
    >
      {object.kind === "box" && <boxGeometry args={[1, 1, 1]} />}
      {object.kind === "sphere" && <sphereGeometry args={[0.62, 32, 24]} />}
      {object.kind === "cylinder" && <cylinderGeometry args={[0.55, 0.55, 1.2, 32]} />}
      {object.kind === "cone" && <coneGeometry args={[0.65, 1.3, 32]} />}
      {object.kind === "plane" && <planeGeometry args={[2, 2]} />}
      <meshStandardMaterial
        color={object.color}
        roughness={object.roughness}
        metalness={object.metalness}
        emissive={selected ? "#3c2b17" : "#000000"}
        emissiveIntensity={selected ? 0.65 : 0}
        wireframe={editMode && object.kind === "mesh"}
        side={object.kind === "plane" ? THREE.DoubleSide : THREE.FrontSide}
      />
      {editMode && selected && object.kind === "mesh" && object.meshData?.positions && (
        <>
          {Array.from(
            { length: object.meshData.positions.length / 3 },
            (_, index) => (
              <mesh
                key={index}
                position={[
                  object.meshData!.positions[index * 3],
                  object.meshData!.positions[index * 3 + 1],
                  object.meshData!.positions[index * 3 + 2],
                ]}
                onClick={(event) => {
                  event.stopPropagation();
                  toggleSelectedVertex(index);
                }}
              >
                <sphereGeometry args={[selectedVertexIndices.includes(index) ? 0.055 : 0.035, 8, 8]} />
                <meshBasicMaterial
                  color={selectedVertexIndices.includes(index) ? "#f2b46d" : "#e3e7ed"}
                  depthTest={false}
                />
              </mesh>
            ),
          )}
          {meshEdges.map(([a, b], index) => {
            const midpoint = [
              (object.meshData!.positions[a * 3] + object.meshData!.positions[b * 3]) / 2,
              (object.meshData!.positions[a * 3 + 1] + object.meshData!.positions[b * 3 + 1]) / 2,
              (object.meshData!.positions[a * 3 + 2] + object.meshData!.positions[b * 3 + 2]) / 2,
            ] as [number, number, number];
            const isEdgeSelected = selectedEdgeIndices.includes(index);
            return (
              <mesh
                key={`edge-${index}`}
                position={midpoint}
                onClick={(event) => {
                  event.stopPropagation();
                  toggleSelectedEdge(index);
                }}
              >
                <sphereGeometry args={[isEdgeSelected ? 0.047 : 0.026, 7, 7]} />
                <meshBasicMaterial
                  color={isEdgeSelected ? "#ef9e5b" : "#8799ad"}
                  depthTest={false}
                />
              </mesh>
            );
          })}
          {selectedFaceGeometry && (
            <mesh geometry={selectedFaceGeometry} renderOrder={5}>
              <meshBasicMaterial
                color="#e9a45f"
                transparent
                opacity={0.42}
                side={THREE.DoubleSide}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-1}
              />
            </mesh>
          )}
        </>
      )}
    </mesh>
  );

  if (!selected || activeTool === "select" || editMode) return mesh;

  return (
    <TransformControls
      mode={activeTool}
      onMouseUp={() => {
        if (!meshRef.current) return;
        const current = meshRef.current;
        useEditorStore.getState().updateTransform(object.id, {
          position: [current.position.x, current.position.y, current.position.z],
          rotation: [current.rotation.x, current.rotation.y, current.rotation.z],
          scale: [current.scale.x, current.scale.y, current.scale.z],
        });
      }}
    >
      {mesh}
    </TransformControls>
  );
}

export default function Viewport() {
  const controlsRef = useRef<ElementRef<typeof OrbitControls>>(null);
  const selectedId = useEditorStore((state) => state.selectedId);
  const setGridVisible = useEditorStore((state) => state.setGridVisible);
  const updateSceneCamera = useEditorStore((state) => state.updateSceneCamera);
  const scene = useEditorStore((state) =>
    state.project.scenes.find((candidate) => candidate.id === state.project.activeSceneId),
  );
  const selectObject = useEditorStore((state) => state.selectObject);
  const gridVisible = useEditorStore((state) => state.project.settings.gridVisible);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || !scene) return;
    controls.object.position.set(...scene.camera.position);
    if (controls.object instanceof THREE.PerspectiveCamera) {
      controls.object.fov = scene.camera.fov;
      controls.object.updateProjectionMatrix();
    }
    controls.target.set(...scene.camera.target);
    controls.update();
  }, [scene?.id, scene?.camera.fov]);

  const environment = scene?.environment;

  return (
    <div className="viewport-canvas">
      <Canvas
        shadows
        dpr={[1, 1.7]}
        camera={{
          position: scene?.camera.position ?? [7, 6, 8],
          fov: scene?.camera.fov ?? 42,
          near: 0.1,
          far: 250,
        }}
        gl={{ antialias: true, alpha: false }}
        onPointerMissed={() => selectObject(null)}
        fallback={<div className="canvas-fallback">WebGL is not available in this browser.</div>}
      >
        <color attach="background" args={[environment?.backgroundColor ?? "#11151b"]} />
        {environment?.fogEnabled && (
          <fog attach="fog" args={[environment.fogColor, environment.fogNear, environment.fogFar]} />
        )}
        <ambientLight intensity={environment?.ambientIntensity ?? 0.72} />
        <hemisphereLight args={["#d6e2f0", "#272d36", 0.85]} />
        <directionalLight
          castShadow
          position={[6, 10, 5]}
          intensity={environment?.sunIntensity ?? 2.1}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        {gridVisible && (
          <gridHelper args={[80, 80, "#414957", "#252c35"]} position={[0, -0.012, 0]} />
        )}
        <axesHelper args={[1.8]} />
        {scene?.objects.map((object) => (
          <SceneMesh key={object.id} object={object} selected={object.id === selectedId} />
        ))}
        <OrbitControls ref={controlsRef} makeDefault minDistance={2} maxDistance={65} />
      </Canvas>
      <div className="viewport-label"><span className="live-dot" /> PERSPECTIVE</div>
      <div className="viewport-actions">
        <button
          type="button"
          disabled={!selectedId}
          onClick={() => {
            const controls = controlsRef.current;
            const currentState = useEditorStore.getState();
            const activeScene = currentState.project.scenes.find(
              (candidate) => candidate.id === currentState.project.activeSceneId,
            );
            const selected = activeScene?.objects.find((object) => object.id === currentState.selectedId);
            if (!controls || !selected) return;
            const target = new THREE.Vector3(...selected.transform.position);
            const direction = controls.object.position.clone().sub(controls.target).normalize();
            const scale = Math.max(...selected.transform.scale.map((value) => Math.abs(value)));
            controls.target.copy(target);
            controls.object.position.copy(target).add(direction.multiplyScalar(Math.max(3.5, scale * 4.5)));
            controls.update();
          }}
        >Frame selected</button>
        <button
          type="button"
          onClick={() => {
            const controls = controlsRef.current;
            if (!controls) return;
            controls.target.set(0, 0, 0);
            controls.object.position.set(7, 6, 8);
            controls.update();
          }}
        >Home view</button>
        <button
          type="button"
          onClick={() => {
            const controls = controlsRef.current;
            if (!controls) return;
            const position = controls.object.position.toArray() as [number, number, number];
            const target = controls.target.toArray() as [number, number, number];
            const fov = controls.object instanceof THREE.PerspectiveCamera
              ? controls.object.fov
              : scene?.camera.fov ?? 42;
            updateSceneCamera({ position, target, fov });
          }}
        >Save camera</button>
        <button
          type="button"
          aria-pressed={gridVisible}
          onClick={() => setGridVisible(!gridVisible)}
        >{gridVisible ? "Grid on" : "Grid off"}</button>
      </div>
      <div className="viewport-hint">
        Orbit: drag · Pan: right-drag · Zoom: scroll · Multi-select: Shift + click
      </div>
    </div>
  );
}
