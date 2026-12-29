import * as THREE from 'three';

type RibbonKind = 'cyan' | 'lime';

interface RibbonSpec {
  kind: RibbonKind;
  /** Lissajous extents (x, y, z) */
  a: number;
  b: number;
  c: number;
  /** Lissajous integer frequencies (closed loops) */
  p: number;
  q: number;
  r: number;
  delta: number;
  phase: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  strands: number;
  spread: number;
  tube: number;
  twist: number;
  opacity: number;
  halo: boolean;
  counter: boolean;
}

export interface RibbonObject {
  object: THREE.Object3D;
  material: THREE.ShaderMaterial;
  counter: boolean;
}

export interface RibbonBuildResult {
  objects: RibbonObject[];
  sparkPositions: number[];
  sparkSeeds: number[];
}

const COLOR_PAIRS: Record<RibbonKind, { dark: string; light: string }> = {
  cyan: { dark: '#3FC6EE', light: '#32BCE6' },
  lime: { dark: '#B7F55E', light: '#A9EC55' },
};

// Two living energy bands inside the glass core: cyan #45C9ED and lime #B5F45C.
// Both are wide horizontal figure-eights built from many fine parallel filaments,
// tilted differently so they cross each other. Their local X extent stays dominant
// and the tilt around Y is free, so the 48 s own-axis turn of the sphere keeps both
// bands wide and readable at every moment of the turn.
const RIBBON_SPECS: readonly RibbonSpec[] = [
  // Primary cyan energy band — wide horizontal figure-eight, tilted slightly forward
  {
    kind: 'cyan',
    a: 1.26,
    b: 0.62,
    c: 0.3,
    p: 1,
    q: 2,
    r: 1,
    delta: 0.0,
    phase: 0.2,
    rotX: 0.2,
    rotY: 0.0,
    rotZ: -0.07,
    strands: 14,
    spread: 0.078,
    tube: 0.0046,
    twist: 0.5,
    opacity: 0.95,
    halo: true,
    counter: false,
  },
  // Primary lime energy band — counter-swaying, opposite tilt
  {
    kind: 'lime',
    a: 1.2,
    b: 0.56,
    c: 0.34,
    p: 1,
    q: 2,
    r: 1,
    delta: 1.55,
    phase: 1.2,
    rotX: -0.22,
    rotY: 0.45,
    rotZ: 0.1,
    strands: 13,
    spread: 0.072,
    tube: 0.0043,
    twist: 0.42,
    opacity: 0.92,
    halo: true,
    counter: true,
  },
];

const LOOP_STEPS = 200;
const TUBULAR_SEGMENTS = 220;

/**
 * Builds the two intertwined energy bands (flowing sound-wave ribbons with fine
 * parallel filaments, ripples, soft halos and glowing particles) for the glass
 * core. Geometry and materials are created once here; the per-frame update only
 * writes shader uniforms.
 */
