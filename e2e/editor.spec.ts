import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

function createWavBuffer(durationSeconds = 0.5): Buffer {
  const sampleRate = 8_000;
  const sampleCount = Math.floor(sampleRate * durationSeconds);
  const dataLength = sampleCount * 2;
  const buffer = Buffer.alloc(44 + dataLength);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataLength, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataLength, 40);
  for (let index = 0; index < sampleCount; index += 1) {
    const sample = Math.round(Math.sin((2 * Math.PI * 440 * index) / sampleRate) * 2_000);
    buffer.writeInt16LE(sample, 44 + index * 2);
  }
  return buffer;
}


test.beforeAll(async () => {
  await mkdir("docs/evidence", { recursive: true });
});

test("desktop editor creates, saves, and restores a scene object", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page.getByText("PROJECT READY")).toBeVisible();
  const viewportCanvas = page.locator(".viewport-frame canvas").first();
  await expect(viewportCanvas).toBeVisible();

  const objectRows = page.locator(".hierarchy-item");
  const initialCount = await objectRows.count();
  await page.locator(".add-trigger").click();
  await page.locator(".add-menu").getByRole("button").filter({ hasText: "Cube" }).click();
  await expect(objectRows).toHaveCount(initialCount + 1);
  await page.locator('button[title="Save locally"]').click();
  await expect(page.getByText("Saved locally")).toBeVisible();
  await page.screenshot({ path: "docs/evidence/browser-desktop.png", fullPage: true });

  await page.reload();
  await expect(page.getByText("PROJECT READY")).toBeVisible();
  await expect(objectRows).toHaveCount(initialCount + 1);
  expect(pageErrors).toEqual([]);
});

test("mobile editor remains usable without horizontal page overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByText("PROJECT READY")).toBeVisible();
  await expect(page.locator(".viewport-frame canvas").first()).toBeVisible();
  const propertiesDock = page.locator(".right-dock");
  await expect(propertiesDock).toHaveClass(/closed/);
  const dimensions = await page.evaluate(() => {
    const measure = (selector: string) => {
      const element = document.querySelector<HTMLElement>(selector);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return {
        left: Math.round(rect.left),
        right: Math.round(rect.right),
        width: Math.round(rect.width),
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
        position: style.position,
        overflowX: style.overflowX,
        transform: style.transform,
      };
    };
    return {
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
      root: measure("#root"),
      studio: measure(".studio"),
      workspace: measure(".workspace"),
      mainStage: measure(".main-stage"),
      rightDock: measure(".right-dock"),
    };
  });
  console.log("mobile-layout-debug", JSON.stringify(dimensions));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
  const canvasBounds = await page.locator(".viewport-frame canvas").first().boundingBox();
  expect(canvasBounds?.width ?? 0).toBeGreaterThan(280);
  await page.screenshot({ path: "docs/evidence/browser-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Toggle properties panel" }).click();
  await expect(propertiesDock).toHaveClass(/open/);
  await page.getByRole("button", { name: "Toggle properties panel" }).click();
  await expect(propertiesDock).toHaveClass(/closed/);
});

test("video timeline mounts a frame-synchronized 3D scene preview", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page.getByText("PROJECT READY")).toBeVisible();
  await page.getByRole("button", { name: "Video timeline" }).click();
  await expect(page.locator(".video-timeline-title")).toBeVisible();
  await page.getByRole("button", { name: /Add scene/ }).click();
  const previewCanvas = page.locator(".remotion-preview-wrap canvas").first();
  await expect(previewCanvas).toBeVisible({ timeout: 30_000 });
  const hasWebGL = await previewCanvas.evaluate((canvas) => {
    const element = canvas as HTMLCanvasElement;
    return Boolean(element.getContext("webgl2") || element.getContext("webgl"));
  });
  expect(hasWebGL).toBe(true);
  await page.screenshot({ path: "docs/evidence/browser-video-preview.png", fullPage: true });
  expect(pageErrors).toEqual([]);
});

test("exports a playable video with synchronized audio and burned-in subtitles", async ({ page }) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page.getByText("PROJECT READY")).toBeVisible();
  await page.getByRole("button", { name: "Video timeline" }).click();
  await page.getByRole("button", { name: /Add scene/ }).click();

  const clipDuration = page.getByRole("spinbutton", { name: "Duration for Scene clip" });
  await clipDuration.fill("30");
  await expect(clipDuration).toHaveValue("30");

  await page.locator('input[type="file"][accept="audio/*"]').setInputFiles({
    name: "narration.wav",
    mimeType: "audio/wav",
    buffer: createWavBuffer(),
  });
  await expect(page.locator(".video-status")).toContainText("Imported narration.wav");
  await expect(page.getByRole("spinbutton", { name: "Start frame for narration" })).toHaveValue("0");

  await page.locator('input[type="file"][accept=".srt,text/plain"]').setInputFiles({
    name: "captions.srt",
    mimeType: "text/plain",
    buffer: Buffer.from("1\n00:00:00,000 --> 00:00:00,500\nBrowser export verification\n", "utf8"),
  });
  await expect(page.locator(".video-status")).toContainText("Imported 1 subtitle cue");
  const sequenceScrubber = page.locator(".video-preview-row input[type='range']");
  await sequenceScrubber.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".video-subtitle-preview")).toContainText("Browser export verification");
  for (let frame = 0; frame < 15; frame += 1) {
    await page.keyboard.press("ArrowRight");
  }
  await expect(page.locator(".video-subtitle-preview")).not.toContainText("Browser export verification");

  const downloadPromise = page.waitForEvent("download", { timeout: 180_000 });
  await page.getByRole("button", { name: "Export Video" }).click();
  await expect(page.locator(".video-status")).toContainText(/export complete/i, { timeout: 180_000 });
  const download = await downloadPromise;
  const filename = download.suggestedFilename();
  expect(filename).toMatch(/\.(mp4|webm)$/i);
  await download.saveAs(join("docs/evidence", filename));
  expect(pageErrors).toEqual([]);
});

