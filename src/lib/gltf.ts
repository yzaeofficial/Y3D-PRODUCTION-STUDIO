import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { MeshData, PrimitiveKind, SceneObject } from "../types/project";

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
    ? Array.from(index.array as ArrayLike<number>, Number)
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
  warnings: string[];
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
          if (mesh.isSkinnedMesh || gltf.animations.length > 0) {
            warnings.add("Rigging and animation data from this GLB are not imported in this milestone.");
          }
          if (mesh.material && Array.isArray(mesh.material) && mesh.material.length > 1) {
            warnings.add("Meshes with multiple materials are imported using their first material only.");
          }

          objects.push({
            id: createId(),
            name: mesh.name?.trim() || `Imported Mesh ${objects.length + 1}`,
            kind: "mesh",
            transform: {
              position: [worldPosition.x, worldPosition.y, worldPosition.z],
              rotation: [0, 0, 0],
              scale: [worldScale.x, worldScale.y, worldScale.z],
            },
            color,
            roughness: material?.roughness ?? 0.72,
            metalness: material?.metalness ?? 0.08,
            visible: mesh.visible,
            meshData,
          });
          objects[objects.length - 1].transform.rotation = [
            new THREE.Euler().setFromQuaternion(worldRotation).x,
            new THREE.Euler().setFromQuaternion(worldRotation).y,
            new THREE.Euler().setFromQuaternion(worldRotation).z,
          ];
        });

        if (objects.length === 0) {
          reject(new Error("No supported triangle meshes were found in this GLB file."));
          return;
        }

        resolve({ objects, warnings: [...warnings] });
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

export async function exportSceneToGlb(objects: SceneObject[]): Promise<ArrayBuffer> {
  const scene = new THREE.Scene();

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
  }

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
      { binary: true },
    );
  });
}
