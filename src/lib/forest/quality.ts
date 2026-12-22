/**
 * @name quality.ts
 * @description Picks a starting quality tier, lowers resolution then density when frames run
 *              late, and remembers the tier that worked for the next visit.
 */
import type { GeometryDetail } from "./geometry";

export type Tier = 0 | 1 | 2;

export interface TierSettings {
  detail: GeometryDetail;
  maxPixelRatio: number;
  antialias: boolean;
  /** Distance at which giant trees switch to their light version. */
  treeDetailRange: number;
  /** Scales how far small plants and rocks are drawn. */
  smallRange: number;
  /** Share of the backdrop trees beyond the walkable area. */
  farTrees: number;
  /** Share of grass and bushes that is drawn. */
  density: number;
  fireflies: number;
  sunShafts: boolean;
}

export const TIERS: Record<Tier, TierSettings> = {
  0: { detail: 0, maxPixelRatio: 1, antialias: false, treeDetailRange: 8, smallRange: 0.6, farTrees: 0.5, density: 0.35, fireflies: 60, sunShafts: false },
  1: { detail: 0, maxPixelRatio: 1.25, antialias: true, treeDetailRange: 10, smallRange: 0.75, farTrees: 0.65, density: 0.55, fireflies: 110, sunShafts: false },
  2: { detail: 1, maxPixelRatio: 1.5, antialias: true, treeDetailRange: 40, smallRange: 1, farTrees: 1, density: 1, fireflies: 240, sunShafts: true },
};

const STORAGE_KEY = "forest-quality-v1";

export function pickTier(): Tier {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const isPhone = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;
  const isWeak = (nav.deviceMemory ?? 8) <= 3 || (nav.hardwareConcurrency ?? 8) <= 3;
  const guess: Tier = isPhone ? (isWeak ? 0 : 1) : isWeak ? 1 : 2;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored !== null) return Math.min(guess, Number(stored)) as Tier;
  } catch {
    // Storage may be blocked; the guess is good enough.
  }
  return guess;
}

function rememberTier(tier: Tier): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(tier));
  } catch {
    // Not critical.
  }
}

const SCALES = [1, 0.85, 0.7, 0.58];
const WINDOW = 45;

/**
 * Watches the time between rendered frames. Going down reacts within about a second;
 * going back up happens once, slowly, so quality never flickers.
 */
export class QualityGovernor {
  private step = 0;
  private samples = 0;
  private total = 0;
  private goodWindows = 0;
  private canRecover = true;
  private thinned = false;

  constructor(
    private tier: Tier,
    private apply: (resolutionScale: number, thinned: boolean) => void,
  ) {}

  /** `target` is the frame interval the current mode aims for, in milliseconds. */
  sample(interval: number, target: number): void {
    // Tab switches and page work produce huge gaps that say nothing about the GPU.
    if (interval > 400) return;
    this.total += interval;
    if (++this.samples < WINDOW) return;
    const average = this.total / this.samples;
    this.reset();

    if (average > target * 1.45) {
      this.goodWindows = 0;
      if (this.step < SCALES.length - 1) this.step++;
      else if (!this.thinned) {
        this.thinned = true;
        if (this.tier > 0) rememberTier((this.tier - 1) as Tier);
      } else return;
      this.apply(SCALES[this.step], this.thinned);
    } else if (average < target * 1.12 && this.step > 0 && !this.thinned && this.canRecover) {
      if (++this.goodWindows < 12) return;
      this.canRecover = false;
      this.step--;
      this.apply(SCALES[this.step], this.thinned);
    }
  }

  reset(): void {
    this.samples = 0;
    this.total = 0;
  }
}
