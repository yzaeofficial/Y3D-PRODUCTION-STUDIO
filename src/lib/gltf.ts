import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { AnimationClip, MeshData, PrimitiveKind, SceneObject } from "../types/project";

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `mesh-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readAttribute3(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): number[] {
  const values: number[] = [];
  for (let index = 0; index < attribute.count; index += 1) {
    values.push(attribute.getX(index), attribute.getY(index), attribute.getZ(index));
  }
  return values;
}

function readAttribute2(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): number[] {
  const values: number[] = [];
  for (let index = 0; index < attribute.count; index += 1) {
    values.push(attribute.getX(index), attribute.getY(index));
  }
  return values;
}

function readMeshData(geometry: THREE.BufferGeometry): MeshData | null {
  const position = geometry.getAttribute("position");
  if (!position || position.count < 3) return null;

  const positions = readAttribute3(position);
  const normal = geometry.getAttribute("normal");
  const uv = geometry.getAttribute("uv");
  const index = geometry.getIndex();
  const indices = index
    ? Array.from(index.array as ArrayLike<number>)
    : Array.from({ length: position.count }, (_, value) => value);

  if (indices.length < 3 || indices.length % 3 !== 0) return null;

  return {
    positions,
    indices,
    ...(normal ? { normals: readAttribute3(normal) } : {}),
    ...(uv ? { uvs: readAttribute2(uv) } : {}),
  };
}

export interface GltfImportResult {
  objects: SceneObject[];
  animations: AnimationClip[];
  warnings: string[];
}

function importTransformAnimations(
  root: THREE.Object3D,
  sourceClips: THREE.AnimationClip[],
  importedNodes: Array<{ node: THREE.Mesh; objectId: string }>,
  warnings: Set<string>,
): AnimationClip[] {
  if (sourceClips.length === 0) return [];
  let hasSkinnedMeshes = false;
  root.traverse((node) => {
    if ((node as THREE.SkinnedMesh).isSkinnedMesh) hasSkinnedMeshes = true;
  });
  if (hasSkinnedMeshes) {
    warnings.add("Skinned GLB animation is not imported yet; animated transform tracks on rigid mesh nodes may still be imported.");
  }

  const nodesByName = new Map<string, THREE.Object3D[]>();
  root.traverse((node) => {
    for (const key of [node.name, node.uuid]) {
      if (!key) continue;
      const matches = nodesByName.get(key) ?? [];
      matches.push(node);
      nodesByName.set(key, matches);
    }
  });

  const mixer = new THREE.AnimationMixer(root);
  const imported: AnimationClip[] = [];
  const fps = 24;

  for (const sourceClip of sourceClips) {
    const targetNodes = new Set<THREE.Object3D>();
    for (const track of sourceClip.tracks) {
      if (!/\.(position|quaternion|rotation|scale)$/.test(track.name)) continue;
      let nodeName = "";
      try {
        nodeName = THREE.PropertyBinding.parseTrackName(track.name).nodeName;
      } catch {
        continue;
      }
      const matches = nodesByName.get(nodeName) ?? [];
      if (matches.length > 1) {
        warnings.add("A GLB animation target has a duplicate node name; that target was skipped as ambiguous.");
        continue;
      }
      if (matches[0]) targetNodes.add(matches[0]);
    }

    const targets = importedNodes.filter(({ node }) => {
      let current: THREE.Object3D | null = node;
      while (current) {
        if (targetNodes.has(current)) return true;
        current = current.parent;
      }
      return false;
    });
    if (targets.length === 0) {
      warnings.add(`Animation "${sourceClip.name || "Unnamed"}" was skipped because it did not target supported rigid mesh transforms.`);
      continue;
    }

    const durationFrames = Math.max(1, Math.ceil(sourceClip.duration * fps) + 1);
    if (durationFrames > 100_000) {
      warnings.add(`Animation "${sourceClip.name || "Unnamed"}" was skipped because it exceeds the supported duration.`);
      continue;
    }

    const sampleTimes = new Set<number>([0, sourceClip.duration]);
    for (const track of sourceClip.tracks) {
      if (!/\.(position|quaternion|rotation|scale)$/.test(track.name)) continue;
      for (const time of track.times) sampleTimes.add(time);
    }
    const samples = [...sampleTimes]
      .filter((time) => Number.isFinite(time) && time >= 0 && time <= sourceClip.duration)
      .map((time) => ({ time, frame: Math.min(durationFrames - 1, Math.round(time * fps)) }))
      .sort((left, right) => left.frame - right.frame || left.time - right.time)
      .filter((sample, index, list) => index === 0 || sample.frame !== list[index - 1].frame);

    if (sourceClip.tracks.some((track) => track.getInterpolation() !== THREE.InterpolateLinear)) {
      warnings.add("Some GLB animation interpolation is resampled to linear keyframes in Y3D.");
    }

    mixer.stopAllAction();
    const action = mixer.clipAction(sourceClip);
    action.setLoop(THREE.LoopOnce, 0);
    action.clampWhenFinished = true;
    action.play();

    const tracks = targets.map(({ node, objectId }) => {
      const keyframes = samples.map(({ time, frame }) => {
        mixer.setTime(time);
        root.updateMatrixWorld(true);
        const position = new THREE.Vector3();
        const quaternion = new THREE.Quaternion();
        const scale = new THREE.Vector3();
        node.matrixWorld.decompose(position, quaternion, scale);
        const rotation = new THREE.Euler().setFromQuaternion(quaternion);
        return {
          id: createId(),
          frame,
          transform: {
            position: [position.x, position.y, position.z] as [number, number, number],
            rotation: [rotation.x, rotation.y, rotation.z] as [number, number, number],
            scale: [scale.x, scale.y, scale.z] as [number, number, number],
          },
          interpolation: "linear" as const,
        };
      });
      return { id: createId(), targetObjectId: objectId, keyframes };
    }).filter((track) => track.keyframes.length > 0);

    if (tracks.length > 0) {
      imported.push({
        id: createId(),
        name: sourceClip.name?.trim() || `Imported Animation ${imported.length + 1}`,
        durationFrames,
        fps,
        tracks,
      });
    }
    action.stop();
  }

  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  return imported;
}

export async function importGlbFile(file: File): Promise<GltfImportResult> {
  if (!file.name.toLowerCase().endsWith(".glb")) {
    throw new Error("Import a binary .glb file. External .gltf sidecar files are not supported yet.");
  }

  const buffer = await file.arrayBuffer();

  return new Promise((resolve, reject) => {
    new GLTFLoader().parse(
      buffer,
      "",
      (gltf) => {
        gltf.scene.updateMatrixWorld(true);
        const objects: SceneObject[] = [];
        const importedNodes: Array<{ node: THREE.Mesh; objectId: string }> = [];
        const warnings = new Set<string>();

        gltf.scene.traverse((node) => {
          const mesh = node as THREE.Mesh;
          if (!mesh.isMesh || !mesh.geometry) return;

          const meshData = readMeshData(mesh.geometry);
          if (!meshData) {
            warnings.add("One or more meshes were skipped because they did not contain triangle geometry.");
            return;
          }

          const worldPosition = new THREE.Vector3();
          const worldRotation = new THREE.Quaternion();
          const worldScale = new THREE.Vector3();
          mesh.matrixWorld.decompose(worldPosition, worldRotation, worldScale);

          const sourceMaterial = Array.isArray(mesh.material)
            ? mesh.material[0]
            : mesh.material;
          const material = sourceMaterial as THREE.MeshStandardMaterial | undefined;
          const color = material?.color
            ? `#${material.color.getHexString()}`
            : "#b6b9c0";

          if (material?.map || material?.normalMap || material?.roughnessMap || material?.metalnessMap) {
            warnings.add("Texture maps are not embedded in the editable mesh yet; imported meshes use their base material color.");
          }
          if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
            warnings.add("Skinned character meshes are imported as static geometry; weighted skin deformation is not preserved.");
          }
          if (mesh.material && Array.isArray(mesh.material) && mesh.material.length > 1) {
            warnings.add("Meshes with multiple materials are imported using their first material only.");
          }

          const worldEuler = new THREE.Euler().setFromQuaternion(worldRotation);
          const object: SceneObject = {
            id: createId(),
            name: mesh.name?.trim() || `Imported Mesh ${objects.length + 1}`,
            kind: "mesh",
            transform: {
              position: [worldPosition.x, worldPosition.y, worldPosition.z],
              rotation: [worldEuler.x, worldEuler.y, worldEuler.z],
              scale: [worldScale.x, worldScale.y, worldScale.z],
            },
            color,
            roughness: material?.roughness ?? 0.72,
            metalness: material?.metalness ?? 0.08,
            visible: mesh.visible,
            meshData,
          };
          objects.push(object);
          importedNodes.push({ node: mesh, objectId: object.id });
        });

        if (objects.length === 0) {
          reject(new Error("No supported triangle meshes were found in this GLB file."));
          return;
        }

        const animations = importTransformAnimations(gltf.scene, gltf.animations, importedNodes, warnings);
        resolve({ objects, animations, warnings: [...warnings] });
      },
      (error) => reject(error instanceof Error ? error : new Error("Could not read this GLB file.")),
    );
  });
}

