/**
 * @name materials.ts
 * @description Shared GLSL materials for the forest. Lighting, mist and wind are computed
 *              per vertex (faces are flat anyway) so fragment work stays minimal on phones.
 */
import { AdditiveBlending, BackSide, Color, DoubleSide, ShaderMaterial, Vector3 } from "three";

/** One look of the forest; the engine blends between `AMBIENT` and `WALK`. */
export interface Mood {
  sun: Color;
  sky: Color;
  ground: Color;
  fog: Color;
  fogSun: Color;
  zenith: Color;
  fogDensity: number;
  glow: number;
}

/** Colour with an intensity above 1 allowed. */
const light = (hex: number, intensity: number) => new Color(hex).multiplyScalar(intensity);

/** Dim misty dawn that sits behind page copy. */
export const AMBIENT: Mood = {
  sun: light(0xffd9a0, 0.62),
  sky: light(0x7fb3a4, 0.46),
  ground: light(0x3d4a3a, 0.4),
  fog: new Color(0x2c4d43),
  fogSun: new Color(0x6f7a5c),
  zenith: new Color(0x16302c),
  fogDensity: 0.021,
  glow: 0.68,
};

/** Bright dawn close to the concept art. */
export const WALK: Mood = {
  sun: light(0xffe2b6, 1.12),
  sky: light(0xcfece4, 0.84),
  ground: light(0x8ba085, 0.74),
  fog: new Color(0xb4dccb),
  fogSun: new Color(0xf0e6c2),
  zenith: new Color(0x93cfd8),
  fogDensity: 0.0165,
  glow: 1.1,
};

export function createUniforms() {
  return {
    uTime: { value: 0 },
    uWind: { value: 1 },
    uSunDir: { value: new Vector3(-0.55, 0.66, 0.42).normalize() },
    uSun: { value: AMBIENT.sun.clone() },
    uSky: { value: AMBIENT.sky.clone() },
    uGround: { value: AMBIENT.ground.clone() },
    uFog: { value: AMBIENT.fog.clone() },
    uFogSun: { value: AMBIENT.fogSun.clone() },
    uZenith: { value: AMBIENT.zenith.clone() },
    uFogDensity: { value: AMBIENT.fogDensity },
    uGlow: { value: new Color(0x4ff0b8) },
    uGlowPower: { value: AMBIENT.glow },
  };
}

export type ForestUniforms = ReturnType<typeof createUniforms>;

const MIST = /* glsl */ `
  uniform vec3 uFog;
  uniform vec3 uFogSun;
  uniform float uFogDensity;
  /** The low sun glows through the mist ahead of the visitor, upstream. */
  const vec3 GLOW_DIRECTION = vec3(-0.42, 0.2, -0.88);

  vec3 mistColor(vec3 viewDirection) {
    float toSun = max(dot(viewDirection, GLOW_DIRECTION), 0.0);
    return mix(uFog, uFogSun, pow(toSun, 5.0) * 0.75);
  }

  float mistAmount(float distanceToEye, float height) {
    float d = distanceToEye * uFogDensity;
    float far = 1.0 - exp(-d * d);
    float low = (1.0 - smoothstep(-1.0, 7.0, height)) * (1.0 - exp(-distanceToEye * 0.022)) * 0.3;
    return clamp(far + low * (1.0 - far), 0.0, 1.0);
  }
`;

