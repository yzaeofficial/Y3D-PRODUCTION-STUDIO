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
  normals?: number[],
): MeshData {
  const used = [...new Set(indices)];
  const remap = new Map<number, number>();
  const compactPositions: number[] = [];
  const compactUvs: number[] = [];
  const compactNormals: number[] = [];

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
    if (normals) {
      compactNormals.push(
        normals[oldIndex * 3],
        normals[oldIndex * 3 + 1],
        normals[oldIndex * 3 + 2],
      );
    }
  });

  return {
    positions: compactPositions,
    indices: indices.map((index) => remap.get(index) ?? 0),
    ...(uvs ? { uvs: compactUvs } : {}),
    ...(normals ? { normals: compactNormals } : {}),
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

export function moveMeshUVs(
  mesh: MeshData,
  vertexIndices: number[],
  delta: [number, number],
): MeshData {
  if (!Number.isFinite(delta[0]) || !Number.isFinite(delta[1])) {
    throw new Error("UV offsets must be finite numbers.");
  }
  if (!mesh.uvs || mesh.uvs.length !== (mesh.positions.length / 3) * 2) {
    throw new Error("This mesh does not have a complete UV map.");
  }

  const selected = [...new Set(vertexIndices)].filter(
    (index) => Number.isInteger(index) && index >= 0 && index < mesh.positions.length / 3,
  );
  if (selected.length === 0) {
    throw new Error("Select at least one valid mesh vertex to move its UV.");
  }

  const uvs = [...mesh.uvs];
  for (const vertex of selected) {
    uvs[vertex * 2] += delta[0];
    uvs[vertex * 2 + 1] += delta[1];
  }

  return {
    positions: [...mesh.positions],
    indices: [...mesh.indices],
    ...(mesh.normals ? { normals: [...mesh.normals] } : {}),
    uvs,
  };
}

export type UVProjectionAxis = "x" | "y" | "z";

export function projectMeshUVs(
  mesh: MeshData,
  projectionAxis: UVProjectionAxis,
): MeshData {
  if (!["x", "y", "z"].includes(projectionAxis)) {
    throw new Error("Choose a valid planar projection axis.");
  }
  if (
    mesh.positions.length < 3 ||
    mesh.positions.length % 3 !== 0 ||
    mesh.positions.some((value) => !Number.isFinite(value))
  ) {
    throw new Error("Mesh positions must contain finite XYZ coordinates.");
  }

  const axes: Record<UVProjectionAxis, [number, number]> = {
    x: [1, 2],
    y: [0, 2],
    z: [0, 1],
  };
  const [uAxis, vAxis] = axes[projectionAxis];
  const vertexCount = mesh.positions.length / 3;
  const min = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const max = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];

  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    const u = mesh.positions[vertex * 3 + uAxis];
    const v = mesh.positions[vertex * 3 + vAxis];
    min[0] = Math.min(min[0], u);
    min[1] = Math.min(min[1], v);
    max[0] = Math.max(max[0], u);
    max[1] = Math.max(max[1], v);
  }

  const rangeU = max[0] - min[0];
  const rangeV = max[1] - min[1];
  const uvs: number[] = [];

  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    const u = mesh.positions[vertex * 3 + uAxis];
    const v = mesh.positions[vertex * 3 + vAxis];
    uvs.push(
      rangeU > 1e-12 ? (u - min[0]) / rangeU : 0.5,
      rangeV > 1e-12 ? (v - min[1]) / rangeV : 0.5,
    );
  }

  return {
    positions: [...mesh.positions],
    indices: [...mesh.indices],
    ...(mesh.normals ? { normals: [...mesh.normals] } : {}),
    uvs,
  };
}