function makePrimitiveGeometry(kind: PrimitiveKind): THREE.BufferGeometry {
  switch (kind) {
    case "box":
      return new THREE.BoxGeometry(1, 1, 1);
    case "sphere":
      return new THREE.SphereGeometry(0.62, 32, 24);
    case "cylinder":
      return new THREE.CylinderGeometry(0.55, 0.55, 1.2, 32);
    case "cone":
      return new THREE.ConeGeometry(0.65, 1.3, 32);
    case "plane":
      return new THREE.PlaneGeometry(2, 2);
  }
}

function makeImportedGeometry(data: MeshData): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(data.positions, 3));
  geometry.setIndex(data.indices);
  if (data.normals) {
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(data.normals, 3));
  } else {
    geometry.computeVertexNormals();
  }
  if (data.uvs) {
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(data.uvs, 2));
  }
  geometry.computeBoundingSphere();
  return geometry;
}

export async function exportSceneToGlb(objects: SceneObject[], animations: AnimationClip[] = []): Promise<ArrayBuffer> {
  const scene = new THREE.Scene();
  const meshById = new Map<string, THREE.Mesh>();

  for (const object of objects) {
    if (!object.visible) continue;
    const geometry =
      object.kind === "mesh" && object.meshData
        ? makeImportedGeometry(object.meshData)
        : makePrimitiveGeometry(object.kind as PrimitiveKind);
    const material = new THREE.MeshStandardMaterial({
      color: object.color,
      roughness: object.roughness,
      metalness: object.metalness,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = object.name;
    mesh.position.set(...object.transform.position);
    mesh.rotation.set(...object.transform.rotation);
    mesh.scale.set(...object.transform.scale);
    scene.add(mesh);
    meshById.set(object.id, mesh);
  }

  const gltfAnimations = animations.map((animation) => {
    const tracks: THREE.KeyframeTrack[] = [];
    for (const track of animation.tracks) {
      const mesh = meshById.get(track.targetObjectId);
      if (!mesh || track.keyframes.length === 0) continue;
      const times = track.keyframes.map((keyframe) => keyframe.frame / animation.fps);
      const positions = track.keyframes.flatMap((keyframe) => keyframe.transform.position);
      const rotations = track.keyframes.flatMap((keyframe) => {
        const quaternion = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(...keyframe.transform.rotation),
        );
        return [quaternion.x, quaternion.y, quaternion.z, quaternion.w];
      });
      const scales = track.keyframes.flatMap((keyframe) => keyframe.transform.scale);
      tracks.push(
        new THREE.VectorKeyframeTrack(`${mesh.uuid}.position`, times, positions),
        new THREE.QuaternionKeyframeTrack(`${mesh.uuid}.quaternion`, times, rotations),
        new THREE.VectorKeyframeTrack(`${mesh.uuid}.scale`, times, scales),
      );
    }
    return new THREE.AnimationClip(
      animation.name,
      animation.durationFrames / animation.fps,
      tracks,
    );
  }).filter((animation) => animation.tracks.length > 0);

  return new Promise((resolve, reject) => {
    new GLTFExporter().parse(
      scene,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          reject(new Error("The GLB exporter returned a text glTF instead of a binary GLB."));
        }
      },
      (error) => reject(error instanceof Error ? error : new Error("Could not export this scene as GLB.")),
      { binary: true, animations: gltfAnimations },
    );
  });
}
