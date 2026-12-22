export type Vec3 = [number, number, number];

export type PrimitiveKind = "box" | "sphere" | "cylinder" | "cone" | "plane";

export type TransformMode = "translate" | "rotate" | "scale";

export interface Transform {
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
}

export interface SceneObject {
  id: string;
  name: string;
  kind: PrimitiveKind;
  transform: Transform;
  color: string;
  visible: boolean;
}

export interface SceneDocument {
  id: string;
  name: string;
  objects: SceneObject[];
}

export interface ProjectDocument {
  format: "Y3D";
  version: 1;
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
  Pick<SceneObject, "name" | "color" | "visible" | "transform">
>;
