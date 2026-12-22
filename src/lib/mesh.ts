import * as THREE from "three";
import type { MeshData, PrimitiveKind } from "../types/project";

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

function primitiveGeometry(kind: PrimitiveKind): THREE.BufferGeometry {
  switch (kind) {
    case "box": return new THREE.BoxGeometry(1, 1, 1);
    case "sphere": return new THREE.SphereGeometry(0.62, 24, 16);
    case "cylinder": return new THREE.CylinderGeometry(0.55, 0.55, 1.2, 24);
    case "cone": return new THREE.ConeGeometry(0.65, 1.3, 24);
    case "plane": return new THREE.PlaneGeometry(2, 2);
  }
}

export function geometryToMeshData(geometry: THREE.BufferGeometry): MeshData {
  const position = geometry.getAttribute("position");
  if (!position || position.count < 3) {
    throw new Error("This object does not contain editable triangle geometry.");
  }

  const positions = readAttribute3(position);
  const normal = geometry.getAttribute("normal");
  const uv = geometry.getAttribute("uv");
  const index = geometry.getIndex();
  const indices = index
    ? Array.from(index.array as ArrayLike<number>)
    : Array.from({ length: position.count }, (_, value) => value);

  if (indices.length < 3 || indices.length % 3 !== 0) {
    throw new Error("Editable meshes must contain triangle faces.");
  }

  return {
    positions,
    indices,
    ...(normal ? { normals: readAttribute3(normal) } : {}),
    ...(uv ? { uvs: readAttribute2(uv) } : {}),
  };
}

export function primitiveToMeshData(kind: PrimitiveKind): MeshData {
  const geometry = primitiveGeometry(kind);
  try {
    return geometryToMeshData(geometry);
  } finally {
    geometry.dispose();
  }
}

function compactMesh(
  positions: number[],
  indices: number[],
  uvs?: number[],
): MeshData {
  const used = [...new Set(indices)];
  const remap = new Map<number, number>();
  const compactPositions: number[] = [];
  const compactUvs: number[] = [];

  used.forEach((oldIndex, newIndex) => {
    remap.set(oldIndex, newIndex);
    compactPositions.push(
      positions[oldIndex * 3],
      positions[oldIndex * 3 + 1],
      positions[oldIndex * 3 + 2],
    );
    if (uvs) {
      compactUvs.push(uvs[oldIndex * 2], uvs[oldIndex * 2 + 1]);
    }
  });

  return {
    positions: compactPositions,
    indices: indices.map((index) => remap.get(index) ?? 0),
    ...(uvs ? { uvs: compactUvs } : {}),
  };
}

function faceNormal(mesh: MeshData, a: number, b: number, c: number): THREE.Vector3 {
  const pa = new THREE.Vector3(
    mesh.positions[a * 3], mesh.positions[a * 3 + 1], mesh.positions[a * 3 + 2],
  );
  const pb = new THREE.Vector3(
    mesh.positions[b * 3], mesh.positions[b * 3 + 1], mesh.positions[b * 3 + 2],
  );
  const pc = new THREE.Vector3(
    mesh.positions[c * 3], mesh.positions[c * 3 + 1], mesh.positions[c * 3 + 2],
  );
  return pb.sub(pa).cross(pc.sub(pa)).normalize();
}

export function moveMeshVertices(
  mesh: MeshData,
  vertexIndices: number[],
  delta: [number, number, number],
): MeshData {
  const positions = [...mesh.positions];
  const unique = new Set(vertexIndices);
  unique.forEach((index) => {
    if (!Number.isInteger(index) || index < 0 || index >= positions.length / 3) return;
    positions[index * 3] += delta[0];
    positions[index * 3 + 1] += delta[1];
    positions[index * 3 + 2] += delta[2];
  });
  return { positions, indices: [...mesh.indices], ...(mesh.uvs ? { uvs: [...mesh.uvs] } : {}) };
}

