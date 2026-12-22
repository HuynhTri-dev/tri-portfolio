/**
 * @name geometry.ts
 * @description Procedural low-poly meshes for the cybernetic forest: giant circuit trees,
 *              terrain, stream, walkways, stations and drones. Runs in the Web Worker.
 */
import {
  CHUNK_COUNT,
  MOAT_RADIUS,
  PLAZA_HEIGHT,
  PLAZA_RADIUS,
  PATH_HALF_WIDTH,
  STATION_PAD_RADIUS,
  TERRAIN_CHUNKS,
  WATER_LEVEL,
  WORLD,
  bridgeHeight,
  chunkOf,
  createForestLayout,
  createRandom,
  groundHeight,
  pathDistance,
  riverDistance,
  riverX,
  smoothstep,
  type Bridge,
  type ForestLayout,
  type HeroTree,
  type Point,
  type Station,
} from "./layout";
import { MeshBuilder, mixRgb, rgb, type PackedMesh, type Rgb, type Vec3 } from "./mesh-builder";

/** 0 = phone-friendly, 1 = full detail. */
export type GeometryDetail = 0 | 1;
export type ForestMeshes = Record<string, PackedMesh>;

export interface ForestAssets {
  layout: ForestLayout;
  meshes: ForestMeshes;
}


const C = {
  barkDark: rgb(0x4b3122),
  bark: rgb(0x7a5136),
  barkLight: rgb(0xa06f49),
  moss: rgb(0x5c7a3a),
  leafDeep: rgb(0x2a5c40),
  leaf: rgb(0x4a8a4a),
  leafLight: rgb(0x8bb75f),
  grassDeep: rgb(0x2f5a35),
  grass: rgb(0x5a8a43),
  grassLight: rgb(0x7da356),
  soil: rgb(0x6f5a3c),
  riverbed: rgb(0x4a4a3c),
  stone: rgb(0x7f8a80),
  stoneDark: rgb(0x4d5650),
  steel: rgb(0x9aa8a4),
  steelDark: rgb(0x46534f),
  steelLight: rgb(0xd3ddd8),
  copper: rgb(0x9c6444),
  copperLight: rgb(0xc98f63),
  glass: rgb(0x9fd8dd),
  signal: rgb(0x8ff5d0),
  flower: rgb(0xe3a45f),
};

const polar = (angle: number, radius: number, y: number): Vec3 => [
  Math.cos(angle) * radius,
  y,
  Math.sin(angle) * radius,
];

// ---------------------------------------------------------------------------
// Vegetation
// ---------------------------------------------------------------------------

const TRUNK_HEIGHT = 11.5;

/** Buttressed trunk radius in tree space, shared by bark, traces and attachments. */
function trunkRadius(angle: number, y: number, phase: number): number {
  const taper = 1.12 - 0.5 * Math.min(1, y / TRUNK_HEIGHT);
  const flare = 1.25 * Math.exp(-Math.max(0, y) * 0.72);
  const ribs = 1 + (0.06 + 0.2 * Math.exp(-Math.max(0, y) * 0.4)) * Math.cos(angle * 6 + phase);
  return (taper + flare) * ribs;
}

