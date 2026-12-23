import type { SubtitleCue } from "../types/project";

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `subtitle-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function timeToMilliseconds(value: string): number | null {
  const match = value.trim().match(/^(\d{2,}):(\d{2}):(\d{2})[,.](\d{3})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const milliseconds = Number(match[4]);
  if (minutes > 59 || seconds > 59) return null;
  return (((hours * 60 + minutes) * 60 + seconds) * 1000) + milliseconds;
}

function millisecondsToTimestamp(milliseconds: number): string {
  const safe = Math.max(0, Math.round(milliseconds));
  const hours = Math.floor(safe / 3_600_000);
  const minutes = Math.floor((safe % 3_600_000) / 60_000);
  const seconds = Math.floor((safe % 60_000) / 1000);
  const fraction = safe % 1000;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")},${String(fraction).padStart(3, "0")}`;
}

export function parseSrt(source: string, fps = 30): SubtitleCue[] {
  if (!Number.isFinite(fps) || fps < 1 || fps > 120) {
    throw new Error("Subtitle frame rate must be between 1 and 120.");
  }

  const blocks = source.replace(/\r/g, "").trim().split(/\n\s*\n/);
  const cues: SubtitleCue[] = [];

  for (const block of blocks) {
    const lines = block.split("\n").map((line) => line.trimEnd());
    const timingIndex = lines.findIndex((line) => line.includes("-->"));
    if (timingIndex < 0) continue;

    const timing = lines[timingIndex].split("-->");
    if (timing.length !== 2) continue;
    const startMs = timeToMilliseconds(timing[0]);
    const endMs = timeToMilliseconds(timing[1].trim().split(/\s+/)[0]);
    const text = lines.slice(timingIndex + 1).join("\n").trim();
    if (startMs === null || endMs === null || endMs <= startMs || !text) continue;

    const startFrame = Math.floor((startMs / 1000) * fps);
    const endFrame = Math.max(startFrame + 1, Math.ceil((endMs / 1000) * fps));
    cues.push({ id: createId(), startFrame, endFrame, text });
  }

  if (cues.length === 0) {
    throw new Error("No valid subtitle cues were found in this SRT file.");
  }

  return cues.sort((left, right) => left.startFrame - right.startFrame);
}

export function serializeSrt(cues: SubtitleCue[], fps = 30): string {
  if (!Number.isFinite(fps) || fps < 1 || fps > 120) {
    throw new Error("Subtitle frame rate must be between 1 and 120.");
  }

  return [...cues]
    .sort((left, right) => left.startFrame - right.startFrame)
    .map((cue, index) => {
      const startMs = (cue.startFrame / fps) * 1000;
      const endMs = (cue.endFrame / fps) * 1000;
      return [
        String(index + 1),
        `${millisecondsToTimestamp(startMs)} --> ${millisecondsToTimestamp(endMs)}`,
        cue.text,
      ].join("\n");
    })
    .join("\n\n");
}
