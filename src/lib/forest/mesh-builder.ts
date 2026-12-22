/**
 * @name mesh-builder.ts
 * @description Small flat-shaded triangle builder that packs geometry into transferable
 *              typed arrays. It has no Three.js dependency, which keeps the Web Worker
 *              bundle tiny and lets the generators run in plain Node.
 *
 * Vertex layout:
 *  - position  Float32 x3
 *  - normal    Int8 x4 (normalized)
 *  - color     Uint8 x4 (normalized, square-root encoded linear RGB)
 *  - fx        Float32 x2 (x: wind sway weight, y: circuit distance, 0 = not glowing)
 */

export type Vec3 = [number, number, number];
export type Rgb = [number, number, number];

export interface PackedMesh {
  position: Float32Array;
  normal: Int8Array;
  color: Uint8Array;
  fx: Float32Array;
}

export interface Surface {
  color: Rgb;
  /** Random brightness variation per face. */
  jitter?: number;
  sway?: number;
  glow?: number;
  /** Light the face as if it pointed up; thin blades look harsh otherwise. */
  softLight?: boolean;
}

/** sRGB hex to linear RGB. */
export function rgb(hex: number): Rgb {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [channel((hex >> 16) & 255), channel((hex >> 8) & 255), channel(hex & 255)];
}

