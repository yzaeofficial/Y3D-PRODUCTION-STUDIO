import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { exportSceneToGlb, importGlbFile } from "./gltf";
import { createAnimationClip, upsertKeyframe } from "./animation";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";


class TestFileReader {
  result: ArrayBuffer | string | null = null;
  onloadend: (() => void) | null = null;
  onload: ((event: ProgressEvent<FileReader>) => void) | null = null;
  onerror: ((event: ProgressEvent<FileReader>) => void) | null = null;

  readAsArrayBuffer(blob: Blob): void {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      const event = { target: this } as unknown as ProgressEvent<FileReader>;
      this.onload?.(event);
      this.onloadend?.();
    }).catch(() => {
      const event = { target: this } as unknown as ProgressEvent<FileReader>;
      this.onerror?.(event);
      this.onloadend?.();
    });
  }
}

function createTriangleGlb(withAnimation = false): File {
  const bufferViews = [
    { buffer: 0, byteOffset: 0, byteLength: 36, target: 34962 },
    { buffer: 0, byteOffset: 36, byteLength: 6, target: 34963 },
    ...(withAnimation ? [
      { buffer: 0, byteOffset: 44, byteLength: 8 },
      { buffer: 0, byteOffset: 52, byteLength: 24 },
    ] : []),
  ];
  const accessors = [
    {
      bufferView: 0,
      componentType: 5126,
      count: 3,
      type: "VEC3",
      min: [0, 0, 0],
      max: [1, 1, 0],
    },
    {
      bufferView: 1,
      componentType: 5123,
      count: 3,
      type: "SCALAR",
    },
    ...(withAnimation ? [
      {
        bufferView: 2,
        componentType: 5126,
        count: 2,
        type: "SCALAR",
        min: [0],
        max: [1],
      },
      {
        bufferView: 3,
        componentType: 5126,
        count: 2,
        type: "VEC3",
      },
    ] : []),
  ];
  const json = {
    asset: { version: "2.0", generator: "Y3D test fixture" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: "Test_Triangle" }],
    meshes: [{
      primitives: [{
        attributes: { POSITION: 0 },
        indices: 1,
        material: 0,
      }],
    }],
    materials: [{
      pbrMetallicRoughness: {
        baseColorFactor: [0.8, 0.25, 0.1, 1],
        roughnessFactor: 0.4,
        metallicFactor: 0.2,
      },
    }],
    buffers: [{ byteLength: withAnimation ? 76 : 42 }],
    bufferViews,
    accessors,
    ...(withAnimation ? {
      animations: [{
        name: "Imported Move",
        samplers: [{ input: 2, output: 3, interpolation: "LINEAR" }],
        channels: [{ sampler: 0, target: { node: 0, path: "translation" } }],
      }],
    } : {}),
  };

  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonLength = Math.ceil(jsonBytes.length / 4) * 4;
  const binaryLength = withAnimation ? 76 : 44;
  const totalLength = 12 + 8 + jsonLength + 8 + binaryLength;
  const output = new ArrayBuffer(totalLength);
  const view = new DataView(output);
  const bytes = new Uint8Array(output);

  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLength, true);
  view.setUint32(12, jsonLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  bytes.set(jsonBytes, 20);
  bytes.fill(0x20, 20 + jsonBytes.length, 20 + jsonLength);
  view.setUint32(20 + jsonLength, binaryLength, true);
  view.setUint32(24 + jsonLength, 0x004e4942, true);

  const binaryOffset = 28 + jsonLength;
  const positions = new Float32Array(output, binaryOffset, 9);
  positions.set([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const indices = new Uint16Array(output, binaryOffset + 36, 4);
  indices.set([0, 1, 2]);
  if (withAnimation) {
    new Float32Array(output, binaryOffset + 44, 2).set([0, 1]);
    new Float32Array(output, binaryOffset + 52, 6).set([0, 0, 0, 2, 0, 0]);
  }

  return new File([output], withAnimation ? "animated-triangle.glb" : "triangle.glb", {
    type: "model/gltf-binary",
  });
}

describe("GLB interchange", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  it("imports a binary GLB and exports the supported scene back to GLB", async () => {
    vi.stubGlobal("FileReader", TestFileReader);
    const imported = await importGlbFile(createTriangleGlb());

    expect(imported.objects).toHaveLength(1);
    expect(imported.objects[0].name).toBe("Test_Triangle");
    expect(imported.objects[0].kind).toBe("mesh");
    expect(imported.objects[0].meshData?.positions).toHaveLength(9);
    expect(imported.objects[0].meshData?.indices).toEqual([0, 1, 2]);
    expect(imported.objects[0].color).toBe("#e78959");
    expect(imported.objects[0].roughness).toBe(0.4);
    expect(imported.objects[0].metalness).toBe(0.2);

    const exported = await exportSceneToGlb(imported.objects);
    expect(exported.byteLength).toBeGreaterThan(32);

    const reimported = await importGlbFile(
      new File([exported], "round-trip.glb", { type: "model/gltf-binary" }),
    );

    expect(reimported.objects).toHaveLength(1);
    expect(reimported.objects[0].meshData?.positions).toHaveLength(9);
    expect(reimported.objects[0].meshData?.indices).toEqual([0, 1, 2]);
    expect(reimported.objects[0].color).toBe("#e78959");
  });

  it("imports supported rigid transform animation into editable keyframes", async () => {
    vi.stubGlobal("FileReader", TestFileReader);
    const imported = await importGlbFile(createTriangleGlb(true));

    expect(imported.objects).toHaveLength(1);
    expect(imported.animations).toHaveLength(1);
    expect(imported.animations[0].name).toBe("Imported Move");
    expect(imported.animations[0].fps).toBe(24);
    expect(imported.animations[0].durationFrames).toBe(25);
    expect(imported.animations[0].tracks).toHaveLength(1);
    expect(imported.animations[0].tracks[0].targetObjectId).toBe(imported.objects[0].id);
    expect(imported.animations[0].tracks[0].keyframes.map((key) => key.frame)).toEqual([0, 24]);
    expect(imported.animations[0].tracks[0].keyframes[1].transform.position[0]).toBeCloseTo(2);
  });

  it("exports animated transform tracks into GLB animation data", async () => {
    vi.stubGlobal("FileReader", TestFileReader);
    const imported = await importGlbFile(createTriangleGlb());
    const object = imported.objects[0];
    let clip = createAnimationClip("Move", 48, 24);
    clip = upsertKeyframe(clip, object.id, 0, object.transform);
    clip = upsertKeyframe(clip, object.id, 24, {
      ...object.transform,
      position: [2, 1, 0],
    });

    const exported = await exportSceneToGlb(imported.objects, [clip]);
    const loaded = await new Promise<{ animations: THREE.AnimationClip[] }>((resolve, reject) => {
      new GLTFLoader().parse(exported, "", resolve, reject);
    });

    expect(loaded.animations).toHaveLength(1);
    expect(loaded.animations[0].name).toBe("Move");
    expect(loaded.animations[0].tracks.length).toBeGreaterThanOrEqual(3);
  });

  it("rejects external-resource glTF until sidecar import is implemented", async () => {
    const file = new File(["{}"], "external.gltf", { type: "model/gltf+json" });
    await expect(importGlbFile(file)).rejects.toThrow(".glb");
  });
});
