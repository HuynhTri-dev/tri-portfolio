/**
 * @name engine.ts
 * @description Renders the forest in two modes: a scroll-driven backdrop behind the page,
 *              and a first-person walk. Owns the renderer, the frame loop and all GPU memory.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import { loadForestAssets } from "./geometry-cache";

import { CHUNK_COUNT, TERRAIN_CHUNKS, cameraTrack, chunkOf, createRandom, type Instance } from "./layout";
import {
  AMBIENT,
  WALK,
  createBeamMaterial,
  createFireflyMaterial,
  createForestMaterial,
  createSkyMaterial,
  createUniforms,
  createWaterMaterial,
} from "./materials";
import type { PackedMesh } from "./mesh-builder";
import { QualityGovernor, TIERS, pickTier } from "./quality";
import { WalkControls, type WalkElements } from "./walk-controls";

export interface ForestOptions {
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  walkElements: WalkElements;
  reducedMotion: boolean;
  /** Station within reach changed (-1 = none). */
  onStation(index: number): void;
  onMove(x: number, z: number, yaw: number): void;
  onContextLost(): void;
  onContextRestored(): void;
}

export interface Forest {
  enterWalk(): void;
  exitWalk(): void;
  stats(): Record<string, unknown>;
  dispose(): void;
}

const CAPABILITY_GLOW: Record<string, number> = {
  BE: 0x4ff0b8,
  AI: 0xffb36b,
  DT: 0xe8925a,
  DV: 0xffd08a,
  UI: 0x9cf7ff,
};

const STATION_REACH = 5.6;
const IDLE_FRAME = 100;
const SCROLL_FRAME = 33;
const ease = (t: number) => t * t * (3 - 2 * t);

function toGeometry(mesh: PackedMesh): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(mesh.position, 3));
  geometry.setAttribute("normal", new BufferAttribute(mesh.normal, 4, true));
  geometry.setAttribute("aColor", new BufferAttribute(mesh.color, 4, true));
  geometry.setAttribute("aFx", new BufferAttribute(mesh.fx, 2));
  geometry.computeBoundingSphere();
  return geometry;
}

function freeze<T extends Object3D>(object: T): T {
  object.updateMatrix();
  object.updateMatrixWorld(true);
  object.matrixAutoUpdate = false;
  object.matrixWorldAutoUpdate = false;
  return object;
}

