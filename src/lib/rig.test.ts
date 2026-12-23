import { describe, expect, it } from "vitest";
import { createDefaultProject } from "./project";
import { poseRigidBoneParts } from "./rig";

describe("rigid bone posing", () => {
  it("rotates every bound part around the group's current center", () => {
    const objects = createDefaultProject().scenes[0].objects.map((object, index) => ({
      ...object,
      id: `part-${index}`,
      transform: {
        ...object.transform,
        position: index === 0 ? [1, 0, 0] as [number, number, number] : [0, 0, 0] as [number, number, number],
      },
    }));
    const result = poseRigidBoneParts(
      objects,
      { objectIds: ["part-0", "part-1"] },
      [0, 0, Math.PI / 2],
    );

    expect(result[0].transform.position[0]).toBeCloseTo(0.5);
    expect(result[0].transform.position[1]).toBeCloseTo(0.5);
    expect(result[1].transform.position[0]).toBeCloseTo(0.5);
    expect(result[1].transform.position[1]).toBeCloseTo(-0.5);
    expect(result[0].transform.rotation[2]).toBeCloseTo(Math.PI / 2);
    expect(result[2]).toBe(objects[2]);
  });

  it("does not mutate source objects or change unbound parts", () => {
    const objects = createDefaultProject().scenes[0].objects;
    const original = structuredClone(objects);
    const result = poseRigidBoneParts(objects, { objectIds: [objects[0].id] }, [0.2, 0, 0]);

    expect(objects).toEqual(original);
    expect(result[0]).not.toBe(objects[0]);
    expect(result[1]).toBe(objects[1]);
  });

  it("rejects non-finite rotation values", () => {
    const objects = createDefaultProject().scenes[0].objects;
    expect(() => poseRigidBoneParts(objects, { objectIds: [objects[0].id] }, [0, Number.NaN, 0]))
      .toThrow("finite");
  });
});
