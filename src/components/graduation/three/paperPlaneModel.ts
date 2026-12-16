/**
 * @name paperPlaneModel.ts
 * @description Procedural Three.js red origami paper airplane modeled from a 3-view orthographic diagram,
 *              plus a lightweight 3D gentle wind ribbon & breeze particle system.
 */

import * as THREE from "three";

export interface PaperPlaneRig {
  root: THREE.Group;
  planeGroup: THREE.Group;
  dispose: () => void;
}

export interface WindSystem {
  group: THREE.Group;
  update: (dt: number, time: number, windStrength: number) => void;
  dispose: () => void;
}

let cachedPaperGrainCanvas: HTMLCanvasElement | null = null;

/**
 * Generates (and caches at module scope) a tiny procedural matte paper fiber bump texture in memory.
 */
function createPaperGrainTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (!cachedPaperGrainCanvas) {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const img = ctx.createImageData(size, size);
    let seed = 4219;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < img.data.length; i += 4) {
      const grain = 118 + Math.floor(nextRand() * 24);
      img.data[i] = grain;
      img.data[i + 1] = grain;
      img.data[i + 2] = grain;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    cachedPaperGrainCanvas = canvas;
  }

  const tex = new THREE.CanvasTexture(cachedPaperGrainCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * Helper to push a triangle into a flat Float32Array position buffer (non-indexed for crisp origami creases).
 */
function pushTri(
  arr: number[],
  a: [number, number, number],
  b: [number, number, number],
  c: [number, number, number]
) {
  arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}

/**
 * Builds the 3D Red Paper Airplane faithfully matching the 3-view orthographic diagram:
 * - Forward nose along +Z, up along +Y, wingspan along ±X
 * - Deep narrow center V-keel with crisp side tuck
 * - Positive dihedral V-wings with subtle outer wingtip bevel & tapered rear wingtips
 * - Raised diagonal top paper overlap folds for authentic origami lighting
 */
export function createRedPaperAirplane(): PaperPlaneRig {
  const root = new THREE.Group();
  const planeGroup = new THREE.Group();
  root.add(planeGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const paperTex = createPaperGrainTexture();
  if (paperTex) textures.push(paperTex);

  // Key 3D anatomical vertices (symmetric across X = 0)
  // Nose (+Z) to Tail (-Z)
  const nose: [number, number, number] = [0, 0.02, 1.48];
  const noseUpper: [number, number, number] = [0, 0.032, 1.46];
  const spineMid: [number, number, number] = [0, 0.09, 0.14];
  const spineRear: [number, number, number] = [0, 0.05, -0.84];

  // Bottom keel (flat-ish bottom rising slightly to the sharp nose, deep at the tail)
  const keelFront: [number, number, number] = [0, -0.055, 0.96];
  const keelMid: [number, number, number] = [0, -0.22, -0.02];
  const keelRear: [number, number, number] = [0, -0.27, -0.82];

  // Build mirrored left (-1) and right (+1) panels
  const outerWingPositions: number[] = [];
  const innerFoldPositions: number[] = [];
  const keelPositions: number[] = [];
  const creaseLines: number[] = [];

  const pushCrease = (
    a: [number, number, number],
    b: [number, number, number]
  ) => {
    creaseLines.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  };

  for (const s of [-1, 1] as const) {
    // Wing root (top of the center V-valley where wings bend outward)
    const rootFront: [number, number, number] = [s * 0.032, 0.085, 0.92];
    const rootMid: [number, number, number] = [s * 0.072, 0.195, 0.12];
    const rootRear: [number, number, number] = [s * 0.092, 0.255, -0.88];

    // Inner keel wall (tiny gap from X=0 so both sides catch distinct light)
    const kFront: [number, number, number] = [s * 0.004, keelFront[1], keelFront[2]];
    const kMid: [number, number, number] = [s * 0.006, keelMid[1], keelMid[2]];
    const kRear: [number, number, number] = [s * 0.008, keelRear[1], keelRear[2]];

    // Main wing outer ridge & tapered rear tip (matching top-view clipped wingtips + front-view dihedral)
    const wingLeadMid: [number, number, number] = [s * 0.34, 0.23, 0.42];
    const wingTipCorner: [number, number, number] = [s * 0.89, 0.435, -0.56];
    const wingRearTip: [number, number, number] = [s * 0.72, 0.375, -1.08];
    const wingRearInner: [number, number, number] = [s * 0.36, 0.31, -0.98];

    // Subtle outer wingtip fold bevel (front view shows crisp angled edge near tips)
    const wingBevelMid: [number, number, number] = [s * 0.74, 0.42, -0.34];

    // Raised upper origami diagonal overlap flap (clearly visible in top & side views)
    const flapSpineFront: [number, number, number] = [s * 0.015, 0.055, 1.18];
    const flapSpineMid: [number, number, number] = [s * 0.078, 0.212, 0.12];
    const flapLeadEdge: [number, number, number] = [s * 0.345, 0.242, 0.42];
    const flapTipCorner: [number, number, number] = [s * 0.885, 0.445, -0.56];

    // Side keel tuck flap (visible in side view around mid-bottom)
    const tuckFront: [number, number, number] = [s * 0.028, -0.17, 0.14];
    const tuckRear: [number, number, number] = [s * 0.052, -0.02, -0.22];
    const tuckBottom: [number, number, number] = [s * 0.018, -0.23, -0.14];

    // Helper for consistent outward winding on both sides
    const addOuter = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number]
    ) => {
      if (s === 1) pushTri(outerWingPositions, a, b, c);
      else pushTri(outerWingPositions, a, c, b);
    };

    const addInner = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number]
    ) => {
      if (s === 1) pushTri(innerFoldPositions, a, b, c);
      else pushTri(innerFoldPositions, a, c, b);
    };

    const addKeel = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number]
    ) => {
      if (s === 1) pushTri(keelPositions, a, b, c);
      else pushTri(keelPositions, a, c, b);
    };

    // 1. Main wing surface (from root crease out to leading edge, wingtip, and notched rear edge)
    addOuter(nose, rootFront, wingLeadMid);
    addOuter(rootFront, rootMid, wingLeadMid);
    addOuter(rootMid, wingBevelMid, wingLeadMid);
    addOuter(wingLeadMid, wingBevelMid, wingTipCorner);
    addOuter(rootMid, rootRear, wingRearInner);
    addOuter(rootMid, wingRearInner, wingBevelMid);
    addOuter(wingBevelMid, wingRearInner, wingRearTip);
    addOuter(wingBevelMid, wingRearTip, wingTipCorner);

    // 2. Raised diagonal top paper fold layer (origami double-sheet step on top of wings)
    addOuter(noseUpper, flapSpineFront, flapLeadEdge);
    addOuter(flapSpineFront, flapSpineMid, flapLeadEdge);
    addOuter(flapSpineMid, flapTipCorner, flapLeadEdge);

    // 3. Center V-valley inner walls (slightly darker shaded red inside the top groove)
    addInner(nose, spineMid, rootFront);
    addInner(rootFront, spineMid, rootMid);
    addInner(rootMid, spineMid, spineRear);
    addInner(rootMid, spineRear, rootRear);

    // 4. Deep bottom keel panels (side walls from bottom keel up to wing root)
    addKeel(nose, kFront, rootFront);
    addKeel(rootFront, kFront, kMid);
    addKeel(rootFront, kMid, rootMid);
    addKeel(rootMid, kMid, kRear);
    addKeel(rootMid, kRear, rootRear);

    // 5. Crisp side keel tuck triangle (seen in side view)
    addKeel(tuckFront, tuckBottom, tuckRear);

    // Subtle origami crease accent lines
    pushCrease(nose, wingTipCorner);
    pushCrease(wingTipCorner, wingRearTip);
    pushCrease(wingRearTip, rootRear);
    pushCrease(nose, rootRear);
    pushCrease(flapSpineMid, flapTipCorner);
    pushCrease(nose, kRear);
    pushCrease(kRear, rootRear);
  }

  // Center spine crease line
  pushCrease(nose, spineRear);

  // Build geometries
  const makeGeo = (positions: number[]) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    geometries.push(geo);
    return geo;
  };

  const outerWingGeo = makeGeo(outerWingPositions);
  const innerFoldGeo = makeGeo(innerFoldPositions);
  const keelGeo = makeGeo(keelPositions);

  // Authentic matte red origami paper materials (matching graduation #D93226 palette)
  const outerPaperMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#E23B2F"),
    roughness: 0.76,
    metalness: 0.02,
    bumpMap: paperTex ?? undefined,
    bumpScale: 0.008,
    side: THREE.DoubleSide,
  });

  const innerFoldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#C72A1F"),
    roughness: 0.84,
    metalness: 0.01,
    bumpMap: paperTex ?? undefined,
    bumpScale: 0.006,
    side: THREE.DoubleSide,
  });

  const keelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#B42218"),
    roughness: 0.86,
    metalness: 0.01,
    bumpMap: paperTex ?? undefined,
    bumpScale: 0.006,
    side: THREE.DoubleSide,
  });

  materials.push(outerPaperMat, innerFoldMat, keelMat);

  const outerMesh = new THREE.Mesh(outerWingGeo, outerPaperMat);
  const innerMesh = new THREE.Mesh(innerFoldGeo, innerFoldMat);
  const keelMesh = new THREE.Mesh(keelGeo, keelMat);

  outerMesh.castShadow = true;
  outerMesh.receiveShadow = true;
  innerMesh.receiveShadow = true;
  keelMesh.castShadow = true;

  planeGroup.add(outerMesh, innerMesh, keelMesh);

  // Delicate origami crease lines to sharpen paper fold silhouettes
  const creaseGeo = new THREE.BufferGeometry();
  creaseGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(creaseLines, 3)
  );
  geometries.push(creaseGeo);

  const creaseMat = new THREE.LineBasicMaterial({
    color: new THREE.Color("#7D150E"),
    transparent: true,
    opacity: 0.28,
  });
  materials.push(creaseMat);

  const creaseSegments = new THREE.LineSegments(creaseGeo, creaseMat);
  planeGroup.add(creaseSegments);

  // Center pivot near aerodynamic center of mass
  planeGroup.position.set(0, -0.05, -0.08);

  return {
    root,
    planeGroup,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

interface WindRibbonState {
  line: THREE.Line;
  positions: Float32Array;
  baseX: number;
  baseY: number;
  zOffset: number;
  length: number;
  speed: number;
  phase: number;
  ampY: number;
  ampX: number;
  baseOpacity: number;
}

/**
 * Creates a gentle 3D airflow effect: translucent wind ribbons streaming past the wings
 * plus tiny drifting breeze motes. Zero allocations per frame.
 */
export function createWindSystem(variant: "light" | "hero" = "light"): WindSystem {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const ribbonConfigs = [
    { x: -0.96, y: 0.42, z: -0.4, len: 1.55, speed: 2.3, phase: 0.0, ampY: 0.055, ampX: 0.04, opacity: 0.42 },
    { x: 0.96, y: 0.42, z: -1.1, len: 1.65, speed: 2.5, phase: 1.7, ampY: 0.055, ampX: 0.04, opacity: 0.42 },
    { x: -0.58, y: 0.62, z: 0.2, len: 1.25, speed: 1.95, phase: 3.1, ampY: 0.045, ampX: 0.03, opacity: 0.28 },
    { x: 0.62, y: -0.18, z: -0.7, len: 1.35, speed: 2.15, phase: 4.5, ampY: 0.04, ampX: 0.035, opacity: 0.26 },
    { x: -0.35, y: -0.32, z: -1.5, len: 1.2, speed: 2.0, phase: 2.4, ampY: 0.035, ampX: 0.03, opacity: 0.24 },
    { x: 0.12, y: 0.56, z: -1.8, len: 1.4, speed: 2.6, phase: 5.2, ampY: 0.05, ampX: 0.025, opacity: 0.3 },
  ];

  const segments = 16;
  const ribbons: WindRibbonState[] = [];

  const ribbonColor =
    variant === "hero" ? new THREE.Color("#FAF4E8") : new THREE.Color("#14274E");

  for (const cfg of ribbonConfigs) {
    const positions = new Float32Array((segments + 1) * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometries.push(geo);

    const mat = new THREE.LineBasicMaterial({
      color: ribbonColor,
      transparent: true,
      opacity: cfg.opacity,
      depthWrite: false,
    });
    materials.push(mat);

    const line = new THREE.Line(geo, mat);
    group.add(line);

    ribbons.push({
      line,
      positions,
      baseX: cfg.x,
      baseY: cfg.y,
      zOffset: cfg.z,
      length: cfg.len,
      speed: cfg.speed,
      phase: cfg.phase,
      ampY: cfg.ampY,
      ampX: cfg.ampX,
      baseOpacity: cfg.opacity,
    });
  }

  // Soft floating breeze particles drifting past the airplane
  const particleCount = 18;
  const particlePositions = new Float32Array(particleCount * 3);
  const particleSpeeds = new Float32Array(particleCount);
  const particlePhases = new Float32Array(particleCount);

  for (let i = 0; i < particleCount; i++) {
    const t = i / particleCount;
    particlePositions[i * 3] = Math.sin(i * 12.9898) * 1.45;
    particlePositions[i * 3 + 1] = Math.cos(i * 78.233) * 0.85;
    particlePositions[i * 3 + 2] = 1.6 - t * 4.4;
    particleSpeeds[i] = 1.4 + (i % 5) * 0.32;
    particlePhases[i] = i * 1.13;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(particlePositions, 3)
  );
  geometries.push(particleGeo);

  const particleMat = new THREE.PointsMaterial({
    color: variant === "hero" ? "#FAF4E8" : "#D93226",
    size: variant === "hero" ? 0.048 : 0.042,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  materials.push(particleMat);

  const particles = new THREE.Points(particleGeo, particleMat);
  group.add(particles);

  return {
    group,
    update: (dt: number, time: number, windStrength: number) => {
      const clampedDt = Math.min(dt, 0.05);
      const speedMult = 0.65 + windStrength * 1.45;

      // Update flowing wind ribbons streaming from +Z (front) toward -Z (tail)
      for (const r of ribbons) {
        r.zOffset -= clampedDt * r.speed * speedMult;
        if (r.zOffset < -2.9) {
          r.zOffset = 1.45 + ((r.phase * 0.37) % 0.6);
        }

        // Smooth fade in at nose and fade out behind tail
        const fadeIn = THREE.MathUtils.smoothstep(r.zOffset, 1.55, 0.75);
        const fadeOut = THREE.MathUtils.smoothstep(r.zOffset, -2.85, -1.55);
        const mat = r.line.material as THREE.LineBasicMaterial;
        mat.opacity =
          r.baseOpacity * (1 - fadeIn * 0.4) * fadeOut * (0.65 + windStrength * 0.55);

        const pos = r.positions;
        for (let i = 0; i <= segments; i++) {
          const frac = i / segments;
          const z = r.zOffset - frac * r.length;
          const wave = time * 3.1 + r.phase + frac * 4.2;
          pos[i * 3] = r.baseX + Math.sin(wave * 0.85) * r.ampX;
          pos[i * 3 + 1] = r.baseY + Math.cos(wave) * r.ampY;
          pos[i * 3 + 2] = z;
        }
        (r.line.geometry.attributes.position as THREE.BufferAttribute).needsUpdate =
          true;
      }

      // Update drifting breeze motes
      const pPos = particleGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let z = pPos.getZ(i) - clampedDt * particleSpeeds[i] * speedMult;
        if (z < -2.8) {
          z = 1.65;
        }
        const ph = particlePhases[i];
        const y = pPos.getY(i) + Math.sin(time * 2.1 + ph) * clampedDt * 0.14;
        pPos.setZ(i, z);
        pPos.setY(i, y);
      }
      pPos.needsUpdate = true;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
