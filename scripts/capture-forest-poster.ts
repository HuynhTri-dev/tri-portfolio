/**
 * @name capture-forest-poster.ts
 * @description Photographs the 3D forest's first backdrop frame and writes the WebP posters
 *              shown while the scene loads (and whenever WebGL is unavailable).
 *
 * Usage: start the site, then `npm run forest:poster [-- http://localhost:4321/]`
 */
import { mkdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const url = process.argv[2] ?? "http://localhost:4321/";
const outputDir = join(process.cwd(), "public", "images", "forest");
const shots = [
  { name: "forest-landscape", width: 1600, height: 900 },
  { name: "forest-portrait", width: 720, height: 1440 },
];

await mkdir(outputDir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] });
for (const { name, width, height } of shots) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(url);
  await page.waitForSelector("#system-depth-canvas.is-visible");
  await page.addStyleTag({
    content: `body > :not(.system-depth-container), .system-depth-overlay { visibility: hidden !important; }`,
  });
  await page.waitForTimeout(1600);
  const file = join(outputDir, `${name}.webp`);
  await sharp(await page.screenshot()).webp({ quality: 62, effort: 6 }).toFile(file);
  console.log(`✓ ${name}.webp ${Math.round((await stat(file)).size / 1024)} KB`);
  await page.close();
}
await browser.close();
