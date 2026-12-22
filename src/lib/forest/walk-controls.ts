/**
 * @name walk-controls.ts
 * @description First-person walking: keyboard, drag-to-look, virtual joystick and circle
 *              collision against a spatial grid. Knows nothing about rendering.
 */
import { WORLD, riverDistance, surfaceHeight, type Collider, type ForestLayout } from "./layout";

const BODY_RADIUS = 0.45;
const EYE_HEIGHT = 1.75;
const WALK_SPEED = 5.2;
const RUN_SPEED = 9.5;
/** Higher ledges (bridge sides, pads) block movement instead of teleporting the visitor. */
const MAX_STEP = 0.6;
const GRID = 8;

export interface WalkElements {
  look: HTMLElement;
  stick: HTMLElement;
  knob: HTMLElement;
}

const KEY_AXES: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export class WalkControls {
  x = 0;
  z = 0;
  /** Smoothed eye height above world origin. */
  eye = EYE_HEIGHT;
  yaw = 0;
  pitch = 0;
  speed = 0;

  private targetYaw = 0;
  private targetPitch = 0;
  private velocityX = 0;
  private velocityZ = 0;
  private keys = new Set<string>();
  private stickX = 0;
  private stickY = 0;
  private stickPointer = -1;
  private lookPointer = -1;
  private lastX = 0;
  private lastY = 0;
  private grid = new Map<string, Collider[]>();
  private abort: AbortController | null = null;

  constructor(
    private layout: ForestLayout,
    private elements: WalkElements,
  ) {
    for (const collider of layout.colliders) {
      const reach = collider.r + BODY_RADIUS;
      for (let i = Math.floor((collider.x - reach) / GRID); i <= Math.floor((collider.x + reach) / GRID); i++) {
        for (let j = Math.floor((collider.z - reach) / GRID); j <= Math.floor((collider.z + reach) / GRID); j++) {
          const key = `${i},${j}`;
          const cell = this.grid.get(key);
          if (cell) cell.push(collider);
          else this.grid.set(key, [collider]);
        }
      }
    }
  }

  /** Starts listening from the dry spot closest to the given point. */
  start(x: number, z: number, yaw: number): void {
    const spot = this.findDrySpot(x, z);
    this.x = spot.x;
    this.z = spot.z;
    this.eye = surfaceHeight(this.layout, spot.x, spot.z) + EYE_HEIGHT;
    this.yaw = this.targetYaw = yaw;
    this.pitch = this.targetPitch = 0.05;
    this.velocityX = this.velocityZ = this.speed = 0;
    this.listen();
  }

  stop(): void {
    this.abort?.abort();
    this.abort = null;
    this.release();
  }

  update(dt: number): void {
    let strafe = this.stickX;
    let forward = this.stickY;
    for (const key of this.keys) {
      const axis = KEY_AXES[key];
      if (axis) {
        strafe += axis[0];
        forward += axis[1];
      }
    }
    const length = Math.hypot(strafe, forward);
    if (length > 1) {
      strafe /= length;
      forward /= length;
    }

    const turn = 1 - Math.exp(-dt * 16);
    this.yaw += (this.targetYaw - this.yaw) * turn;
    this.pitch += (this.targetPitch - this.pitch) * turn;

    const running = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || Math.hypot(this.stickX, this.stickY) > 0.94;
    const topSpeed = running ? RUN_SPEED : WALK_SPEED;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const wantedX = (strafe * cos - forward * sin) * topSpeed;
    const wantedZ = (-strafe * sin - forward * cos) * topSpeed;
    const grip = 1 - Math.exp(-dt * 9);
    this.velocityX += (wantedX - this.velocityX) * grip;
    this.velocityZ += (wantedZ - this.velocityZ) * grip;

    const fromX = this.x;
    const fromZ = this.z;
    this.move(this.velocityX * dt, this.velocityZ * dt);
    this.speed = dt > 0 ? Math.hypot(this.x - fromX, this.z - fromZ) / dt : 0;

    const eye = surfaceHeight(this.layout, this.x, this.z) + EYE_HEIGHT;
    this.eye += (eye - this.eye) * (1 - Math.exp(-dt * 12));
  }

  private move(dx: number, dz: number): void {
    // Sliding: when the full step is blocked, try each axis on its own.
    if (this.tryStep(dx, dz) || this.tryStep(dx, 0) || this.tryStep(0, dz)) return;
    this.velocityX = this.velocityZ = 0;
  }

  private tryStep(dx: number, dz: number): boolean {
    if (dx === 0 && dz === 0) return false;
    let x = this.x + dx;
    let z = this.z + dz;
    for (let pass = 0; pass < 3; pass++) {
      for (const collider of this.near(x, z)) {
        const ox = x - collider.x;
        const oz = z - collider.z;
        const distance = Math.hypot(ox, oz) || 0.001;
        const minimum = collider.r + BODY_RADIUS;
        if (distance < minimum) {
          x = collider.x + (ox / distance) * minimum;
          z = collider.z + (oz / distance) * minimum;
        }
      }
      x = Math.min(WORLD.boundX, Math.max(-WORLD.boundX, x));
      z = Math.min(WORLD.maxZ, Math.max(WORLD.minZ, z));
    }
    if (!this.isFree(x, z)) return false;
    const climb = surfaceHeight(this.layout, x, z) - surfaceHeight(this.layout, this.x, this.z);
    if (Math.abs(climb) > MAX_STEP) return false;
    this.x = x;
    this.z = z;
    return true;
  }

  private near(x: number, z: number): Collider[] {
    return this.grid.get(`${Math.floor(x / GRID)},${Math.floor(z / GRID)}`) ?? [];
  }

  private isFree(x: number, z: number): boolean {
    return this.near(x, z).every(
      (collider) => Math.hypot(x - collider.x, z - collider.z) >= collider.r + BODY_RADIUS - 0.02,
    );
  }

  private findDrySpot(x: number, z: number): { x: number; z: number } {
    for (let radius = 0; radius < 24; radius += 0.6) {
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        const px = x + Math.cos(angle) * radius;
        const pz = z + Math.sin(angle) * radius;
        const inside = Math.abs(px) < WORLD.boundX && pz > WORLD.minZ && pz < WORLD.maxZ;
        const dry = riverDistance(px, pz) > 4.6;
        if (inside && dry && this.isFree(px, pz)) return { x: px, z: pz };
      }
    }
    return { x, z };
  }

  private release(): void {
    this.keys.clear();
    this.stickX = this.stickY = 0;
    this.stickPointer = this.lookPointer = -1;
    this.elements.knob.style.transform = "";
  }

  private listen(): void {
    this.abort?.abort();
    this.abort = new AbortController();
    const { signal } = this.abort;
    const { look, stick } = this.elements;

    window.addEventListener(
      "keydown",
      (event) => {
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        if (event.code in KEY_AXES) event.preventDefault();
        else if (!event.code.startsWith("Shift")) return;
        this.keys.add(event.code);
      },
      { signal },
    );
    window.addEventListener("keyup", (event) => this.keys.delete(event.code), { signal });
    window.addEventListener("blur", () => this.release(), { signal });

    look.addEventListener(
      "pointerdown",
      (event) => {
        if (this.lookPointer !== -1) return;
        this.lookPointer = event.pointerId;
        this.lastX = event.clientX;
        this.lastY = event.clientY;
        look.setPointerCapture(event.pointerId);
      },
      { signal },
    );
    look.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerId !== this.lookPointer) return;
        const sensitivity = event.pointerType === "touch" ? 0.0056 : 0.0036;
        this.targetYaw -= (event.clientX - this.lastX) * sensitivity;
        this.targetPitch -= (event.clientY - this.lastY) * sensitivity;
        this.targetPitch = Math.min(1.1, Math.max(-0.9, this.targetPitch));
        this.lastX = event.clientX;
        this.lastY = event.clientY;
      },
      { signal },
    );
    const endLook = (event: PointerEvent) => {
      if (event.pointerId === this.lookPointer) this.lookPointer = -1;
    };
    look.addEventListener("pointerup", endLook, { signal });
    look.addEventListener("pointercancel", endLook, { signal });

    const steer = (event: PointerEvent) => {
      const rect = stick.getBoundingClientRect();
      const radius = rect.width / 2;
      let dx = (event.clientX - rect.left - radius) / radius;
      let dy = (event.clientY - rect.top - radius) / radius;
      const length = Math.hypot(dx, dy);
      if (length > 1) {
        dx /= length;
        dy /= length;
      }
      this.stickX = dx;
      this.stickY = -dy;
      this.elements.knob.style.transform = `translate(${dx * radius * 0.6}px, ${dy * radius * 0.6}px)`;
    };
    stick.addEventListener(
      "pointerdown",
      (event) => {
        this.stickPointer = event.pointerId;
        stick.setPointerCapture(event.pointerId);
        steer(event);
      },
      { signal },
    );
    stick.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerId === this.stickPointer) steer(event);
      },
      { signal },
    );
    const endStick = (event: PointerEvent) => {
      if (event.pointerId !== this.stickPointer) return;
      this.stickPointer = -1;
      this.stickX = this.stickY = 0;
      this.elements.knob.style.transform = "";
    };
    stick.addEventListener("pointerup", endStick, { signal });
    stick.addEventListener("pointercancel", endStick, { signal });
  }
}
