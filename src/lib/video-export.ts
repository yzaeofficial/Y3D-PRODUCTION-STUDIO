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

export type VideoContainer = "mp4" | "webm";

export interface VideoExportProgress {
  progress: number;
  encodedFrames: number;
  container: VideoContainer;
}

export interface VideoExportResult {
  blob: Blob;
  container: VideoContainer;
  videoCodec: "h264" | "vp9" | "vp8";
  audioCodec: "aac" | "opus" | null;
}

interface VideoEncodingTarget {
  container: VideoContainer;
  videoCodec: "h264" | "vp9" | "vp8";
  audioCodec: "aac" | "opus";
}

export const VIDEO_ENCODING_TARGETS: readonly VideoEncodingTarget[] = [
  { container: "mp4", videoCodec: "h264", audioCodec: "aac" },
  { container: "webm", videoCodec: "vp9", audioCodec: "opus" },
  { container: "webm", videoCodec: "vp8", audioCodec: "opus" },
];

export function selectVideoEncodingTarget(
  supported: readonly boolean[],
): VideoEncodingTarget | null {
  const supportedIndex = supported.findIndex(Boolean);
  return supportedIndex < 0 ? null : VIDEO_ENCODING_TARGETS[supportedIndex] ?? null;
}

export interface RenderVideoSequenceOptions extends VideoExportSettings {
  compositionProps: VideoCompositionProps;
  signal: AbortSignal;
  onProgress?: (progress: VideoExportProgress) => void;
  onFormatSelected?: (container: VideoContainer) => void;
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
  if (!Number.isInteger(fps) || fps < 1 || fps > 120) {
    return "Video frame rate must be a whole number between 1 and 120 FPS.";
  }
  if (!Number.isInteger(durationInFrames) || durationInFrames < 1) {
    return "The video sequence has no frames to export.";
  }

  return null;
}

export function getVideoExportErrorMessage(error: unknown): string {
  const details = error && typeof error === "object"
    ? error as { name?: unknown; message?: unknown }
    : null;
  const name = error instanceof Error ? error.name : String(details?.name ?? "");
  const message = error instanceof Error
    ? error.message
    : String(details?.message ?? error ?? "Unknown rendering error.");
  if (
    name === "QuotaExceededError" ||
    /out of memory|memory limit|allocation failed|quota exceeded/i.test(message)
  ) {
    return "Your browser ran out of memory during video export. Try a lower resolution or a shorter sequence.";
  }
  return "Video export failed: " + message;
}

export function createVideoFilename(
  projectName: string,
  container: VideoContainer = "mp4",
): string {
  const safeName = projectName
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 64);

  return (safeName || "y3d-video") + "." + container;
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
): Promise<VideoExportResult> {
  const {
    compositionProps,
    width,
    height,
    fps,
    durationInFrames,
    clipCount,
    signal,
    onProgress,
    onFormatSelected,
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
  const supportResults: boolean[] = [];
  const supportErrors: string[] = [];

  for (const target of VIDEO_ENCODING_TARGETS) {
    throwIfAborted(signal);
    const support = await canRenderMediaOnWeb({
      width,
      height,
      container: target.container,
      videoCodec: target.videoCodec,
      muted: !hasAudio,
      ...(hasAudio ? { audioCodec: target.audioCodec } : {}),
    });
    supportResults.push(support.canRender);
    if (!support.canRender) {
      const reasons = support.issues
        .filter((issue) => issue.severity === "error")
        .map((issue) => issue.message);
      supportErrors.push(
        target.container.toUpperCase() + " (" + target.videoCodec.toUpperCase() + "): " +
          (reasons.join(" ") || "Encoding is not supported."),
      );
    } else {
      break;
    }
  }

  const target = selectVideoEncodingTarget(supportResults);
  if (!target) {
    throw new Error(
      "This browser cannot export MP4 or WebM with the available codecs. " +
        (supportErrors.join(" ") || "Use a browser with WebCodecs and supported video/audio encoders."),
    );
  }

  onFormatSelected?.(target.container);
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
    container: target.container,
    videoCodec: target.videoCodec,
    audioCodec: hasAudio ? target.audioCodec : undefined,
    muted: !hasAudio,
    videoBitrate: "medium",
    pageResponsiveness: "high",
    signal,
    licenseKey: "free-license",
    onProgress: ({ progress, encodedFrames }) => {
      onProgress?.({ progress, encodedFrames, container: target.container });
    },
  });

  throwIfAborted(signal);
  const blob = await result.getBlob();
  if (blob.size === 0) {
    throw new Error("The encoder returned an empty video file.");
  }

  const mimeType = target.container === "mp4" ? "video/mp4" : "video/webm";
  return {
    blob: blob.type === mimeType ? blob : new Blob([blob], { type: mimeType }),
    container: target.container,
    videoCodec: target.videoCodec,
    audioCodec: hasAudio ? target.audioCodec : null,
  };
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