/** `lod` keeps the same silhouette with about a third of the triangles, for misty distances. */
function buildGiantTree(variant: number, detail: GeometryDetail, lod = false): PackedMesh {
  const random = createRandom(911 + variant * 77);
  const mesh = new MeshBuilder(random);
  const between = (min: number, max: number) => min + random() * (max - min);
  const phase = variant * 1.7;
  const sides = lod ? 7 : detail ? 18 : 12;

  // Trunk
  const rings = lod
    ? [-0.8, 0.6, 2.2, 5, TRUNK_HEIGHT]
    : [-0.8, 0.2, 0.9, 1.8, 3.2, 5.2, 7.6, 9.8, TRUNK_HEIGHT];
  const bark = (angle: number, y: number): Rgb => {
    const rib = Math.cos(angle * 6 + phase) * 0.5 + 0.5;
    const base = mixRgb(C.barkDark, C.barkLight, 0.22 + rib * 0.5);
    return mixRgb(C.moss, base, smoothstep(-0.2, 1.5, y + rib * 0.5));
  };
  for (let ring = 1; ring < rings.length; ring++) {
    for (let side = 0; side < sides; side++) {
      const a0 = (side / sides) * Math.PI * 2;
      const a1 = ((side + 1) / sides) * Math.PI * 2;
      const y0 = rings[ring - 1];
      const y1 = rings[ring];
      mesh.quad(
        polar(a0, trunkRadius(a0, y0, phase), y0),
        polar(a1, trunkRadius(a1, y0, phase), y0),
        polar(a1, trunkRadius(a1, y1, phase), y1),
        polar(a0, trunkRadius(a0, y1, phase), y1),
        { color: bark((a0 + a1) / 2, (y0 + y1) / 2), jitter: 0.12 },
        [0, (y0 + y1) / 2, 0],
      );
    }
  }

  // Roots with steel cuffs, as in the concept's front view
  const rootCount = detail ? 8 : 6;
  for (let i = 0; i < rootCount; i++) {
    const angle = (i / rootCount) * Math.PI * 2 + between(-0.2, 0.2);
    const bend = angle + between(-0.3, 0.3);
    const reach = between(3.7, 4.9);
    const points: Vec3[] = [
      polar(angle, 1.15, 2.1),
      polar(angle, 1.95, 1.05),
      polar(bend, 2.8, 0.42),
      polar(bend + (bend - angle) * 0.5, reach, -0.35),
    ];
    mesh.tube(points, [0.5, 0.52, 0.36, 0.1], lod ? 3 : detail ? 6 : 5, {
      color: mixRgb(C.bark, C.barkLight, random() * 0.6),
      jitter: 0.14,
    });
    if (!lod && i % 3 === variant % 3) {
      const cuff = (t: number): Vec3 => [
        points[1][0] + (points[2][0] - points[1][0]) * t,
        points[1][1] + (points[2][1] - points[1][1]) * t,
        points[1][2] + (points[2][2] - points[1][2]) * t,
      ];
      mesh.tube([cuff(0.15), cuff(0.75)], [0.6, 0.54], 7, { color: C.steel, jitter: 0.12 });
      mesh.tube([cuff(0.38), cuff(0.5)], [0.64, 0.62], 7, { color: C.signal, jitter: 0, glow: 1 });
    }
  }

  // Branches and layered canopy
  const clumps: { center: Vec3; size: number }[] = [];
  const branchCount = detail ? 7 : 5;
  for (let i = 0; i < branchCount; i++) {
    const angle = (i / branchCount) * Math.PI * 2 + between(-0.25, 0.25) + variant;
    const startY = between(7.2, 10.6);
    const reach = between(4.2, 6.2);
    const rise = between(2.2, 4.4);
    const elbow = polar(angle + 0.12, reach * 0.48, startY + rise * 0.35);
    const tip = polar(angle, reach, startY + rise);
    mesh.tube([polar(angle, 0.45, startY - 0.6), elbow, tip], [0.46, 0.3, 0.12], lod ? 3 : 5, {
      color: C.bark,
      jitter: 0.12,
    });
    const twig = polar(angle + 0.62, reach * 0.82, startY + rise * 0.95);
    if (!lod) mesh.tube([elbow, twig], [0.2, 0.07], 4, { color: C.bark, jitter: 0.12 });
    clumps.push({ center: tip, size: between(2.3, 3) });
    if (detail) clumps.push({ center: twig, size: between(1.6, 2.2) });
  }
  for (let i = 0; i < (detail ? 5 : 3); i++) {
    const angle = (i / (detail ? 5 : 3)) * Math.PI * 2 + variant * 0.8;
    clumps.push({ center: polar(angle, between(1.4, 2.8), between(13.8, 15.4)), size: between(2.5, 3.2) });
  }
  clumps.push({ center: [0, 16.4, 0], size: 2.8 });

  for (const { center, size } of clumps) {
    const height = smoothstep(9, 17, center[1]);
    mesh.blob(center, [size, size * 0.74, size], lod ? 0 : 1, lod ? 0.08 : 0.17, (up) => ({
      color:
        up > 0.15
          ? mixRgb(C.leaf, C.leafLight, (up - 0.1) * 0.85 + height * 0.25)
          : mixRgb(C.leafDeep, C.leaf, up * 0.6 + 0.5 + height * 0.3),
      jitter: 0.13,
      sway: 0.35 + height * 0.65,
    }));
  }

  // Printed-circuit traces climbing from the roots
  const traceCount = lod ? 4 : detail ? 9 : 6;
  for (let i = 0; i < traceCount; i++) {
    let angle = (i / traceCount) * Math.PI * 2 + between(-0.12, 0.12);
    let y = between(0.5, 1.4);
    const corners: { angle: number; y: number }[] = [{ angle, y }];
    const top = between(5.5, 9.6);
    while (y < top) {
      y += between(0.9, 1.9);
      corners.push({ angle, y });
      const turn = (random() < 0.5 ? -1 : 1) * between(0.16, 0.34);
      angle += turn;
      y += Math.abs(turn) * 1.3;
      corners.push({ angle, y });
    }
    const points: Vec3[] = [];
    corners.forEach((corner, index) => {
      if (index > 0) {
        const previous = corners[index - 1];
        const steps = Math.max(1, Math.round((corner.y - previous.y) / 0.7));
        for (let step = 1; step < steps; step++) {
          const t = step / steps;
          const a = previous.angle + (corner.angle - previous.angle) * t;
          const h = previous.y + (corner.y - previous.y) * t;
          points.push(polar(a, trunkRadius(a, h, phase) + 0.09, h));
        }
      }
      points.push(polar(corner.angle, trunkRadius(corner.angle, corner.y, phase) + 0.09, corner.y));
    });
    mesh.trace(points, (index) => [points[index][0], 0, points[index][2]], 0.1, C.signal, 1 + i * 2.7);
    const end = points[points.length - 1];
    mesh.box(end, [0.24, 0.24, 0.24], { color: C.signal, jitter: 0, glow: 1 + i }, -angle);
  }

  if (lod) return mesh.build();

  // Bolted service panels
  for (let i = 0; i < 3; i++) {
    const angle = i * 2.2 + variant * 1.1;
    const y = 2.8 + i * 1.7;
    const radius = trunkRadius(angle, y, phase);
    mesh.box(polar(angle, radius, y), [0.3, between(0.9, 1.5), 0.62], { color: C.steelDark, jitter: 0.15 }, -angle);
    mesh.box(polar(angle, radius + 0.12, y + 0.15), [0.16, 0.28, 0.3], { color: C.signal, jitter: 0, glow: 3 + i }, -angle);
  }
  return mesh.build();
}

