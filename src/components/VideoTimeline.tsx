import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { Player } from "@remotion/player";
import type { PlayerRef } from "@remotion/player";
import VideoComposition from "./VideoComposition";
import { useEditorStore } from "../store/editor-store";
import { parseSrt, serializeSrt } from "../lib/subtitles";
import type { SubtitleCue } from "../types/project";
import {
  createVideoFilename,
  downloadVideoBlob,
  getVideoExportValidationError,
  renderVideoSequence,
} from "../lib/video-export";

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
  const activeAnimationId = useEditorStore((state) => state.activeAnimationId);
  const projectName = useEditorStore((state) => state.project.name);
  const addSceneClip = useEditorStore((state) => state.addSceneClip);
  const updateSceneClip = useEditorStore((state) => state.updateSceneClip);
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
  const exportControllerRef = useRef<AbortController | null>(null);
  const [status, setStatus] = useState("");
  const [previewFrame, setPreviewFrame] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [adding, setAdding] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportFormat, setExportFormat] = useState<"mp4" | "webm" | null>(null);

  const sceneById = useMemo(() => new Map(scenes.map((scene) => [scene.id, scene])), [scenes]);
  const activeSubtitle = video.subtitles.find(
    (cue) => previewFrame >= cue.startFrame && previewFrame < cue.endFrame,
  );

  useEffect(() => () => exportControllerRef.current?.abort(), []);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const handleFrameUpdate = () => setPreviewFrame(player.getCurrentFrame());
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => setIsPlaying(false);
    player.addEventListener("frameupdate", handleFrameUpdate);
    player.addEventListener("play", handlePlay);
    player.addEventListener("pause", handlePause);
    player.addEventListener("ended", handleEnded);
    return () => {
      player.removeEventListener("frameupdate", handleFrameUpdate);
      player.removeEventListener("play", handlePlay);
      player.removeEventListener("pause", handlePause);
      player.removeEventListener("ended", handleEnded);
    };
  }, [video.durationFrames]);

  const exportSequence = async () => {
    const validationError = getVideoExportValidationError({
      width: video.width,
      height: video.height,
      fps: video.fps,
      durationInFrames: video.durationFrames,
      clipCount: video.clips.length,
    });
    if (validationError) {
      setStatus(validationError);
      return;
    }
    if (exportControllerRef.current) return;

    const controller = new AbortController();
    exportControllerRef.current = controller;
    setExporting(true);
    setExportProgress(0);
    setExportFormat(null);
    setStatus("Checking MP4 and WebM encoding support...");

    try {
      const exportResult = await renderVideoSequence({
        compositionProps: {
          scenes,
          clips: video.clips,
          subtitles: video.subtitles,
          audioTracks: video.audioTracks,
          activeAnimationId,
        },
        width: video.width,
        height: video.height,
        fps: video.fps,
        durationInFrames: video.durationFrames,
        clipCount: video.clips.length,
        signal: controller.signal,
        onFormatSelected: (container) => {
          setExportFormat(container);
          if (container === "webm") {
            setStatus("MP4 encoding is unavailable here; switching to the WebM fallback.");
          }
        },
        onProgress: ({ progress, encodedFrames, container }) => {
          const percentage = Math.round(progress * 100);
          setExportFormat(container);
          setExportProgress(percentage);
          setStatus("Rendering " + container.toUpperCase() + ": " + percentage + "% (" + encodedFrames + " frames encoded).");
        },
      });

      if (controller.signal.aborted) {
        setStatus("Video export cancelled.");
        return;
      }

      downloadVideoBlob(exportResult.blob, createVideoFilename(projectName, exportResult.container));
      setExportProgress(100);
      setExportFormat(exportResult.container);
      setStatus(exportResult.container.toUpperCase() + " export complete (" + (exportResult.blob.size / 1048576).toFixed(1) + " MB).");
    } catch (error) {
      if (controller.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
        setStatus("Video export cancelled.");
      } else {
        setStatus("Video export failed: " + (error instanceof Error ? error.message : "Unknown rendering error."));
      }
    } finally {
      if (exportControllerRef.current === controller) exportControllerRef.current = null;
      setExporting(false);
    }
  };

  const cancelExport = () => exportControllerRef.current?.abort();

  const importAudio = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAdding(true);
    try {
      if (!file.type.startsWith("audio/")) throw new Error("Choose a supported audio file.");
      if (file.size > 25 * 1024 * 1024) throw new Error("Audio imports are limited to 25 MB per file.");
      const [dataUrl, duration] = await Promise.all([readFileAsDataUrl(file), readAudioDuration(file)]);
      const durationFrames = Math.max(1, Math.ceil(duration * video.fps));
      const startFrame = 0;
      addAudioTrack({
        id: createId(),
        name: file.name.replace(/\\.[^.]+$/, "") || "Audio",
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
    const lastFrame = Math.max(0, video.durationFrames - 1);
    if (previewFrame > lastFrame) {
      setPreviewFrame(lastFrame);
      playerRef.current?.seekTo(lastFrame);
    }
  }, [previewFrame, video.durationFrames]);

  const seekToFrame = (frame: number) => {
    const nextFrame = Math.max(0, Math.min(durationFrames - 1, Math.round(frame)));
    setPreviewFrame(nextFrame);
    playerRef.current?.seekTo(nextFrame);
  };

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
          <button
            type="button"
            className="export-video-button"
            onClick={() => void exportSequence()}
            disabled={exporting || video.durationFrames <= 0 || video.clips.length === 0}
          >{exporting ? "Rendering " + (exportFormat?.toUpperCase() ?? "VIDEO") + "..." : "Export Video"}</button>
          {exporting && <button type="button" className="cancel-export-button" onClick={cancelExport}>Cancel</button>}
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
        <div className="video-preview-controls">
          <button
            type="button"
            disabled={video.durationFrames <= 0}
            onClick={() => {
              if (isPlaying) playerRef.current?.pause();
              else playerRef.current?.play();
            }}
            aria-label={isPlaying ? "Pause video sequence" : "Play video sequence"}
          >{isPlaying ? "Ⅱ Pause" : "▶ Play"}</button>
          <button type="button" disabled={video.durationFrames <= 0} onClick={() => seekToFrame(0)}>⏮ Start</button>
        </div>
        <label>
          <span>SEQUENCE FRAME</span>
          <input
            type="range"
            min="0"
            max={durationFrames - 1}
            value={Math.min(previewFrame, durationFrames - 1)}
            disabled={video.durationFrames <= 0}
            onChange={(event) => seekToFrame(Number(event.target.value))}
          />
        </label>
        <code>{previewFrame} / {Math.max(0, video.durationFrames - 1)}</code>
      </div>

      {video.durationFrames > 0 ? (
        <div className="remotion-preview-wrap">
          <Player
            ref={playerRef}
            component={VideoComposition}
            inputProps={{
              scenes,
              clips: video.clips,
              subtitles: video.subtitles,
              audioTracks: video.audioTracks,
              activeAnimationId,
            }}
            durationInFrames={durationFrames}
            fps={video.fps}
            compositionWidth={video.width}
            compositionHeight={video.height}
            initialFrame={Math.min(previewFrame, durationFrames - 1)}
            controls
            style={{ width: "100%", maxWidth: 560 }}
          />
          <p className="remotion-preview-note">Sequence preview renders the selected 3D scene and its transform keyframes. Audio and subtitle cues follow the same frame clock.</p>
        </div>
      ) : (
        <div className="remotion-preview-empty">Add a scene clip, audio track, or subtitle cue to establish the sequence duration.</div>
      )}
      <div className="video-subtitle-preview" aria-live="polite">
        {activeSubtitle?.text ?? "Subtitle preview appears here when the playhead enters a cue."}
      </div>
      <p className="video-export-note">Video export runs in this browser using WebCodecs. H.264 MP4 is preferred; if unavailable, Y3D checks VP9 and VP8 WebM as fallbacks. Remotion receives render telemetry (IP address, site domain, and render outcome) for license verification; video content and project metadata are not included.</p>
      {exporting && (
        <div className="video-export-progress-wrap">
          <progress className="video-export-progress" max={100} value={exportProgress} aria-label="Video export progress" />
          <span>{exportProgress}%</span>
        </div>
      )}

      <div className="video-track-list">
        <div className="video-track-heading">SCENE CLIPS</div>
        {video.clips.map((clip) => (
          <div className="video-track-item" key={clip.id}>
            <span className="video-track-mark scene-mark" />
            <div className="video-track-info">
              <strong>{clip.name}</strong>
              <small>{sceneById.get(clip.sceneId)?.name ?? "Missing scene"}</small>
            </div>
            <label className="video-track-frame-field">
              <span>START</span>
              <input type="number" min="0" max="1000000" value={clip.startFrame}
                aria-label={`Start frame for ${clip.name} clip`}
                onChange={(event) => updateSceneClip(clip.id, { startFrame: Number(event.target.value) })} />
            </label>
            <label className="video-track-frame-field">
              <span>LENGTH</span>
              <input type="number" min="1" max="100000" value={clip.durationFrames}
                aria-label={`Duration for ${clip.name} clip`}
                onChange={(event) => updateSceneClip(clip.id, { durationFrames: Number(event.target.value) })} />
            </label>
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
              <small>{track.sourceName} · {track.durationFrames} frames</small>
            </div>
            <label className="video-track-frame-field">
              <span>START</span>
              <input type="number" min="0" max="1000000" value={track.startFrame}
                aria-label={`Start frame for ${track.name}`}
                onChange={(event) => updateAudioTrack(track.id, { startFrame: Number(event.target.value) })} />
            </label>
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
      {status && <p className="video-status" role="status">{status}</p>}
    </section>
  );
}
