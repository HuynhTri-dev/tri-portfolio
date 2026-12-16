/**
 * @name paperPlaneUnfoldModel.ts
 * @description Mathematically watertight hinged 3D origami red paper airplane that smoothly
 *              unfolds into the warm-cream "FINAL CHECK-IN · XÁC NHẬN THAM DỰ" rectangular sheet.
 *              Exterior faces are matte red (#E23B2F), interior faces are warm cream (#FAF4E8)
 *              with subtle printed check-in header lines and fold creases.
 */

import * as THREE from "three";

export interface UnfoldingPaperPlaneRig {
  root: THREE.Group;
  /** Set unfold progress from 0 (folded red paper airplane) to 1 (flat cream check-in sheet) */
  setUnfold: (progress: number) => void;
  dispose: () => void;
}

const HALF_W = 1.32;
const HALF_H = 1.04;
const KEEL_X = 0.24;
// Diagonal 45° crease from top-center (0, HALF_H) down-outward to (HALF_W, HALF_H - HALF_W)
const DIAG_Y_AT_KEEL = HALF_H - KEEL_X; // 0.80
const DIAG_Y_AT_EDGE = HALF_H - HALF_W; // -0.28

let cachedCheckInSheetCanvas: HTMLCanvasElement | null = null;

/**
 * Generates (and caches at module scope) the warm-cream interior sheet texture
 * ("FINAL CHECK-IN · XÁC NHẬN THAM DỰ") at 768x600 for fast mobile GPU upload.
 */
function createCheckInSheetTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (!cachedCheckInSheetCanvas) {
    const w = 768;
    const h = 600;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Warm cream paper base
    ctx.fillStyle = "#FAF4E8";
    ctx.fillRect(0, 0, w, h);

    // Outer navy border matching FinalRsvpForm card
    ctx.strokeStyle = "#14274E";
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    // Subtle origami crease shadows on the paper
    ctx.save();
    ctx.strokeStyle = "rgba(20, 39, 78, 0.08)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 18);
    ctx.lineTo(w / 2, h - 18);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w / 2, 18);
    ctx.lineTo(18, 18 + (w / 2 - 18));
    ctx.moveTo(w / 2, 18);
    ctx.lineTo(w - 18, 18 + (w / 2 - 18));
    ctx.stroke();
    ctx.restore();

    // Header eyebrow
    ctx.fillStyle = "#D93226";
    ctx.font = "700 16px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("● FINAL CHECK-IN · XÁC NHẬN THAM DỰ", 56, 94);

    // Main heading
    ctx.fillStyle = "#14274E";
    ctx.font = "900 32px system-ui, -apple-system, sans-serif";
    ctx.fillText("Bạn sẽ đến chung vui cùng mình chứ?", 56, 140);

    // Divider line
    ctx.strokeStyle = "rgba(20, 39, 78, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(56, 168);
    ctx.lineTo(w - 56, 168);
    ctx.stroke();

    // Form skeleton bars for seamless cross-fade
    ctx.fillStyle = "#EFE6D5";
    ctx.beginPath();
    ctx.roundRect(56, 200, w - 112, 48, 11);
    ctx.fill();

    const cardW = (w - 112 - 24) / 3;
    ctx.fillStyle = "#14274E";
    ctx.beginPath();
    ctx.roundRect(56, 276, cardW, 72, 11);
    ctx.fill();

    ctx.fillStyle = "#EFE6D5";
    ctx.beginPath();
    ctx.roundRect(56 + cardW + 12, 276, cardW, 72, 11);
    ctx.roundRect(56 + (cardW + 12) * 2, 276, cardW, 72, 11);
    ctx.fill();

    ctx.beginPath();
    ctx.roundRect(56, 376, w - 112, 88, 11);
    ctx.fill();

    // Red CTA button preview
    ctx.fillStyle = "#D93226";
    ctx.beginPath();
    ctx.roundRect(56, 488, w - 112, 56, 12);
    ctx.fill();

    ctx.fillStyle = "#FAF4E8";
    ctx.font = "800 18px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Xác nhận tham dự (Check-in) ✈", w / 2, 522);

    cachedCheckInSheetCanvas = canvas;
  }

  const tex = new THREE.CanvasTexture(cachedCheckInSheetCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Helper: builds a double-layered panel (cream +Z front face, matte red -Z back face)
 * from 2D sheet-space polygon vertices, transformed into a hinge-local coordinate frame.
 */
function createDoubleSidedPanel(
  sheetPoints: [number, number][],
  pivot: [number, number],
  axisAngleZ: number,
  frontMat: THREE.Material,
  backMat: THREE.Material,
  geometries: THREE.BufferGeometry[],
  zOffset = 0
): THREE.Group {
  const group = new THREE.Group();
  const cosA = Math.cos(-axisAngleZ);
  const sinA = Math.sin(-axisAngleZ);

  // Convert sheet coords -> local hinge coords, and compute sheet UVs [0..1]
  const localPts = sheetPoints.map(([sx, sy]) => {
    const dx = sx - pivot[0];
    const dy = sy - pivot[1];
    return {
      lx: dx * cosA - dy * sinA,
      ly: dx * sinA + dy * cosA,
      u: (sx + HALF_W) / (2 * HALF_W),
      v: (sy + HALF_H) / (2 * HALF_H),
    };
  });

  // Fan triangulation for convex polygon
  const frontPos: number[] = [];
  const frontUv: number[] = [];
  const backPos: number[] = [];
  const backUv: number[] = [];

  // Ensure CCW winding in sheet space for +Z normal
  let area = 0;
  for (let i = 0; i < localPts.length; i++) {
    const a = localPts[i];
    const b = localPts[(i + 1) % localPts.length];
    area += a.lx * b.ly - b.lx * a.ly;
  }
  const ordered = area >= 0 ? localPts : [...localPts].reverse();

  const p0 = ordered[0];
  for (let i = 1; i < ordered.length - 1; i++) {
    const p1 = ordered[i];
    const p2 = ordered[i + 1];

    // +Z Cream interior face
    frontPos.push(
      p0.lx, p0.ly, zOffset + 0.0025,
      p1.lx, p1.ly, zOffset + 0.0025,
      p2.lx, p2.ly, zOffset + 0.0025
    );
    frontUv.push(p0.u, p0.v, p1.u, p1.v, p2.u, p2.v);

    // -Z Red exterior face (reversed winding so normal points -Z)
    backPos.push(
      p0.lx, p0.ly, zOffset - 0.0025,
      p2.lx, p2.ly, zOffset - 0.0025,
      p1.lx, p1.ly, zOffset - 0.0025
    );
    backUv.push(p0.u, p0.v, p2.u, p2.v, p1.u, p1.v);
  }

  const frontGeo = new THREE.BufferGeometry();
  frontGeo.setAttribute("position", new THREE.Float32BufferAttribute(frontPos, 3));
  frontGeo.setAttribute("uv", new THREE.Float32BufferAttribute(frontUv, 2));
  frontGeo.computeVertexNormals();
  geometries.push(frontGeo);

  const backGeo = new THREE.BufferGeometry();
  backGeo.setAttribute("position", new THREE.Float32BufferAttribute(backPos, 3));
  backGeo.setAttribute("uv", new THREE.Float32BufferAttribute(backUv, 2));
  backGeo.computeVertexNormals();
  geometries.push(backGeo);

  group.add(new THREE.Mesh(frontGeo, frontMat));
  group.add(new THREE.Mesh(backGeo, backMat));
  return group;
}

function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Creates the hinged origami paper airplane rig.
 * When `setUnfold(0)` -> folded 3D red paper airplane (nose pointing +Y in sheet plane).
 * When `setUnfold(1)` -> flat warm-cream "FINAL CHECK-IN" paper sheet facing +Z.
 */
export function createUnfoldingPaperPlane(): UnfoldingPaperPlaneRig {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const sheetTex = createCheckInSheetTexture();
  if (sheetTex) textures.push(sheetTex);

  const creamFrontMat = new THREE.MeshStandardMaterial({
    map: sheetTex ?? undefined,
    color: new THREE.Color("#FFFFFF"),
    roughness: 0.82,
    metalness: 0.01,
    side: THREE.FrontSide,
  });

  const redOuterMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#E23B2F"),
    roughness: 0.76,
    metalness: 0.02,
    side: THREE.FrontSide,
  });

  const redKeelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#C72A1F"),
    roughness: 0.82,
    metalness: 0.01,
    side: THREE.FrontSide,
  });

  materials.push(creamFrontMat, redOuterMat, redKeelMat);

  interface SideHinges {
    sign: -1 | 1;
    spineGroup: THREE.Group;
    wingGroup: THREE.Group;
    innerNoseGroup: THREE.Group;
    outerNoseGroup: THREE.Group;
  }

  const sides: SideHinges[] = [];

  for (const s of [-1, 1] as const) {
    // 1. Spine half hinge (rotates around Y axis along x = 0)
    const spineGroup = new THREE.Group();
    root.add(spineGroup);

    // Keel strip: x in [0, s * KEEL_X], below diagonal (0, HALF_H) -> (s * KEEL_X, DIAG_Y_AT_KEEL)
    const keelPanel = createDoubleSidedPanel(
      [
        [0, HALF_H],
        [s * KEEL_X, DIAG_Y_AT_KEEL],
        [s * KEEL_X, -HALF_H],
        [0, -HALF_H],
      ],
      [0, 0],
      0,
      creamFrontMat,
      redKeelMat,
      geometries
    );
    spineGroup.add(keelPanel);

    // 2. Inner nose corner flap (above diagonal on keel strip, pivoted along exact diagonal crease)
    // Diagonal vector from (0, HALF_H) to (s * KEEL_X, DIAG_Y_AT_KEEL)
    const diagAngle = Math.atan2(DIAG_Y_AT_KEEL - HALF_H, s * KEEL_X);
    const innerNoseHingeFrame = new THREE.Group();
    innerNoseHingeFrame.position.set(0, HALF_H, 0);
    innerNoseHingeFrame.rotation.z = diagAngle;
    spineGroup.add(innerNoseHingeFrame);

    const innerNoseGroup = new THREE.Group();
    innerNoseHingeFrame.add(innerNoseGroup);

    const innerNosePanel = createDoubleSidedPanel(
      [
        [0, HALF_H],
        [s * KEEL_X, HALF_H],
        [s * KEEL_X, DIAG_Y_AT_KEEL],
      ],
      [0, HALF_H],
      diagAngle,
      creamFrontMat,
      redOuterMat,
      geometries,
      0.003
    );
    innerNoseGroup.add(innerNosePanel);

    // 3. Main Wing hinge (rotates around Y axis along x = s * KEEL_X)
    const wingGroup = new THREE.Group();
    wingGroup.position.set(s * KEEL_X, 0, 0);
    spineGroup.add(wingGroup);

    const wingPanel = createDoubleSidedPanel(
      [
        [s * KEEL_X, DIAG_Y_AT_KEEL],
        [s * HALF_W, DIAG_Y_AT_EDGE],
        [s * HALF_W, -HALF_H],
        [s * KEEL_X, -HALF_H],
      ],
      [s * KEEL_X, 0],
      0,
      creamFrontMat,
      redOuterMat,
      geometries
    );
    wingGroup.add(wingPanel);

    // 4. Outer nose corner flap (above diagonal on wing panel, pivoted along exact 45° crease)
    const outerNoseHingeFrame = new THREE.Group();
    outerNoseHingeFrame.position.set(0, DIAG_Y_AT_KEEL, 0);
    outerNoseHingeFrame.rotation.z = diagAngle;
    wingGroup.add(outerNoseHingeFrame);

    const outerNoseGroup = new THREE.Group();
    outerNoseHingeFrame.add(outerNoseGroup);

    const outerNosePanel = createDoubleSidedPanel(
      [
        [s * KEEL_X, DIAG_Y_AT_KEEL],
        [s * KEEL_X, HALF_H],
        [s * HALF_W, HALF_H],
        [s * HALF_W, DIAG_Y_AT_EDGE],
      ],
      [s * KEEL_X, DIAG_Y_AT_KEEL],
      diagAngle,
      creamFrontMat,
      redOuterMat,
      geometries,
      0.004
    );
    outerNoseGroup.add(outerNosePanel);

    sides.push({
      sign: s,
      spineGroup,
      wingGroup,
      innerNoseGroup,
      outerNoseGroup,
    });
  }

  const setUnfold = (rawProgress: number) => {
    const p = Math.max(0, Math.min(1, rawProgress));

    // Stage A (0.00 -> 0.52): Open the center V-keel spine and V-dihedral wings flat
    const wingOpen = easeInOutCubic(p / 0.52);
    // Stage B (0.38 -> 0.96): Unfold the two diagonal nose corner flaps open into a crisp rectangle
    const noseOpen = easeInOutCubic((p - 0.38) / 0.58);

    for (const side of sides) {
      const s = side.sign;
      // Folded: spine folds cream faces together (+Z) forming a crisp red keel;
      // wings fold back outward forming positive-dihedral red wings when viewed from the red (-Z) top!
      // Unfolded: 0 rad (completely flat cream sheet facing +Z!)
      side.spineGroup.rotation.y = -s * (1 - wingOpen) * 1.46; // ~84 deg
      side.wingGroup.rotation.y = s * (1 - wingOpen) * 1.32; // ~76 deg

      // Folded: nose flaps fold ~174 deg inward onto the +Z cream side (hiding cream, showing red!)
      const foldRad = (1 - noseOpen) * 3.04; // ~174 deg
      side.innerNoseGroup.rotation.x = s * foldRad;
      side.outerNoseGroup.rotation.x = s * foldRad;
    }
  };

  // Start folded as a red paper airplane
  setUnfold(0);

  return {
    root,
    setUnfold,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