export async function createForest(options: ForestOptions): Promise<Forest> {
  const { canvas, container, reducedMotion } = options;
  const tier = pickTier();
  const settings = TIERS[tier];
  const { assets, source, milliseconds } = await loadForestAssets(settings.detail);
  const { layout, meshes } = assets;

  const renderer = new WebGLRenderer({
    canvas,
    antialias: settings.antialias,
    powerPreference: "high-performance",
    stencil: false,
  });
  const scene = new Scene();
  scene.background = new Color(AMBIENT.fog);
  const camera = new PerspectiveCamera(52, 1, 0.1, 170);

  const uniforms = createUniforms();
  uniforms.uWind.value = reducedMotion ? 0 : 1;
  const pixelRatioUniform = { value: 1 };
  const forestMaterial = createForestMaterial(uniforms);
  const waterMaterial = createWaterMaterial(uniforms);
  const skyMaterial = createSkyMaterial(uniforms);
  const fireflyMaterial = createFireflyMaterial(uniforms, pixelRatioUniform);
  const beaconMaterial = createBeamMaterial(uniforms, false);
  const materials: Material[] = [forestMaterial, waterMaterial, skyMaterial, fireflyMaterial, beaconMaterial];
  const geometries: BufferGeometry[] = [];
  const instanced: InstancedMesh[] = [];
  const own = <T extends BufferGeometry>(geometry: T): T => {
    geometries.push(geometry);
    return geometry;
  };

  /**
   * Chunks that have sunk into the mist are skipped, and distant trees swap to a lighter
   * mesh. Distances are measured to the edge of the chunk's bounding sphere.
   */
  const ranged: { object: Object3D; center: Vector3; radius: number; from: number; to: number }[] = [];
  const limitRange = (object: Mesh, from: number, to: number) => {
    const sphere = (object as InstancedMesh).isInstancedMesh
      ? (object as InstancedMesh).boundingSphere!
      : object.geometry.boundingSphere!;
    ranged.push({ object, center: sphere.center, radius: sphere.radius, from, to });
  };
  const updateRanges = () => {
    for (const { object, center, radius, from, to } of ranged) {
      const distance = Math.max(0, camera.position.distanceTo(center) - radius);
      object.visible = distance >= from && distance < to;
    }
  };

  // --- Static world ----------------------------------------------------------
  for (let i = 0; i < TERRAIN_CHUNKS; i++) {
    scene.add(freeze(new Mesh(own(toGeometry(meshes[`terrain${i}`])), forestMaterial)));
  }
  for (let i = 0; i < CHUNK_COUNT; i++) {
    const structure = freeze(new Mesh(own(toGeometry(meshes[`structure${i}`])), forestMaterial));
    limitRange(structure, 0, 80);
    scene.add(structure);
  }
  scene.add(freeze(new Mesh(own(toGeometry(meshes.water)), waterMaterial)));

  const matrix = new Matrix4();
  const position = new Vector3();
  const quaternion = new Quaternion();
  const scale = new Vector3();
  const tint = new Color();
  const up = new Vector3(0, 1, 0);

  /** One instanced mesh per map chunk, so everything behind the camera is culled. */
  const plant = (
    name: string,
    items: Instance[],
    from: number,
    to: number,
    bucket = chunkOf,
  ): InstancedMesh[] => {
    const geometry = own(toGeometry(meshes[name]));
    const groups = new Map<number, Instance[]>();
    for (const item of items) {
      const key = bucket(item.x, item.z);
      const group = groups.get(key);
      if (group) group.push(item);
      else groups.set(key, [item]);
    }
    return [...groups.values()].map((group) => {
      const mesh = new InstancedMesh(geometry, forestMaterial, group.length);
      group.forEach((item, index) => {
        matrix.compose(
          position.set(item.x, item.y, item.z),
          quaternion.setFromAxisAngle(up, item.rotation),
          scale.setScalar(item.scale),
        );
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, tint.setScalar(item.tint));
      });
      mesh.computeBoundingSphere();
      limitRange(mesh, from, to);
      instanced.push(mesh);
      scene.add(freeze(mesh));
      return mesh;
    });
  };
  const byRow = (_: number, z: number) => Math.floor((z + 84) / 42);
  // Trees carry most triangles, so their blocks are smaller for tighter detail switching.
  const byBlock = (x: number, z: number) => Math.floor((z + 84) / 28) * 2 + (x < 0 ? 0 : 1);
  layout.trees.forEach((trees, variant) => {
    plant(`tree${variant}`, trees, 0, settings.treeDetailRange, byBlock);
    plant(`treeLod${variant}`, trees, settings.treeDetailRange, 200, byBlock);
  });
  const small = settings.smallRange;
  plant("farTree", layout.farTrees.slice(0, Math.ceil(layout.farTrees.length * settings.farTrees)), 0, 95);
  plant("sapling", layout.saplings, 0, 60 * small, byRow);
  plant("rock", layout.rocks, 0, 50 * small, byRow);
  const groundCover = [
    ...plant("bush", layout.bushes, 0, 45 * small, byRow),
    ...plant("tuft", layout.tufts, 0, 34 * small, byRow),
  ].map(
    (mesh) => ({ mesh, full: mesh.count }),
  );
  const setDensity = (density: number) =>
    groundCover.forEach(({ mesh, full }) => (mesh.count = Math.ceil(full * density)));
  setDensity(settings.density);

  // --- Living details ----------------------------------------------------------
  const sky = new Mesh(own(new SphereGeometry(150, 24, 12)), skyMaterial);
  sky.frustumCulled = false;
  sky.renderOrder = 1;
  scene.add(sky);

  const random = createRandom(55);
  const fireflies = own(new BufferGeometry());
  fireflies.setAttribute(
    "position",
    new BufferAttribute(Float32Array.from({ length: settings.fireflies * 3 }, () => random()), 3),
  );
  fireflies.setAttribute(
    "aSeed",
    new BufferAttribute(Float32Array.from({ length: settings.fireflies }, () => random()), 1),
  );
  const fireflyPoints = new Points(fireflies, fireflyMaterial);
  fireflyPoints.frustumCulled = false;
  fireflyPoints.renderOrder = 3;
  scene.add(fireflyPoints);

  const stationCount = layout.stations.length;
  const beaconGeometry = own(new CylinderGeometry(1.5, 1.2, 13, 12, 1, true));
  beaconGeometry.translate(0, 6.5, 0);
  const beacons = new InstancedMesh(beaconGeometry, beaconMaterial, stationCount);
  layout.stations.forEach((station, index) => {
    beacons.setMatrixAt(index, matrix.makeTranslation(station.x, station.y + 0.7, station.z));
  });
  beacons.computeBoundingSphere();
  beacons.renderOrder = 2;
  instanced.push(beacons);
  scene.add(freeze(beacons));

  const halos = new InstancedMesh(own(toGeometry(meshes.halo)), forestMaterial, stationCount);
  halos.frustumCulled = false;
  instanced.push(halos);
  scene.add(halos);
  const haloLift = new Float32Array(stationCount);

  const DRONES = 5;
  const drones = new InstancedMesh(own(toGeometry(meshes.drone)), forestMaterial, DRONES);
  drones.frustumCulled = false;
  instanced.push(drones);
  scene.add(drones);

  if (settings.sunShafts) {
    const shaftMaterial = createBeamMaterial(uniforms, true);
    materials.push(shaftMaterial);
    const shafts = new InstancedMesh(own(new PlaneGeometry(4.5, 26)), shaftMaterial, 9);
    const tilt = new Quaternion();
    const forwardAxis = new Vector3(0, 0, 1);
    for (let i = 0; i < 9; i++) {
      const z = 68 - i * 15.5;
      const spot = cameraTrack((80 - z) / 140);
      matrix.compose(
        position.set(spot.x + (i % 2 ? 7.5 : -6.5), 9.5, z),
        tilt.setFromAxisAngle(forwardAxis, -0.5 - (i % 3) * 0.06),
        scale.set(0.7 + (i % 3) * 0.35, 1, 1),
      );
      shafts.setMatrixAt(i, matrix);
    }
    shafts.computeBoundingSphere();
    shafts.renderOrder = 4;
    instanced.push(shafts);
    scene.add(freeze(shafts));
  }

  // --- Sizing and quality ----------------------------------------------------
  let resolutionScale = 1;
  let baseFov = 52;
  let walkFov = 62;
  const resize = () => {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, settings.maxPixelRatio) * resolutionScale;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    pixelRatioUniform.value = ratio;
    camera.aspect = width / height;
    // Portrait screens need a taller view to keep trunks on both sides in frame.
    const portrait = Math.min(1, Math.max(0, (1.25 - camera.aspect) / 0.75));
    baseFov = 52 + portrait * 18;
    walkFov = 62 + portrait * 14;
  };
  const governor = new QualityGovernor(tier, (nextScale, thinned) => {
    resolutionScale = nextScale;
    if (thinned) {
      setDensity(settings.density * 0.4);
      fireflies.setDrawRange(0, Math.ceil(settings.fireflies / 2));
    }
    resize();
  });

  // --- State -------------------------------------------------------------------
  const controls = new WalkControls(layout, options.walkElements);
  let walking = false;
  let walkBlend = 0;
  let scrollTarget = 0;
  let scrollCurrent = 0;
  let pointerX = 0;
  let pointerY = 0;
  let swayX = 0;
  let swayY = 0;
  let impulse = 0;
  let nearby = -1;
  let stride = 0;
  let sinceMove = 0;
  let elapsed = 0;
  let previous = 0;
  let frame = 0;
  let lost = false;
  const glowTarget = new Color(CAPABILITY_GLOW.BE);

  const trackPosition = new Vector3();
  const trackQuaternion = new Quaternion();
  const walkPosition = new Vector3();
  const walkQuaternion = new Quaternion();
  const helper = new Object3D();
  const viewer = new PerspectiveCamera();

  const readScroll = () => {
    const range = document.documentElement.scrollHeight - window.innerHeight;
    scrollTarget = range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;
  };

  const placeTrackCamera = () => {
    const here = cameraTrack(scrollCurrent);
    const ahead = cameraTrack(Math.min(1.12, scrollCurrent + 0.12));
    trackPosition.set(here.x + swayX * 0.9, here.y - swayY * 0.35, here.z);
    viewer.position.copy(trackPosition);
    viewer.lookAt(ahead.x + swayX * 1.8, here.y + 1.5 - swayY * 0.8, ahead.z);
    trackQuaternion.copy(viewer.quaternion);
  };

  const placeWalkCamera = (dt: number) => {
    stride += controls.speed * dt;
    const bob = reducedMotion ? 0 : Math.sin(stride * 1.9) * 0.045 * Math.min(1, controls.speed / 4);
    walkPosition.set(controls.x, controls.eye + bob, controls.z);
    helper.rotation.set(controls.pitch, controls.yaw, 0, "YXZ");
    walkQuaternion.copy(helper.quaternion);
  };

  const applyMood = (blend: number) => {
    const mix = (target: Color, key: "sun" | "sky" | "ground" | "fog" | "fogSun" | "zenith") =>
      target.lerpColors(AMBIENT[key], WALK[key], blend);
    mix(uniforms.uSun.value, "sun");
    mix(uniforms.uSky.value, "sky");
    mix(uniforms.uGround.value, "ground");
    mix(uniforms.uFog.value, "fog");
    mix(uniforms.uFogSun.value, "fogSun");
    mix(uniforms.uZenith.value, "zenith");
    uniforms.uFogDensity.value = AMBIENT.fogDensity + (WALK.fogDensity - AMBIENT.fogDensity) * blend;
    uniforms.uGlowPower.value = AMBIENT.glow + (WALK.glow - AMBIENT.glow) * blend + impulse * 0.9;
  };

  const animateDetails = (dt: number) => {
    layout.stations.forEach((station, index) => {
      const near = Math.max(0, 1 - Math.hypot(camera.position.x - station.x, camera.position.z - station.z) / 11);
      haloLift[index] += (near - haloLift[index]) * Math.min(1, dt * 4);
      const lift = haloLift[index];
      matrix.compose(
        position.set(station.x, station.y + 2 + lift * 1.5 + Math.sin(elapsed * 0.9 + index) * 0.18, station.z),
        quaternion.setFromAxisAngle(up, elapsed * (0.25 + (index % 3) * 0.08) + lift * 2.5),
        scale.setScalar(0.92 + lift * 0.14),
      );
      halos.setMatrixAt(index, matrix);
    });
    halos.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < DRONES; i++) {
      const t = elapsed * (0.07 + i * 0.011) + i * 2.1;
      const centerZ = 58 - i * 29;
      const x = Math.cos(t) * (7 + i);
      const z = centerZ + Math.sin(t * 1.3) * 11;
      const heading = Math.atan2(-Math.cos(t * 1.3) * 14.3, -Math.sin(t) * (7 + i));
      matrix.compose(
        position.set(x, 6.6 + Math.sin(t * 2.7) * 1.4 + (i % 2) * 2.2, z),
        quaternion.setFromAxisAngle(up, heading),
        scale.setScalar(0.85),
      );
      drones.setMatrixAt(i, matrix);
    }
    drones.instanceMatrix.needsUpdate = true;
  };

  const findStation = () => {
    let best = -1;
    let bestDistance = STATION_REACH;
    layout.stations.forEach((station, index) => {
      const distance = Math.hypot(controls.x - station.x, controls.z - station.z);
      if (distance < bestDistance) {
        best = index;
        bestDistance = distance;
      }
    });
    if (best !== nearby) {
      nearby = best;
      options.onStation(best);
    }
  };

  const draw = (dt: number) => {
    if (!reducedMotion) elapsed += dt;
    uniforms.uTime.value = elapsed;
    impulse *= Math.exp(-dt * 1.8);
    uniforms.uGlow.value.lerp(glowTarget, 1 - Math.exp(-dt * 3));

    const follow = reducedMotion ? 1 : 1 - Math.exp(-dt * 3.6);
    scrollCurrent += (scrollTarget - scrollCurrent) * follow;
    swayX += (pointerX - swayX) * (1 - Math.exp(-dt * 2.6));
    swayY += (pointerY - swayY) * (1 - Math.exp(-dt * 2.6));

    const goal = walking ? 1 : 0;
    walkBlend = reducedMotion
      ? goal
      : walkBlend + Math.sign(goal - walkBlend) * Math.min(Math.abs(goal - walkBlend), dt / 1.5);
    const blend = ease(walkBlend);

    placeTrackCamera();
    if (walking) {
      controls.update(dt);
      findStation();
    }
    if (walkBlend > 0) {
      placeWalkCamera(dt);
      camera.position.lerpVectors(trackPosition, walkPosition, blend);
      camera.quaternion.slerpQuaternions(trackQuaternion, walkQuaternion, blend);
    } else {
      camera.position.copy(trackPosition);
      camera.quaternion.copy(trackQuaternion);
    }
    const fov = baseFov + (walkFov - baseFov) * blend;
    if (Math.abs(camera.fov - fov) > 0.01 || camera.userData.aspect !== camera.aspect) {
      camera.fov = fov;
      camera.userData.aspect = camera.aspect;
      camera.updateProjectionMatrix();
    }
    sky.position.copy(camera.position);
    updateRanges();
    applyMood(blend);
    animateDetails(dt);
    renderer.render(scene, camera);

    if (walking && (sinceMove += dt) > 0.08) {
      sinceMove = 0;
      options.onMove(controls.x, controls.z, controls.yaw);
    }
  };

  const isMoving = () =>
    walkBlend > 0 ||
    Math.abs(scrollTarget - scrollCurrent) > 0.0004 ||
    window.scrollY < window.innerHeight * 0.6;

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const interval = now - previous;
    const immersive = walking || walkBlend > 0;
    // The backdrop is capped; once it is dimmed behind content it only ticks over.
    const budget = immersive ? 0 : isMoving() ? SCROLL_FRAME : IDLE_FRAME;
    if (interval < budget - 4) return;
    previous = now;
    if (budget !== IDLE_FRAME) governor.sample(interval, immersive ? 16.7 : SCROLL_FRAME);
    draw(Math.min(interval / 1000, 0.1));
    if (reducedMotion && !walking) stop();
  };
  const start = () => {
    if (frame || lost || document.hidden) return;
    previous = performance.now();
    governor.reset();
    frame = requestAnimationFrame(loop);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  // --- Events ------------------------------------------------------------------
  const abort = new AbortController();
  const { signal } = abort;
  const passive = { passive: true, signal };
  // With reduced motion the backdrop is a still picture; it never follows the scroll.
  if (!reducedMotion) {
    window.addEventListener("scroll", readScroll, passive);
    if (window.matchMedia("(pointer: fine)").matches) {
      window.addEventListener(
        "pointermove",
        (event) => {
          pointerX = (event.clientX / window.innerWidth - 0.5) * 2;
          pointerY = (event.clientY / window.innerHeight - 0.5) * 2;
        },
        passive,
      );
    }
  }
  let resizeTimer = 0;
  window.addEventListener(
    "resize",
    () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resize();
        if (!reducedMotion) readScroll();
        start();
      }, 120);
    },
    passive,
  );
  window.addEventListener(
    "portfolio:capability-change",
    (event) => {
      const code = (event as CustomEvent<{ short?: string }>).detail?.short ?? "BE";
      glowTarget.setHex(CAPABILITY_GLOW[code] ?? CAPABILITY_GLOW.BE);
      impulse = 1;
    },
    { signal },
  );
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()), { signal });
  canvas.addEventListener(
    "webglcontextlost",
    (event) => {
      event.preventDefault();
      lost = true;
      stop();
      options.onContextLost();
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      lost = false;
      options.onContextRestored();
      start();
    },
    { signal },
  );

  // --- First frame -------------------------------------------------------------
  resize();
  if (!reducedMotion) readScroll();
  scrollCurrent = scrollTarget;
  uniforms.uGlow.value.copy(glowTarget);
  // Shaders compile in parallel before anything is shown, so the first frame does not hitch.
  await renderer.compileAsync(scene, camera);
  draw(0);
  start();

  return {
    enterWalk() {
      if (walking) return;
      const here = cameraTrack(scrollCurrent);
      const ahead = cameraTrack(Math.min(1.1, scrollCurrent + 0.1));
      const yaw = Math.atan2(here.x - ahead.x, here.z - ahead.z);
      controls.start(here.x + 5, here.z, yaw);
      walking = true;
      nearby = -1;
      governor.reset();
      start();
    },
    exitWalk() {
      if (!walking) return;
      walking = false;
      controls.stop();
      nearby = -1;
      options.onStation(-1);
      governor.reset();
      start();
    },
    stats: () => ({
      tier,
      geometrySource: source,
      geometryMilliseconds: Math.round(milliseconds),
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      pixelRatio: renderer.getPixelRatio(),
      position: [controls.x, controls.z, controls.yaw].map((value) => Number(value.toFixed(2))),
      walking,
      nearby,
    }),
    dispose() {
      stop();
      window.clearTimeout(resizeTimer);
      controls.stop();
      abort.abort();
      instanced.forEach((mesh) => mesh.dispose());
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      renderer.dispose();
    },
  };
}
