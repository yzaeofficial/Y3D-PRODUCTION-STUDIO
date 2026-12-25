import { useEffect, useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { Audio } from "@remotion/media";
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import * as THREE from "three";
import { evaluateTrack } from "../lib/animation";
import { resolveVideoSceneAtFrame } from "../lib/video-sequence";
import type {
  SceneObject,
  SubtitleCue,
  VideoAudioTrack,
  VideoSceneClip,
  SceneDocument,
} from "../types/project";

export interface VideoCompositionProps {
  scenes: SceneDocument[];
  clips: VideoSceneClip[];
  subtitles: SubtitleCue[];
  audioTracks: VideoAudioTrack[];
  activeAnimationId: string | null;
}

function SequenceObject({ object, frame, animationTracks }: {
  object: SceneObject;
  frame: number;
  animationTracks: SceneDocument["animations"][number]["tracks"] | undefined;
}) {
  const geometry = useMemo(() => {
    if (object.kind !== "mesh" || !object.meshData) return null;
    const next = new THREE.BufferGeometry();
    next.setAttribute("position", new THREE.Float32BufferAttribute(object.meshData.positions, 3));
    next.setIndex(object.meshData.indices);
    if (object.meshData.normals) {
      next.setAttribute("normal", new THREE.Float32BufferAttribute(object.meshData.normals, 3));
    } else {
      next.computeVertexNormals();
    }
    if (object.meshData.uvs) {
      next.setAttribute("uv", new THREE.Float32BufferAttribute(object.meshData.uvs, 2));
    }
    next.computeBoundingSphere();
    return next;
  }, [object.kind, object.meshData]);

  useEffect(() => () => geometry?.dispose(), [geometry]);

  const track = animationTracks?.find((candidate) => candidate.targetObjectId === object.id);
  const transform = track ? evaluateTrack(track, frame) ?? object.transform : object.transform;

  return (
    <mesh
      geometry={geometry ?? undefined}
      position={transform.position}
      rotation={transform.rotation}
      scale={transform.scale}
      visible={object.visible}
      castShadow
      receiveShadow
    >
      {object.kind === "box" && <boxGeometry args={[1, 1, 1]} />}
      {object.kind === "sphere" && <sphereGeometry args={[0.62, 32, 24]} />}
      {object.kind === "cylinder" && <cylinderGeometry args={[0.55, 0.55, 1.2, 32]} />}
      {object.kind === "cone" && <coneGeometry args={[0.65, 1.3, 32]} />}
      {object.kind === "plane" && <planeGeometry args={[2, 2]} />}
      <meshStandardMaterial
        color={object.color}
        roughness={object.roughness}
        metalness={object.metalness}
        side={object.kind === "plane" ? THREE.DoubleSide : THREE.FrontSide}
      />
    </mesh>
  );
}

export default function VideoComposition({
  scenes,
  clips,
  subtitles,
  audioTracks,
  activeAnimationId,
}: VideoCompositionProps) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const resolved = resolveVideoSceneAtFrame(scenes, clips, frame, fps, activeAnimationId);
  const scene = resolved?.scene;
  const animationTracks = resolved?.animation?.tracks;
  const activeCue = subtitles.find(
    (cue) => frame >= cue.startFrame && frame < cue.endFrame,
  );

  return (
    <AbsoluteFill style={{ backgroundColor: scene?.environment.backgroundColor ?? "#080a0e" }}>
      {scene && resolved && (
        <ThreeCanvas
          width={width}
          height={height}
          shadows
          camera={{
            position: scene.camera.position,
            fov: scene.camera.fov,
            near: 0.1,
            far: 250,
          }}
          gl={{ antialias: true, alpha: false }}
          onCreated={({ camera }) => camera.lookAt(...scene.camera.target)}
          style={{ width: "100%", height: "100%" }}
        >
          <color attach="background" args={[scene.environment.backgroundColor]} />
          {scene.environment.fogEnabled && (
            <fog attach="fog" args={[
              scene.environment.fogColor,
              scene.environment.fogNear,
              scene.environment.fogFar,
            ]} />
          )}
          <ambientLight intensity={scene.environment.ambientIntensity} />
          <hemisphereLight args={["#d6e2f0", "#272d36", 0.85]} />
          <directionalLight
            castShadow
            position={[6, 10, 5]}
            intensity={scene.environment.sunIntensity}
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          {scene.objects.map((object) => (
            <SequenceObject
              key={object.id}
              object={object}
              frame={resolved.animationFrame}
              animationTracks={animationTracks}
            />
          ))}
        </ThreeCanvas>
      )}

      {audioTracks.map((track) => (
        <Sequence
          key={track.id}
          from={track.startFrame}
          durationInFrames={track.durationFrames}
        >
          <Audio src={track.dataUrl} volume={track.volume} />
        </Sequence>
      ))}

      {activeCue && (
        <AbsoluteFill
          style={{
            justifyContent: "flex-end",
            alignItems: "center",
            padding: "0 7% 5%",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              maxWidth: "90%",
              padding: "0.3em 0.7em",
              color: "#ffffff",
              backgroundColor: "rgba(0,0,0,0.68)",
              borderRadius: 5,
              fontSize: `${Math.max(22, Math.round(height * 0.032))}px`,
              fontFamily: "Arial, sans-serif",
              fontWeight: 700,
              lineHeight: 1.2,
              textAlign: "center",
              whiteSpace: "pre-line",
              textShadow: "0 1px 2px #000",
            }}
          >
            {activeCue.text}
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
}
