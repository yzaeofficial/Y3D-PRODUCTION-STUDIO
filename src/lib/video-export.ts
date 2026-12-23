import { createElement } from "react";
import type { ComponentType } from "react";
import type { VideoCompositionProps } from "../components/VideoComposition";

export interface VideoExportSettings {
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  clipCount: number;
}

export interface VideoExportProgress {
  progress: number;
  encodedFrames: number;
}

export interface RenderVideoSequenceOptions extends VideoExportSettings {
  compositionProps: VideoCompositionProps;
  signal: AbortSignal;
  onProgress?: (progress: VideoExportProgress) => void;
}

export function getVideoExportValidationError(
  settings: VideoExportSettings,
): string | null {
  const { width, height, fps, durationInFrames, clipCount } = settings;

  if (!Number.isInteger(clipCount) || clipCount < 1) {
    return "Add at least one scene clip before exporting a video.";
  }
  if (!Number.isInteger(width) || width < 160 || width > 3840) {
    return "Video width must be a whole number between 160 and 3840 pixels.";
  }
  if (!Number.isInteger(height) || height < 90 || height > 2160) {
    return "Video height must be a whole number between 90 and 2160 pixels.";
  }
  if (width % 2 !== 0 || height % 2 !== 0) {
    return "MP4 (H.264) requires even video dimensions. Adjust the project resolution.";
  }
  if (!Number.isInteger(fps) || fps < 1 || fps > 120) {
    return "Video frame rate must be a whole number between 1 and 120 FPS.";
  }
  if (!Number.isInteger(durationInFrames) || durationInFrames < 1) {
    return "The video sequence has no frames to export.";
  }

  return null;
}

export function createVideoFilename(projectName: string): string {
  const safeName = projectName
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 64);

  return (safeName || "y3d-video") + ".mp4";
}

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    const error = new Error("Video export was cancelled.");
    error.name = "AbortError";
    throw error;
  }
}

export async function renderVideoSequence(
  options: RenderVideoSequenceOptions,
): Promise<Blob> {
  const {
    compositionProps,
    width,
    height,
    fps,
    durationInFrames,
    clipCount,
    signal,
    onProgress,
  } = options;

  const validationError = getVideoExportValidationError({
    width,
    height,
    fps,
    durationInFrames,
    clipCount,
  });
  if (validationError) throw new Error(validationError);
  throwIfAborted(signal);

  const { canRenderMediaOnWeb, renderMediaOnWeb } = await import("@remotion/web-renderer");
  const hasAudio = compositionProps.audioTracks.length > 0;
  const support = await canRenderMediaOnWeb({
    width,
    height,
    container: "mp4",
    videoCodec: "h264",
    muted: !hasAudio,
    ...(hasAudio ? { audioCodec: "aac" } : {}),
  });

  if (!support.canRender) {
    const reasons = support.issues
      .filter((issue) => issue.severity === "error")
      .map((issue) => issue.message);
    throw new Error(
      "MP4 export is not supported by this browser or device. " +
        (reasons.join(" ") || "Use a browser with WebCodecs and compatible MP4 codecs."),
    );
  }

  throwIfAborted(signal);
  const { default: VideoComposition } = await import("../components/VideoComposition");
  const ExportComposition: ComponentType<Record<string, unknown>> = (props) =>
    createElement(VideoComposition, props as unknown as VideoCompositionProps);
  const inputProps: Record<string, unknown> = { ...compositionProps };
  const result = await renderMediaOnWeb({
    composition: {
      component: ExportComposition,
      durationInFrames,
      fps,
      width,
      height,
      id: "y3d-video-sequence",
    },
    inputProps,
    container: "mp4",
    videoCodec: "h264",
    audioCodec: hasAudio ? "aac" : undefined,
    muted: !hasAudio,
    videoBitrate: "medium",
    pageResponsiveness: "high",
    signal,
    licenseKey: "free-license",
    onProgress: ({ progress, encodedFrames }) => {
      onProgress?.({ progress, encodedFrames });
    },
  });

  throwIfAborted(signal);
  const blob = await result.getBlob();
  if (blob.size === 0) {
    throw new Error("The encoder returned an empty video file.");
  }

  return blob.type === "video/mp4"
    ? blob
    : new Blob([blob], { type: "video/mp4" });
}

export function downloadVideoBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
