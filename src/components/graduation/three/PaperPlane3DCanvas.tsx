/**
 * @name PaperPlane3DCanvas.tsx
 * @description Reusable transparent Three.js WebGL canvas rendering the 3D red paper airplane
 *              with real-life flight banking (roll/pitch/yaw), pointer/scroll responsiveness,
 *              and a continuous gentle wind ribbon & breeze particle effect.
 */

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createRedPaperAirplane, createWindSystem } from "./paperPlaneModel";

export interface FlightControlState {
  /** Tangent angle along the 2D screen path in radians (0 = right, PI/2 = down) */
  angleRad: number;
  /** Banking roll angle in radians (negative = bank left, positive = bank right) */
  bankRad: number;
  /** Pitch angle in radians driven by scroll velocity (up/down climb or dive) */
  pitchRad: number;
  /** Depth perspective scale (0.5..1.5) */
  depthScale: number;
  /** Additional wind intensity from scroll speed (0..1.5) */
  windBoost: number;
}

interface Props {
  mode: "interactive" | "flight";
  /** Used in interactive mode (BoardingPassHero) when the ticket is torn */
  launched?: boolean;
  /** Used in flight mode (FlightJourneyTimeline) for 60fps ref-driven scroll flight */
  flightStateRef?: React.MutableRefObject<FlightControlState>;
  /** Wind visual palette: "hero" uses warm cream wisps, "light" uses navy/red wisps */
  windVariant?: "hero" | "light";
  /** Optional scale multiplier for the 3D plane in interactive mode */
  heroScaleFactor?: number;
  /** Reduces rightward launch travel on narrow screens (< lg) so nose stays clear of edges & stamp */
  compactLaunch?: boolean;
  /** Optional hit-area inset class (keeps expanded overflow canvas non-blocking for nearby inputs) */
  hitAreaClassName?: string;
  className?: string;
  /** Optional fallback if WebGL is unavailable */
  fallback?: React.ReactNode;
}