test("falls back to a playable WebM when MP4 codecs are unavailable", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    const scope = window as any;
    if (scope.VideoEncoder?.isConfigSupported) {
      const original = scope.VideoEncoder.isConfigSupported.bind(scope.VideoEncoder);
      scope.VideoEncoder.isConfigSupported = async (config: any) =>
        String(config.codec).toLowerCase().startsWith("avc1")
          ? { supported: false, config }
          : original(config);
    }
    if (scope.AudioEncoder?.isConfigSupported) {
      const original = scope.AudioEncoder.isConfigSupported.bind(scope.AudioEncoder);
      scope.AudioEncoder.isConfigSupported = async (config: any) =>
        String(config.codec).toLowerCase().startsWith("mp4a")
          ? { supported: false, config }
          : original(config);
    }
  });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page.getByText("PROJECT READY")).toBeVisible();
  await page.getByRole("button", { name: "Video timeline" }).click();
  await page.getByRole("button", { name: /Add scene/ }).click();
  await page.getByRole("spinbutton", { name: "Duration for Scene clip" }).fill("30");
  await page.locator('input[type="file"][accept="audio/*"]').setInputFiles({
    name: "narration.wav",
    mimeType: "audio/wav",
    buffer: createWavBuffer(),
  });
  await expect(page.locator(".video-status")).toContainText("Imported narration.wav");
  await page.locator('input[type="file"][accept=".srt,text/plain"]').setInputFiles({
    name: "captions.srt",
    mimeType: "text/plain",
    buffer: Buffer.from("1\n00:00:00,000 --> 00:00:00,500\nWebM fallback caption\n", "utf8"),
  });
  await expect(page.locator(".video-status")).toContainText("Imported 1 subtitle cue");
  const sequenceScrubber = page.locator(".video-preview-row input[type='range']");
  await sequenceScrubber.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".video-subtitle-preview")).toContainText("WebM fallback caption");

  const downloadPromise = page.waitForEvent("download", { timeout: 180_000 });
  await page.getByRole("button", { name: "Export Video" }).click();
  await expect(page.locator(".video-status")).toContainText(/export complete/i, { timeout: 180_000 });
  const download = await downloadPromise;
  const filename = download.suggestedFilename();
  expect(filename.toLowerCase().endsWith(".webm")).toBe(true);
  await download.saveAs(join("docs/evidence", filename));
});

test("cancels an active export without leaving the editor busy", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page.getByText("PROJECT READY")).toBeVisible();
  await page.getByRole("button", { name: "Video timeline" }).click();
  await page.getByRole("button", { name: /Add scene/ }).click();
  await page.getByRole("spinbutton", { name: "Duration for Scene clip" }).fill("600");
  await page.getByRole("button", { name: "Export Video" }).click();
  await expect(page.locator(".video-status")).toContainText(/Rendering (MP4|WEBM):/, { timeout: 60_000 });
  await page.locator(".cancel-export-button").click();
  await expect(page.locator(".video-status")).toContainText("Video export cancelled.", { timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Export Video" })).toBeEnabled();
  await expect(page.locator(".viewport-frame canvas").first()).toBeVisible();
});

test("reports encoder memory failures without crashing the editor", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.addInitScript(() => {
    const scope = window as any;
    const encoderPrototype = scope.VideoEncoder?.prototype;
    if (encoderPrototype) {
      try {
        Object.defineProperty(encoderPrototype, "encode", {
          configurable: true,
          value: () => {
            throw new RangeError("Simulated encoder memory limit");
          },
        });
      } catch {
        // The browser may expose a non-configurable native method.
      }
    }
  });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page.getByText("PROJECT READY")).toBeVisible();
  await page.getByRole("button", { name: "Video timeline" }).click();
  await page.getByRole("button", { name: /Add scene/ }).click();
  await page.getByRole("spinbutton", { name: "Duration for Scene clip" }).fill("30");
  await page.getByRole("button", { name: "Export Video" }).click();
  await expect(page.locator(".video-status")).toContainText(/ran out of memory.*lower resolution/i, { timeout: 60_000 });
  await expect(page.locator(".viewport-frame canvas").first()).toBeVisible();
  expect(pageErrors).toEqual([]);
});