/** Silhouette tree for the misty backdrop beyond the walkable area. */
function buildFarTree(): PackedMesh {
  const mesh = new MeshBuilder(createRandom(404));
  mesh.prism([0, -1, 0], 1.9, 0.75, 13, 6, { color: C.bark, jitter: 0.1 });
  const clumps: [Vec3, number][] = [
    [[-3, 12, 0.6], 3.4],
    [[3.1, 12.6, -0.8], 3.5],
    [[0.4, 12.4, 3], 3.1],
    [[0, 15.4, 0], 3.7],
  ];
  for (const [center, size] of clumps) {
    mesh.blob(center, [size, size * 0.64, size], 0, 0.12, (up) => ({
      color: mixRgb(C.leafDeep, C.leaf, up * 0.5 + 0.5),
      jitter: 0.1,
    }));
  }
  return mesh.build();
}

function buildSapling(): PackedMesh {
  const mesh = new MeshBuilder(createRandom(505));
  const paint = (up: number) => ({
    color: mixRgb(C.leaf, C.leafLight, up * 0.5 + 0.4),
    jitter: 0.12,
    sway: 0.7,
  });
  mesh.tube([[0, -0.3, 0], [0.12, 1.5, 0.05], [-0.1, 3, 0.1]], [0.22, 0.14, 0.09], 5, { color: C.bark, jitter: 0.12 });
  mesh.tube([[0.1, 1.7, 0], [1, 2.8, 0.3]], [0.1, 0.05], 4, { color: C.bark });
  mesh.tube([[0, 2.1, 0], [-0.9, 3.1, -0.5]], [0.09, 0.04], 4, { color: C.bark });
  mesh.blob([1.05, 3, 0.3], [1.15, 0.42, 1.05], 0, 0.14, paint);
  mesh.blob([-0.95, 3.3, -0.5], [1.2, 0.42, 1.1], 0, 0.14, paint);
  mesh.blob([0, 3.75, 0.2], [1.5, 0.5, 1.4], 1, 0.12, paint);
  return mesh.build();
}

function addBlades(
  mesh: MeshBuilder,
  random: () => number,
  count: number,
  length: number,
  width: number,
  lean: number,
): void {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + random() * 0.5;
    const size = length * (0.7 + random() * 0.5);
    const reach = size * lean;
    const side = polar(angle + Math.PI / 2, width, 0);
    const middle = polar(angle, reach * 0.4, size * 0.55);
    const tip = polar(angle, reach, size * (1 - lean * 0.35));
    const left: Vec3 = [side[0], -0.05, side[2]];
    const right: Vec3 = [-side[0], -0.05, -side[2]];
    const wideLeft: Vec3 = [middle[0] + side[0], middle[1], middle[2] + side[2]];
    const wideRight: Vec3 = [middle[0] - side[0], middle[1], middle[2] - side[2]];
    const low = { color: mixRgb(C.grassDeep, C.grass, 0.55), jitter: 0.1, sway: 0.15, softLight: true };
    const high = { color: mixRgb(C.grass, C.grassLight, 0.3 + random() * 0.7), jitter: 0.1, sway: 0.4, softLight: true };
    // Both sides are real faces, so the shared material can keep back-face culling on.
    for (const inside of [polar(angle, 50, -20), polar(angle, -50, 20)]) {
      mesh.quad(left, right, wideRight, wideLeft, low, inside);
      mesh.tri(wideLeft, wideRight, tip, high, inside);
    }
  }
}

function buildBush(): PackedMesh {
  const random = createRandom(606);
  const mesh = new MeshBuilder(random);
  const paint = (up: number) => ({
    color: mixRgb(C.leafDeep, C.grassLight, up * 0.45 + 0.4),
    jitter: 0.14,
    sway: 0.25,
  });
  mesh.blob([0, 0.45, 0], [0.95, 0.75, 0.9], 0, 0.16, paint);
  mesh.blob([0.75, 0.3, 0.3], [0.65, 0.5, 0.6], 0, 0.16, paint);
  addBlades(mesh, random, 5, 1.35, 0.06, 0.75);
  return mesh.build();
}

function buildTuft(): PackedMesh {
  const random = createRandom(707);
  const mesh = new MeshBuilder(random);
  addBlades(mesh, random, 7, 0.55, 0.026, 0.6);
  return mesh.build();
}

function buildRock(): PackedMesh {
  const mesh = new MeshBuilder(createRandom(808));
  mesh.blob([0, 0.2, 0], [1, 0.72, 0.85], 1, 0.12, (up) => ({
    color: up > 0.55 ? mixRgb(C.stone, C.moss, 0.7) : mixRgb(C.stoneDark, C.stone, up * 0.5 + 0.5),
    jitter: 0.12,
  }));
  return mesh.build();
}

// ---------------------------------------------------------------------------
// Terrain and water
// ---------------------------------------------------------------------------