export function extrudeMeshFaces(
  mesh: MeshData,
  faceIndices: number[],
  distance: number,
): MeshData {
  if (!Number.isFinite(distance) || distance === 0) {
    throw new Error("Extrusion distance must be a non-zero finite number.");
  }

  const faceCount = mesh.indices.length / 3;
  const selected = [...new Set(faceIndices)].filter(
    (face) => Number.isInteger(face) && face >= 0 && face < faceCount,
  );
  if (selected.length === 0) throw new Error("Select at least one triangle face to extrude.");

  const selectedSet = new Set(selected);
  const selectedVertices = new Set<number>();
  const vertexNormals = new Map<number, THREE.Vector3>();
  const firstVertexNormals = new Map<number, THREE.Vector3>();
  const edgeIncidents = new Map<
    string,
    { left: number; right: number; totalFaces: number; selectedFaces: number }
  >();

  for (let face = 0; face < faceCount; face += 1) {
    const offset = face * 3;
    const a = mesh.indices[offset];
    const b = mesh.indices[offset + 1];
    const c = mesh.indices[offset + 2];
    const isSelected = selectedSet.has(face);

    for (const [left, right] of [[a, b], [b, c], [c, a]] as MeshEdge[]) {
      const low = Math.min(left, right);
      const high = Math.max(left, right);
      const key = String(low) + ":" + String(high);
      const existing = edgeIncidents.get(key);
      if (existing) {
        existing.totalFaces += 1;
        if (isSelected) {
          if (existing.selectedFaces === 0) {
            existing.left = left;
            existing.right = right;
          }
          existing.selectedFaces += 1;
        }
      } else {
        edgeIncidents.set(key, {
          left,
          right,
          totalFaces: 1,
          selectedFaces: isSelected ? 1 : 0,
        });
      }
    }

    if (!isSelected) continue;

    const normal = faceNormal(mesh, a, b, c);
    if (
      !Number.isFinite(normal.x) ||
      !Number.isFinite(normal.y) ||
      !Number.isFinite(normal.z) ||
      normal.lengthSq() < 1e-12
    ) {
      throw new Error("Selected faces must not contain degenerate triangles.");
    }
    for (const vertex of [a, b, c]) {
      selectedVertices.add(vertex);
      const accumulated = vertexNormals.get(vertex) ?? new THREE.Vector3();
      accumulated.add(normal);
      vertexNormals.set(vertex, accumulated);
      if (!firstVertexNormals.has(vertex)) firstVertexNormals.set(vertex, normal.clone());
    }
  }

  const positions = [...mesh.positions];
  const uvs = mesh.uvs ? [...mesh.uvs] : undefined;
  const topVertexBySource = new Map<number, number>();

  for (const vertex of selectedVertices) {
    const normal = vertexNormals.get(vertex) ?? new THREE.Vector3();
    if (normal.lengthSq() < 1e-12) {
      normal.copy(firstVertexNormals.get(vertex) ?? new THREE.Vector3(0, 0, 1));
    } else {
      normal.normalize();
    }

    const topIndex = positions.length / 3;
    topVertexBySource.set(vertex, topIndex);
    positions.push(
      mesh.positions[vertex * 3] + normal.x * distance,
      mesh.positions[vertex * 3 + 1] + normal.y * distance,
      mesh.positions[vertex * 3 + 2] + normal.z * distance,
    );

    if (uvs && mesh.uvs) {
      uvs.push(mesh.uvs[vertex * 2], mesh.uvs[vertex * 2 + 1]);
    }
  }

  const indices = [...mesh.indices];

  // Add one translated copy of every selected face, reusing the shared top vertices.
  for (const face of selected) {
    const offset = face * 3;
    indices.push(
      topVertexBySource.get(mesh.indices[offset])!,
      topVertexBySource.get(mesh.indices[offset + 1])!,
      topVertexBySource.get(mesh.indices[offset + 2])!,
    );
  }

  // Add side walls only around the selected region boundary, never along selected-selected edges.
  for (const edge of edgeIncidents.values()) {
    if (
      edge.selectedFaces === 0 ||
      (edge.totalFaces > 1 && edge.selectedFaces === edge.totalFaces)
    ) {
      continue;
    }

    const topLeft = topVertexBySource.get(edge.left);
    const topRight = topVertexBySource.get(edge.right);
    if (topLeft === undefined || topRight === undefined) continue;

    indices.push(
      edge.left, edge.right, topRight,
      edge.left, topRight, topLeft,
    );
  }

  return {
    positions,
    indices,
    ...(uvs ? { uvs } : {}),
  };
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
  return compactMesh(mesh.positions, kept, mesh.uvs, mesh.normals);
}

