import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";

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
  await page.getByRole("button", { name: "Save locally" }).click();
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
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
  await page.screenshot({ path: "docs/evidence/browser-mobile.png", fullPage: true });
});

test("video timeline mounts a frame-synchronized 3D scene preview", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page.getByText("PROJECT READY")).toBeVisible();
  await page.getByRole("button", { name: "Video timeline" }).click();
  await expect(page.getByText("VIDEO SEQUENCE")).toBeVisible();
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