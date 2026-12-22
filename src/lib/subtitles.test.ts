import { describe, expect, it } from "vitest";
import { parseSrt, serializeSrt } from "./subtitles";

describe("SRT subtitle interchange", () => {
  it("parses cue timing and multiline subtitle text", () => {
    const cues = parseSrt(
      "1\n00:00:01,000 --> 00:00:02,500\nA story begins.\nAnd continues.\n\n2\n00:00:03,000 --> 00:00:04,000\nA new scene.",
      30,
    );
    expect(cues).toHaveLength(2);
    expect(cues[0].startFrame).toBe(30);
    expect(cues[0].endFrame).toBe(75);
    expect(cues[0].text).toBe("A story begins.\nAnd continues.");
    expect(cues[1].startFrame).toBe(90);
  });

  it("round-trips SRT text with frame-based timing", () => {
    const cues = parseSrt(
      "1\n00:00:00,000 --> 00:00:01,000\nHello world.",
      24,
    );
    const result = serializeSrt(cues, 24);
    expect(result).toContain("00:00:00,000 --> 00:00:01,000");
    expect(result).toContain("Hello world.");
  });

  it("rejects empty SRT input and invalid frame rates", () => {
    expect(() => parseSrt("not a subtitle")).toThrow("No valid subtitle");
    expect(() => parseSrt("1\n00:00:00,000 --> 00:00:01,000\nHi", 0)).toThrow("frame rate");
  });

  it("ignores malformed blocks while retaining valid cues", () => {
    const cues = parseSrt(
      "bad block\nnot timing\n\n1\n00:00:01,000 --> 00:00:02,000\nValid.",
    );
    expect(cues).toHaveLength(1);
    expect(cues[0].text).toBe("Valid.");
  });
});
