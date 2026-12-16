/**
 * @name PaperPlaneUnfoldCanvas.tsx
 * @description Three.js 3D landing & origami unfolding animation: the red paper airplane swoops in
 *              with gentle wind ribbons, lands at the center, opens its wings & nose flaps, and
 *              unfolds into the warm-cream "FINAL CHECK-IN · XÁC NHẬN THAM DỰ" paper sheet.
 */

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { createUnfoldingPaperPlane } from "./paperPlaneUnfoldModel";
import { createWindSystem } from "./paperPlaneModel";

interface Props {
  /** Incremented or toggled to trigger/replay the landing + unfold sequence */
  playKey: number;
  /** Called when the paper is nearly flat so the real HTML form can cross-fade in smoothly */
  onRevealForm: () => void;
  /** Called when the 3D animation finishes and the overlay can unmount */
  onComplete: () => void;
  className?: string;
}

function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

const TOTAL_DURATION_SEC = 2.35;

export const PaperPlaneUnfoldCanvas: React.FC<Props> = ({
  playKey,
  onRevealForm,
  onComplete,
  className = "",
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const onRevealRef = useRef(onRevealForm);
  const onCompleteRef = useRef(onComplete);
  onRevealRef.current = onRevealForm;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      onRevealRef.current();
      onCompleteRef.current();
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      onRevealRef.current();
      onCompleteRef.current();
      return;
    }

    const maxDpr = typeof window !== "undefined" && window.innerWidth < 768 ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    container.appendChild(canvas);

    // If iOS/mobile browser evicts WebGL context mid-unfold, immediately reveal the real HTML form
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      onRevealRef.current();
      onCompleteRef.current();
    };
    canvas.addEventListener("webglcontextlost", handleContextLost, false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
    camera.position.set(0, 0, 5.2);

    // Warm editorial studio lighting
    const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0x24365c, 1.45);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.75);
    keyLight.position.set(2.8, 4.2, 5.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffd5cc, 0.75);
    rimLight.position.set(-3.5, -2.0, 2.5);
    scene.add(rimLight);

    const rig = createUnfoldingPaperPlane();
    const holder = new THREE.Group();
    holder.add(rig.root);
    scene.add(holder);

    // Gentle wind ribbons that trail during approach and gracefully fade as the airplane lands
    const wind = createWindSystem("light");
    wind.group.rotation.x = Math.PI / 2; // Align wind along the sheet's nose (+Y) axis
    holder.add(wind.group);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let revealed = false;
    let completed = false;
    const startTime = performance.now();
    let lastTime = startTime;

    const animate = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;
      const u = Math.min(1, elapsed / TOTAL_DURATION_SEC);

      // Phase 1 (0.00 -> 0.36): Swoop in from upper-left with gentle bank & settle into center
      const landT = easeOutCubic(u / 0.36);
      const startX = -1.75;
      const startY = 1.15;
      const startZ = 0.7;

      // Graceful curved swoop arc
      const arcDip = Math.sin(landT * Math.PI) * 0.22;
      holder.position.set(
        THREE.MathUtils.lerp(startX, 0, landT),
        THREE.MathUtils.lerp(startY, 0, landT) - arcDip,
        THREE.MathUtils.lerp(startZ, 0, landT)
      );

      // Phase 2 (0.28 -> 0.86): Flip from red top-side (PI) to cream sheet (0) while unfolding wings + nose flaps
      const flipT = easeInOutCubic((u - 0.24) / 0.56);
      const unfoldT = easeInOutCubic((u - 0.32) / 0.52);

      rig.setUnfold(unfoldT);

      // Orientation: starts banked in 3/4 red airplane view -> flattens cleanly facing viewer
      const approachBank = (1 - landT) * -0.45 + Math.sin(landT * Math.PI) * 0.24;
      const approachPitch = (1 - flipT) * 0.42;
      const yawFlip = (1 - flipT) * Math.PI; // PI = red airplane exterior, 0 = cream check-in paper

      holder.rotation.set(approachPitch, yawFlip, approachBank);

      // Scale: compact glider during swoop -> full crisp paper sheet filling the card bounds
      const scale = THREE.MathUtils.lerp(0.74, 1.32, easeInOutCubic((u - 0.2) / 0.68));
      holder.scale.setScalar(scale);

      // Wind fades out gently as the airplane settles and opens
      const windActive = Math.max(0, 1 - easeOutCubic((u - 0.25) / 0.25));
      wind.group.visible = windActive > 0.02;
      if (wind.group.visible) {
        wind.update(dt, elapsed, windActive * 1.15);
      }

      // Phase 3 (0.78 -> 1.00): Reveal the real HTML FinalRsvpForm underneath & cross-fade out canvas
      if (!revealed && u >= 0.78) {
        revealed = true;
        onRevealRef.current();
      }

      const fadeOutT = Math.max(0, (u - 0.82) / 0.18);
      container.style.opacity = String(1 - easeInOutCubic(fadeOutT));

      renderer.render(scene, camera);

      if (u < 1) {
        rafId = requestAnimationFrame(animate);
      } else if (!completed) {
        completed = true;
        onCompleteRef.current();
      }
    };

    container.style.opacity = "1";
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("webglcontextlost", handleContextLost, false);
      ro.disconnect();
      rig.dispose();
      wind.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [playKey]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
};

export default PaperPlaneUnfoldCanvas;
