/**
 * @name layout.ts
 * @description Seeded master plan of the walkable forest: terrain heights, stream, paths,
 *              bridges, stations, vegetation instances, colliders and the scroll camera
 *              track. Pure data (no Three.js, no DOM) so the Web Worker, the engine and
 *              the Astro build (mini-map) all read the exact same map.
 */

export const WORLD = {
  halfX: 84,
  halfZ: 112,
  cell: 2,
  /** Walkable limits */
  boundX: 54,
  minZ: -78,
  maxZ: 82,
} as const;

export const WATER_LEVEL = -0.7;
export const MOAT_RADIUS = 17;
export const PLAZA_RADIUS = 12.4;
export const PLAZA_HEIGHT = 0.42;
export const STATION_PAD_RADIUS = 4;
export const PATH_HALF_WIDTH = 1.15;

/** Bump whenever this map or a mesh generator changes: it invalidates stored geometry. */
export const GEOMETRY_VERSION = 1;

const SEED = 20260718;

export interface Point {
  x: number;
  z: number;
}

export interface Station extends Point {
  y: number;
}

export interface Bridge {
  a: Point;
  b: Point;
  ya: number;
  yb: number;
  arch: number;
  halfWidth: number;
}

export interface Instance extends Point {
  y: number;
  scale: number;
  rotation: number;
  /** Multiplies the baked colour so repeated shapes do not look cloned. */
  tint: number;
}

export interface HeroTree extends Instance {
  variant: number;
  /** Height of the walkway ring around the trunk, 0 for none. */
  ring: number;
  /** Heights of glass-dome platforms on the trunk. */
  pods: number[];
}

export interface Collider extends Point {
  r: number;
}

export interface ForestLayout {
  heights: Float32Array;
  nx: number;
  nz: number;
  stations: Station[];
  paths: Point[][];
  bridges: Bridge[];
  heroTrees: HeroTree[];
  /** Big trees grouped by geometry variant (hero trees included). */
  trees: Instance[][];
  farTrees: Instance[];
  saplings: Instance[];
  bushes: Instance[];
  tufts: Instance[];
  rocks: Instance[];
  hexBeds: (Point & { r: number; y: number })[];
  pylons: (Point & { y: number })[];
  lamps: (Point & { y: number })[];
  colliders: Collider[];
}

/** Order matches `profileLinks` in `src/data/portfolio.ts`. */
const STATION_POINTS: Point[] = [
  { x: 22, z: 38 },
  { x: -24, z: 38 },
  { x: 38, z: 14 },
  { x: -38, z: 12 },
  { x: 36, z: -22 },
  { x: -36, z: -24 },
  { x: 18, z: -53 },
  { x: -18, z: -53 },
];

export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Centre line of the north-south stream; it straightens where it meets the moat. */
export function riverX(z: number): number {
  const fade = smoothstep(18, 40, Math.abs(z));
  return fade * (5 * Math.sin(z * 0.075) + 2 * Math.sin(z * 0.17 + 1));
}

/** Distance to the closest water centre line (stream or moat). */
export function riverDistance(x: number, z: number): number {
  let distance = Math.abs(Math.hypot(x, z) - MOAT_RADIUS);
  if (Math.abs(z) > MOAT_RADIUS - 1) {
    const slope = (riverX(z + 0.5) - riverX(z - 0.5)) / 1;
    distance = Math.min(distance, Math.abs(x - riverX(z)) / Math.hypot(1, slope));
  }
  return distance;
}

function rollingHeight(x: number, z: number): number {
  const hills =
    0.9 * Math.sin(x * 0.06 + 1.3) * Math.cos(z * 0.05) +
    0.35 * Math.sin(x * 0.17 + z * 0.12);
  const calm =
    smoothstep(4, 16, riverDistance(x, z)) * smoothstep(22, 34, Math.hypot(x, z));
  return hills * calm;
}

