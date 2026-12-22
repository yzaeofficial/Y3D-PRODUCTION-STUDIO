import { useEffect, useMemo, useRef } from "react";
import type { ElementRef } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, TransformControls } from "@react-three/drei";
import * as THREE from "three";
import { useEditorStore } from "../store/editor-store";
import type { SceneObject } from "../types/project";

function SceneMesh({ object, selected }: { object: SceneObject; selected: boolean }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const activeTool = useEditorStore((state) => state.activeTool);
  const selectObject = useEditorStore((state) => state.selectObject);
  const importedGeometry = useMemo(() => {
    if (object.kind !== "mesh" || !object.meshData) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(object.meshData.positions, 3));
    geometry.setIndex(object.meshData.indices);
    if (object.meshData.normals) {
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(object.meshData.normals, 3));
    } else {
      geometry.computeVertexNormals();
    }
    if (object.meshData.uvs) {
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(object.meshData.uvs, 2));
    }
    geometry.computeBoundingSphere();
    return geometry;
  }, [object.kind, object.meshData]);

  useEffect(() => () => importedGeometry?.dispose(), [importedGeometry]);

  const mesh = (
    <mesh
      ref={meshRef}
      geometry={importedGeometry ?? undefined}
      position={object.transform.position}
      rotation={object.transform.rotation}
      scale={object.transform.scale}
      visible={object.visible}
      castShadow receiveShadow
      onClick={(event) => {
        event.stopPropagation();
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
        side={object.kind === "plane" ? THREE.DoubleSide : THREE.FrontSide}
      />
    </mesh>
  );

  if (!selected || activeTool === "select") return mesh;

  return (
    <TransformControls mode={activeTool} onMouseUp={() => {
      if (!meshRef.current) return;
      const current = meshRef.current;
      useEditorStore.getState().updateTransform(object.id, {
        position: [current.position.x, current.position.y, current.position.z],
        rotation: [current.rotation.x, current.rotation.y, current.rotation.z],
        scale: [current.scale.x, current.scale.y, current.scale.z],
      });
    }}>
      {mesh}
    </TransformControls>
  );
}

export default function Viewport() {
  const controlsRef = useRef<ElementRef<typeof OrbitControls>>(null);
  const selectedId = useEditorStore((state) => state.selectedId);
  const setGridVisible = useEditorStore((state) => state.setGridVisible);
  const scene = useEditorStore((state) =>
    state.project.scenes.find((candidate) => candidate.id === state.project.activeSceneId),
  );
  const selectObject = useEditorStore((state) => state.selectObject);
  const gridVisible = useEditorStore((state) => state.project.settings.gridVisible);

  return (
    <div className="viewport-canvas">
      <Canvas
        shadows dpr={[1, 1.7]}
        camera={{ position: [7, 6, 8], fov: 42, near: 0.1, far: 250 }}
        gl={{ antialias: true, alpha: false }}
        onPointerMissed={() => selectObject(null)}
        fallback={<div className="canvas-fallback">WebGL is not available in this browser.</div>}
      >
        <color attach="background" args={["#11151b"]} />
        <ambientLight intensity={0.72} />
        <hemisphereLight args={["#d6e2f0", "#272d36", 0.85]} />
        <directionalLight castShadow position={[6, 10, 5]} intensity={2.1}
          shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
        {gridVisible && <gridHelper args={[80, 80, "#414957", "#252c35"]} position={[0, -0.012, 0]} />}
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