function buildTerrain(layout: ForestLayout): PackedMesh[] {
  const random = createRandom(123);
  const { heights, nx, nz } = layout;
  const canopies = [...layout.trees.flat(), ...layout.farTrees];
  const chunks: PackedMesh[] = [];
  const rowsPerChunk = (nz - 1) / TERRAIN_CHUNKS;

  const paint = (x: number, y: number, z: number): Rgb => {
    const water = riverDistance(x, z);
    const patch = Math.sin(x * 0.31 + z * 0.17) * 0.5 + Math.sin(z * 0.43 - x * 0.12) * 0.5;
    let color = mixRgb(C.grass, C.grassLight, 0.35 + patch * 0.4);
    // Soft contact shade under every crown replaces real-time shadow maps.
    let shade = 0;
    for (const tree of canopies) {
      const dx = x - tree.x;
      const dz = z - tree.z;
      const reach = 8 * tree.scale;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
      shade = Math.max(shade, 1 - smoothstep(1.5, reach, Math.hypot(dx, dz)));
    }
    color = mixRgb(color, C.grassDeep, shade * 0.85);
    color = mixRgb(C.soil, color, smoothstep(2.5, 4.4, water + patch * 0.4));
    color = mixRgb(C.riverbed, color, smoothstep(1.4, 2.8, water));
    const trail = pathDistance(layout, x, z);
    return mixRgb(C.soil, color, smoothstep(0.9, 2.6, trail + patch * 0.3) * 0.75 + 0.25 * smoothstep(-1, 0, y));
  };

  for (let chunk = 0; chunk < TERRAIN_CHUNKS; chunk++) {
    const mesh = new MeshBuilder(random);
    for (let iz = chunk * rowsPerChunk; iz < (chunk + 1) * rowsPerChunk; iz++) {
      for (let ix = 0; ix < nx - 1; ix++) {
        const at = (ox: number, oz: number): Vec3 => [
          (ix + ox) * WORLD.cell - WORLD.halfX,
          heights[(iz + oz) * nx + ix + ox],
          (iz + oz) * WORLD.cell - WORLD.halfZ,
        ];
        const [a, b, c, d] = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)];
        const below: Vec3 = [a[0], -100, a[2]];
        for (const face of [
          [a, b, c],
          [b, c, d],
        ]) {
          const x = (face[0][0] + face[1][0] + face[2][0]) / 3;
          const y = (face[0][1] + face[1][1] + face[2][1]) / 3;
          const z = (face[0][2] + face[1][2] + face[2][2]) / 3;
          mesh.tri(face[0], face[1], face[2], { color: paint(x, y, z), jitter: 0.07 }, below);
        }
      }
    }
    chunks.push(mesh.build());
  }
  return chunks;
}

/** Water sheets store (across, along) in `fx` for the flow shader. */
function buildWater(): PackedMesh {
  const position: number[] = [];
  const fx: number[] = [];
  const half = 4;
  const strip = (count: number, at: (index: number) => { x: number; z: number; nx: number; nz: number; along: number }, y: number) => {
    for (let i = 0; i < count; i++) {
      const p = at(i);
      const q = at(i + 1);
      const corner = (s: typeof p, across: number) => {
        position.push(s.x + s.nx * half * across, y, s.z + s.nz * half * across);
        fx.push(across, s.along);
      };
      for (const [from, to] of [
        [-1, 0],
        [0, 1],
      ]) {
        corner(p, from); corner(q, from); corner(q, to);
        corner(p, from); corner(q, to); corner(p, to);
      }
    }
  };
  const arm = (zStart: number, zEnd: number) => {
    const count = Math.round(Math.abs(zEnd - zStart) / 2);
    strip(
      count,
      (index) => {
        const z = zStart + ((zEnd - zStart) * index) / count;
        const slope = riverX(z + 0.5) - riverX(z - 0.5);
        const length = Math.hypot(1, slope);
        return { x: riverX(z), z, nx: 1 / length, nz: -slope / length, along: z };
      },
      WATER_LEVEL,
    );
  };
  arm(WORLD.halfZ, MOAT_RADIUS - 1);
  arm(-MOAT_RADIUS + 1, -WORLD.halfZ);
  strip(
    56,
    (index) => {
      const angle = -(index / 56) * Math.PI * 2;
      return {
        x: Math.cos(angle) * MOAT_RADIUS,
        z: Math.sin(angle) * MOAT_RADIUS,
        nx: Math.cos(angle),
        nz: Math.sin(angle),
        along: angle * MOAT_RADIUS,
      };
    },
    WATER_LEVEL + 0.015,
  );
  // Normals and colours are unused by the water shader but keep one vertex layout.
  const vertices = position.length / 3;
  return {
    position: new Float32Array(position),
    normal: new Int8Array(vertices * 4),
    color: new Uint8Array(vertices * 4),
    fx: new Float32Array(fx),
  };
}

// ---------------------------------------------------------------------------
// Structures
// ---------------------------------------------------------------------------

const UP = (): Vec3 => [0, 1, 0];