/** Bark, leaves, terrain, stone and machinery all share this material. */
export function createForestMaterial(uniforms: ForestUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute vec2 aFx;
      uniform float uTime;
      uniform float uWind;
      uniform vec3 uSun;
      uniform vec3 uSky;
      uniform vec3 uGround;
      uniform vec3 uSunDir;
      varying vec3 vColor;
      varying vec4 vMist;
      varying float vCircuit;
      ${MIST}

      void main() {
        #ifdef USE_INSTANCING
          mat4 model = modelMatrix * instanceMatrix;
        #else
          mat4 model = modelMatrix;
        #endif
        vec4 world = model * vec4(position, 1.0);
        float gust = uTime * 1.25 + world.x * 0.22 + world.z * 0.17;
        world.xz += aFx.x * uWind * 0.2 * vec2(sin(gust) + 0.4 * sin(gust * 2.3), cos(gust * 0.8));

        vec3 n = normalize(mat3(model) * normal);
        float lit = smoothstep(-0.25, 0.75, dot(n, uSunDir));
        vec3 light = mix(uGround, uSky, n.y * 0.5 + 0.5) + uSun * lit;
        vColor = aColor * aColor * light;
        #ifdef USE_INSTANCING_COLOR
          vColor *= instanceColor;
        #endif

        vec3 toVertex = world.xyz - cameraPosition;
        float d = length(toVertex);
        vMist = vec4(mistColor(toVertex / d), mistAmount(d, world.y));
        vCircuit = aFx.y;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uGlow;
      uniform float uGlowPower;
      varying vec3 vColor;
      varying vec4 vMist;
      varying float vCircuit;

      void main() {
        vec3 color = mix(vColor, vMist.rgb, vMist.a);
        if (vCircuit > 0.5) {
          // Sap-like signal pulses travelling along each trace.
          float pulse = smoothstep(0.7, 1.0, fract(vCircuit * 0.13 - uTime * 0.22));
          vec3 glow = uGlow * uGlowPower * (0.5 + 1.1 * pulse);
          color = mix(glow, vMist.rgb, vMist.a * 0.93);
        }
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createWaterMaterial(uniforms: ForestUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 aFx;
      varying vec2 vFlow;
      varying vec3 vWorld;
      varying vec4 vMist;
      ${MIST}
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vFlow = aFx;
        vWorld = world.xyz;
        vec3 toVertex = world.xyz - cameraPosition;
        float d = length(toVertex);
        vMist = vec4(mistColor(toVertex / d), mistAmount(d, world.y));
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSky;
      uniform vec3 uSun;
      uniform vec3 uGlow;
      uniform float uGlowPower;
      varying vec2 vFlow;
      varying vec3 vWorld;
      varying vec4 vMist;
      void main() {
        float across = abs(vFlow.x);
        float bend = sin(vFlow.y * 0.7 + uTime * 0.6) * 0.12;
        float bands = sin((vFlow.x + bend) * 21.0 + sin(vFlow.y * 0.42 - uTime * 0.9) * 2.4);
        float current = smoothstep(0.86, 0.99, bands) * smoothstep(0.15, 0.6, sin(vFlow.y * 0.85 - uTime * 1.5 + vFlow.x * 5.0));
        float ripple = sin(vWorld.x * 2.6 + uTime * 1.1) * sin(vWorld.z * 2.1 - uTime * 0.9);
        float shore = smoothstep(0.62, 0.78, across + ripple * 0.03);
        vec3 deep = vec3(0.045, 0.235, 0.27);
        vec3 shallow = vec3(0.15, 0.42, 0.42);
        vec3 light = uSky + uSun * 0.55;
        vec3 color = mix(deep, shallow, smoothstep(0.05, 0.75, across) + ripple * 0.08) * light;
        color += vec3(0.55, 0.8, 0.78) * light * (current * 0.55 + shore * 0.22);
        color += uGlow * uGlowPower * 0.045 * (1.0 - across);
        color = mix(color, vMist.rgb, vMist.a);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createSkyMaterial(uniforms: ForestUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    side: BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      varying vec3 vDirection;
      ${MIST}
      void main() {
        vec3 direction = normalize(vDirection);
        vec3 color = mix(mistColor(direction), uZenith, smoothstep(0.12, 0.75, direction.y));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Fireflies live in a box that wraps around the camera, so a few hundred fill the forest. */
export function createFireflyMaterial(uniforms: ForestUniforms, pixelRatio: { value: number }): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uPixelRatio: pixelRatio },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vWarm;
      const vec3 BOX = vec3(44.0, 9.0, 44.0);
      void main() {
        vec3 p = position * BOX;
        p.x += sin(uTime * 0.35 + aSeed * 40.0) * 1.6;
        p.z += cos(uTime * 0.28 + aSeed * 70.0) * 1.6;
        p.y += sin(uTime * 0.5 + aSeed * 90.0) * 0.6;
        p.xz = mod(p.xz - cameraPosition.xz, BOX.xz) - BOX.xz * 0.5 + cameraPosition.xz;
        vec4 view = viewMatrix * vec4(p, 1.0);
        float d = -view.z;
        vAlpha = (0.35 + 0.65 * sin(uTime * (0.8 + aSeed) + aSeed * 50.0)) * smoothstep(1.0, 3.5, d) * (1.0 - smoothstep(14.0, 22.0, d));
        vWarm = step(0.45, fract(aSeed * 13.0));
        gl_Position = projectionMatrix * view;
        gl_PointSize = min(uPixelRatio * (46.0 + 40.0 * aSeed) / max(d, 0.5), 22.0 * uPixelRatio);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uGlow;
      varying float vAlpha;
      varying float vWarm;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float core = smoothstep(1.0, 0.0, d);
        vec3 color = mix(uGlow, vec3(1.0, 0.72, 0.36), vWarm);
        gl_FragColor = vec4(color, max(vAlpha, 0.0) * core * core);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Soft vertical light used for station beacons and sun shafts. */
export function createBeamMaterial(uniforms: ForestUniforms, warm: boolean): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    defines: warm ? { WARM: "" } : {},
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vFade;
      varying float vFacing;
      void main() {
        vUv = uv;
        vec4 view = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 n = mat3(viewMatrix) * mat3(instanceMatrix) * normal;
        vFacing = abs(dot(normalize(n), normalize(view.xyz)));
        vFade = smoothstep(3.0, 9.0, -view.z) * (1.0 - smoothstep(55.0, 85.0, -view.z));
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uGlow;
      uniform vec3 uSun;
      uniform float uGlowPower;
      varying vec2 vUv;
      varying float vFade;
      varying float vFacing;
      void main() {
        #ifdef WARM
          float edge = sin(vUv.x * 3.14159);
          float alpha = edge * edge * smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.75, vUv.y) * 0.11;
          alpha *= 0.8 + 0.2 * sin(uTime * 0.4 + vUv.x * 9.0);
          gl_FragColor = vec4(uSun, alpha * vFade);
        #else
          float alpha = pow(1.0 - vUv.y, 2.0) * vFacing * vFacing * 0.26 * uGlowPower;
          gl_FragColor = vec4(uGlow, alpha * vFade);
        #endif
        #include <colorspace_fragment>
      }
    `,
  });
}