export function mergeMeshVertices(mesh: MeshData, tolerance = 0.0001): MeshData {
  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    throw new Error("Merge tolerance must be greater than zero.");
  }

  const vertexCount = mesh.positions.length / 3;
  if (mesh.uvs && mesh.uvs.length !== vertexCount * 2) {
    throw new Error("Mesh UV data must contain two coordinates per vertex.");
  }
  if (mesh.normals && mesh.normals.length !== vertexCount * 3) {
    throw new Error("Mesh normal data must contain three coordinates per vertex.");
  }

  const remap = new Array<number>(vertexCount);
  const buckets = new Map<string, number[]>();
  const nextPositions: number[] = [];
  const nextUvs: number[] = [];
  const nextNormals: number[] = [];
  const nextIndices: number[] = [];

  const toleranceSquared = tolerance * tolerance;

  for (let index = 0; index < mesh.positions.length / 3; index += 1) {
    const point: [number, number, number] = [
      mesh.positions[index * 3],
      mesh.positions[index * 3 + 1],
      mesh.positions[index * 3 + 2],
    ];
    const cell = point.map((part) => Math.floor(part / tolerance));
    let match: number | undefined;
    let bestDistanceSquared = toleranceSquared;

    // A point within the merge radius can fall in any of the 27 adjacent cells.
    for (let x = -1; x <= 1; x += 1) {
      for (let y = -1; y <= 1; y += 1) {
        for (let z = -1; z <= 1; z += 1) {
          const key = `${cell[0] + x}:${cell[1] + y}:${cell[2] + z}`;
          for (const candidate of buckets.get(key) ?? []) {
            const dx = nextPositions[candidate * 3] - point[0];
            const dy = nextPositions[candidate * 3 + 1] - point[1];
            const dz = nextPositions[candidate * 3 + 2] - point[2];
            const distanceSquared = dx * dx + dy * dy + dz * dz;
            if (distanceSquared > bestDistanceSquared) continue;

            // Coincident points may represent UV seams or hard-normal boundaries.
            if (mesh.uvs) {
              const du = nextUvs[candidate * 2] - mesh.uvs[index * 2];
              const dv = nextUvs[candidate * 2 + 1] - mesh.uvs[index * 2 + 1];
              if (Math.hypot(du, dv) > 1e-6) continue;
            }
            if (mesh.normals) {
              const nx = nextNormals[candidate * 3] - mesh.normals[index * 3];
              const ny = nextNormals[candidate * 3 + 1] - mesh.normals[index * 3 + 1];
              const nz = nextNormals[candidate * 3 + 2] - mesh.normals[index * 3 + 2];
              if (Math.hypot(nx, ny, nz) > 1e-6) continue;
            }

            match = candidate;
            bestDistanceSquared = distanceSquared;
          }
        }
      }
    }

    if (match !== undefined) {
      remap[index] = match;
    } else {
      const newIndex = nextPositions.length / 3;
      remap[index] = newIndex;
      nextPositions.push(...point);
      if (mesh.uvs) {
        nextUvs.push(mesh.uvs[index * 2], mesh.uvs[index * 2 + 1]);
      }
      if (mesh.normals) {
        nextNormals.push(
          mesh.normals[index * 3],
          mesh.normals[index * 3 + 1],
          mesh.normals[index * 3 + 2],
        );
      }
      const key = cell.join(":");
      const candidates = buckets.get(key) ?? [];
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

  return compactMesh(
    nextPositions,
    nextIndices,
    mesh.uvs ? nextUvs : undefined,
    mesh.normals ? nextNormals : undefined,
  );
}

export type MeshEdge = [number, number];

export function getMeshEdges(mesh: MeshData): MeshEdge[] {
  const edges = new Map<string, MeshEdge>();
  for (let face = 0; face < mesh.indices.length; face += 3) {
    const a = mesh.indices[face];
    const b = mesh.indices[face + 1];
    const c = mesh.indices[face + 2];
    for (const [left, right] of [[a, b], [b, c], [c, a]] as MeshEdge[]) {
      const edge: MeshEdge = left < right ? [left, right] : [right, left];
      const key = `${edge[0]}:${edge[1]}`;
      if (!edges.has(key)) edges.set(key, edge);
    }
  }
  return [...edges.values()];
}

export function getConnectedMeshFaces(
  mesh: MeshData,
  startFaceIndices: number[],
): number[] {
  const faceCount = mesh.indices.length / 3;
  const adjacency = Array.from({ length: faceCount }, () => new Set<number>());
  const facesByEdge = new Map<string, number[]>();

  for (let face = 0; face < faceCount; face += 1) {
    const offset = face * 3;
    const a = mesh.indices[offset];
    const b = mesh.indices[offset + 1];
    const c = mesh.indices[offset + 2];

    for (const [left, right] of [[a, b], [b, c], [c, a]] as MeshEdge[]) {
      const low = Math.min(left, right);
      const high = Math.max(left, right);
      const key = String(low) + ":" + String(high);
      const linkedFaces = facesByEdge.get(key) ?? [];
      for (const neighbor of linkedFaces) {
        adjacency[face].add(neighbor);
        adjacency[neighbor].add(face);
      }
      linkedFaces.push(face);
      facesByEdge.set(key, linkedFaces);
    }
  }

  const queue = [...new Set(startFaceIndices)].filter(
    (face) => Number.isInteger(face) && face >= 0 && face < faceCount,
  );
  const visited = new Set(queue);

  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const face = queue[cursor];
    for (const neighbor of adjacency[face]) {
      if (visited.has(neighbor)) continue;
      visited.add(neighbor);
      queue.push(neighbor);
    }
  }

  return [...visited].sort((left, right) => left - right);
}