function terrainHeight(x: number, z: number, stations: Station[]): number {
  let height = rollingHeight(x, z);
  for (const station of stations) {
    const flat = 1 - smoothstep(5, 10, Math.hypot(x - station.x, z - station.z));
    if (flat > 0) height = lerp(height, station.y, flat);
  }
  height -= 1.3 * (1 - smoothstep(1.5, 4.4, riverDistance(x, z)));
  // The valley walls rise past the walkable bounds and hide the end of the world.
  const outside = Math.max(0, Math.abs(x) - WORLD.boundX - 2, Math.abs(z) - 84);
  const inStream = smoothstep(4, 14, riverDistance(x, z));
  return height + Math.min(8, outside * 0.3) * inStream;
}

/** 45-degree chamfered route, so the path network reads like a circuit board from above. */
function circuitRoute(a: Point, b: Point): Point[] {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const diagonal = Math.min(Math.abs(dx), Math.abs(dz));
  const sx = Math.sign(dx);
  const sz = Math.sign(dz);
  const straight = (Math.max(Math.abs(dx), Math.abs(dz)) - diagonal) / 2;
  const alongX = Math.abs(dx) > Math.abs(dz);
  const p1 = alongX ? { x: a.x + sx * straight, z: a.z } : { x: a.x, z: a.z + sz * straight };
  const p2 = { x: p1.x + sx * diagonal, z: p1.z + sz * diagonal };
  return [a, p1, p2, b].filter(
    (point, index, all) =>
      index === 0 || Math.hypot(point.x - all[index - 1].x, point.z - all[index - 1].z) > 0.01,
  );
}

function segmentDistance(x: number, z: number, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.min(
    1,
    Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)),
  );
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}

export function pathDistance(layout: Pick<ForestLayout, "paths">, x: number, z: number): number {
  let best = Infinity;
  for (const path of layout.paths) {
    for (let i = 1; i < path.length; i++) {
      best = Math.min(best, segmentDistance(x, z, path[i - 1], path[i]));
    }
  }
  return best;
}

