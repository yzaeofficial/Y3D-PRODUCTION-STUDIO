import { describe, expect, it } from "vitest";
import {
  buildCharacter,
  DEFAULT_CHARACTER_APPEARANCE,
} from "./character";

function keyOf(name: string): string {
  return name.split(" · ").at(-1) ?? name;
}

describe("buildCharacter", () => {
  it("builds the base face and assigns its details to the Head bone", () => {
    const { character, objects } = buildCharacter("Studio Test", DEFAULT_CHARACTER_APPEARANCE);
    const keys = objects.map((object) => keyOf(object.name));
    const headBone = character.bones.find((bone) => bone.name === "Head");
    const torsoBone = character.bones.find((bone) => bone.name === "Torso");

    expect(keys).toEqual(expect.arrayContaining([
      "head",
      "left-eye",
      "right-eye",
      "left-eyebrow",
      "right-eyebrow",
      "nose",
      "mouth",
      "left-ear",
      "right-ear",
      "hair-cap",
    ]));
    expect(headBone).toBeDefined();
    expect(torsoBone).toBeDefined();
    expect(headBone?.parentId).toBe(torsoBone?.id);

    for (const key of [
      "head",
      "left-eye",
      "right-eye",
      "left-eyebrow",
      "right-eyebrow",
      "nose",
      "mouth",
      "left-ear",
      "right-ear",
      "hair-cap",
    ]) {
      const object = objects.find((candidate) => keyOf(candidate.name) === key);
      expect(object).toBeDefined();
      expect(headBone?.objectIds).toContain(object?.id);
    }

    expect(new Set(objects.map((object) => object.id)).size).toBe(objects.length);
    expect(character.objectIds).toEqual(objects.map((object) => object.id));
    expect(character.appearance).toEqual(DEFAULT_CHARACTER_APPEARANCE);
  });

  it("generates all supported hair variants", () => {
    const long = buildCharacter("Long Hair", {
      ...DEFAULT_CHARACTER_APPEARANCE,
      hairStyle: "long",
    });
    const spiky = buildCharacter("Spiky Hair", {
      ...DEFAULT_CHARACTER_APPEARANCE,
      hairStyle: "spiky",
    });
    const curly = buildCharacter("Curly Hair", {
      ...DEFAULT_CHARACTER_APPEARANCE,
      hairStyle: "curly",
    });
    const ponytail = buildCharacter("Ponytail", {
      ...DEFAULT_CHARACTER_APPEARANCE,
      hairStyle: "ponytail",
    });
    const bald = buildCharacter("Bald", {
      ...DEFAULT_CHARACTER_APPEARANCE,
      hairStyle: "bald",
    });

    const keys = (result: typeof long) => result.objects.map((object) => keyOf(object.name));
    expect(keys(long)).toEqual(expect.arrayContaining(["hair-left", "hair-right"]));
    expect(keys(spiky)).toEqual(
      expect.arrayContaining(["hair-spike-1", "hair-spike-2", "hair-spike-3"]),
    );
    expect(keys(curly)).toEqual(
      expect.arrayContaining(["hair-curl-1", "hair-curl-2", "hair-curl-3", "hair-curl-4"]),
    );
    expect(keys(ponytail)).toEqual(
      expect.arrayContaining(["hair-ponytail", "hair-tie"]),
    );
    expect(keys(bald)).not.toContain("hair-cap");
    expect(keys(bald).filter((key) => key.startsWith("hair-"))).toEqual([]);
  });

  it("preserves character, bone, and shared part identities when rebuilding appearance", () => {
    const first = buildCharacter("Persistent Character", DEFAULT_CHARACTER_APPEARANCE);
    const appearance = {
      ...DEFAULT_CHARACTER_APPEARANCE,
      hairStyle: "long" as const,
      hairColor: "#aabbcc",
      skinColor: "#d1a17f",
      headSize: 1.2,
    };
    const updated = buildCharacter(
      "Persistent Character",
      appearance,
      first.character,
      first.objects,
    );

    expect(updated.character.id).toBe(first.character.id);
    expect(updated.character.bones.map((bone) => bone.id)).toEqual(
      first.character.bones.map((bone) => bone.id),
    );

    const oldIds = new Map(first.objects.map((object) => [keyOf(object.name), object.id]));
    for (const object of updated.objects) {
      const key = keyOf(object.name);
      if (oldIds.has(key)) expect(object.id).toBe(oldIds.get(key));
    }

    expect(updated.objects.find((object) => keyOf(object.name) === "nose")?.color)
      .toBe(appearance.skinColor);
    expect(updated.objects.find((object) => keyOf(object.name) === "hair-cap")?.color)
      .toBe(appearance.hairColor);
    expect(updated.character.appearance).toEqual(appearance);
  });
});
