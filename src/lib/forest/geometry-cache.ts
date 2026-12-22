/**
 * @name geometry-cache.ts
 * @description Loads forest geometry from IndexedDB, or builds it in a Web Worker and stores
 *              it for the next visit. Every storage failure falls back to generating again.
 */
import type { ForestAssets, GeometryDetail } from "./geometry";
import { GEOMETRY_VERSION } from "./layout";

const DB_NAME = "forest-geometry";
const STORE = "assets";

export interface GeometryResult {
  assets: ForestAssets;
  source: "cache" | "worker" | "main";
  milliseconds: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("blocked"));
  });
}

async function readCache(key: string): Promise<ForestAssets | null> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve) => {
      const request = db.transaction(STORE).objectStore(STORE).get(key);
      request.onsuccess = () => resolve((request.result as ForestAssets) ?? null);
      request.onerror = () => resolve(null);
    }).finally(() => db.close()) as ForestAssets | null;
  } catch {
    return null;
  }
}

async function writeCache(key: string, assets: ForestAssets): Promise<void> {
  try {
    const db = await openDatabase();
    const transaction = db.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    const keys = store.getAllKeys();
    keys.onsuccess = () => {
      // Drop geometry written by older generator versions.
      for (const existing of keys.result) {
        if (!String(existing).startsWith(`v${GEOMETRY_VERSION}:`)) store.delete(existing);
      }
      store.put(assets, key);
    };
    transaction.oncomplete = transaction.onabort = () => db.close();
  } catch {
    // Private mode or full storage: the forest still works, it is just rebuilt next time.
  }
}

function buildInWorker(detail: GeometryDetail): Promise<ForestAssets> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./forest.worker.ts", import.meta.url), { type: "module" });
    const finish = (action: () => void) => {
      worker.terminate();
      action();
    };
    worker.onmessage = (event: MessageEvent<ForestAssets>) => finish(() => resolve(event.data));
    worker.onerror = () => finish(() => reject(new Error("Forest worker failed")));
    worker.postMessage(detail);
  });
}

export async function loadForestAssets(detail: GeometryDetail): Promise<GeometryResult> {
  const started = performance.now();
  const done = (assets: ForestAssets, source: GeometryResult["source"]): GeometryResult => {
    // Shows up in the browser's Performance panel, which makes the cache easy to check.
    const { duration } = performance.measure("forest-geometry", { start: started, detail: { source } });
    return { assets, source, milliseconds: duration };
  };

  const key = `v${GEOMETRY_VERSION}:${detail}`;
  // Generators change constantly during development, so only production reads the cache.
  const cached = import.meta.env.DEV ? null : await readCache(key);
  if (cached) return done(cached, "cache");

  let result: GeometryResult;
  try {
    result = done(await buildInWorker(detail), "worker");
  } catch {
    const { buildForestAssets } = await import("./geometry");
    result = done(buildForestAssets(detail), "main");
  }
  void writeCache(key, result.assets);
  return result;
}
