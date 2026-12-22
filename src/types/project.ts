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

export interface SceneDocument {
  id: string;
  name: string;
  objects: SceneObject[];
}

export interface ProjectDocument {
  format: "Y3D";
  version: 2;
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

export type LibraryAsset = ObjectLibraryAsset | MaterialLibraryAsset;
