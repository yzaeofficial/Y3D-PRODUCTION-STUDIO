import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  deleteMeshFaces,
  extrudeMeshFaces,
  deleteMeshVertices,
  getMeshEdges,
  subdivideMesh,
  geometryToMeshData,
  mergeMeshVertices,
  moveMeshVertices,
  primitiveToMeshData,
  smoothMesh,
  splitMeshEdge,
  insetMeshFace,
  getConnectedMeshFaces,
  moveMeshUVs,
  projectMeshUVs,
} from "./mesh";

const triangle = {
  positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
  indices: [0, 1, 2],
  uvs: [0, 0, 1, 0, 0, 1],
};

describe("mesh editing operations", () => {
  it("converts Three.js primitive geometry to editable indexed mesh data", () => {
    const mesh = primitiveToMeshData("box");
    expect(mesh.positions.length).toBeGreaterThan(0);
    expect(mesh.indices.length).toBeGreaterThan(0);
    expect(mesh.indices.length % 3).toBe(0);
    expect(mesh.normals).toHaveLength(mesh.positions.length);
  });

  it("serializes non-indexed buffer geometry", () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(
      triangle.positions, 3,
    ));
    const mesh = geometryToMeshData(geometry);
    expect(mesh.indices).toEqual([0, 1, 2]);
    geometry.dispose();
  });

  it("moves only selected vertices and invalidates normals for recomputation", () => {
    const moved = moveMeshVertices(triangle, [1], [0, 0, 2]);
    expect(moved.positions).toEqual([0, 0, 0, 1, 0, 2, 0, 1, 0]);
    expect(moved.normals).toBeUndefined();
  });

  it("projects a mesh onto the selected plane and normalizes UVs", () => {
    const mesh = {
      positions: [0, 0, 0, 2, 0, 0, 0, 3, 1],
      indices: [0, 1, 2],
      normals: [0, 0, 1, 0, 0, 1, 0, 0, 1],
    };

    const projected = projectMeshUVs(mesh, "z");
    expect(projected.uvs).toEqual([0, 0, 1, 0, 0, 1]);
    expect(projected.positions).toEqual(mesh.positions);
    expect(projected.indices).toEqual(mesh.indices);
    expect(projected.normals).toEqual(mesh.normals);

    const sideProjection = projectMeshUVs(mesh, "x");
    expect(sideProjection.uvs).toEqual([0, 0, 0, 0, 1, 1]);
  });

  it("centers UV coordinates on degenerate projection axes and validates input", () => {
    const line = {
      positions: [0, 0, 0, 1, 0, 0, 2, 0, 0],
      indices: [0, 1, 2],
    };
    expect(projectMeshUVs(line, "x").uvs).toEqual([0.5, 0.5, 0.5, 0.5, 0.5, 0.5]);
    expect(() => projectMeshUVs(line, "invalid" as "z")).toThrow("valid planar projection");
    expect(() => projectMeshUVs({ positions: [0, Number.NaN, 0], indices: [] }, "z")).toThrow("finite XYZ");
  });

  it("moves UVs only for selected vertices and preserves geometry and normals", () => {
    const mesh = {
      ...triangle,
      normals: [0, 0, 1, 0, 0, 1, 0, 0, 1],
    };
    const moved = moveMeshUVs(mesh, [1], [0.25, -0.5]);

    expect(moved.uvs).toEqual([0, 0, 1.25, -0.5, 0, 1]);
    expect(moved.positions).toEqual(mesh.positions);
    expect(moved.indices).toEqual(mesh.indices);
    expect(moved.normals).toEqual(mesh.normals);
  });

  it("rejects missing UV maps, invalid offsets, and empty vertex selections", () => {
    expect(() => moveMeshUVs({ positions: triangle.positions, indices: triangle.indices }, [0], [1, 0])).toThrow("complete UV map");
    expect(() => moveMeshUVs(triangle, [0], [Number.NaN, 0])).toThrow("finite numbers");
    expect(() => moveMeshUVs(triangle, [], [1, 0])).toThrow("valid mesh vertex");
  });

  it("extrudes a selected triangle into a prism section", () => {
    const extruded = extrudeMeshFaces(triangle, [0], 1);
    expect(extruded.positions).toHaveLength(18);
    expect(extruded.indices).toHaveLength(24);
    expect(() => extrudeMeshFaces(triangle, [0], 0)).toThrow("non-zero");
  });

  it("extrudes adjacent selected triangles as one region without an internal wall", () => {
    const square = {
      positions: [
        0, 0, 0,
        1, 0, 0,
        0, 1, 0,
        1, 1, 0,
      ],
      indices: [0, 1, 2, 1, 3, 2],
      uvs: [0, 0, 1, 0, 0, 1, 1, 1],
    };

    const extruded = extrudeMeshFaces(square, [0, 1], 1);
    expect(extruded.positions).toHaveLength(24);
    expect(extruded.indices).toHaveLength(36);
    expect(extruded.uvs).toHaveLength(16);
    expect(extruded.indices.slice(0, 6)).toEqual(square.indices);
    expect(extruded.indices.slice(6, 12)).toEqual([4, 5, 6, 5, 7, 6]);
    expect(extruded.positions.filter((_, index) => index % 3 === 2).slice(4)).toEqual([
      1, 1, 1, 1,
    ]);
  });

  it("orients an extrusion boundary wall from the selected face when its neighbor is unselected", () => {
    const square = {
      positions: [
        0, 0, 0,
        1, 0, 0,
        0, 1, 0,
        1, 1, 0,
      ],
      indices: [0, 1, 2, 1, 3, 2],
    };

    const extruded = extrudeMeshFaces(square, [1], 1);
    expect(extruded.positions).toHaveLength(21);
    expect(extruded.indices.slice(9, 15)).toEqual([2, 1, 4, 2, 4, 6]);
  });

  it("rejects degenerate selected faces during extrusion", () => {
    const degenerate = {
      positions: [0, 0, 0, 1, 0, 0, 2, 0, 0],
      indices: [0, 1, 2],
    };
    expect(() => extrudeMeshFaces(degenerate, [0], 1)).toThrow("degenerate triangles");
  });

  it("deletes selected faces and compacts unreferenced vertices", () => {
    const mesh = {
      positions: [...triangle.positions, 1, 1, 0],
      indices: [0, 1, 2, 1, 3, 2],
    };
    const deleted = deleteMeshFaces(mesh, [0]);
    expect(deleted.indices).toEqual([0, 1, 2]);
    expect(deleted.positions).toHaveLength(9);
    expect(() => deleteMeshFaces(triangle, [0])).toThrow("empty mesh");
  });

  it("deletes faces connected to selected vertices", () => {
    const mesh = {
      positions: [...triangle.positions, 1, 1, 0],
      indices: [0, 1, 2, 1, 3, 2],
    };
    const deleted = deleteMeshVertices(mesh, [0]);
    expect(deleted.indices).toEqual([0, 1, 2]);
    expect(() => deleteMeshVertices(triangle, [0])).toThrow("empty mesh");
  });

  it("returns unique triangle edges", () => {
    const mesh = {
      positions: [...triangle.positions, 1, 1, 0],
      indices: [0, 1, 2, 1, 3, 2],
    };
    expect(getMeshEdges(mesh)).toEqual([[0, 1], [1, 2], [0, 2], [1, 3], [2, 3]]);
  });

  it("selects all faces connected through shared edges", () => {
    const mesh = {
      positions: [
        0, 0, 0,
        1, 0, 0,
        0, 1, 0,
        1, 1, 0,
        2, 0, 0,
        2, 1, 0,
      ],
      indices: [
        0, 1, 2,
        1, 3, 2,
        1, 4, 3,
        4, 5, 3,
      ],
    };

    expect(getConnectedMeshFaces(mesh, [0])).toEqual([0, 1, 2, 3]);
    expect(getConnectedMeshFaces(mesh, [2])).toEqual([0, 1, 2, 3]);
  });

  it("keeps disconnected face islands separate and accepts multiple starting faces", () => {
    const mesh = {
      positions: [
        0, 0, 0,
        1, 0, 0,
        0, 1, 0,
        3, 0, 0,
        4, 0, 0,
        3, 1, 0,
        4, 1, 0,
      ],
      indices: [
        0, 1, 2,
        3, 4, 5,
        4, 6, 5,
      ],
    };

    expect(getConnectedMeshFaces(mesh, [0])).toEqual([0]);
    expect(getConnectedMeshFaces(mesh, [2])).toEqual([1, 2]);
    expect(getConnectedMeshFaces(mesh, [0, 1])).toEqual([0, 1, 2]);
    expect(getConnectedMeshFaces(mesh, [-1, 99])).toEqual([]);
    expect(getConnectedMeshFaces(mesh, [])).toEqual([]);
  });

  it("insets one triangle into a border and inner face with interpolated UVs", () => {
    const inset = insetMeshFace(triangle, 0, 0.25);
    expect(inset.positions).toHaveLength(18);
    expect(inset.indices).toHaveLength(21);
    expect(inset.uvs).toHaveLength(12);
    expect(inset.positions.slice(9, 12)[0]).toBeCloseTo(1 / 12);
    expect(inset.positions.slice(9, 12)[1]).toBeCloseTo(1 / 12);
    expect(inset.uvs?.slice(6, 8)[0]).toBeCloseTo(1 / 12);
    expect(inset.uvs?.slice(6, 8)[1]).toBeCloseTo(1 / 12);

    for (let offset = 0; offset < inset.indices.length; offset += 3) {
      const [a, b, c] = inset.indices.slice(offset, offset + 3);
      const ab = [
        inset.positions[b * 3] - inset.positions[a * 3],
        inset.positions[b * 3 + 1] - inset.positions[a * 3 + 1],
      ];
      const ac = [
        inset.positions[c * 3] - inset.positions[a * 3],
        inset.positions[c * 3 + 1] - inset.positions[a * 3 + 1],
      ];
      expect(ab[0] * ac[1] - ab[1] * ac[0]).toBeGreaterThan(0);
    }
  });

  it("rejects unsafe inset amounts and invalid face indices", () => {
    expect(() => insetMeshFace(triangle, 0, 0)).toThrow("Inset factor");
    expect(() => insetMeshFace(triangle, 0, 0.5)).toThrow("Inset factor");
    expect(() => insetMeshFace(triangle, 1, 0.25)).toThrow("valid triangle face");
  });

  it("splits an edge shared by adjacent triangles with one interpolated midpoint", () => {
    const mesh = {
      positions: [
        0, 0, 0,
        1, 0, 0,
        0, 1, 0,
        1, 1, 0,
      ],
      indices: [0, 1, 2, 1, 3, 2],
      uvs: [0, 0, 1, 0, 0, 1, 1, 1],
    };

    const split = splitMeshEdge(mesh, [1, 2]);
    expect(split.positions).toHaveLength(15);
    expect(split.positions.slice(12, 15)).toEqual([0.5, 0.5, 0]);
    expect(split.indices).toHaveLength(12);
    expect(split.indices.filter((index) => index === 4)).toHaveLength(4);
    expect(split.uvs).toHaveLength(10);
    expect(split.uvs?.slice(8, 10)).toEqual([0.5, 0.5]);

    for (let offset = 0; offset < split.indices.length; offset += 3) {
      const [a, b, c] = split.indices.slice(offset, offset + 3);
      const ab = [
        split.positions[b * 3] - split.positions[a * 3],
        split.positions[b * 3 + 1] - split.positions[a * 3 + 1],
      ];
      const ac = [
        split.positions[c * 3] - split.positions[a * 3],
        split.positions[c * 3 + 1] - split.positions[a * 3 + 1],
      ];
      expect(ab[0] * ac[1] - ab[1] * ac[0]).toBeGreaterThan(0);
    }
  });

  it("rejects invalid and non-existent edges", () => {
    expect(() => splitMeshEdge(triangle, [0, 0])).toThrow("valid mesh edge");
    expect(() => splitMeshEdge(triangle, [0, 9])).toThrow("valid mesh edge");
    expect(() => splitMeshEdge(triangle, [0, 2])).not.toThrow();
    const meshWithUnusedVertex = {
      positions: [...triangle.positions, 1, 1, 0],
      indices: [...triangle.indices],
    };
    expect(() => splitMeshEdge(meshWithUnusedVertex, [1, 3])).toThrow("does not exist");
  });

  it("subdivides each triangle into four and shares edge midpoint vertices", () => {
    const subdivided = subdivideMesh(triangle);
    expect(subdivided.indices).toHaveLength(12);
    expect(subdivided.positions).toHaveLength(18);
    expect(subdivided.uvs).toHaveLength(12);

    const twoFaces = {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0],
      indices: [0, 1, 2, 1, 3, 2],
    };
    const twice = subdivideMesh(twoFaces);
    expect(twice.positions.length / 3).toBe(9);
  });

  it("smooths interior vertices while preserving boundary vertices and topology", () => {
    const tetrahedron = {
      positions: [1, 1, 1, -1, -1, 1, -1, 1, -1, 1, -1, -1],
      indices: [0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 3, 2],
    };
    const smoothed = smoothMesh(tetrahedron, 0.5, 1);
    expect(smoothed.positions[0]).toBeCloseTo(1 / 3);
    expect(smoothed.positions[1]).toBeCloseTo(1 / 3);
    expect(smoothed.positions[2]).toBeCloseTo(1 / 3);
    expect(smoothed.indices).toEqual(tetrahedron.indices);
    expect(smoothMesh(triangle).positions).toEqual(triangle.positions);
  });

  it("keeps all open-boundary vertices fixed while smoothing interior vertices", () => {
    const openFan = {
      positions: [
        0, 0, 1,
        -1, -1, 0,
        1, -1, 0,
        1, 1, 0,
        -1, 1, 0,
      ],
      indices: [
        0, 1, 2,
        0, 2, 3,
        0, 3, 4,
        0, 4, 1,
      ],
    };

    const smoothed = smoothMesh(openFan, 1, 1);
    expect(smoothed.positions.slice(0, 3)).toEqual([0, 0, 0]);
    expect(smoothed.positions.slice(3)).toEqual(openFan.positions.slice(3));
    expect(smoothed.indices).toEqual(openFan.indices);
  });

  it("rejects unsafe smoothing parameters", () => {
    expect(() => smoothMesh(triangle, 0)).toThrow("strength");
    expect(() => smoothMesh(triangle, 1.2)).toThrow("strength");
    expect(() => smoothMesh(triangle, 0.5, 11)).toThrow("iterations");
  });

  it("merges vertices that fall on opposite sides of a tolerance-cell boundary", () => {
    const mesh = {
      positions: [
        0.000099, 0, 0,
        0.000101, 0, 0,
        0, 1, 0,
        1, 1, 0,
        2, 0, 0,
      ],
      indices: [0, 2, 3, 1, 3, 4],
    };

    const merged = mergeMeshVertices(mesh, 0.0001);
    expect(merged.positions).toHaveLength(12);
    expect(merged.indices).toHaveLength(6);
    expect(merged.indices[0]).toBe(merged.indices[3]);
  });

  it("keeps coincident vertices separate when their UV coordinates form a seam", () => {
    const mesh = {
      positions: [
        0, 0, 0,
        1, 0, 0,
        0, 1, 0,
        0, 0, 0,
        2, 0, 0,
        2, 1, 0,
      ],
      indices: [0, 1, 2, 3, 4, 5],
      uvs: [0, 0, 1, 0, 0, 1, 1, 1, 2, 0, 2, 1],
    };

    const merged = mergeMeshVertices(mesh);
    expect(merged.positions).toHaveLength(18);
    expect(merged.indices).toEqual(mesh.indices);
    expect(merged.uvs).toEqual(mesh.uvs);
  });

  it("merges coincident vertices when their UVs and normals match", () => {
    const mesh = {
      positions: [
        0, 0, 0,
        1, 0, 0,
        0, 1, 0,
        0, 0, 0,
        2, 0, 0,
        2, 1, 0,
      ],
      indices: [0, 1, 2, 3, 4, 5],
      uvs: [0, 0, 1, 0, 0, 1, 0, 0, 2, 0, 2, 1],
      normals: [
        0, 0, 1,
        0, 0, 1,
        0, 0, 1,
        0, 0, 1,
        0, 0, 1,
        0, 0, 1,
      ],
    };

    const merged = mergeMeshVertices(mesh);
    expect(merged.positions).toHaveLength(15);
    expect(merged.indices).toEqual([0, 1, 2, 0, 3, 4]);
    expect(merged.uvs).toHaveLength(10);
    expect(merged.normals).toHaveLength(15);
  });

  it("preserves coincident vertices with different hard-edge normals", () => {
    const mesh = {
      positions: [
        0, 0, 0,
        1, 0, 0,
        0, 1, 0,
        0, 0, 0,
        2, 0, 0,
        2, 1, 0,
      ],
      indices: [0, 1, 2, 3, 4, 5],
      uvs: [0, 0, 1, 0, 0, 1, 0, 0, 2, 0, 2, 1],
      normals: [
        0, 0, 1,
        0, 0, 1,
        0, 0, 1,
        0, 0, -1,
        0, 0, 1,
        0, 0, 1,
      ],
    };

    const merged = mergeMeshVertices(mesh);
    expect(merged.positions).toHaveLength(18);
    expect(merged.normals?.slice(9, 12)).toEqual([0, 0, -1]);
  });

  it("retains normals when face deletion compacts the remaining vertices", () => {
    const mesh = {
      positions: [
        0, 0, 0,
        1, 0, 0,
        0, 1, 0,
        1, 1, 0,
      ],
      indices: [0, 1, 2, 1, 3, 2],
      normals: [
        0, 0, 1,
        0, 0, 1,
        0, 0, 1,
        0, 0, 1,
      ],
    };

    const remaining = deleteMeshFaces(mesh, [0]);
    expect(remaining.positions).toHaveLength(9);
    expect(remaining.normals).toEqual([0, 0, 1, 0, 0, 1, 0, 0, 1]);
  });

  it("merges duplicate vertices and drops collapsed faces", () => {
    const mesh = {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0],
      indices: [0, 1, 2, 3, 1, 2],
    };
    const merged = mergeMeshVertices(mesh);
    expect(merged.positions).toHaveLength(9);
    expect(merged.indices).toEqual([0, 1, 2, 0, 1, 2]);
  });
});