function addPath(
  mesh: (x: number, z: number) => MeshBuilder,
  layout: ForestLayout,
  path: Point[],
  detail: GeometryDetail,
): void {
  const samples: { x: number; z: number; sx: number; sz: number }[] = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.round(length / (detail ? 1.1 : 1.7)));
    const sx = -(b.z - a.z) / length;
    const sz = (b.x - a.x) / length;
    for (let step = i === 1 ? 0 : 1; step <= steps; step++) {
      const t = step / steps;
      samples.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, sx, sz });
    }
  }
  const hidden = (x: number, z: number) =>
    Math.hypot(x, z) < PLAZA_RADIUS + 0.5 ||
    layout.stations.some((s) => Math.hypot(x - s.x, z - s.z) < STATION_PAD_RADIUS - 0.4) ||
    layout.bridges.some((bridge) => bridgeHeight(bridge, x, z) !== null);

  const edge = (s: (typeof samples)[number], offset: number, lift: number): Vec3 => {
    const x = s.x + s.sx * offset;
    const z = s.z + s.sz * offset;
    return [x, groundHeight(layout, x, z) + lift, z];
  };
  for (let i = 1; i < samples.length; i++) {
    const p = samples[i - 1];
    const q = samples[i];
    const mx = (p.x + q.x) / 2;
    const mz = (p.z + q.z) / 2;
    if (hidden(mx, mz)) continue;
    const target = mesh(mx, mz);
    const below: Vec3 = [mx, -100, mz];
    const lanes = [-PATH_HALF_WIDTH, -0.72, 0.72, PATH_HALF_WIDTH];
    for (let lane = 1; lane < lanes.length; lane++) {
      const rim = lane !== 2;
      target.quad(
        edge(p, lanes[lane - 1], 0.1), edge(q, lanes[lane - 1], 0.1),
        edge(q, lanes[lane], 0.1), edge(p, lanes[lane], 0.1),
        { color: rim ? C.stoneDark : mixRgb(C.copper, C.stone, 0.35), jitter: 0.1 },
        below,
      );
    }
    for (const side of [-0.8, 0.8]) {
      target.trace([edge(p, side, 0.14), edge(q, side, 0.14)], UP, 0.07, C.signal, 1 + i * 1.1);
    }
  }
}

function addBridge(mesh: MeshBuilder, bridge: Bridge): void {
  const segments = 9;
  const dx = bridge.b.x - bridge.a.x;
  const dz = bridge.b.z - bridge.a.z;
  const length = Math.hypot(dx, dz);
  const sx = -dz / length;
  const sz = dx / length;
  const at = (index: number, offset: number, lift: number): Vec3 => {
    const t = index / segments;
    const y = bridge.ya + (bridge.yb - bridge.ya) * t + bridge.arch * 4 * t * (1 - t);
    return [bridge.a.x + dx * t + sx * offset, y + lift, bridge.a.z + dz * t + sz * offset];
  };
  const w = bridge.halfWidth;
  for (let i = 0; i < segments; i++) {
    const middle = at(i + 0.5, 0, -0.12);
    const plank = { color: i % 2 ? C.stone : C.steel, jitter: 0.08 };
    const under = { color: C.copper, jitter: 0.1 };
    mesh.quad(at(i, -w, 0), at(i + 1, -w, 0), at(i + 1, w, 0), at(i, w, 0), plank, middle);
    mesh.quad(at(i, -w, -0.25), at(i + 1, -w, -0.25), at(i + 1, w, -0.25), at(i, w, -0.25), under, middle);
    for (const side of [-w, w]) {
      mesh.quad(at(i, side, 0), at(i + 1, side, 0), at(i + 1, side, -0.25), at(i, side, -0.25), under, middle);
    }
  }
  for (const side of [-w, w]) {
    const rail = Array.from({ length: segments + 1 }, (_, i) => at(i, side, 0.95));
    mesh.tube(rail, rail.map(() => 0.05), 4, { color: C.steelLight, jitter: 0.05 });
    for (let i = 0; i <= segments; i += 1.5) {
      mesh.tube([at(i, side, -0.1), at(i, side, 0.95)], [0.04, 0.04], 4, { color: C.steelDark });
    }
    const strip = Array.from({ length: segments + 1 }, (_, i) => at(i, side * 0.88, 0.03));
    mesh.trace(strip, UP, 0.07, C.signal, 1);
  }
  for (const t of [0.3, 0.7]) {
    const top = at(segments * t, 0, -0.2);
    mesh.prism([top[0], -1.9, top[2]], 0.34, 0.24, top[1] + 1.9, 6, { color: C.steelDark, jitter: 0.12 });
  }
}

