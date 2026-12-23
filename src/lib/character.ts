import type {
  CharacterAppearance,
  CharacterDocument,
  RigBone,
  SceneObject,
  Vec3,
} from "../types/project";

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `y3d-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const DEFAULT_CHARACTER_APPEARANCE: CharacterAppearance = {
  skinColor: "#c88f68",
  hairColor: "#35271f",
  hairStyle: "short",
  clothingColor: "#416b83",
  height: 1,
  bodyWidth: 1,
  headSize: 1,
  armLength: 1,
  legLength: 1,
};

interface PartSpec {
  key: string;
  kind: "box" | "sphere" | "cylinder" | "cone";
  position: Vec3;
  rotation?: Vec3;
  scale: Vec3;
  color: string;
}

function buildPartSpecs(appearance: CharacterAppearance): PartSpec[] {
  const height = appearance.height;
  const width = appearance.bodyWidth;
  const head = appearance.headSize;
  const arms = appearance.armLength;
  const legs = appearance.legLength;
  const specs: PartSpec[] = [
    {
      key: "torso",
      kind: "box",
      position: [0, height * 1.37, 0],
      scale: [0.62 * width, 0.8 * height, 0.34 * width],
      color: appearance.clothingColor,
    },
    {
      key: "hips",
      kind: "box",
      position: [0, height * 0.91, 0],
      scale: [0.48 * width, 0.25 * height, 0.31 * width],
      color: appearance.clothingColor,
    },
    {
      key: "neck",
      kind: "cylinder",
      position: [0, height * 1.86, 0],
      scale: [0.12 * head, 0.15 * height, 0.12 * head],
      color: appearance.skinColor,
    },
    {
      key: "head",
      kind: "sphere",
      position: [0, height * 2.16, 0],
      scale: [0.34 * head, 0.37 * head, 0.32 * head],
      color: appearance.skinColor,
    },
    {
      key: "left-arm",
      kind: "cylinder",
      position: [-0.42 * width, height * 1.37, 0],
      rotation: [0, 0, -0.12],
      scale: [0.13, height * 0.58 * arms, 0.13],
      color: appearance.skinColor,
    },
    {
      key: "right-arm",
      kind: "cylinder",
      position: [0.42 * width, height * 1.37, 0],
      rotation: [0, 0, 0.12],
      scale: [0.13, height * 0.58 * arms, 0.13],
      color: appearance.skinColor,
    },
    {
      key: "left-hand",
      kind: "sphere",
      position: [-0.45 * width, height * (1.08 - 0.07 * (arms - 1)), 0],
      scale: [0.13, 0.13, 0.13],
      color: appearance.skinColor,
    },
    {
      key: "right-hand",
      kind: "sphere",
      position: [0.45 * width, height * (1.08 - 0.07 * (arms - 1)), 0],
      scale: [0.13, 0.13, 0.13],
      color: appearance.skinColor,
    },
    {
      key: "left-leg",
      kind: "cylinder",
      position: [-0.17 * width, height * 0.48, 0],
      scale: [0.17 * width, height * 0.57 * legs, 0.17 * width],
      color: "#28323e",
    },
    {
      key: "right-leg",
      kind: "cylinder",
      position: [0.17 * width, height * 0.48, 0],
      scale: [0.17 * width, height * 0.57 * legs, 0.17 * width],
      color: "#28323e",
    },
    {
      key: "left-foot",
      kind: "box",
      position: [-0.17 * width, height * 0.12, height * 0.08],
      scale: [0.27 * width, 0.16 * height, 0.42],
      color: "#20242a",
    },
    {
      key: "right-foot",
      kind: "box",
      position: [0.17 * width, height * 0.12, height * 0.08],
      scale: [0.27 * width, 0.16 * height, 0.42],
      color: "#20242a",
    },
    {
      key: "left-eye",
      kind: "sphere",
      position: [-0.12 * head, height * 2.19, 0.278 * head],
      scale: [0.035 * head, 0.045 * head, 0.025 * head],
      color: "#151719",
    },
    {
      key: "right-eye",
      kind: "sphere",
      position: [0.12 * head, height * 2.19, 0.278 * head],
      scale: [0.035 * head, 0.045 * head, 0.025 * head],
      color: "#151719",
    },
    {
      key: "left-eyebrow",
      kind: "box",
      position: [-0.12 * head, height * 2.27, 0.284 * head],
      rotation: [0, 0, -0.06],
      scale: [0.085 * head, 0.018 * head, 0.025 * head],
      color: appearance.hairColor,
    },
    {
      key: "right-eyebrow",
      kind: "box",
      position: [0.12 * head, height * 2.27, 0.284 * head],
      rotation: [0, 0, 0.06],
      scale: [0.085 * head, 0.018 * head, 0.025 * head],
      color: appearance.hairColor,
    },
    {
      key: "nose",
      kind: "sphere",
      position: [0, height * 2.105, 0.316 * head],
      scale: [0.055 * head, 0.075 * head, 0.07 * head],
      color: appearance.skinColor,
    },
    {
      key: "mouth",
      kind: "box",
      position: [0, height * 2.005, 0.298 * head],
      scale: [0.09 * head, 0.018 * head, 0.018 * head],
      color: "#713d40",
    },
    {
      key: "left-ear",
      kind: "sphere",
      position: [-0.335 * head, height * 2.15, 0],
      scale: [0.065 * head, 0.1 * head, 0.075 * head],
      color: appearance.skinColor,
    },
    {
      key: "right-ear",
      kind: "sphere",
      position: [0.335 * head, height * 2.15, 0],
      scale: [0.065 * head, 0.1 * head, 0.075 * head],
      color: appearance.skinColor,
    },
  ];

  if (appearance.hairStyle !== "bald") {
    specs.push({
      key: "hair-cap",
      kind: "sphere",
      position: [0, height * 2.43, -0.005],
      scale: [0.36 * head, 0.16 * head, 0.34 * head],
      color: appearance.hairColor,
    });
  }

  if (appearance.hairStyle === "long") {
    for (const side of [-1, 1]) {
      specs.push({
        key: side < 0 ? "hair-left" : "hair-right",
        kind: "box",
        position: [side * 0.29 * head, height * 2.20, -0.005],
        scale: [0.14 * head, 0.48 * head, 0.18 * head],
        color: appearance.hairColor,
      });
    }
  } else if (appearance.hairStyle === "spiky") {
    for (const [index, x] of [-0.19, 0, 0.19].entries()) {
      specs.push({
        key: `hair-spike-${index + 1}`,
        kind: "cone",
        position: [x * head, height * 2.53, 0],
        rotation: [0, 0, x * 0.65],
        scale: [0.12 * head, 0.28 * head, 0.12 * head],
        color: appearance.hairColor,
      });
    }
  } else if (appearance.hairStyle === "curly") {
    const curlPositions: [number, number, number][] = [
      [-0.23, 2.45, 0.02],
      [-0.08, 2.48, 0.08],
      [0.08, 2.48, 0.08],
      [0.23, 2.45, 0.02],
      [-0.19, 2.43, -0.13],
      [0, 2.49, -0.15],
      [0.19, 2.43, -0.13],
    ];
    curlPositions.forEach(([x, y, z], index) => {
      specs.push({
        key: `hair-curl-${index + 1}`,
        kind: "sphere",
        position: [x * head, height * y, z * head],
        scale: [0.13 * head, 0.13 * head, 0.13 * head],
        color: appearance.hairColor,
      });
    });
  } else if (appearance.hairStyle === "ponytail") {
    specs.push(
      {
        key: "hair-ponytail",
        kind: "cylinder",
        position: [0, height * 2.12, -0.30 * head],
        rotation: [0.12, 0, 0],
        scale: [0.12 * head, 0.36 * head, 0.12 * head],
        color: appearance.hairColor,
      },
      {
        key: "hair-tie",
        kind: "sphere",
        position: [0, height * 2.27, -0.31 * head],
        scale: [0.14 * head, 0.07 * head, 0.14 * head],
        color: appearance.hairColor,
      },
    );
  }

  return specs;
}

export function buildCharacter(
  name: string,
  appearance: CharacterAppearance,
  existing?: CharacterDocument,
  existingObjects: SceneObject[] = [],
): { character: CharacterDocument; objects: SceneObject[] } {
  const id = existing?.id ?? createId();
  const oldByKey = new Map(
    existingObjects
      .filter((object) => existing?.objectIds.includes(object.id))
      .map((object) => [object.name.split(" · ").at(-1) ?? object.name, object.id]),
  );

  const partSpecs = buildPartSpecs(appearance);
  const objects = partSpecs.map((part): SceneObject => ({
    id: oldByKey.get(part.key) ?? createId(),
    name: `${name} · ${part.key}`,
    kind: part.kind,
    transform: {
      position: part.position,
      rotation: part.rotation ?? [0, 0, 0],
      scale: part.scale,
    },
    color: part.color,
    roughness: 0.76,
    metalness: 0.04,
    visible: true,
  }));

  const objectIdByKey = new Map(
    partSpecs.map((part, index) => [part.key, objects[index].id]),
  );
  const previousBoneIds = new Map(
    (existing?.bones ?? []).map((bone) => [bone.name, bone.id]),
  );
  const boneId = (name: string) => previousBoneIds.get(name) ?? createId();
  const torsoBoneId = boneId("Torso");
  const bones: RigBone[] = [
    {
      id: torsoBoneId,
      name: "Torso",
      parentId: null,
      objectIds: ["torso", "hips"].flatMap((key) => {
        const objectId = objectIdByKey.get(key);
        return objectId ? [objectId] : [];
      }),
    },
    {
      id: boneId("Head"),
      name: "Head",
      parentId: torsoBoneId,
      objectIds: [...objectIdByKey.entries()]
        .filter(([key]) =>
          key === "head" ||
          key === "neck" ||
          key.endsWith("eye") ||
          key.endsWith("-eyebrow") ||
          key === "nose" ||
          key === "mouth" ||
          key.endsWith("-ear") ||
          key.startsWith("hair-"),
        )
        .map(([, objectId]) => objectId),
    },
    {
      id: boneId("Left Arm"),
      name: "Left Arm",
      parentId: torsoBoneId,
      objectIds: ["left-arm", "left-hand"].flatMap((key) => {
        const objectId = objectIdByKey.get(key);
        return objectId ? [objectId] : [];
      }),
    },
    {
      id: boneId("Right Arm"),
      name: "Right Arm",
      parentId: torsoBoneId,
      objectIds: ["right-arm", "right-hand"].flatMap((key) => {
        const objectId = objectIdByKey.get(key);
        return objectId ? [objectId] : [];
      }),
    },
    {
      id: boneId("Left Leg"),
      name: "Left Leg",
      parentId: torsoBoneId,
      objectIds: ["left-leg", "left-foot"].flatMap((key) => {
        const objectId = objectIdByKey.get(key);
        return objectId ? [objectId] : [];
      }),
    },
    {
      id: boneId("Right Leg"),
      name: "Right Leg",
      parentId: torsoBoneId,
      objectIds: ["right-leg", "right-foot"].flatMap((key) => {
        const objectId = objectIdByKey.get(key);
        return objectId ? [objectId] : [];
      }),
    },
  ];

  return {
    character: {
      id,
      name,
      objectIds: objects.map((object) => object.id),
      appearance: structuredClone(appearance),
      bones,
    },
    objects,
  };
}