export function extrudeMeshFaces(
  mesh: MeshData,
  faceIndices: number[],
  distance: number,
): MeshData {
  if (!Number.isFinite(distance) || distance === 0) {
    throw new Error("Extrusion distance must be a non-zero finite number.");
  }

  const selected = [...new Set(faceIndices)].filter(
    (face) => Number.isInteger(face) && face >= 0 && face < mesh.indices.length / 3,
  );
  if (selected.length === 0) throw new Error("Select at least one triangle face to extrude.");

  const positions = [...mesh.positions];
  const indices = [...mesh.indices];

  for (const face of selected) {
    const offset = face * 3;
    const a = mesh.indices[offset];
    const b = mesh.indices[offset + 1];
    const c = mesh.indices[offset + 2];
    const normal = faceNormal(mesh, a, b, c);
    const newA = positions.length / 3;
    const newB = newA + 1;
    const newC = newA + 2;

    for (const vertex of [a, b, c]) {
      positions.push(
        mesh.positions[vertex * 3] + normal.x * distance,
        mesh.positions[vertex * 3 + 1] + normal.y * distance,
        mesh.positions[vertex * 3 + 2] + normal.z * distance,
      );
    }

    indices.push(newA, newB, newC);
    indices.push(a, b, newB, a, newB, newA);
    indices.push(b, c, newC, b, newC, newB);
    indices.push(c, a, newA, c, newA, newC);
  }

  return { positions, indices };
}

export function deleteMeshFaces(mesh: MeshData, faceIndices: number[]): MeshData {
  const selected = new Set(faceIndices);
  const kept: number[] = [];
  for (let face = 0; face < mesh.indices.length / 3; face += 1) {
    if (selected.has(face)) continue;
    kept.push(
      mesh.indices[face * 3],
      mesh.indices[face * 3 + 1],
      mesh.indices[face * 3 + 2],
    );
  }
  if (kept.length === 0) {
    throw new Error("Deleting these faces would leave an empty mesh.");
  }
  return compactMesh(mesh.positions, kept, mesh.uvs);
}

export function mergeMeshVertices(mesh: MeshData, tolerance = 0.0001): MeshData {
  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    throw new Error("Merge tolerance must be greater than zero.");
  }

  const remap = new Array<number>(mesh.positions.length / 3);
  const buckets = new Map<string, number[]>();
  const nextPositions: number[] = [];
  const nextUvs: number[] = [];
  const nextIndices: number[] = [];

  for (let index = 0; index < mesh.positions.length / 3; index += 1) {
    const point: [number, number, number] = [
      mesh.positions[index * 3],
      mesh.positions[index * 3 + 1],
      mesh.positions[index * 3 + 2],
    ];
    const key = point.map((part) => Math.round(part / tolerance)).join(":");
    const candidates = buckets.get(key) ?? [];
    const match = candidates.find((candidate) => {
      const dx = nextPositions[candidate * 3] - point[0];
      const dy = nextPositions[candidate * 3 + 1] - point[1];
      const dz = nextPositions[candidate * 3 + 2] - point[2];
      return Math.hypot(dx, dy, dz) <= tolerance;
    });

    if (match !== undefined) {
      remap[index] = match;
    } else {
      const newIndex = nextPositions.length / 3;
      remap[index] = newIndex;
      nextPositions.push(...point);
      if (mesh.uvs) {
        nextUvs.push(mesh.uvs[index * 2], mesh.uvs[index * 2 + 1]);
      }
      candidates.push(newIndex);
      buckets.set(key, candidates);
    }
  }

  for (let face = 0; face < mesh.indices.length; face += 3) {
    const a = remap[mesh.indices[face]];
    const b = remap[mesh.indices[face + 1]];
    const c = remap[mesh.indices[face + 2]];
    if (a === b || b === c || c === a) continue;
    nextIndices.push(a, b, c);
  }

  if (nextIndices.length === 0) {
    throw new Error("Merging these vertices would collapse the entire mesh.");
  }

  return compactMesh(nextPositions, nextIndices, mesh.uvs ? nextUvs : undefined);
}