/** Every station gets its own block sculpture so it can be told apart from a distance. */
const CROWNS: ((mesh: MeshBuilder, base: Vec3) => void)[] = [
  // Projects: stacked, rotated cubes
  (mesh, [x, y, z]) => {
    [1.5, 1.15, 0.8].reduce((height, size, i) => {
      mesh.box([x, height + size / 2, z], [size, size, size], { color: i % 2 ? C.copperLight : C.steelLight, jitter: 0.1 }, i * 0.5);
      return height + size + 0.12;
    }, y);
  },
  // Experience: ascending steps
  (mesh, [x, y, z]) => {
    for (let i = 0; i < 5; i++) {
      const angle = i * 1.05;
      mesh.box([x + Math.cos(angle) * 0.7, y + 0.35 + i * 0.32, z + Math.sin(angle) * 0.7], [0.8, 0.7 + i * 0.64, 0.8], { color: i % 2 ? C.copper : C.steel, jitter: 0.1 }, -angle);
    }
  },
  // Capabilities: hexagonal processor columns
  (mesh, [x, y, z]) => {
    mesh.prism([x, y, z], 0.62, 0.62, 3.2, 6, { color: C.steelLight, jitter: 0.1 });
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
      mesh.prism([x + Math.cos(angle) * 1.1, y, z + Math.sin(angle) * 1.1], 0.54, 0.54, 1 + (i % 3) * 0.6, 6, { color: i % 2 ? C.copper : C.steelDark, jitter: 0.1 });
    }
  },
  // How I work: interlocking rings
  (mesh, [x, y, z]) => {
    mesh.prism([x, y, z], 0.4, 0.3, 0.7, 6, { color: C.steelDark });
    mesh.torus([x - 0.45, y + 1.75, z], 1, 0.17, 14, { color: C.copperLight, jitter: 0.1 }, true);
    mesh.torus([x + 0.5, y + 1.95, z], 1, 0.17, 14, { color: C.steelLight, jitter: 0.1 }, true);
    mesh.blob([x, y + 1.85, z], [0.36, 0.36, 0.36], 0, 0, () => ({ color: C.signal, glow: 1, jitter: 0 }));
  },
  // Achievements: faceted gem
  (mesh, [x, y, z]) => {
    mesh.prism([x, y, z], 0.9, 0.35, 0.8, 4, { color: C.steelDark, jitter: 0.1 });
    mesh.prism([x, y + 2, z], 1.05, 0, 1.5, 5, { color: C.glass, jitter: 0.25 });
    for (let i = 0; i < 5; i++) {
      const a = polar((i / 5) * Math.PI * 2, 1.05, y + 2);
      const b = polar(((i + 1) / 5) * Math.PI * 2, 1.05, y + 2);
      mesh.tri([a[0] + x, a[1], a[2] + z], [b[0] + x, b[1], b[2] + z], [x, y + 0.8, z], { color: C.glass, jitter: 0.25 }, [x, y + 2, z]);
    }
  },
  // Education: stepped pyramid
  (mesh, [x, y, z]) => {
    for (let i = 0; i < 5; i++) {
      const size = 2.4 - i * 0.45;
      mesh.box([x, y + 0.25 + i * 0.5, z], [size, 0.46, size], { color: i % 2 ? C.copperLight : C.steel, jitter: 0.1 }, i * 0.12);
    }
    mesh.box([x, y + 2.75, z], [0.36, 0.36, 0.36], { color: C.signal, glow: 1, jitter: 0 }, 0.78);
  },
  // Beyond code: planet
  (mesh, [x, y, z]) => {
    mesh.prism([x, y, z], 0.5, 0.2, 0.9, 6, { color: C.steelDark });
    mesh.blob([x, y + 2, z], [1.05, 1.05, 1.05], 1, 0.03, (up) => ({ color: up > 0.1 ? C.leaf : C.copperLight, jitter: 0.16 }));
    mesh.torus([x, y + 2, z], 1.6, 0.07, 18, { color: C.steelLight });
  },
  // Blog: archive monolith
  (mesh, [x, y, z]) => {
    mesh.box([x, y + 1.7, z], [1.5, 3.4, 0.7], { color: C.steelDark, jitter: 0.08 });
    for (let i = 0; i < 6; i++) {
      for (const side of [-1, 1]) {
        mesh.box([x, y + 0.6 + i * 0.46, z + side * 0.36], [1.1 - (i % 3) * 0.25, 0.09, 0.06], { color: C.signal, glow: 1 + i, jitter: 0 });
      }
    }
  },
];

function addStation(mesh: MeshBuilder, station: Station, index: number): void {
  const { x, y, z } = station;
  mesh.prism([x, y - 1.2, z], STATION_PAD_RADIUS + 0.25, STATION_PAD_RADIUS, 1.35, 8, { color: C.stone, jitter: 0.08 }, 0.39);
  mesh.annulus([x, y + 0.2, z], 3.1, 3.4, 0.12, 24, { color: C.copper, jitter: 0.1 });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const from = polar(angle, 1.7, y + 0.18);
    const to = polar(angle, 3.05, y + 0.18);
    mesh.trace([[from[0] + x, from[1], from[2] + z], [to[0] + x, to[1], to[2] + z]], UP, 0.08, C.signal, 1 + i);
  }
  mesh.prism([x, y + 0.1, z], 1.7, 1.5, 0.5, 8, { color: C.steelDark, jitter: 0.1 }, 0.39);
  mesh.prism([x, y + 0.6, z], 1.35, 1.35, 0.14, 8, { color: C.signal, glow: 1, jitter: 0 }, 0.39);
  CROWNS[index % CROWNS.length](mesh, [x, y + 0.74, z]);
}