export function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const k = Math.min(1, Math.max(0, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normalize = (a: Vec3): Vec3 => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

const ICO_T = (1 + Math.sqrt(5)) / 2;
const ICO_VERTICES: Vec3[] = (
  [
    [-1, ICO_T, 0], [1, ICO_T, 0], [-1, -ICO_T, 0], [1, -ICO_T, 0],
    [0, -1, ICO_T], [0, 1, ICO_T], [0, -1, -ICO_T], [0, 1, -ICO_T],
    [ICO_T, 0, -1], [ICO_T, 0, 1], [-ICO_T, 0, -1], [-ICO_T, 0, 1],
  ] as Vec3[]
).map(normalize);
const ICO_FACES = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
  [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
  [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
];

export class MeshBuilder {
  private position: number[] = [];
  private normal: number[] = [];
  private color: number[] = [];
  private fx: number[] = [];

  constructor(private random: () => number) {}

  get triangles(): number {
    return this.position.length / 9;
  }

  /** Adds one face. `inside` is any point behind the face and fixes its winding. */
  tri(a: Vec3, b: Vec3, c: Vec3, surface: Surface, inside?: Vec3, glow?: Vec3): void {
    let normal = cross(sub(b, a), sub(c, a));
    if (Math.hypot(...normal) < 1e-9) return;
    normal = normalize(normal);
    let points: Vec3[] = [a, b, c];
    let distances: number[] = glow ?? [surface.glow ?? 0, surface.glow ?? 0, surface.glow ?? 0];
    if (inside && dot(normal, sub(a, inside)) < 0) {
      normal = [-normal[0], -normal[1], -normal[2]];
      points = [a, c, b];
      distances = [distances[0], distances[2], distances[1]];
    }
    if (surface.softLight) normal = [0, 1, 0];
    const shade = 1 + (this.random() - 0.5) * 2 * (surface.jitter ?? 0.06);
    const encoded = surface.color.map((value) =>
      Math.round(Math.sqrt(Math.min(1, Math.max(0, value * shade))) * 255),
    );
    for (let i = 0; i < 3; i++) {
      this.position.push(points[i][0], points[i][1], points[i][2]);
      this.normal.push(
        Math.round(normal[0] * 127),
        Math.round(normal[1] * 127),
        Math.round(normal[2] * 127),
        0,
      );
      this.color.push(encoded[0], encoded[1], encoded[2], 255);
      this.fx.push(surface.sway ?? 0, distances[i]);
    }
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, surface: Surface, inside?: Vec3): void {
    this.tri(a, b, c, surface, inside);
    this.tri(a, c, d, surface, inside);
  }

  box(center: Vec3, size: Vec3, surface: Surface, rotation = 0): void {
    const [hx, hy, hz] = [size[0] / 2, size[1] / 2, size[2] / 2];
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    const corner = (x: number, y: number, z: number): Vec3 => [
      center[0] + x * hx * cos + z * hz * sin,
      center[1] + y * hy,
      center[2] - x * hx * sin + z * hz * cos,
    ];
    const faces: Vec3[][] = [
      [corner(-1, 1, -1), corner(1, 1, -1), corner(1, 1, 1), corner(-1, 1, 1)],
      [corner(-1, -1, -1), corner(1, -1, -1), corner(1, -1, 1), corner(-1, -1, 1)],
      [corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1)],
      [corner(-1, -1, -1), corner(1, -1, -1), corner(1, 1, -1), corner(-1, 1, -1)],
      [corner(1, -1, -1), corner(1, -1, 1), corner(1, 1, 1), corner(1, 1, -1)],
      [corner(-1, -1, -1), corner(-1, -1, 1), corner(-1, 1, 1), corner(-1, 1, -1)],
    ];
    faces.forEach(([a, b, c, d]) => this.quad(a, b, c, d, surface, center));
  }

  /** Vertical prism or cone frustum with a top cap. */
  prism(
    base: Vec3,
    bottomRadius: number,
    topRadius: number,
    height: number,
    sides: number,
    surface: Surface,
    rotation = 0,
  ): void {
    const middle: Vec3 = [base[0], base[1] + height / 2, base[2]];
    const top: Vec3 = [base[0], base[1] + height, base[2]];
    const point = (index: number, radius: number, y: number): Vec3 => {
      const angle = rotation + (index / sides) * Math.PI * 2;
      return [base[0] + Math.cos(angle) * radius, y, base[2] + Math.sin(angle) * radius];
    };
    for (let i = 0; i < sides; i++) {
      const a = point(i, bottomRadius, base[1]);
      const b = point(i + 1, bottomRadius, base[1]);
      const c = point(i + 1, topRadius, top[1]);
      const d = point(i, topRadius, top[1]);
      this.quad(a, b, c, d, surface, middle);
      if (topRadius > 0) this.tri(d, c, top, surface, middle);
    }
  }

  /** Tapered tube along a poly-line (roots, branches, rails, pipes). */
  tube(points: Vec3[], radii: number[], sides: number, surface: Surface): void {
    const rings = points.map((point, index) => {
      const before = points[Math.max(0, index - 1)];
      const after = points[Math.min(points.length - 1, index + 1)];
      const direction = normalize(sub(after, before));
      const helper: Vec3 = Math.abs(direction[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const u = normalize(cross(helper, direction));
      const v = cross(direction, u);
      return Array.from({ length: sides }, (_, side): Vec3 => {
        const angle = (side / sides) * Math.PI * 2;
        const c = Math.cos(angle) * radii[index];
        const s = Math.sin(angle) * radii[index];
        return [
          point[0] + u[0] * c + v[0] * s,
          point[1] + u[1] * c + v[1] * s,
          point[2] + u[2] * c + v[2] * s,
        ];
      });
    });
    for (let i = 1; i < points.length; i++) {
      const middle: Vec3 = [
        (points[i][0] + points[i - 1][0]) / 2,
        (points[i][1] + points[i - 1][1]) / 2,
        (points[i][2] + points[i - 1][2]) / 2,
      ];
      for (let side = 0; side < sides; side++) {
        const next = (side + 1) % sides;
        this.quad(
          rings[i - 1][side], rings[i - 1][next], rings[i][next], rings[i][side],
          surface, middle,
        );
      }
    }
  }

  /** Lumpy icosphere; `paint` colours a face from its normal height (-1 to 1). */
  blob(
    center: Vec3,
    radius: Vec3,
    detail: number,
    roughness: number,
    paint: (up: number) => Surface,
  ): void {
    const seen = new Map<string, Vec3>();
    const place = (unit: Vec3): Vec3 => {
      const key = unit.map((value) => value.toFixed(3)).join();
      let point = seen.get(key);
      if (!point) {
        const bump = 1 + (this.random() - 0.5) * 2 * roughness;
        point = [
          center[0] + unit[0] * radius[0] * bump,
          center[1] + unit[1] * radius[1] * bump,
          center[2] + unit[2] * radius[2] * bump,
        ];
        seen.set(key, point);
      }
      return point;
    };
    const split = (a: Vec3, b: Vec3, c: Vec3, level: number): void => {
      if (level === 0) {
        const up = (a[1] + b[1] + c[1]) / 3;
        this.tri(place(a), place(b), place(c), paint(up), center);
        return;
      }
      const middle = (p: Vec3, q: Vec3): Vec3 =>
        normalize([p[0] + q[0], p[1] + q[1], p[2] + q[2]]);
      const ab = middle(a, b);
      const bc = middle(b, c);
      const ca = middle(c, a);
      split(a, ab, ca, level - 1);
      split(ab, b, bc, level - 1);
      split(ca, bc, c, level - 1);
      split(ab, bc, ca, level - 1);
    };
    ICO_FACES.forEach(([a, b, c]) =>
      split(ICO_VERTICES[a], ICO_VERTICES[b], ICO_VERTICES[c], detail),
    );
  }

  torus(center: Vec3, major: number, minor: number, segments: number, surface: Surface, vertical = false): void {
    const points = Array.from({ length: segments + 1 }, (_, i): Vec3 => {
      const angle = (i / segments) * Math.PI * 2;
      const c = Math.cos(angle) * major;
      const s = Math.sin(angle) * major;
      return vertical
        ? [center[0] + c, center[1] + s, center[2]]
        : [center[0] + c, center[1], center[2] + s];
    });
    this.tube(points, points.map(() => minor), 4, surface);
  }

  /** Solid ring deck (walkways, plaza paving). */
  annulus(
    center: Vec3,
    inner: number,
    outer: number,
    thickness: number,
    segments: number,
    surface: Surface,
  ): void {
    const [cx, y, cz] = center;
    const at = (index: number, radius: number, height: number): Vec3 => {
      const angle = (index / segments) * Math.PI * 2;
      return [cx + Math.cos(angle) * radius, height, cz + Math.sin(angle) * radius];
    };
    for (let i = 0; i < segments; i++) {
      const middle = at(i + 0.5, (inner + outer) / 2, y - thickness / 2);
      const low = y - thickness;
      this.quad(at(i, inner, y), at(i + 1, inner, y), at(i + 1, outer, y), at(i, outer, y), surface, middle);
      this.quad(at(i, inner, low), at(i + 1, inner, low), at(i + 1, outer, low), at(i, outer, low), surface, middle);
      this.quad(at(i, outer, y), at(i + 1, outer, y), at(i + 1, outer, low), at(i, outer, low), surface, middle);
      this.quad(at(i, inner, y), at(i + 1, inner, y), at(i + 1, inner, low), at(i, inner, low), surface, middle);
    }
  }

  /**
   * Thin glowing circuit trace. `outward` gives the surface normal at each point,
   * so traces can hug trunks, floors or monoliths.
   */
  trace(points: Vec3[], outward: (index: number) => Vec3, width: number, color: Rgb, start = 1): void {
    let travelled = start;
    for (let i = 1; i < points.length; i++) {
      const direction = normalize(sub(points[i], points[i - 1]));
      const sideA = normalize(cross(direction, outward(i - 1)));
      const sideB = normalize(cross(direction, outward(i)));
      const offset = (point: Vec3, side: Vec3, sign: number): Vec3 => [
        point[0] + side[0] * width * 0.5 * sign,
        point[1] + side[1] * width * 0.5 * sign,
        point[2] + side[2] * width * 0.5 * sign,
      ];
      const a = offset(points[i - 1], sideA, 1);
      const b = offset(points[i - 1], sideA, -1);
      const c = offset(points[i], sideB, -1);
      const d = offset(points[i], sideB, 1);
      const out = outward(i);
      const inside: Vec3 = [a[0] - out[0], a[1] - out[1], a[2] - out[2]];
      const next = travelled + Math.hypot(...sub(points[i], points[i - 1]));
      const surface: Surface = { color, jitter: 0 };
      this.tri(a, b, c, surface, inside, [travelled, travelled, next]);
      this.tri(a, c, d, surface, inside, [travelled, next, next]);
      travelled = next;
    }
  }

  build(): PackedMesh {
    return {
      position: new Float32Array(this.position),
      normal: new Int8Array(this.normal),
      color: new Uint8Array(this.color),
      fx: new Float32Array(this.fx),
    };
  }
}