/** Height of the terrain mesh itself (same triangles the renderer draws). */
export function groundHeight(
  layout: Pick<ForestLayout, "heights" | "nx" | "nz">,
  x: number,
  z: number,
): number {
  const { heights, nx, nz } = layout;
  const gx = Math.min(nx - 1.001, Math.max(0, (x + WORLD.halfX) / WORLD.cell));
  const gz = Math.min(nz - 1.001, Math.max(0, (z + WORLD.halfZ) / WORLD.cell));
  const ix = Math.floor(gx);
  const iz = Math.floor(gz);
  const fx = gx - ix;
  const fz = gz - iz;
  const a = heights[iz * nx + ix];
  const b = heights[iz * nx + ix + 1];
  const c = heights[(iz + 1) * nx + ix];
  const d = heights[(iz + 1) * nx + ix + 1];
  return fx + fz <= 1
    ? a + (b - a) * fx + (c - a) * fz
    : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

/** Position on a bridge deck, or null when the point is not over it. */
export function bridgeHeight(bridge: Bridge, x: number, z: number): number | null {
  const dx = bridge.b.x - bridge.a.x;
  const dz = bridge.b.z - bridge.a.z;
  const length = Math.hypot(dx, dz);
  const along = ((x - bridge.a.x) * dx + (z - bridge.a.z) * dz) / length;
  const across = Math.abs((x - bridge.a.x) * dz - (z - bridge.a.z) * dx) / length;
  if (along < 0 || along > length || across > bridge.halfWidth) return null;
  const t = along / length;
  return lerp(bridge.ya, bridge.yb, t) + bridge.arch * 4 * t * (1 - t);
}

/** Height a visitor stands on: bridge deck, plaza, station pad or ground. */
export function surfaceHeight(layout: ForestLayout, x: number, z: number): number {
  for (const bridge of layout.bridges) {
    const deck = bridgeHeight(bridge, x, z);
    if (deck !== null) return deck;
  }
  if (Math.hypot(x, z) < PLAZA_RADIUS) return PLAZA_HEIGHT;
  for (const station of layout.stations) {
    if (Math.hypot(x - station.x, z - station.z) < STATION_PAD_RADIUS) return station.y + 0.15;
  }
  return groundHeight(layout, x, z);
}

/** Scroll camera track: up the stream, around the hub, then into the northern grove. */
export function cameraTrack(progress: number): { x: number; y: number; z: number } {
  const z = lerp(80, -60, progress);
  const aroundHub = 7.6 * Math.exp(-((z / 13) ** 2));
  return { x: riverX(z) + aroundHub, y: 2.9 + 0.5 * Math.exp(-((z / 24) ** 2)), z };
}

export const TERRAIN_CHUNKS = 4;
export const CHUNK_COUNT = 6;
export function chunkOf(x: number, z: number): number {
  const row = Math.min(2, Math.max(0, Math.floor((z + 84) / 56)));
  return row * 2 + (x < 0 ? 0 : 1);
}

export function createForestLayout(): ForestLayout {
  const random = createRandom(SEED);
  const between = (min: number, max: number) => min + random() * (max - min);

  const stations: Station[] = STATION_POINTS.map((point) => ({
    ...point,
    y: rollingHeight(point.x, point.z),
  }));

  const nx = (WORLD.halfX * 2) / WORLD.cell + 1;
  const nz = (WORLD.halfZ * 2) / WORLD.cell + 1;
  const heights = new Float32Array(nx * nz);
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      heights[iz * nx + ix] = terrainHeight(
        ix * WORLD.cell - WORLD.halfX,
        iz * WORLD.cell - WORLD.halfZ,
        stations,
      );
    }
  }
  const terrain = { heights, nx, nz };
  const ground = (x: number, z: number) => groundHeight(terrain, x, z);

  // --- Paths and bridges -------------------------------------------------
  const radials = stations.slice(0, 6).map((station) => {
    const length = Math.hypot(station.x, station.z);
    const ux = station.x / length;
    const uz = station.z / length;
    return { start: { x: ux * 11, z: uz * 11 }, ux, uz, station };
  });
  const entrance: Point = { x: riverX(74) + 8, z: 74 };
  const links: [Point, Point][] = [
    [entrance, stations[0]],
    [stations[0], stations[1]],
    [stations[0], stations[2]],
    [stations[2], stations[4]],
    [stations[4], stations[6]],
    [stations[1], stations[3]],
    [stations[3], stations[5]],
    [stations[5], stations[7]],
    [stations[6], stations[7]],
  ];
  const paths: Point[][] = [
    ...radials.map(({ start, station }) => [start, { x: station.x, z: station.z }]),
    ...links.map(([a, b]) => circuitRoute({ x: a.x, z: a.z }, { x: b.x, z: b.z })),
  ];

  const bridges: Bridge[] = radials.map(({ ux, uz }) => {
    const b = { x: ux * 22.6, z: uz * 22.6 };
    return {
      a: { x: ux * 12, z: uz * 12 },
      b,
      ya: PLAZA_HEIGHT,
      yb: ground(b.x, b.z) + 0.1,
      arch: 0.55,
      halfWidth: 1.5,
    };
  });
  for (const z of [38, -53]) {
    const a = { x: riverX(z) - 6, z };
    const b = { x: riverX(z) + 6, z };
    bridges.push({
      a,
      b,
      ya: ground(a.x, a.z) + 0.1,
      yb: ground(b.x, b.z) + 0.1,
      arch: 0.75,
      halfWidth: 1.5,
    });
  }

  const nearPath = (x: number, z: number) => pathDistance({ paths }, x, z);
  const nearStation = (x: number, z: number) =>
    Math.min(...stations.map((station) => Math.hypot(x - station.x, z - station.z)));

  const colliders: Collider[] = [{ x: 0, z: 0, r: 3.3 }];
  stations.forEach(({ x, z }) => colliders.push({ x, z, r: 2.3 }));

  // --- Accent structures -------------------------------------------------
  const hexBeds: ForestLayout["hexBeds"] = [];
  for (const [cx, cz] of [
    [42, -48],
    [-46, -4],
  ]) {
    for (const [ox, oz] of [
      [0, 0],
      [6.4, 0],
      [3.2, 5.55],
      [-3.2, 5.55],
    ]) {
      const x = cx + ox;
      const z = cz + oz;
      if (nearPath(x, z) < 5) continue;
      hexBeds.push({ x, z, r: 3.3, y: ground(x, z) });
      colliders.push({ x, z, r: 3 });
    }
  }

  const pylons = [
    [-46, 66],
    [46, 66],
    [-46, -68],
    [46, -68],
  ].map(([x, z]) => {
    colliders.push({ x, z, r: 1.6 });
    return { x, z, y: ground(x, z) };
  });

  const lamps: ForestLayout["lamps"] = [];
  for (const path of paths) {
    let sinceLast = 6;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1];
      const b = path[i];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      for (let d = 0; d < length; d += 1, sinceLast += 1) {
        if (sinceLast < 13) continue;
        const side = lamps.length % 2 ? 1 : -1;
        const x = a.x + ((b.x - a.x) * d) / length + (((b.z - a.z) / length) * side * 1.7);
        const z = a.z + ((b.z - a.z) * d) / length - (((b.x - a.x) / length) * side * 1.7);
        if (riverDistance(x, z) < 6 || nearStation(x, z) < 6 || nearPath(x, z) < 1.5) continue;
        lamps.push({ x, z, y: ground(x, z) });
        colliders.push({ x, z, r: 0.28 });
        sinceLast = 0;
      }
    }
  }

  // --- Giant trees ---------------------------------------------------------
  const occupied: Collider[] = [...hexBeds, ...pylons.map((p) => ({ ...p, r: 3 }))];
  const isFree = (x: number, z: number, r: number) =>
    occupied.every((other) => Math.hypot(x - other.x, z - other.z) > r + other.r);

  const heroSpecs = [
    { z: 64, offset: -9.4, scale: 1.3, variant: 0, ring: 7.4, pods: [] },
    { z: 59, offset: 10.4, scale: 1.4, variant: 1, ring: 8.4, pods: [5] },
    { z: 48, offset: -13, scale: 1.2, variant: 2, ring: 0, pods: [6, 9] },
    { z: 47, offset: 9.4, scale: 1.05, variant: 0, ring: 0, pods: [] },
    { z: 29, offset: -10.5, scale: 1.1, variant: 1, ring: 6.8, pods: [] },
    { z: 28, offset: 11.5, scale: 1.15, variant: 2, ring: 0, pods: [5.4, 8] },
    { z: -31, offset: -9.6, scale: 1.25, variant: 2, ring: 7.2, pods: [] },
    { z: -33, offset: 11, scale: 1.3, variant: 0, ring: 0, pods: [5.8, 8.6] },
    { z: -44, offset: -10, scale: 1.1, variant: 1, ring: 0, pods: [] },
    { z: -66, offset: 9.8, scale: 1.35, variant: 1, ring: 7.8, pods: [5] },
    { z: -68, offset: -9.8, scale: 1.3, variant: 0, ring: 0, pods: [6.2] },
  ];
  const trunkClearance = (scale: number) => 2.4 * scale + PATH_HALF_WIDTH;
  const heroTrees: HeroTree[] = [];
  for (const spec of heroSpecs) {
    const x = riverX(spec.z) + spec.offset;
    if (nearPath(x, spec.z) < trunkClearance(spec.scale)) continue;
    heroTrees.push({
      x,
      z: spec.z,
      y: ground(x, spec.z) - 0.1,
      scale: spec.scale,
      rotation: random() * Math.PI * 2,
      tint: between(0.94, 1.06),
      variant: spec.variant,
      ring: spec.ring,
      pods: spec.pods,
    });
    occupied.push({ x, z: spec.z, r: 5 });
  }

  const trees: Instance[][] = [[], [], []];
  heroTrees.forEach((tree) => trees[tree.variant].push(tree));

  for (let attempt = 0, placed = 0; attempt < 2600 && placed < 34; attempt++) {
    const x = between(-WORLD.boundX, WORLD.boundX);
    const z = between(-82, 80);
    const scale = between(0.72, 1.18);
    if (
      riverDistance(x, z) < 8.5 ||
      Math.hypot(x, z) < 28 ||
      nearPath(x, z) < trunkClearance(scale) + 0.4 ||
      nearStation(x, z) < 8.5 ||
      !isFree(x, z, 5)
    ) {
      continue;
    }
    trees[placed % 3].push({
      x,
      z,
      y: ground(x, z) - 0.1,
      scale,
      rotation: random() * Math.PI * 2,
      tint: between(0.86, 1.1),
    });
    occupied.push({ x, z, r: 5 });
    placed++;
  }
  trees.flat().forEach(({ x, z, scale }) => colliders.push({ x, z, r: 1.75 * scale }));

  // --- Understory ------------------------------------------------------------
  const scatter = (
    count: number,
    accept: (x: number, z: number) => boolean,
    size: [number, number],
    sink: number,
  ): Instance[] => {
    const items: Instance[] = [];
    for (let attempt = 0; attempt < count * 14 && items.length < count; attempt++) {
      const x = between(-WORLD.boundX - 4, WORLD.boundX + 4);
      const z = between(-84, 86);
      if (!accept(x, z)) continue;
      items.push({
        x,
        z,
        y: ground(x, z) - sink,
        scale: between(size[0], size[1]),
        rotation: random() * Math.PI * 2,
        tint: between(0.84, 1.14),
      });
    }
    return items;
  };

  const saplings = scatter(
    34,
    (x, z) => {
      const ok =
        riverDistance(x, z) > 5.6 &&
        Math.hypot(x, z) > 25 &&
        nearPath(x, z) > 2.8 &&
        nearStation(x, z) > 6 &&
        isFree(x, z, 1.5);
      if (ok) occupied.push({ x, z, r: 1.5 });
      return ok;
    },
    [0.75, 1.35],
    0.05,
  );
  saplings.forEach(({ x, z, scale }) => colliders.push({ x, z, r: 0.4 * scale }));

  const openGround = (x: number, z: number, river: number) =>
    riverDistance(x, z) > river &&
    Math.hypot(x, z) > 21 &&
    nearPath(x, z) > 2 &&
    nearStation(x, z) > 4.8 &&
    hexBeds.every((bed) => Math.hypot(x - bed.x, z - bed.z) > bed.r + 0.6);

  const bushes = scatter(120, (x, z) => openGround(x, z, 4.8), [0.6, 1.5], 0.15);
  // Grass is densest where visitors look: stream banks and path edges.
  const tufts = scatter(
    720,
    (x, z) =>
      openGround(x, z, 3.7) &&
      (riverDistance(x, z) < 8 || nearPath(x, z) < 5 || random() < 0.35),
    [0.7, 1.7],
    0.04,
  );
  const rocks = scatter(
    70,
    (x, z) => {
      const river = riverDistance(x, z);
      // Keep the bank where visitors enter from the hero clear of boulders.
      const atStart = Math.hypot(x - riverX(78) - 5, z - 78) < 8;
      return !atStart && river > 2.6 && river < 6.5 && Math.hypot(x, z) > 21 && nearPath(x, z) > 2.6;
    },
    [0.35, 1.15],
    0.2,
  );
  rocks
    .filter(({ scale }) => scale > 0.75)
    .forEach(({ x, z, scale }) => colliders.push({ x, z, r: 0.75 * scale }));

  const farTrees: Instance[] = [];
  for (let attempt = 0; attempt < 1200 && farTrees.length < 130; attempt++) {
    const x = between(-WORLD.halfX + 3, WORLD.halfX - 3);
    const z = between(-WORLD.halfZ + 3, WORLD.halfZ - 3);
    const outside = Math.max(Math.abs(x) - WORLD.boundX, Math.abs(z) - 84);
    if (outside < 5 || riverDistance(x, z) < 7 || !isFree(x, z, 2.6)) continue;
    farTrees.push({
      x,
      z,
      y: ground(x, z) - 0.3,
      scale: between(0.85, 1.6),
      rotation: random() * Math.PI * 2,
      tint: between(0.8, 1.05),
    });
    occupied.push({ x, z, r: 2.6 });
  }

  return {
    ...terrain,
    stations,
    paths,
    bridges,
    heroTrees,
    trees,
    farTrees,
    saplings,
    bushes,
    tufts,
    rocks,
    hexBeds,
    pylons,
    lamps,
    colliders,
  };
}
