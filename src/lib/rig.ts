import { Euler, Quaternion, Vector3 } from "three";
import type { RigBone, SceneObject, Vec3 } from "../types/project";

export function poseRigidBoneParts(
  objects: SceneObject[],
  bone: Pick<RigBone, "objectIds">,
  rotationDelta: Vec3,
): SceneObject[] {
  if (!rotationDelta.every(Number.isFinite)) {
    throw new Error("Bone rotation values must be finite.");
  }

  const boundIds = new Set(bone.objectIds);
  const boundObjects = objects.filter((object) => boundIds.has(object.id));
  if (boundObjects.length === 0) return objects;

  const pivot = boundObjects.reduce(
    (sum, object) => sum.add(new Vector3(...object.transform.position)),
    new Vector3(),
  ).multiplyScalar(1 / boundObjects.length);

  const delta = new Quaternion().setFromEuler(
    new Euler(rotationDelta[0], rotationDelta[1], rotationDelta[2], "XYZ"),
  );

  return objects.map((object) => {
    if (!boundIds.has(object.id)) return object;
    const position = new Vector3(...object.transform.position)
      .sub(pivot)
      .applyQuaternion(delta)
      .add(pivot);
    const orientation = new Quaternion().setFromEuler(
      new Euler(...object.transform.rotation, "XYZ"),
    );
    orientation.premultiply(delta);
    const rotation = new Euler().setFromQuaternion(orientation, "XYZ");

    return {
      ...object,
      transform: {
        ...object.transform,
        position: position.toArray() as Vec3,
        rotation: [rotation.x, rotation.y, rotation.z],
      },
    };
  });
}
