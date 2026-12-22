export type Vec3 = [number, number, number];

export type PrimitiveKind = "box" | "sphere" | "cylinder" | "cone" | "plane";
export type SceneObjectKind = PrimitiveKind | "mesh";
export type TransformMode = "translate" | "rotate" | "scale";

export interface Transform {
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
}

export interface MeshData {
  positions: number[];
  indices: number[];
  normals?: number[];
  uvs?: number[];
}

export interface SceneObject {
  id: string;
  name: string;
  kind: SceneObjectKind;
  transform: Transform;
  color: string;
  roughness: number;
  metalness: number;
  visible: boolean;
  meshData?: MeshData;
}

export type HairStyle = "short" | "long" | "spiky";

export interface CharacterAppearance {
  skinColor: string;
  hairColor: string;
  hairStyle: HairStyle;
  clothingColor: string;
  height: number;
  bodyWidth: number;
  headSize: number;
  armLength: number;
  legLength: number;
}

export interface CharacterDocument {
  id: string;
  name: string;
  objectIds: string[];
  appearance: CharacterAppearance;
}

export interface SceneDocument {
  id: string;
  name: string;
  objects: SceneObject[];
  characters: CharacterDocument[];
}

export interface ProjectDocument {
  format: "Y3D";
  version: 3;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  activeSceneId: string;
  scenes: SceneDocument[];
  settings: {
    gridVisible: boolean;
  };
}

export type EditableObjectPatch = Partial<
  Pick<SceneObject, "name" | "color" | "roughness" | "metalness" | "visible" | "transform">
>;

export interface MaterialAssetData {
  color: string;
  roughness: number;
  metalness: number;
}

interface LibraryAssetBase {
  format: "Y3D_ASSET";
  version: 1;
  id: string;
  name: string;
  createdAt: string;
}

export interface ObjectLibraryAsset extends LibraryAssetBase {
  kind: "object";
  object: SceneObject;
}

export interface MaterialLibraryAsset extends LibraryAssetBase {
  kind: "material";
  material: MaterialAssetData;
}

export interface CharacterLibraryAsset extends LibraryAssetBase {
  kind: "character";
  appearance: CharacterAppearance;
}

export type LibraryAsset =
  | ObjectLibraryAsset
  | MaterialLibraryAsset
  | CharacterLibraryAsset;