export function splitMeshEdge(mesh: MeshData, edge: MeshEdge): MeshData {
  const [left, right] = edge;
  const vertexCount = mesh.positions.length / 3;
  if (
    !Number.isInteger(left) ||
    !Number.isInteger(right) ||
    left < 0 ||
    right < 0 ||
    left >= vertexCount ||
    right >= vertexCount ||
    left === right
  ) {
    throw new Error("Select a valid mesh edge to split.");
  }

  const positions = [...mesh.positions];
  const midpointIndex = vertexCount;
  positions.push(
    (mesh.positions[left * 3] + mesh.positions[right * 3]) / 2,
    (mesh.positions[left * 3 + 1] + mesh.positions[right * 3 + 1]) / 2,
    (mesh.positions[left * 3 + 2] + mesh.positions[right * 3 + 2]) / 2,
  );

  const uvs = mesh.uvs ? [...mesh.uvs] : undefined;
  if (uvs && mesh.uvs) {
    uvs.push(
      (mesh.uvs[left * 2] + mesh.uvs[right * 2]) / 2,
      (mesh.uvs[left * 2 + 1] + mesh.uvs[right * 2 + 1]) / 2,
    );
  }

  const indices: number[] = [];
  let splitFaces = 0;
  for (let offset = 0; offset < mesh.indices.length; offset += 3) {
    const a = mesh.indices[offset];
    const b = mesh.indices[offset + 1];
    const c = mesh.indices[offset + 2];

    if ((a === left && b === right) || (a === right && b === left)) {
      indices.push(a, midpointIndex, c, midpointIndex, b, c);
      splitFaces += 1;
    } else if ((b === left && c === right) || (b === right && c === left)) {
      indices.push(b, midpointIndex, a, midpointIndex, c, a);
      splitFaces += 1;
    } else if ((c === left && a === right) || (c === right && a === left)) {
      indices.push(c, midpointIndex, b, midpointIndex, a, b);
      splitFaces += 1;
    } else {
      indices.push(a, b, c);
    }
  }

  if (splitFaces === 0) {
    throw new Error("The selected edge does not exist in this mesh.");
  }

  return {
    positions,
    indices,
    ...(uvs ? { uvs } : {}),
  };
}

