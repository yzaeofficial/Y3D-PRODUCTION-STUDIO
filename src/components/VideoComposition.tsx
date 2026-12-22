import { AbsoluteFill, Audio, Img, Sequence, useCurrentFrame } from "remotion";
import type { SubtitleCue, VideoAudioTrack } from "../types/project";

export interface VideoCompositionProps {
  stillImage: string;
  subtitles: SubtitleCue[];
  audioTracks: VideoAudioTrack[];
}

export default function VideoComposition({
  stillImage,
  subtitles,
  audioTracks,
}: VideoCompositionProps) {
  const frame = useCurrentFrame();
  const activeCue = subtitles.find(
    (cue) => frame >= cue.startFrame && frame < cue.endFrame,
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#080a0e" }}>
      {stillImage && (
        <Img
          src={stillImage}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
          }}
        />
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
              fontSize: "3.2cqh",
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