function addPlaza(mesh: MeshBuilder): void {
  const y = PLAZA_HEIGHT;
  mesh.prism([0, -1.6, 0], PLAZA_RADIUS + 0.3, PLAZA_RADIUS, y + 1.56, 40, { color: C.stoneDark, jitter: 0.08 });
  mesh.annulus([0, y, 0], 10.6, 12.2, 0.2, 40, { color: C.stone, jitter: 0.1 });
  mesh.annulus([0, y, 0], 6.6, 10.2, 0.2, 32, { color: mixRgb(C.copper, C.stone, 0.45), jitter: 0.12 });
  mesh.annulus([0, y, 0], 3.4, 6.2, 0.2, 24, { color: C.stone, jitter: 0.12 });
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    mesh.trace([polar(angle, 3.4, y + 0.03), polar(angle, 6.4, y + 0.03), polar(angle + 0.12, 7.4, y + 0.03), polar(angle + 0.12, 12, y + 0.03)], UP, 0.09, C.signal, 1 + (i % 3) * 3);
  }
  // Low planters keep the camera sweep and the walking lanes open.
  for (let i = 0; i < 6; i++) {
    const [px, , pz] = polar(i * (Math.PI / 3) + 0.2, 5, 0);
    mesh.prism([px, y - 0.1, pz], 0.75, 0.62, 0.55, 6, { color: C.steelDark, jitter: 0.1 });
    mesh.blob([px, y + 0.62, pz], [0.62, 0.45, 0.62], 0, 0.15, (up) => ({ color: mixRgb(C.leaf, C.leafLight, up * 0.5 + 0.5), jitter: 0.14, sway: 0.1 }));
  }
  // Hub core
  mesh.prism([0, y - 0.1, 0], 3.2, 2.9, 0.7, 12, { color: C.steelDark, jitter: 0.1 });
  mesh.prism([0, y + 0.6, 0], 2.3, 1.7, 0.8, 12, { color: C.steel, jitter: 0.1 });
  mesh.prism([0, y + 1.4, 0], 0.95, 0.75, 5.6, 8, { color: C.signal, glow: 1, jitter: 0 });
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + 0.4;
    mesh.tube([polar(angle, 1.7, y + 1.2), polar(angle, 1.45, y + 4.2), polar(angle, 0.9, y + 7.2)], [0.2, 0.16, 0.1], 5, { color: C.steelLight, jitter: 0.1 });
  }
  for (const [height, radius] of [
    [2.6, 1.85],
    [4.4, 1.65],
    [6.2, 1.3],
  ]) {
    mesh.torus([0, y + height, 0], radius, 0.13, 20, { color: C.copperLight, jitter: 0.1 });
  }
  mesh.prism([0, y + 7, 0], 1.1, 0.3, 0.9, 8, { color: C.steelLight, jitter: 0.1 });
}

/** Walkway rings, glass-dome platforms and root machinery around the featured trees. */
function addTreeStructures(mesh: MeshBuilder, tree: HeroTree): void {
  const { x, y, z, scale } = tree;
  const trunkAt = (height: number) => 1.15 * scale * (1 + 0.35 * Math.exp((-height / scale) * 0.6));

  if (tree.ring) {
    const deck = y + tree.ring;
    const inner = trunkAt(tree.ring) + 0.9;
    const outer = inner + 1.5;
    mesh.annulus([x, deck, z], inner, outer, 0.24, 28, { color: C.steel, jitter: 0.08 });
    mesh.torus([x, deck - 0.24, z], outer, 0.12, 28, { color: C.copper, jitter: 0.1 });
    mesh.torus([x, deck + 0.95, z], outer - 0.08, 0.045, 28, { color: C.steelLight });
    const strip = Array.from({ length: 29 }, (_, i): Vec3 => {
      const [px, , pz] = polar((i / 28) * Math.PI * 2, outer - 0.3, 0);
      return [x + px, deck + 0.03, z + pz];
    });
    mesh.trace(strip, UP, 0.08, C.signal, 1);
    for (let i = 0; i < 14; i++) {
      const [px, , pz] = polar((i / 14) * Math.PI * 2, outer - 0.08, 0);
      mesh.tube([[x + px, deck, z + pz], [x + px, deck + 0.95, z + pz]], [0.035, 0.035], 4, { color: C.steelDark });
    }
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const foot = polar(angle, trunkAt(tree.ring - 1.8) * 0.8, 0);
      const head = polar(angle, outer - 0.4, 0);
      mesh.tube([[x + foot[0], deck - 2, z + foot[2]], [x + head[0], deck - 0.2, z + head[2]]], [0.13, 0.09], 4, { color: C.steelDark, jitter: 0.1 });
    }
  }

  tree.pods.forEach((height, index) => {
    const angle = tree.rotation + index * 2.4;
    const reach = trunkAt(height) + 1.35;
    const [px, , pz] = polar(angle, reach, 0);
    const base: Vec3 = [x + px, y + height, z + pz];
    mesh.prism([base[0], base[1] - 0.2, base[2]], 1.35, 1.6, 0.24, 10, { color: C.steel, jitter: 0.1 });
    mesh.torus([base[0], base[1] + 0.75, base[2]], 1.5, 0.04, 14, { color: C.steelLight });
    mesh.prism([base[0], base[1], base[2]], 0.85, 0.85, 0.35, 8, { color: C.copper, jitter: 0.1 });
    mesh.blob([base[0], base[1] + 0.35, base[2]], [0.8, 0.95, 0.8], 1, 0, (up) => ({ color: mixRgb(C.glass, C.steelLight, up * 0.5 + 0.3), jitter: 0.12 }));
    const [fx, , fz] = polar(angle, trunkAt(height - 1.6) * 0.8, 0);
    mesh.tube([[x + fx, base[1] - 1.7, z + fz], [base[0], base[1] - 0.2, base[2]]], [0.2, 0.12], 5, { color: C.steelDark, jitter: 0.1 });
  });

  if (tree.ring || tree.pods.length > 1) {
    const [px, , pz] = polar(tree.rotation + 1.2, 3.1 * scale, 0);
    const base: Vec3 = [x + px, y - 0.3, z + pz];
    mesh.prism(base, 0.85, 0.75, 0.9, 8, { color: C.steelDark, jitter: 0.1 });
    mesh.prism([base[0], base[1] + 0.9, base[2]], 0.72, 0.72, 0.13, 8, { color: C.signal, glow: 1, jitter: 0 });
    mesh.prism([base[0], base[1] + 1.03, base[2]], 0.8, 0.45, 0.5, 8, { color: C.steelLight, jitter: 0.1 });
  }
}