export function insetMeshFace(
  mesh: MeshData,
  faceIndex: number,
  insetFactor: number,
): MeshData {
  if (!Number.isFinite(insetFactor) || insetFactor <= 0 || insetFactor >= 0.5) {
    throw new Error("Inset factor must be greater than zero and less than 0.5.");
  }
  if (!Number.isInteger(faceIndex) || faceIndex < 0 || faceIndex >= mesh.indices.length / 3) {
    throw new Error("Select a valid triangle face to inset.");
  }

  const offset = faceIndex * 3;
  const a = mesh.indices[offset];
  const b = mesh.indices[offset + 1];
  const c = mesh.indices[offset + 2];
  const sourceVertices = [a, b, c];
  const center: [number, number, number] = [0, 0, 0];
  const centerUv: [number, number] = [0, 0];

  for (const vertex of sourceVertices) {
    center[0] += mesh.positions[vertex * 3];
    center[1] += mesh.positions[vertex * 3 + 1];
    center[2] += mesh.positions[vertex * 3 + 2];
    if (mesh.uvs) {
      centerUv[0] += mesh.uvs[vertex * 2];
      centerUv[1] += mesh.uvs[vertex * 2 + 1];
    }
  }
  center[0] /= 3;
  center[1] /= 3;
  center[2] /= 3;
  centerUv[0] /= 3;
  centerUv[1] /= 3;

  const positions = [...mesh.positions];
  const innerVertices = sourceVertices.map((vertex) => {
    const index = positions.length / 3;
    for (let axis = 0; axis < 3; axis += 1) {
      const source = mesh.positions[vertex * 3 + axis];
      positions.push(source + (center[axis] - source) * insetFactor);
    }
    return index;
  });

  const uvs = mesh.uvs ? [...mesh.uvs] : undefined;
  if (uvs && mesh.uvs) {
    for (const vertex of sourceVertices) {
      uvs.push(
        mesh.uvs[vertex * 2] + (centerUv[0] - mesh.uvs[vertex * 2]) * insetFactor,
        mesh.uvs[vertex * 2 + 1] + (centerUv[1] - mesh.uvs[vertex * 2 + 1]) * insetFactor,
      );
    }
  }

  const [innerA, innerB, innerC] = innerVertices;
  const indices: number[] = [];
  for (let face = 0; face < mesh.indices.length / 3; face += 1) {
    const faceOffset = face * 3;
    if (face !== faceIndex) {
      indices.push(
        mesh.indices[faceOffset],
        mesh.indices[faceOffset + 1],
        mesh.indices[faceOffset + 2],
      );
      continue;
    }

    indices.push(
      a, b, innerB,
      a, innerB, innerA,
      b, c, innerC,
      b, innerC, innerB,
      c, a, innerA,
      c, innerA, innerC,
      innerA, innerB, innerC,
    );
  }

  return {
    positions,
    indices,
    ...(uvs ? { uvs } : {}),
  };
}

export function deleteMeshVertices(mesh: MeshData, vertexIndices: number[]): MeshData {
  const selected = new Set(
    vertexIndices.filter(
      (index) => Number.isInteger(index) && index >= 0 && index < mesh.positions.length / 3,
    ),
  );
  if (selected.size === 0) throw new Error("Select at least one vertex to delete.");

  const facesToDelete: number[] = [];
  for (let face = 0; face < mesh.indices.length / 3; face += 1) {
    const offset = face * 3;
    if (
      selected.has(mesh.indices[offset]) ||
      selected.has(mesh.indices[offset + 1]) ||
      selected.has(mesh.indices[offset + 2])
    ) {
      facesToDelete.push(face);
    }
  }
  return deleteMeshFaces(mesh, facesToDelete);
}

