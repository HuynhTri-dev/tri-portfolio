/**
 * @name forest.worker.ts
 * @description Generates forest geometry off the main thread and transfers the buffers back.
 */
import { buildForestAssets, type GeometryDetail } from "./geometry";

self.onmessage = (event: MessageEvent<GeometryDetail>) => {
  const assets = buildForestAssets(event.data);
  const buffers = Object.values(assets.meshes).flatMap((mesh) => [
    mesh.position.buffer,
    mesh.normal.buffer,
    mesh.color.buffer,
    mesh.fx.buffer,
  ]);
  self.postMessage(assets, { transfer: buffers as ArrayBuffer[] });
};
