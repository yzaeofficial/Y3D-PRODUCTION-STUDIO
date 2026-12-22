import { useMemo, useRef, useState, useEffect } from "react";
import type { ChangeEvent } from "react";
import { Player } from "@remotion/player";
import type { PlayerRef } from "@remotion/player";
import VideoComposition from "./VideoComposition";
import type { VideoCompositionProps } from "./VideoComposition";
import { exportStillCompositionToMp4 } from "../lib/video-export";
import { useEditorStore } from "../store/editor-store";
import { parseSrt, serializeSrt } from "../lib/subtitles";
import type { SubtitleCue } from "../types/project";

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `audio-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Could not read the selected audio file."));
        return;
      }
      resolve(reader.result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the selected audio file."));
    reader.readAsDataURL(file);
  });
}

async function readAudioDuration(file: File): Promise<number> {
  const url = URL.createObjectURL(file);
  try {
    const audio = new Audio();
    audio.preload = "metadata";
    audio.src = url;
    await new Promise<void>((resolve, reject) => {
      audio.onloadedmetadata = () => resolve();
      audio.onerror = () => reject(new Error("The browser could not read this audio file's duration."));
    });
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
      throw new Error("The selected audio file has an invalid duration.");
    }
    return audio.duration;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadText(text: string, filename: string, mimeType: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: mimeType }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SubtitleEditor({
  cue,
  onUpdate,
  onRemove,
}: {
  cue: SubtitleCue;
  onUpdate: (id: string, patch: Partial<Pick<SubtitleCue, "startFrame" | "endFrame" | "text">>) => void;
  onRemove: (id: string) => void;
}) {
  const [text, setText] = useState(cue.text);
  const [start, setStart] = useState(String(cue.startFrame));
  const [end, setEnd] = useState(String(cue.endFrame));

  useEffect(() => {
    setText(cue.text);
    setStart(String(cue.startFrame));
    setEnd(String(cue.endFrame));
  }, [cue.id, cue.text, cue.startFrame, cue.endFrame]);

  const commit = () => {
    const nextStart = Math.max(0, Math.floor(Number(start)));
    const nextEnd = Math.max(nextStart + 1, Math.floor(Number(end)));
    onUpdate(cue.id, { text: text.trim(), startFrame: nextStart, endFrame: nextEnd });
  };

  return (
    <div className="video-subtitle-row">
      <textarea
        aria-label="Subtitle text"
        rows={2}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
      />
      <label><span>START</span><input aria-label="Subtitle start frame" type="number" min="0" value={start} onChange={(event) => setStart(event.target.value)} onBlur={commit} /></label>
      <label><span>END</span><input aria-label="Subtitle end frame" type="number" min="1" value={end} onChange={(event) => setEnd(event.target.value)} onBlur={commit} /></label>
      <button type="button" className="video-remove-button" onClick={() => onRemove(cue.id)} aria-label="Delete subtitle">×</button>
    </div>
  );
}

export default function VideoTimeline() {
  const video = useEditorStore((state) => state.project.video);
  const scenes = useEditorStore((state) => state.project.scenes);
  const activeSceneId = useEditorStore((state) => state.project.activeSceneId);
  const addSceneClip = useEditorStore((state) => state.addSceneClip);
  const removeSceneClip = useEditorStore((state) => state.removeSceneClip);
  const addAudioTrack = useEditorStore((state) => state.addAudioTrack);
  const removeAudioTrack = useEditorStore((state) => state.removeAudioTrack);
  const updateAudioTrack = useEditorStore((state) => state.updateAudioTrack);
  const addSubtitleCues = useEditorStore((state) => state.addSubtitleCues);
  const updateSubtitleCue = useEditorStore((state) => state.updateSubtitleCue);
  const removeSubtitleCue = useEditorStore((state) => state.removeSubtitleCue);
  const playerRef = useRef<PlayerRef>(null);
  const audioInput = useRef<HTMLInputElement>(null);
  const subtitleInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("");
  const [previewFrame, setPreviewFrame] = useState(0);
  const [adding, setAdding] = useState(false);
  const [stillImage, setStillImage] = useState("");
  const [rendering, setRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);

  const sceneById = useMemo(() => new Map(scenes.map((scene) => [scene.id, scene])), [scenes]);
  const activeSubtitle = video.subtitles.find(
    (cue) => previewFrame >= cue.startFrame && previewFrame < cue.endFrame,
  );

  const importAudio = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAdding(true);
    try {
      if (!file.type.startsWith("audio/")) throw new Error("Choose a supported audio file.");
      if (file.size > 25 * 1024 * 1024) throw new Error("Audio imports are limited to 25 MB per file.");
      const [dataUrl, duration] = await Promise.all([readFileAsDataUrl(file), readAudioDuration(file)]);
      const durationFrames = Math.max(1, Math.ceil(duration * video.fps));
      const startFrame = video.durationFrames;
      addAudioTrack({
        id: createId(),
        name: file.name.replace(/\.[^.]+$/, "") || "Audio",
        sourceName: file.name,
        mimeType: file.type,
        dataUrl,
        startFrame,
        durationFrames,
        volume: 1,
      });
      setStatus(`Imported ${file.name} (${duration.toFixed(1)} seconds).`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Audio import failed.");
    } finally {
      setAdding(false);
      event.target.value = "";
    }
  };

  const importSubtitles = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const cues = parseSrt(await file.text(), video.fps);
      addSubtitleCues(cues);
      setStatus(`Imported ${cues.length} subtitle cue(s) from ${file.name}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Subtitle import failed.");
    } finally {
      event.target.value = "";
    }
  };

  const captureViewport = () => {
    const canvas = document.querySelector<HTMLCanvasElement>(".viewport-canvas canvas");
    if (!canvas) {
      setStatus("The 3D viewport is not available for capture.");
      return;
    }
    try {
      setStillImage(canvas.toDataURL("image/png"));
      setStatus("Captured the current viewport. The Remotion preview uses this still frame.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not capture the viewport.");
    }
  };

  const exportMp4 = async () => {
    if (!stillImage) {
      setStatus("Capture the viewport before exporting an MP4.");
      return;
    }
    if (video.durationFrames <= 0) {
      setStatus("Add a scene clip, audio track or subtitle cue to set the video duration.");
      return;
    }
    setRendering(true);
    setRenderProgress(0);
    setStatus("Loading FFmpeg WebAssembly. The first export also downloads the encoder core.");
    try {
      const blob = await exportStillCompositionToMp4({
        imageDataUrl: stillImage,
        audioTracks: video.audioTracks,
        subtitles: video.subtitles,
        fps: video.fps,
        width: Math.min(1920, video.width),
        height: Math.min(1080, video.height),
        durationFrames: video.durationFrames,
        onProgress: setRenderProgress,
      });
      downloadBlob(blob, "y3d-production.mp4");
      setStatus("MP4 export completed. This version holds the captured viewport still while audio and subtitles play.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "MP4 export failed.");
    } finally {
      setRendering(false);
    }
  };

  const exportSubtitles = () => {
    if (video.subtitles.length === 0) {
      setStatus("There are no subtitle cues to export.");
      return;
    }
    downloadText(serializeSrt(video.subtitles, video.fps), "y3d-subtitles.srt", "text/plain;charset=utf-8");
    setStatus("Exported subtitle cues as SRT.");
  };

  const durationFrames = Math.max(1, video.durationFrames);
  const durationSeconds = video.durationFrames / video.fps;

  useEffect(() => {
    if (!stillImage) return;
    playerRef.current?.seekTo(Math.min(previewFrame, Math.max(0, video.durationFrames - 1)));
  }, [stillImage, previewFrame, video.durationFrames]);

  return (
    <section className="video-timeline-panel">
      <div className="video-timeline-header">
        <div>
          <span className="video-timeline-title">VIDEO SEQUENCE</span>
          <span className="video-timeline-subtitle">STAGE 6 · COMPOSITION</span>
        </div>
        <div className="video-timeline-actions">
          <button type="button" onClick={() => addSceneClip()} disabled={!activeSceneId}>＋ Add scene</button>
          <button type="button" onClick={() => audioInput.current?.click()} disabled={adding}>{adding ? "Importing…" : "Import audio"}</button>
          <button type="button" onClick={() => subtitleInput.current?.click()}>Import SRT</button>
          <button type="button" onClick={exportSubtitles}>Export SRT</button>
          <button type="button" onClick={captureViewport}>Capture viewport</button>
          <button type="button" disabled={!stillImage || rendering || video.durationFrames <= 0} onClick={() => void exportMp4()}>
            {rendering ? `Encoding ${Math.round(renderProgress * 100)}%` : "Export MP4"}
          </button>
        </div>
      </div>
      <input ref={audioInput} type="file" accept="audio/*" hidden onChange={(event) => void importAudio(event)} />
      <input ref={subtitleInput} type="file" accept=".srt,text/plain" hidden onChange={(event) => void importSubtitles(event)} />

      <div className="video-timeline-meta">
        <span>{video.width} × {video.height}</span>
        <span>{video.fps} FPS</span>
        <span>{durationSeconds.toFixed(2)} sec</span>
        <span>{video.clips.length} scenes</span>
        <span>{video.audioTracks.length} audio</span>
        <span>{video.subtitles.length} subtitles</span>
      </div>

      <div className="video-preview-row">
        <label>
          <span>PREVIEW FRAME</span>
          <input type="range" min="0" max={durationFrames - 1} value={Math.min(previewFrame, durationFrames - 1)}
            onChange={(event) => setPreviewFrame(Number(event.target.value))} />
        </label>
        <code>{previewFrame} / {Math.max(0, video.durationFrames - 1)}</code>
      </div>
      {stillImage ? (
        <div className="remotion-preview-wrap">
          <Player<VideoCompositionProps>
            ref={playerRef}
            component={VideoComposition}
            inputProps={{
              stillImage,
              subtitles: video.subtitles,
              audioTracks: video.audioTracks,
            }}
            durationInFrames={Math.max(1, video.durationFrames)}
            fps={video.fps}
            compositionWidth={video.width}
            compositionHeight={video.height}
            controls
            style={{ width: "100%", maxWidth: 560 }}
          />
          <p className="remotion-preview-note">Remotion composition preview. The image is a captured still; scene animation is not rendered yet.</p>
        </div>
      ) : (
        <div className="remotion-preview-empty">Capture the viewport to preview a composition with timed subtitles and audio.</div>
      )}
      <div className="video-subtitle-preview" aria-live="polite">
        {activeSubtitle?.text ?? "Subtitle preview appears here when the playhead enters a cue."}
      </div>

      <div className="video-track-list">
        <div className="video-track-heading">SCENE CLIPS</div>
        {video.clips.map((clip) => (
          <div className="video-track-item" key={clip.id}>
            <span className="video-track-mark scene-mark" />
            <div className="video-track-info">
              <strong>{clip.name}</strong>
              <small>{sceneById.get(clip.sceneId)?.name ?? "Missing scene"} · frame {clip.startFrame} · {clip.durationFrames} frames</small>
            </div>
            <button type="button" className="video-remove-button" onClick={() => removeSceneClip(clip.id)} aria-label={`Remove ${clip.name} clip`}>×</button>
          </div>
        ))}
        {video.clips.length === 0 && <p className="video-empty">Add the active scene to begin a video sequence.</p>}

        <div className="video-track-heading">AUDIO TRACKS</div>
        {video.audioTracks.map((track) => (
          <div className="video-track-item" key={track.id}>
            <span className="video-track-mark audio-mark" />
            <div className="video-track-info">
              <strong>{track.name}</strong>
              <small>{track.sourceName} · frame {track.startFrame} · {track.durationFrames} frames</small>
            </div>
            <audio className="video-audio-preview" controls preload="none" src={track.dataUrl} aria-label={`Preview ${track.name}`} />
            <label className="video-volume">
              <span>VOL</span>
              <input type="range" min="0" max="2" step="0.05" value={track.volume}
                aria-label={`Volume for ${track.name}`}
                onChange={(event) => updateAudioTrack(track.id, { volume: Number(event.target.value) })} />
            </label>
            <button type="button" className="video-remove-button" onClick={() => removeAudioTrack(track.id)} aria-label={`Remove ${track.name}`}>×</button>
          </div>
        ))}
        {video.audioTracks.length === 0 && <p className="video-empty">Import voice, music, or sound-effect audio (25 MB per file).</p>}

        <div className="video-track-heading">SUBTITLES</div>
        {video.subtitles.map((cue) => (
          <SubtitleEditor key={cue.id} cue={cue} onUpdate={updateSubtitleCue} onRemove={removeSubtitleCue} />
        ))}
        {video.subtitles.length === 0 && <p className="video-empty">Import an SRT file to add synchronized subtitle cues.</p>}
      </div>
      {rendering && <div className="video-export-progress"><span style={{ width: `${Math.round(renderProgress * 100)}%` }} /></div>}
      {status && <p className="video-status" role="status">{status}</p>}
    </section>
  );
}
