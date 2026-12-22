/**
 * @name optimize-images.ts
 * @description Generates `.webp` siblings for heavy PNG/JPG files under `public/`
 *              (max 1920px wide) and writes `src/data/webp-manifest.json`, the list
 *              of public paths that have a lighter WebP twin. Originals are kept so
 *              existing links, OG images and DB-stored paths keep working.
 *
 * Usage: npm run img:optimize            (only converts new/changed images)
 *        npm run img:optimize -- --force (re-encode everything)
 */
import { readdir, stat, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const PUBLIC_DIR = join(ROOT, "public");
const MANIFEST = join(ROOT, "src", "data", "webp-manifest.json");
const MAX_WIDTH = 1920;
const QUALITY = 80;
const MIN_BYTES = 30 * 1024;
const FORCE = process.argv.includes("--force");

/** Social/OG and favicon assets stay in their original format for crawler compatibility. */
const SKIP = new Set(["og.png", "logo.png", "favicon.ico"]);

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const full = join(dir, entry.name);
      return entry.isDirectory() ? walk(full) : Promise.resolve([full]);
    }),
  );
  return files.flat();
}

const toPublicPath = (file: string) => "/" + relative(PUBLIC_DIR, file).split(sep).join("/");

async function main(): Promise<void> {
  const files = await walk(PUBLIC_DIR);
  const manifest = new Set<string>();
  const encoded = new Set<string>();
  let savedBytes = 0;

  for (const file of files) {
    if (!/\.(png|jpe?g)$/i.test(file)) continue;
    const publicPath = toPublicPath(file);
    if (SKIP.has(publicPath.slice(1))) continue;

    const source = await stat(file);
    if (source.size < MIN_BYTES) continue;

    const target = file.replace(/\.(png|jpe?g)$/i, ".webp");
    // `photo.png` and `photo.jpg` share one `photo.webp`: the first source wins.
    if (encoded.has(target)) continue;
    encoded.add(target);
    const existing = await stat(target).catch(() => null);

    if (FORCE || !existing || existing.mtimeMs < source.mtimeMs) {
      await sharp(file)
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .webp({ quality: QUALITY, effort: 5 })
        .toFile(target);
    }

    const output = await stat(target);
    if (output.size >= source.size) continue;

    savedBytes += source.size - output.size;
    manifest.add(toPublicPath(target));
  }

  const sorted = [...manifest].sort();
  await writeFile(MANIFEST, JSON.stringify(sorted, null, 2) + "\n");
  console.log(
    `✓ ${sorted.length} WebP images in manifest, ~${(savedBytes / 1024 / 1024).toFixed(1)} MB lighter than originals`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
