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
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  if (dimensions.content > dimensions.viewport + 1) {
    const overflow = await page.evaluate(() =>
      Array.from(document.querySelectorAll("body *"))
        .map((element) => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return {
            tag: element.tagName,
            className: typeof element.className === "string" ? element.className : "",
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
            clientWidth: element.clientWidth,
            scrollWidth: element.scrollWidth,
            overflowX: style.overflowX,
          };
        })
        .filter((element) => element.right > window.innerWidth + 1 || element.scrollWidth > element.clientWidth + 1)
        .sort((left, right) => right.right - left.right)
        .slice(0, 20),
    );
    console.log("mobile-overflow-debug", JSON.stringify(overflow));
  }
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