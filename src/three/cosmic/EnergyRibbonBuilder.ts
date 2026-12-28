import * as THREE from 'three';

type RibbonKind = 'cyan' | 'blue' | 'lime' | 'emerald' | 'ice';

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
  cyan: { dark: '#45C9ED', light: '#35C4EA' },
  blue: { dark: '#4D9BFF', light: '#4C93FF' },
  lime: { dark: '#B5F45C', light: '#A9EC55' },
  emerald: { dark: '#2FE6A0', light: '#2EDCA0' },
  ice: { dark: '#DCF7FF', light: '#CDEEFF' },
};

// Intertwined infinity / figure-eight ribbons with different 3D orientations.
const RIBBON_SPECS: readonly RibbonSpec[] = [
  // Primary cyan infinity ribbon — fills the sphere on a gentle diagonal
  {
    kind: 'cyan',
    a: 1.36,
    b: 0.78,
    c: 0.52,
    p: 1,
    q: 2,
    r: 1,
    delta: 0.0,
    phase: 0.3,
    rotX: 0.42,
    rotY: 0.22,
    rotZ: -0.18,
    strands: 5,
    spread: 0.03,
    tube: 0.011,
    twist: 0.0,
    opacity: 0.95,
    halo: true,
    counter: false,
  },
  // Primary lime/emerald infinity ribbon — counter-rotating, steeper tilt
  {
    kind: 'emerald',
    a: 1.28,
    b: 0.7,
    c: 0.56,
    p: 1,
    q: 2,
    r: 1,
    delta: 1.6,
    phase: 1.4,
    rotX: -0.5,
    rotY: 0.55,
    rotZ: 0.58,
    strands: 4,
    spread: 0.026,
    tube: 0.0105,
    twist: 0.0,
    opacity: 0.9,
    halo: true,
    counter: true,
  },
  // Electric blue knot ribbon — denser (2,3) loop with depth
  {
    kind: 'blue',
    a: 1.24,
    b: 0.72,
    c: 0.48,
    p: 2,
    q: 3,
    r: 1,
    delta: 0.7,
    phase: 2.6,
    rotX: 0.9,
    rotY: -0.35,
    rotZ: 0.35,
    strands: 3,
    spread: 0.022,
    tube: 0.008,
    twist: 0.35,
    opacity: 0.72,
    halo: false,
    counter: true,
  },
  // Lime secondary ribbon — vertical figure-eight wrapping the core
  {
    kind: 'lime',
    a: 1.2,
    b: 0.64,
    c: 0.54,
    p: 1,
    q: 3,
    r: 2,
    delta: 2.1,
    phase: 0.9,
    rotX: -0.25,
    rotY: -0.75,
    rotZ: 0.2,
    strands: 3,
    spread: 0.022,
    tube: 0.008,
    twist: 0.25,
    opacity: 0.74,
    halo: false,
    counter: false,
  },
  // Fine ice-white filament ribbon — high-frequency braid
  {
    kind: 'ice',
    a: 1.16,
    b: 0.56,
    c: 0.44,
    p: 1,
    q: 2,
    r: 3,
    delta: 3.2,
    phase: 2.2,
    rotX: 0.2,
    rotY: 0.9,
    rotZ: -0.6,
    strands: 2,
    spread: 0.016,
    tube: 0.0055,
    twist: 0.5,
    opacity: 0.52,
    halo: false,
    counter: false,
  },
  // Cyan secondary ribbon — counter-rotating figure-eight from the other side
  {
    kind: 'cyan',
    a: 1.1,
    b: 0.62,
    c: 0.5,
    p: 2,
    q: 1,
    r: 2,
    delta: 4.4,
    phase: 3.4,
    rotX: -0.8,
    rotY: 0.4,
    rotZ: -0.5,
    strands: 3,
    spread: 0.02,
    tube: 0.0075,
    twist: 0.3,
    opacity: 0.66,
    halo: false,
    counter: true,
  },
];

const LOOP_STEPS = 220;
const TUBULAR_SEGMENTS = 260;

/**
 * Builds intertwined 3D infinity / figure-eight energy ribbons for the glass core.
 * Every ribbon is a closed Lissajous loop made of fine parallel filaments plus an
 * optional soft additive halo tube. Geometry and materials are created once here;
 * the per-frame update only writes shader uniforms.
 */
export function buildEnergyRibbons(
  coreRadius: number,
  themeMix: number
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

    // 1. Base closed loop, clamped inside the glass shell so tips hug the rim
    const basePoints: THREE.Vector3[] = [];
    for (let i = 0; i < LOOP_STEPS; i++) {
      const theta = (i / LOOP_STEPS) * Math.PI * 2;
      tmp.set(
        spec.a * Math.sin(spec.p * theta + spec.delta),
        spec.b * Math.sin(spec.q * theta + spec.phase),
        spec.c * Math.cos(spec.r * theta)
      );
      tmp.applyEuler(euler);
      tmp.multiplyScalar(1.07);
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
          // Gentle low-frequency undulation: fluid energy, never jagged
          p.x += sin(uv.x * 6.28318 + uTime * 0.55 + uPhase) * 0.012;
          p.y += sin(uv.x * 6.28318 + uTime * 0.7 + uPhase) * 0.02;
          p.z += cos(uv.x * 6.28318 - uTime * 0.6 + uPhase * 0.9) * 0.02;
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
          vec3 col = mix(base, white, hot * mix(0.32, 0.24, uThemeMix)) * mix(0.95 + 0.7 * hot, 1.0 + 0.55 * hot, uThemeMix);
          float coreLift = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.6);
          float haloSoft = mix(1.0, 0.55, uIsHalo);
          float alpha = uBaseOpacity * (0.5 + 0.5 * coreLift) * (0.72 + 0.55 * hot)
                      * haloSoft * mix(1.0, 0.95, uThemeMix) * uReveal;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
        }
      `,
    });

    // 2. Fine parallel filaments around the base loop
    for (let s = 0; s < spec.strands; s++) {
      const k = spec.strands === 1 ? 0 : (s / (spec.strands - 1)) * 2 - 1;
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
        spec.tube * (central ? 1.5 : 1.0),
        6,
        true
      );
      const mesh = new THREE.Mesh(geo, baseMat);
      mesh.renderOrder = 2.1;
      objects.push({ object: mesh, material: baseMat, counter: spec.counter });
    }

    // 3. Soft additive halo tube for controlled glow (no post-processing needed)
    if (spec.halo) {
      const haloMat = baseMat.clone();
      haloMat.uniforms = THREE.UniformsUtils.clone(baseMat.uniforms);
      haloMat.uniforms.uBaseOpacity.value = spec.opacity * 0.17;
      haloMat.uniforms.uIsHalo.value = 1;
      const haloGeo = new THREE.TubeGeometry(
        baseCurve,
        200,
        spec.tube * 4.2 + 0.014,
        5,
        true
      );
      const haloMesh = new THREE.Mesh(haloGeo, haloMat);
      haloMesh.renderOrder = 1.9;
      objects.push({ object: haloMesh, material: haloMat, counter: spec.counter });
    }

    // 4. Bright energy points sampled along the ribbon
    for (let s = 1; s <= 6; s++) {
      const pt = baseCurve.getPointAt(s / 7);
      sparkPositions.push(pt.x, pt.y, pt.z);
      sparkSeeds.push(idx * 0.87 + s * 1.23);
    }
  });

  return { objects, sparkPositions, sparkSeeds };
}