export function buildEnergyRibbons(
  coreRadius: number,
  themeMix: number,
  lowDetail = false
): RibbonBuildResult {
  const objects: RibbonObject[] = [];
  const sparkPositions: number[] = [];
  const sparkSeeds: number[] = [];
  // Always additive: ribbons live inside the dark glass orb in both themes.
  const blending = THREE.AdditiveBlending;
  const maxR = coreRadius * 0.985;
  const euler = new THREE.Euler();
  const tmp = new THREE.Vector3();

  RIBBON_SPECS.forEach((spec, idx) => {
    euler.set(spec.rotX, spec.rotY, spec.rotZ);

    // 1. Base closed loop, gently bounded inside the glass shell
    const basePoints: THREE.Vector3[] = [];
    for (let i = 0; i < LOOP_STEPS; i++) {
      const theta = (i / LOOP_STEPS) * Math.PI * 2;
      // Smooth flowing sound-wave motion of the whole band (shared by every filament)
      const waveY = Math.sin(theta * 5 + spec.phase) * 0.05 + Math.sin(theta * 3 - spec.phase * 0.7) * 0.032;
      const waveZ = Math.sin(theta * 4 + spec.phase * 1.3) * 0.04;
      tmp.set(
        spec.a * Math.sin(spec.p * theta + spec.delta),
        spec.b * Math.sin(spec.q * theta + spec.phase) + waveY,
        spec.c * Math.cos(spec.r * theta) + waveZ
      );
      tmp.applyEuler(euler);
      if (tmp.length() > maxR) tmp.setLength(maxR);
      basePoints.push(tmp.clone());
    }
    const baseCurve = new THREE.CatmullRomCurve3(basePoints, true, 'catmullrom', 0.5);
    const frames = baseCurve.computeFrenetFrames(LOOP_STEPS, true);

    const pair = COLOR_PAIRS[spec.kind];
    const baseMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: spec.phase },
        uBaseOpacity: { value: spec.opacity },
        uIsHalo: { value: 0 },
        uReveal: { value: 1 },
        uPulse: { value: 0 },
        uThemeMix: { value: themeMix },
        uColDark: { value: new THREE.Color(pair.dark) },
        uColLight: { value: new THREE.Color(pair.light) },
        uIceWhite: { value: new THREE.Color('#E8FBFF') },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPhase;
        varying float vU;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vU = uv.x;
          vec3 p = position;
          float u = uv.x;
          // Gentle low-frequency undulation: fluid energy, never jagged
          p.x += sin(u * 6.28318 + uTime * 0.55 + uPhase) * 0.008;
          p.y += sin(u * 6.28318 + uTime * 0.7 + uPhase) * 0.012;
          p.z += cos(u * 6.28318 - uTime * 0.6 + uPhase * 0.9) * 0.012;
          // Very fine sound-wave ripple travelling along the band (subtle, smooth)
          float ripple = sin(u * 6.28318 * 7.0 - uTime * 1.6 + uPhase * 3.0) * 0.0032;
          p += normalize(normal) * ripple;
          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uPhase;
        uniform float uBaseOpacity;
        uniform float uIsHalo;
        uniform float uReveal;
        uniform float uPulse;
        uniform float uThemeMix;
        uniform vec3 uColDark;
        uniform vec3 uColLight;
        uniform vec3 uIceWhite;
        varying float vU;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec3 base = mix(uColDark, uColLight, uThemeMix);
          vec3 white = mix(uIceWhite, vec3(0.84, 0.96, 1.0), uThemeMix);
          // Travelling energy pulses along the closed loop
          float pulseA = pow(0.5 + 0.5 * sin(vU * 6.2831853 * 2.0 - uTime * 1.05 + uPhase * 1.7), 4.0);
          float pulseB = pow(0.5 + 0.5 * sin(vU * 6.2831853 * 3.0 + uTime * 0.72 + uPhase * 2.4), 6.0);
          float hot = clamp(pulseA + pulseB, 0.0, 1.0);
          // Heartbeat: whole band brightens a little on each beat
          float beat = 0.86 + 0.3 * uPulse;
          // Keep colours saturated: lift toward white only at pulse peaks
          vec3 col = mix(base, white, hot * mix(0.34, 0.24, uThemeMix)) * mix(0.95 + 0.5 * hot, 1.0 + 0.36 * hot, uThemeMix) * beat;
          float coreLift = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.6);
          float haloSoft = mix(1.0, 0.55, uIsHalo);
          float alpha = uBaseOpacity * (0.64 + 0.48 * coreLift) * (0.74 + 0.52 * hot)
                      * haloSoft * mix(1.0, 0.95, uThemeMix) * beat * uReveal;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
        }
      `,
    });

    // 2. Fine parallel filaments twisted into a band around the base loop
    const strandCount = lowDetail ? Math.max(3, Math.ceil(spec.strands / 2)) : spec.strands;
    for (let s = 0; s < strandCount; s++) {
      const k = strandCount === 1 ? 0 : (s / (strandCount - 1)) * 2 - 1;
      const offset = k * spec.spread;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < LOOP_STEPS; i++) {
        const u = i / LOOP_STEPS;
        const p = baseCurve.getPointAt(u, new THREE.Vector3());
        const n = frames.normals[i];
        const bn = frames.binormals[i];
        const ang = u * Math.PI * 2 * spec.twist + spec.phase * 0.6;
        const ca = Math.cos(ang) * offset;
        const sa = Math.sin(ang) * offset;
        p.x += n.x * ca + bn.x * sa;
        p.y += n.y * ca + bn.y * sa;
        p.z += n.z * ca + bn.z * sa;
        if (p.length() > maxR) p.setLength(maxR);
        pts.push(p);
      }
      const strandCurve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
      const central = Math.abs(k) < 0.01;
      const geo = new THREE.TubeGeometry(
        strandCurve,
        TUBULAR_SEGMENTS,
        spec.tube * (central ? 1.6 : 1.0),
        5,
        true
      );
      const mesh = new THREE.Mesh(geo, baseMat);
      mesh.renderOrder = 2.1;
      objects.push({ object: mesh, material: baseMat, counter: spec.counter });
    }

    // 3. Soft additive halo tube for controlled glow (no post-processing needed)
    if (spec.halo && !lowDetail) {
      const haloMat = baseMat.clone();
      haloMat.uniforms = THREE.UniformsUtils.clone(baseMat.uniforms);
      haloMat.uniforms.uBaseOpacity.value = spec.opacity * 0.15;
      haloMat.uniforms.uIsHalo.value = 1;
      const haloGeo = new THREE.TubeGeometry(
        baseCurve,
        180,
        spec.tube * 3.4 + 0.012,
        5,
        true
      );
      const haloMesh = new THREE.Mesh(haloGeo, haloMat);
      haloMesh.renderOrder = 1.9;
      objects.push({ object: haloMesh, material: haloMat, counter: spec.counter });
    }

    // 4. Bright energy points sampled along the band
    const sparkCount = lowDetail ? 4 : 9;
    for (let s = 1; s <= sparkCount; s++) {
      const pt = baseCurve.getPointAt(s / (sparkCount + 1));
      sparkPositions.push(pt.x, pt.y, pt.z);
      sparkSeeds.push(idx * 0.87 + s * 1.23);
    }
  });

  return { objects, sparkPositions, sparkSeeds };
}
