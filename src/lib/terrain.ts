import type { MeshData, SceneObject } from "../types/project";

export interface TerrainOptions {
  size: number;
  segments: number;
  height: number;
  seed: number;
}

function hash(x: number, z: number, seed: number): number {
  let value = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1442695041);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  value ^= value >>> 16;
  return (value >>> 0) / 4294967295;
}

function smoothNoise(x: number, z: number, seed: number): number {
  const floorX = Math.floor(x);
  const floorZ = Math.floor(z);
  const tx = x - floorX;
  const tz = z - floorZ;
  const sx = tx * tx * (3 - 2 * tx);
  const sz = tz * tz * (3 - 2 * tz);

  const a = hash(floorX, floorZ, seed);
  const b = hash(floorX + 1, floorZ, seed);
  const c = hash(floorX, floorZ + 1, seed);
  const d = hash(floorX + 1, floorZ + 1, seed);
  const top = a + (b - a) * sx;
  const bottom = c + (d - c) * sx;
  return top + (bottom - top) * sz;
}

function terrainHeight(x: number, z: number, options: TerrainOptions): number {
  let value = 0;
  let amplitude = 1;
  let frequency = 1.3;
  let totalAmplitude = 0;

  for (let octave = 0; octave < 5; octave += 1) {
    value += (smoothNoise(x * frequency, z * frequency, options.seed + octave * 97) * 2 - 1) * amplitude;
    totalAmplitude += amplitude;
    amplitude *= 0.48;
    frequency *= 2.05;
  }

  const broad = smoothNoise(x * 0.35, z * 0.35, options.seed + 991) * 0.6;
  return ((value / totalAmplitude) * 0.8 + broad) * options.height;
}

export function createTerrainObject(
  options: TerrainOptions,
  id = globalThis.crypto?.randomUUID?.() ?? `terrain-${Date.now()}`,
): SceneObject {
  const size = Math.max(4, Math.min(200, options.size));
  const segments = Math.max(4, Math.min(128, Math.floor(options.segments)));
  const height = Math.max(0, Math.min(40, options.height));
  const safeOptions = { ...options, size, segments, height };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const half = size / 2;

  for (let z = 0; z <= segments; z += 1) {
    for (let x = 0; x <= segments; x += 1) {
      const u = x / segments;
      const v = z / segments;
      const worldX = u * size - half;
      const worldZ = v * size - half;
      const nx = u * 4;
      const nz = v * 4;
      positions.push(worldX, terrainHeight(nx, nz, safeOptions), worldZ);
      uvs.push(u, v);
    }
  }

  for (let z = 0; z < segments; z += 1) {
    for (let x = 0; x < segments; x += 1) {
      const a = z * (segments + 1) + x;
      const b = a + 1;
      const c = a + segments + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const normals = new Array<number>(positions.length).fill(0);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    const ab = [
      positions[b] - positions[a],
      positions[b + 1] - positions[a + 1],
      positions[b + 2] - positions[a + 2],
    ];
    const ac = [
      positions[c] - positions[a],
      positions[c + 1] - positions[a + 1],
      positions[c + 2] - positions[a + 2],
    ];
    const normal = [
      ab[1] * ac[2] - ab[2] * ac[1],
      ab[2] * ac[0] - ab[0] * ac[2],
      ab[0] * ac[1] - ab[1] * ac[0],
    ];
    for (const vertex of [a, b, c]) {
      normals[vertex] += normal[0];
      normals[vertex + 1] += normal[1];
      normals[vertex + 2] += normal[2];
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= length;
    normals[i + 1] /= length;
    normals[i + 2] /= length;
  }

  const meshData: MeshData = { positions, indices, normals, uvs };
  return {
    id,
    name: "Terrain",
    kind: "mesh",
    transform: {
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
    },
    color: "#657451",
    roughness: 0.94,
    metalness: 0,
    visible: true,
    meshData,
  };
}