export const PaperPlane3DCanvas: React.FC<Props> = ({
  mode,
  launched = false,
  flightStateRef,
  windVariant = mode === "interactive" ? "hero" : "light",
  heroScaleFactor = 1,
  compactLaunch = false,
  hitAreaClassName,
  className = "",
  fallback = null,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Keep latest launched flag & scale in refs so animation loop reads them without recreating WebGL context
  const launchedRef = useRef(launched);
  launchedRef.current = launched;
  const heroScaleRef = useRef(heroScaleFactor);
  heroScaleRef.current = heroScaleFactor;
  const compactLaunchRef = useRef(compactLaunch);
  compactLaunchRef.current = compactLaunch;

  // Interactive pointer/drag state (normalized -1..1)
  const pointerRef = useRef({
    targetX: 0,
    targetY: 0,
    currX: 0,
    currY: 0,
    isDragging: false,
    velocity: 0,
    lastClientX: 0,
    lastClientY: 0,
  });

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const maxDpr = typeof window !== "undefined" && window.innerWidth < 768 ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    container.appendChild(canvas);

    // Gracefully fall back to SVG if iOS Safari / Zalo in-app browser evicts the WebGL context
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    canvas.addEventListener("webglcontextlost", handleContextLost, false);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      mode === "interactive" ? 34 : 36,
      1,
      0.1,
      50
    );
    camera.position.set(0, 0, mode === "interactive" ? 5.15 : 5.4);

    // Warm editorial studio lighting that makes every red origami crease pop
    const hemiLight = new THREE.HemisphereLight(0xfff9ee, 0x2a3b63, 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.95);
    keyLight.position.set(3.4, 5.2, 4.6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffd2c8, 0.85);
    rimLight.position.set(-4.0, -2.2, 2.8);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xdce8ff, 0.55);
    fillLight.position.set(-2.5, 3.0, -3.5);
    scene.add(fillLight);

    // Hierarchy: headingGroup (world trajectory) -> attitudeGroup (roll/pitch/yaw + wind) -> rig
    const headingGroup = new THREE.Group();
    const attitudeGroup = new THREE.Group();
    attitudeGroup.rotation.order = "YXZ";
    headingGroup.add(attitudeGroup);
    scene.add(headingGroup);

    const planeRig = createRedPaperAirplane();
    attitudeGroup.add(planeRig.root);

    const windSystem = createWindSystem(windVariant);
    attitudeGroup.add(windSystem.group);

    // Resize observer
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

    // Pause rendering when scrolled out of viewport
    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: "120px" }
    );
    io.observe(container);

    // Reusable vectors/matrix for zero-GC flight orientation
    const vecF = new THREE.Vector3();
    const vecU = new THREE.Vector3(0, 0, 1);
    const vecR = new THREE.Vector3();
    const basisMat = new THREE.Matrix4();
    const targetQuat = new THREE.Quaternion();

    // Smoothed internal flight state
    let launchProgress = 0;
    let smoothBank = 0;
    let smoothPitch = 0;
    let smoothScale = 1;
    let smoothWind = 0.25;

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (!isVisible) {
        lastTime = now;
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const t = (now - startTime) / 1000;
      const damp = 1 - Math.exp(-7.5 * dt);

      // Multi-frequency gentle breeze turbulence (organic outdoor air currents)
      const windBobY = prefersReducedMotion
        ? 0
        : Math.sin(t * 1.45) * 0.065 + Math.sin(t * 2.7 + 1.1) * 0.025;
      const windRoll = prefersReducedMotion
        ? 0
        : Math.sin(t * 1.15 + 0.5) * 0.085 + Math.cos(t * 2.3) * 0.032;
      const windPitch = prefersReducedMotion
        ? 0
        : Math.cos(t * 1.35) * 0.048 + Math.sin(t * 2.9 + 0.7) * 0.02;
      const windYaw = prefersReducedMotion
        ? 0
        : Math.sin(t * 0.9 + 2.0) * 0.035;

      if (mode === "interactive") {
        const ptr = pointerRef.current;
        // Smooth spring interpolation toward pointer/drag target
        ptr.currX += (ptr.targetX - ptr.currX) * damp;
        ptr.currY += (ptr.targetY - ptr.currY) * damp;
        ptr.velocity *= Math.exp(-6 * dt);

        // Takeoff progress when boarding pass is torn
        const targetLaunch = launchedRef.current ? 1 : 0;
        launchProgress += (targetLaunch - launchProgress) * (1 - Math.exp(-3.5 * dt));

        // Base heroic 3/4 soaring pose positioned cleanly inside the navy sky disc (slightly right of center)
        const baseYaw = 0.72;
        const basePitch = -0.24;
        const baseRoll = -0.34;

        const launchDx = compactLaunchRef.current ? 0.24 : 0.52;
        const launchDy = compactLaunchRef.current ? 0.28 : 0.48;

        headingGroup.position.set(
          0.16 + ptr.currX * 0.24 + launchProgress * launchDx,
          0.08 + ptr.currY * 0.2 + windBobY + launchProgress * launchDy,
          launchProgress * 0.35
        );
        headingGroup.quaternion.identity();

        attitudeGroup.rotation.set(
          basePitch - ptr.currY * 0.42 + windPitch - launchProgress * 0.22,
          baseYaw + ptr.currX * 0.48 + windYaw + launchProgress * 0.14,
          baseRoll - ptr.currX * 0.58 + windRoll - launchProgress * 0.16
        );

        const heroScale = (1.02 + launchProgress * 0.14) * heroScaleRef.current;
        attitudeGroup.scale.setScalar(heroScale);

        const windIntensity =
          0.32 + Math.min(1.1, ptr.velocity * 0.65 + launchProgress * 1.1);
        smoothWind += (windIntensity - smoothWind) * damp;
        windSystem.update(prefersReducedMotion ? 0 : dt, t, smoothWind);
      } else {
        // Scroll-driven S-curve flight mode
        const state = flightStateRef?.current ?? {
          angleRad: Math.PI / 2,
          bankRad: 0,
          pitchRad: 0,
          depthScale: 1,
          windBoost: 0,
        };

        // Construct world-space tangent basis along the 2D S-curve:
        // Forward (+Z) = (cos(angleRad), -sin(angleRad), 0), Up (+Y) = (0, 0, 1) toward viewer
        vecF.set(Math.cos(state.angleRad), -Math.sin(state.angleRad), 0).normalize();
        vecR.crossVectors(vecU, vecF).normalize();
        basisMat.makeBasis(vecR, vecU, vecF);
        targetQuat.setFromRotationMatrix(basisMat);

        headingGroup.quaternion.slerp(targetQuat, Math.min(1, damp * 1.35));
        headingGroup.position.set(0, windBobY * 0.65, 0);

        smoothBank += (state.bankRad - smoothBank) * damp;
        smoothPitch += (state.pitchRad - smoothPitch) * damp;
        smoothScale += (state.depthScale - smoothScale) * damp;
        smoothWind += (0.28 + state.windBoost - smoothWind) * damp;

        // Gracefully settle scroll-driven pitch & gust boost back to calm breeze when scrolling pauses
        state.pitchRad *= Math.exp(-3.5 * dt);
        state.windBoost *= Math.exp(-2.8 * dt);

        // Slight 3/4 viewing tilt (+0.26 rad pitch) so top origami folds & side keel both shine
        attitudeGroup.rotation.set(
          0.26 + smoothPitch + windPitch,
          windYaw,
          smoothBank + windRoll
        );

        // Normalize visual size inside the moving canvas while preserving 3D depth swoop
        const visualScale = 0.62 + (smoothScale - 0.45) * 0.36;
        attitudeGroup.scale.setScalar(Math.max(0.54, Math.min(0.98, visualScale)));

        windSystem.update(prefersReducedMotion ? 0 : dt, t, smoothWind);
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("webglcontextlost", handleContextLost, false);
      ro.disconnect();
      io.disconnect();
      planeRig.dispose();
      windSystem.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [mode, windVariant, flightStateRef]);

  // Pointer & drag handlers for interactive hero mode (tilt up/down, bank left/right)
  const updatePointerFromEvent = (
    e: React.PointerEvent<HTMLDivElement>,
    boost = 1
  ) => {
    const el = hostRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);

    const ptr = pointerRef.current;
    const dx = e.clientX - ptr.lastClientX;
    const dy = e.clientY - ptr.lastClientY;
    ptr.lastClientX = e.clientX;
    ptr.lastClientY = e.clientY;
    ptr.velocity = Math.min(2.2, ptr.velocity + Math.hypot(dx, dy) * 0.015 * boost);

    ptr.targetX = Math.max(-1, Math.min(1, nx * boost));
    ptr.targetY = Math.max(-1, Math.min(1, ny * boost));
  };

  if (webglFailed) {
    return <>{fallback}</>;
  }

  const pointerHandlers =
    mode === "interactive"
      ? {
          onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
            pointerRef.current.isDragging = true;
            pointerRef.current.lastClientX = e.clientX;
            pointerRef.current.lastClientY = e.clientY;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            updatePointerFromEvent(e, 1.25);
          },
          onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
            updatePointerFromEvent(e, pointerRef.current.isDragging ? 1.35 : 0.75);
          },
          onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
            pointerRef.current.isDragging = false;
            e.currentTarget.releasePointerCapture?.(e.pointerId);
          },
          onPointerLeave: () => {
            pointerRef.current.isDragging = false;
            pointerRef.current.targetX = 0;
            pointerRef.current.targetY = 0;
          },
        }
      : {};

  if (hitAreaClassName && mode === "interactive") {
    return (
      <div className={`relative select-none pointer-events-none ${className}`}>
        <div ref={hostRef} className="w-full h-full pointer-events-none" />
        <div
          className={`pointer-events-auto cursor-grab active:cursor-grabbing touch-none ${hitAreaClassName}`}
          role="img"
          aria-label="Máy bay giấy đỏ 3D bay trong gió nhẹ — di chuột hoặc kéo để nghiêng cánh"
          {...pointerHandlers}
        />
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      className={`relative select-none ${
        mode === "interactive"
          ? "cursor-grab active:cursor-grabbing touch-none"
          : "pointer-events-none"
      } ${className}`}
      {...pointerHandlers}
      role={mode === "interactive" ? "img" : undefined}
      aria-label={
        mode === "interactive"
          ? "Máy bay giấy đỏ 3D bay trong gió nhẹ — di chuột hoặc kéo để nghiêng cánh"
          : undefined
      }
    />
  );
};

export default PaperPlane3DCanvas;
