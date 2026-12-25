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

export interface SkinBinding {
  characterId: string;
  boneIds: string[];
  jointIndices: number[];
  jointWeights: number[];
  inverseBindMatrices: number[];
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
  skinBinding?: SkinBinding;
}

export type HairStyle = "short" | "long" | "spiky" | "curly" | "ponytail" | "bald";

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

export interface BoneConstraint {
  id: string;
  type: "copy-rotation" | "limit-rotation";
  targetBoneId: string | null;
  minRotation: Vec3;
  maxRotation: Vec3;
  influence: number;
}

export interface RigBone {
  id: string;
  name: string;
  parentId: string | null;
  objectIds: string[];
  pivot: Vec3;
  restTransform: Transform;
  constraints: BoneConstraint[];
}

export interface CharacterDocument {
  id: string;
  name: string;
  objectIds: string[];
  appearance: CharacterAppearance;
  bones: RigBone[];
}

export type AnimationInterpolation = "linear" | "ease";

export interface AnimationKeyframe {
  id: string;
  frame: number;
  transform: Transform;
  interpolation: AnimationInterpolation;
}

export interface AnimationTrack {
  id: string;
  targetObjectId: string;
  keyframes: AnimationKeyframe[];
}

export interface BoneAnimationTrack {
  id: string;
  characterId: string;
  boneId: string;
  keyframes: AnimationKeyframe[];
}

export interface AnimationClip {
  id: string;
  name: string;
  durationFrames: number;
  fps: number;
  tracks: AnimationTrack[];
  boneTracks: BoneAnimationTrack[];
}

export interface SceneEnvironment {
  backgroundColor: string;
  ambientIntensity: number;
  sunIntensity: number;
  fogEnabled: boolean;
  fogColor: string;
  fogNear: number;
  fogFar: number;
}

export interface SceneCamera {
  position: Vec3;
  target: Vec3;
  fov: number;
}

export interface SceneLight {
  id: string;
  name: string;
  type: "point" | "spot";
  position: Vec3;
  color: string;
  intensity: number;
  distance: number;
  decay: number;
  angle: number;
  penumbra: number;
  castShadow: boolean;
}

export interface SceneDocument {
  id: string;
  name: string;
  objects: SceneObject[];
  characters: CharacterDocument[];
  animations: AnimationClip[];
  lights: SceneLight[];
  environment: SceneEnvironment;
  camera: SceneCamera;
}

export interface VideoSceneClip {
  id: string;
  sceneId: string;
  name: string;
  startFrame: number;
  durationFrames: number;
  animationId: string | null;
}

export interface VideoAudioTrack {
  id: string;
  name: string;
  sourceName: string;
  mimeType: string;
  dataUrl: string;
  startFrame: number;
  durationFrames: number;
  volume: number;
}

export interface SubtitleCue {
  id: string;
  startFrame: number;
  endFrame: number;
  text: string;
}

export interface VideoTimelineDocument {
  fps: number;
  width: number;
  height: number;
  durationFrames: number;
  clips: VideoSceneClip[];
  audioTracks: VideoAudioTrack[];
  subtitles: SubtitleCue[];
}

export interface ProjectDocument {
  format: "Y3D";
  version: 7;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  activeSceneId: string;
  scenes: SceneDocument[];
  settings: {
    gridVisible: boolean;
  };
  video: VideoTimelineDocument;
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