export function subdivideMesh(mesh: MeshData): MeshData {
  if (mesh.indices.length / 3 > 100_000) {
    throw new Error("This mesh is too large for one-step subdivision.");
  }

  const positions = [...mesh.positions];
  const uvs = mesh.uvs ? [...mesh.uvs] : undefined;
  const midpointCache = new Map<string, number>();

  const midpoint = (left: number, right: number): number => {
    const low = Math.min(left, right);
    const high = Math.max(left, right);
    const key = `${low}:${high}`;
    const cached = midpointCache.get(key);
    if (cached !== undefined) return cached;

    const index = positions.length / 3;
    positions.push(
      (mesh.positions[left * 3] + mesh.positions[right * 3]) / 2,
      (mesh.positions[left * 3 + 1] + mesh.positions[right * 3 + 1]) / 2,
      (mesh.positions[left * 3 + 2] + mesh.positions[right * 3 + 2]) / 2,
    );
    if (uvs && mesh.uvs) {
      uvs.push(
        (mesh.uvs[left * 2] + mesh.uvs[right * 2]) / 2,
        (mesh.uvs[left * 2 + 1] + mesh.uvs[right * 2 + 1]) / 2,
      );
    }
    midpointCache.set(key, index);
    return index;
  };

  const indices: number[] = [];
  for (let face = 0; face < mesh.indices.length; face += 3) {
    const a = mesh.indices[face];
    const b = mesh.indices[face + 1];
    const c = mesh.indices[face + 2];
    const ab = midpoint(a, b);
    const bc = midpoint(b, c);
    const ca = midpoint(c, a);
    indices.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }

  return {
    positions,
    indices,
    ...(uvs ? { uvs } : {}),
  };
}

export function smoothMesh(
  mesh: MeshData,
  strength = 0.35,
  iterations = 1,
): MeshData {
  if (!Number.isFinite(strength) || strength <= 0 || strength > 1) {
    throw new Error("Smoothing strength must be greater than zero and no more than one.");
  }
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > 10) {
    throw new Error("Smoothing iterations must be between 1 and 10.");
  }
  if (mesh.indices.length / 3 > 100_000) {
    throw new Error("This mesh is too large for smoothing.");
  }

  const vertexCount = mesh.positions.length / 3;
  const neighbors = Array.from({ length: vertexCount }, () => new Set<number>());
  const edgeUseCounts = new Map<string, { a: number; b: number; count: number }>();
  const addEdge = (left: number, right: number) => {
    const a = Math.min(left, right);
    const b = Math.max(left, right);
    const key = `${a}:${b}`;
    const existing = edgeUseCounts.get(key);
    if (existing) existing.count += 1;
    else edgeUseCounts.set(key, { a, b, count: 1 });
  };

  for (let face = 0; face < mesh.indices.length; face += 3) {
    const a = mesh.indices[face];
    const b = mesh.indices[face + 1];
    const c = mesh.indices[face + 2];
    neighbors[a].add(b);
    neighbors[a].add(c);
    neighbors[b].add(a);
    neighbors[b].add(c);
    neighbors[c].add(a);
    neighbors[c].add(b);
    addEdge(a, b);
    addEdge(b, c);
    addEdge(c, a);
  }

  // Protect open boundaries and non-manifold edges from Laplacian shrinkage.
  const fixedVertices = new Set<number>();
  for (const edge of edgeUseCounts.values()) {
    if (edge.count !== 2) {
      fixedVertices.add(edge.a);
      fixedVertices.add(edge.b);
    }
  }

  let positions = [...mesh.positions];
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const next = [...positions];
    for (let vertex = 0; vertex < vertexCount; vertex += 1) {
      const connected = [...neighbors[vertex]];
      // Preserve boundary, non-manifold, and isolated vertices; smooth only interior vertices.
      if (fixedVertices.has(vertex) || connected.length < 3) continue;
      const average: [number, number, number] = [0, 0, 0];
      for (const neighbor of connected) {
        average[0] += positions[neighbor * 3];
        average[1] += positions[neighbor * 3 + 1];
        average[2] += positions[neighbor * 3 + 2];
      }
      average[0] /= connected.length;
      average[1] /= connected.length;
      average[2] /= connected.length;
      for (let axis = 0; axis < 3; axis += 1) {
        const offset = vertex * 3 + axis;
        next[offset] = positions[offset] + (average[axis] - positions[offset]) * strength;
      }
    }
    positions = next;
  }

  return {
    positions,
    indices: [...mesh.indices],
    ...(mesh.uvs ? { uvs: [...mesh.uvs] } : {}),
  };
}