function buildStructures(layout: ForestLayout, detail: GeometryDetail): PackedMesh[] {
  const random = createRandom(321);
  const builders = Array.from({ length: CHUNK_COUNT }, () => new MeshBuilder(random));
  const at = (x: number, z: number) => builders[chunkOf(x, z)];

  layout.paths.forEach((path) => addPath(at, layout, path, detail));
  layout.bridges.forEach((bridge) =>
    addBridge(at((bridge.a.x + bridge.b.x) / 2, (bridge.a.z + bridge.b.z) / 2), bridge),
  );
  layout.stations.forEach((station, index) => addStation(at(station.x, station.z), station, index));
  layout.heroTrees.forEach((tree) => addTreeStructures(at(tree.x, tree.z), tree));
  addPlaza(at(0, 0));

  for (const bed of layout.hexBeds) {
    const mesh = at(bed.x, bed.z);
    mesh.prism([bed.x, bed.y - 1, bed.z], 3.2, 3.1, 1.5, 6, { color: C.steelDark, jitter: 0.1 });
    mesh.prism([bed.x, bed.y + 0.4, bed.z], 2.8, 2.7, 0.18, 6, { color: C.soil, jitter: 0.1 });
    for (let i = 0; i < 9; i++) {
      const [px, , pz] = polar(i * 2.4, 0.4 + 0.22 * i, 0);
      const crop = i % 3 === 0 ? C.flower : C.leafLight;
      mesh.blob([bed.x + px, bed.y + 0.85, bed.z + pz], [0.36, 0.42, 0.36], 0, 0.15, (up) => ({ color: up > 0.2 ? crop : C.leaf, jitter: 0.12, sway: 0.15 }));
    }
  }
  for (const pylon of layout.pylons) {
    const mesh = at(pylon.x, pylon.z);
    mesh.prism([pylon.x, pylon.y - 0.5, pylon.z], 1.5, 1.1, 1.3, 8, { color: C.steelDark, jitter: 0.1 });
    mesh.prism([pylon.x, pylon.y + 0.8, pylon.z], 0.45, 0.25, 9, 6, { color: C.steel, jitter: 0.1 });
    mesh.blob([pylon.x, pylon.y + 10.4, pylon.z], [0.7, 0.9, 0.7], 0, 0, () => ({ color: C.signal, glow: 1, jitter: 0 }));
    for (const height of [4, 6.5, 9]) {
      mesh.torus([pylon.x, pylon.y + height, pylon.z], 1.9 - height * 0.12, 0.09, 16, { color: C.copperLight });
    }
  }
  layout.lamps.forEach((lamp, index) => {
    const mesh = at(lamp.x, lamp.z);
    mesh.prism([lamp.x, lamp.y - 0.2, lamp.z], 0.16, 0.09, 1.35, 5, { color: C.steelDark });
    mesh.box([lamp.x, lamp.y + 1.3, lamp.z], [0.26, 0.3, 0.26], { color: C.signal, glow: 1 + (index % 5), jitter: 0 }, 0.6);
    mesh.box([lamp.x, lamp.y + 1.5, lamp.z], [0.36, 0.08, 0.36], { color: C.copperLight }, 0.6);
  });
  return builders.map((builder) => builder.build());
}

function buildDrone(): PackedMesh {
  const mesh = new MeshBuilder(createRandom(909));
  mesh.blob([0, 0, 0], [0.95, 0.34, 0.6], 1, 0.02, (up) => ({ color: up > 0 ? C.steelLight : C.steelDark, jitter: 0.08 }));
  mesh.box([0.72, 0.02, 0], [0.4, 0.14, 0.42], { color: C.signal, glow: 1, jitter: 0 });
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    mesh.tube([[sx * 0.35, 0.05, sz * 0.35], [sx * 0.75, 0.18, sz * 0.95]], [0.07, 0.05], 4, { color: C.steelDark });
    mesh.annulus([sx * 0.75, 0.24, sz * 0.95], 0.26, 0.4, 0.08, 10, { color: C.steel });
  }
  mesh.box([0, -0.36, 0], [0.4, 0.16, 0.3], { color: C.copper });
  return mesh.build();
}

function buildHaloRing(): PackedMesh {
  const mesh = new MeshBuilder(createRandom(910));
  mesh.torus([0, 0, 0], 2.5, 0.07, 28, { color: C.signal, glow: 1, jitter: 0 });
  for (let i = 0; i < 4; i++) {
    const [x, , z] = polar((i / 4) * Math.PI * 2, 2.5, 0);
    mesh.box([x, 0, z], [0.32, 0.32, 0.32], { color: C.copperLight }, 0.78);
  }
  return mesh.build();
}

export function buildForestAssets(detail: GeometryDetail): ForestAssets {
  const layout = createForestLayout();
  const meshes: ForestMeshes = {
    farTree: buildFarTree(),
    sapling: buildSapling(),
    bush: buildBush(),
    tuft: buildTuft(),
    rock: buildRock(),
    drone: buildDrone(),
    halo: buildHaloRing(),
    water: buildWater(),
  };
  for (let variant = 0; variant < 3; variant++) {
    meshes[`tree${variant}`] = buildGiantTree(variant, detail);
    meshes[`treeLod${variant}`] = buildGiantTree(variant, 0, true);
  }
  buildTerrain(layout).forEach((mesh, index) => (meshes[`terrain${index}`] = mesh));
  buildStructures(layout, detail).forEach((mesh, index) => (meshes[`structure${index}`] = mesh));
  return { layout, meshes };
}
