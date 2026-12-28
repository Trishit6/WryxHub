import * as THREE from 'three';

export interface NetworkNodePalette {
  darkLime: THREE.Color;
  lightLime: THREE.Color;
  darkCyan: THREE.Color;
  lightCyan: THREE.Color;
}

interface OrbitPathSpec {
  a: number;
  b: number;
  rx: number;
  ry: number;
  rz: number;
  opacity: number;
  tone: number; // 0 = cyan, 1 = lime
}

interface OrbitNodeSpec {
  id: number;
  kind: 'lime' | 'cyan' | 'micro';
  radius: number;
  orbitIndex: number;
  angleOffset: number;
  speed: number;
  bobAmp: number;
  bobFreq: number;
  hasSoundWaves?: boolean;
  hasPulseRing?: boolean;
  badge?: 'user' | 'audio' | 'group';
}

interface OrbitNodeState {
  spec: OrbitNodeSpec;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  haloMat: THREE.SpriteMaterial;
  haloMat2: THREE.SpriteMaterial;
  ringMesh?: THREE.Mesh;
  ringMat?: THREE.MeshBasicMaterial;
  waveArcs?: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; offset: number }[];
  bars?: { mesh: THREE.Mesh; seed: number }[];
  badgeMat?: THREE.SpriteMaterial;
  pos: THREE.Vector3;
}

interface NetworkLink {
  from: number; // -1 means center core rim anchor toward `to`
  to: number;
  colorKind: 'lime' | 'cyan' | 'blend';
}

// Five clearly visible elliptical orbit paths with distinct inclinations (foreground/background depth)
const ORBIT_PATHS: readonly OrbitPathSpec[] = [
  { a: 2.1, b: 1.72, rx: 0.4, ry: 0.18, rz: -0.22, opacity: 0.5, tone: 0.2 },
  { a: 2.32, b: 1.9, rx: -0.52, ry: -0.26, rz: 0.36, opacity: 0.44, tone: 0.72 },
  { a: 2.52, b: 2.06, rx: 0.78, ry: 0.46, rz: 0.16, opacity: 0.38, tone: 0.38 },
  { a: 2.18, b: 2.0, rx: 1.05, ry: -0.62, rz: 0.52, opacity: 0.34, tone: 0.55 },
  { a: 2.66, b: 2.16, rx: -0.34, ry: 0.82, rz: -0.44, opacity: 0.3, tone: 0.15 },
];

const NODE_SPECS: readonly OrbitNodeSpec[] = [
  // 3 larger luminous lime-green anchor nodes with glass shells, bars and badges
  {
    id: 0,
    kind: 'lime',
    radius: 0.27,
    orbitIndex: 0,
    angleOffset: 0.62,
    speed: 0.14,
    bobAmp: 0.12,
    bobFreq: 0.72,
    hasSoundWaves: true,
    hasPulseRing: true,
    badge: 'user',
  },
  {
    id: 1,
    kind: 'lime',
    radius: 0.235,
    orbitIndex: 1,
    angleOffset: 2.72,
    speed: -0.11,
    bobAmp: 0.15,
    bobFreq: 0.64,
    hasPulseRing: true,
    badge: 'user',
  },
  {
    id: 2,
    kind: 'lime',
    radius: 0.205,
    orbitIndex: 2,
    angleOffset: 4.65,
    speed: 0.125,
    bobAmp: 0.1,
    bobFreq: 0.81,
    hasSoundWaves: true,
    hasPulseRing: true,
    badge: 'group',
  },
  // 3 electric-cyan translucent nodes with bright cores
  {
    id: 3,
    kind: 'cyan',
    radius: 0.2,
    orbitIndex: 3,
    angleOffset: 1.5,
    speed: 0.16,
    bobAmp: 0.09,
    bobFreq: 0.9,
    hasPulseRing: true,
    badge: 'audio',
  },
  {
    id: 4,
    kind: 'cyan',
    radius: 0.18,
    orbitIndex: 4,
    angleOffset: 3.62,
    speed: -0.12,
    bobAmp: 0.11,
    bobFreq: 0.78,
    hasPulseRing: true,
    badge: 'audio',
  },
  {
    id: 5,
    kind: 'cyan',
    radius: 0.165,
    orbitIndex: 2,
    angleOffset: 5.5,
    speed: 0.14,
    bobAmp: 0.08,
    bobFreq: 0.95,
    hasSoundWaves: true,
    hasPulseRing: true,
  },
  // 2 subtle micro peripheral relay indicators
  {
    id: 6,
    kind: 'micro',
    radius: 0.09,
    orbitIndex: 1,
    angleOffset: 0.15,
    speed: -0.1,
    bobAmp: 0.13,
    bobFreq: 0.58,
  },
  {
    id: 7,
    kind: 'micro',
    radius: 0.082,
    orbitIndex: 4,
    angleOffset: 2.08,
    speed: 0.15,
    bobAmp: 0.09,
    bobFreq: 0.88,
  },
];

const LINKS: readonly NetworkLink[] = [
  // Subtle tether lines into core sphere rim
  { from: -1, to: 0, colorKind: 'lime' },
  { from: -1, to: 1, colorKind: 'lime' },
  { from: -1, to: 2, colorKind: 'blend' },
  { from: -1, to: 3, colorKind: 'cyan' },
  { from: -1, to: 4, colorKind: 'cyan' },
  { from: -1, to: 5, colorKind: 'cyan' },
  // Peer-to-peer organic constellation links
  { from: 0, to: 3, colorKind: 'blend' },
  { from: 0, to: 6, colorKind: 'lime' },
  { from: 1, to: 4, colorKind: 'blend' },
  { from: 1, to: 7, colorKind: 'cyan' },
  { from: 2, to: 5, colorKind: 'blend' },
  { from: 2, to: 6, colorKind: 'cyan' },
  { from: 3, to: 4, colorKind: 'cyan' },
  { from: 5, to: 7, colorKind: 'cyan' },
];

function createSoftHaloTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.18, 'rgba(255, 255, 255, 0.48)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.14)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Small understated communication icon badge (user / audio / group). */
function createBadgeTexture(kind: 'user' | 'audio' | 'group'): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(32, 32, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(32, 32, 26, 0, Math.PI * 2);
    ctx.stroke();
    if (kind === 'user') {
      ctx.beginPath();
      ctx.arc(32, 26, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(32, 48, 13, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (kind === 'audio') {
      for (let i = -2; i <= 2; i++) {
        const h = 10 + (2 - Math.abs(i)) * 6;
        ctx.fillRect(32 + i * 7 - 2, 32 - h / 2, 4, h);
      }
    } else {
      ctx.beginPath();
      ctx.arc(32, 25, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(19, 31, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(45, 31, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(32, 46, 11, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Pure Three.js orbital communication network surrounding the central glass core.
 * Five elliptical orbits carry eight glass-bubble nodes (bright cores, halos, waveform
 * bars, icon badges). Strictly zero per-frame allocations: all dynamic links, bars and
 * packets update pre-allocated buffers and scratch objects.
 */
export class NetworkNodes {
  public readonly group = new THREE.Group();
  private readonly orbitPathsGroup = new THREE.Group();
  private readonly nodes: OrbitNodeState[] = [];
  private readonly haloTex: THREE.CanvasTexture;
  private readonly badgeTextures = new Map<string, THREE.CanvasTexture>();
  private readonly glassMats: THREE.ShaderMaterial[] = [];
  private readonly orbitPathMats: THREE.ShaderMaterial[] = [];
  private barLimeMat!: THREE.MeshBasicMaterial;
  private barCyanMat!: THREE.MeshBasicMaterial;

  private readonly linkPositions: Float32Array;
  private readonly linkColors: Float32Array;
  private readonly linkGeo: THREE.BufferGeometry;
  private readonly linkMat: THREE.LineBasicMaterial;
  private readonly linkLines: THREE.LineSegments;

  private readonly packetInstanced: THREE.InstancedMesh;
  private readonly packetMat: THREE.MeshBasicMaterial;
  private readonly coreRadius: number;
  private readonly palette: NetworkNodePalette;

  // Reusable scratch math objects (zero GC churn inside update loop)
  private readonly _pathEuler = new THREE.Euler();
  private readonly _dir = new THREE.Vector3();
  private readonly _pA = new THREE.Vector3();
  private readonly _pB = new THREE.Vector3();
  private readonly _mid = new THREE.Vector3();
  private readonly _pos = new THREE.Vector3();
  private readonly _quat = new THREE.Quaternion();
  private readonly _scale = new THREE.Vector3();
  private readonly _mat4 = new THREE.Matrix4();
  private readonly _lime = new THREE.Color();
  private readonly _cyan = new THREE.Color();
  private readonly _white = new THREE.Color('#E8F8FF');
  private readonly _tmpColor = new THREE.Color();

  constructor(coreRadius: number, palette: NetworkNodePalette, initialThemeMix: number) {
    this.coreRadius = coreRadius;
    this.palette = palette;
    this.haloTex = createSoftHaloTexture();

    this.group.add(this.orbitPathsGroup);
    this.buildOrbitPaths(initialThemeMix);
    this.buildNodes(initialThemeMix);

    // Pre-allocated dynamic line segments buffer for all mesh connections
    const vertexCount = LINKS.length * 2;
    this.linkPositions = new Float32Array(vertexCount * 3);
    this.linkColors = new Float32Array(vertexCount * 3);
    this.linkGeo = new THREE.BufferGeometry();
    this.linkGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.linkPositions, 3).setUsage(THREE.DynamicDrawUsage)
    );
    this.linkGeo.setAttribute(
      'color',
      new THREE.BufferAttribute(this.linkColors, 3).setUsage(THREE.DynamicDrawUsage)
    );
    this.linkMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: initialThemeMix < 0.5 ? 0.34 : 0.28,
      depthWrite: false,
      blending: initialThemeMix < 0.5 ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.linkLines = new THREE.LineSegments(this.linkGeo, this.linkMat);
    this.linkLines.frustumCulled = false;
    this.group.add(this.linkLines);

    // Pre-allocated instanced travelling signal packets along mesh links
    const packetGeo = new THREE.SphereGeometry(0.024, 12, 12);
    this.packetMat = new THREE.MeshBasicMaterial({
      color: '#D9FF9C',
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: initialThemeMix < 0.5 ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.packetInstanced = new THREE.InstancedMesh(packetGeo, this.packetMat, LINKS.length);
    this.packetInstanced.frustumCulled = false;
    this.group.add(this.packetInstanced);

    this.update(0, initialThemeMix, 1, new THREE.Quaternion());
  }

  private buildOrbitPaths(initialThemeMix: number): void {
    const segments = 160;
    const isDark = initialThemeMix < 0.5;

    ORBIT_PATHS.forEach((spec, idx) => {
      const positions = new Float32Array((segments + 1) * 3);
      const tAttr = new Float32Array(segments + 1);

      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const a = t * Math.PI * 2;
        // Subtle organic radial harmonic so paths feel fluid, not rigid atom rings
        const wobble = 1 + Math.sin(a * 3 + idx * 1.3) * 0.028;
        positions[i * 3] = Math.cos(a) * spec.a * wobble;
        positions[i * 3 + 1] = Math.sin(a * 2 + idx) * 0.14;
        positions[i * 3 + 2] = Math.sin(a) * spec.b * wobble;
        tAttr[i] = t;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('aT', new THREE.BufferAttribute(tAttr, 1));

      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: spec.opacity },
          uTone: { value: spec.tone },
          uPhase: { value: idx * 2.1 },
          uThemeMix: { value: initialThemeMix },
          uDarkLime: { value: this.palette.darkLime.clone() },
          uLightLime: { value: this.palette.lightLime.clone() },
          uDarkCyan: { value: this.palette.darkCyan.clone() },
          uLightCyan: { value: this.palette.lightCyan.clone() },
        },
        vertexShader: /* glsl */ `
          attribute float aT;
          varying float vT;
          void main() {
            vT = aT;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uOpacity;
          uniform float uTone;
          uniform float uPhase;
          uniform float uThemeMix;
          uniform vec3 uDarkLime;
          uniform vec3 uLightLime;
          uniform vec3 uDarkCyan;
          uniform vec3 uLightCyan;
          varying float vT;
          void main() {
            float wave = 0.5 + 0.5 * sin((vT * 6.2831853) * 2.0 - uTime * 0.35 + uPhase);
            float pulse = smoothstep(0.55, 1.0, wave) * 0.85 + 0.15;
            vec3 limeCol = mix(uDarkLime, uLightLime, uThemeMix);
            vec3 cyanCol = mix(uDarkCyan, uLightCyan, uThemeMix);
            vec3 col = mix(cyanCol, limeCol, clamp(uTone + 0.25 * sin(vT * 6.2831853 + uPhase), 0.0, 1.0));
            gl_FragColor = vec4(col, uOpacity * pulse * mix(1.0, 1.2, uThemeMix));
          }
        `,
      });

      const line = new THREE.Line(geo, mat);
      line.rotation.set(spec.rx, spec.ry, spec.rz);
      this.orbitPathsGroup.add(line);
      this.orbitPathMats.push(mat);
    });
  }

  private getBadgeTexture(kind: 'user' | 'audio' | 'group'): THREE.CanvasTexture {
    let tex = this.badgeTextures.get(kind);
    if (!tex) {
      tex = createBadgeTexture(kind);
      this.badgeTextures.set(kind, tex);
    }
    return tex;
  }

  private buildNodes(initialThemeMix: number): void {
    const isDark = initialThemeMix < 0.5;
    const additive = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    const glassGeo = new THREE.SphereGeometry(1, 32, 32);
    const coreGeo = new THREE.SphereGeometry(1, 20, 20);
    const pulseGeo = new THREE.RingGeometry(1.18, 1.25, 48);
    const arcGeo = new THREE.TorusGeometry(1.55, 0.025, 6, 32, Math.PI * 0.55);
    const barGeo = new THREE.BoxGeometry(1, 1, 1);

    const makeGlassMaterial = (darkCol: THREE.Color, lightCol: THREE.Color, rimPow: number) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: additive,
        uniforms: {
          uThemeMix: { value: initialThemeMix },
          uDarkCol: { value: darkCol.clone() },
          uLightCol: { value: lightCol.clone() },
          uRimPow: { value: rimPow },
        },
        vertexShader: /* glsl */ `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uThemeMix;
          uniform vec3 uDarkCol;
          uniform vec3 uLightCol;
          uniform float uRimPow;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
            float fresnel = pow(1.0 - ndotv, uRimPow);
            float spec = pow(max(0.0, dot(normalize(vNormal), normalize(vec3(-0.45, 0.65, 0.6)))), 18.0);
            float innerRim = pow(1.0 - ndotv, 6.0);
            vec3 tint = mix(uDarkCol, uLightCol, uThemeMix);
            // Dark mode: additive luminous glass shell. Light mode: smoked glass chip with bright rim.
            vec3 darkCol = tint * (0.95 + innerRim * 0.85) + vec3(spec * 1.05);
            float edge = clamp(fresnel + innerRim * 0.5 + spec * 0.9, 0.0, 1.0);
            vec3 lightCol = mix(vec3(0.06, 0.17, 0.24), tint * (1.05 + innerRim * 0.7) + vec3(spec * 0.85), edge);
            float darkAlpha = 0.16 + fresnel * 0.95 + innerRim * 0.42 + spec * 0.68;
            float lightAlpha = mix(0.72, 0.98, edge);
            vec3 col = mix(darkCol, lightCol, uThemeMix);
            float alpha = mix(darkAlpha, lightAlpha, uThemeMix);
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
          }
        `,
      });

    const limeGlassMat = makeGlassMaterial(this.palette.darkLime, this.palette.lightLime, 2.0);
    const cyanGlassMat = makeGlassMaterial(this.palette.darkCyan, this.palette.lightCyan, 2.1);
    const microGlassMat = makeGlassMaterial(this._white, this.palette.lightCyan, 2.2);
    this.glassMats.push(limeGlassMat, cyanGlassMat, microGlassMat);

    this.barLimeMat = new THREE.MeshBasicMaterial({
      color: this.palette.darkLime.clone(),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: additive,
    });
    this.barCyanMat = new THREE.MeshBasicMaterial({
      color: this.palette.darkCyan.clone(),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: additive,
    });

    NODE_SPECS.forEach((spec) => {
      const group = new THREE.Group();
      const glassMat =
        spec.kind === 'lime'
          ? limeGlassMat
          : spec.kind === 'cyan'
          ? cyanGlassMat
          : microGlassMat;

      const glassMesh = new THREE.Mesh(glassGeo, glassMat);
      glassMesh.scale.setScalar(spec.radius);

      const initColor =
        spec.kind === 'lime'
          ? this.palette.darkLime
          : spec.kind === 'cyan'
          ? this.palette.darkCyan
          : this._white;

      // Bright inner core inside a larger translucent glass shell
      const coreMat = new THREE.MeshBasicMaterial({
        color: initColor.clone(),
        toneMapped: false,
        transparent: true,
        depthWrite: false,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.scale.setScalar(spec.radius * 0.46);
      // Draw after the glass shell so the bright core stays visible inside the smoked glass
      coreMesh.renderOrder = 3;

      // Soft radial halo sprite around each node (understated optical glow)
      const haloMat = new THREE.SpriteMaterial({
        map: this.haloTex,
        color: initColor.clone(),
        transparent: true,
        opacity: spec.kind === 'lime' ? 0.42 : spec.kind === 'cyan' ? 0.36 : 0.24,
        depthWrite: false,
        blending: additive,
      });
      const haloSprite = new THREE.Sprite(haloMat);
      haloSprite.scale.setScalar(spec.radius * (spec.kind === 'lime' ? 3.0 : 2.8));

      // Wide outer ambient glow behind the node
      const haloMat2 = new THREE.SpriteMaterial({
        map: this.haloTex,
        color: initColor.clone(),
        transparent: true,
        opacity: 0.13,
        depthWrite: false,
        blending: additive,
      });
      const haloSprite2 = new THREE.Sprite(haloMat2);
      haloSprite2.scale.setScalar(spec.radius * (spec.kind === 'micro' ? 4.4 : 4.8));

      group.add(haloSprite2, haloSprite, glassMesh, coreMesh);

      let ringMesh: THREE.Mesh | undefined;
      let ringMat: THREE.MeshBasicMaterial | undefined;
      if (spec.hasPulseRing) {
        ringMat = new THREE.MeshBasicMaterial({
          color: this.palette.darkLime.clone(),
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: additive,
        });
        ringMesh = new THREE.Mesh(pulseGeo, ringMat);
        ringMesh.scale.setScalar(spec.radius);
        group.add(ringMesh);
      }

      let waveArcs: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; offset: number }[] | undefined;
      if (spec.hasSoundWaves) {
        waveArcs = [];
        for (let a = 0; a < 2; a++) {
          const mat = new THREE.MeshBasicMaterial({
            color: this.palette.darkCyan.clone(),
            transparent: true,
            opacity: 0.35,
            depthWrite: false,
            blending: additive,
          });
          const mesh = new THREE.Mesh(arcGeo, mat);
          mesh.rotation.z = -Math.PI * 0.27;
          mesh.scale.setScalar(spec.radius * (1.15 + a * 0.34));
          group.add(mesh);
          waveArcs.push({ mesh, mat, offset: a * 0.48 });
        }
      }

      // Small equalizer-style waveform bars below audio nodes
      let bars: { mesh: THREE.Mesh; seed: number }[] | undefined;
      if (spec.hasSoundWaves) {
        bars = [];
        const barMat = spec.kind === 'lime' ? this.barLimeMat : this.barCyanMat;
        for (let b = 0; b < 5; b++) {
          const mesh = new THREE.Mesh(barGeo, barMat);
          mesh.position.set((b - 2) * spec.radius * 0.24, -spec.radius * 1.5, 0);
          mesh.scale.set(spec.radius * 0.075, spec.radius * 0.28, spec.radius * 0.075);
          group.add(mesh);
          bars.push({ mesh, seed: b * 1.7 + spec.id });
        }
      }

      // Understated communication icon badge
      let badgeMat: THREE.SpriteMaterial | undefined;
      if (spec.badge) {
        badgeMat = new THREE.SpriteMaterial({
          map: this.getBadgeTexture(spec.badge),
          color: initColor.clone(),
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          blending: additive,
        });
        const badge = new THREE.Sprite(badgeMat);
        badge.position.set(spec.radius * 1.55, spec.radius * 1.45, 0);
        badge.scale.setScalar(spec.radius * 1.35);
        group.add(badge);
      }

      this.group.add(group);
      this.nodes.push({
        spec,
        group,
        coreMesh,
        coreMat,
        haloMat,
        haloMat2,
        ringMesh,
        ringMat,
        waveArcs,
        bars,
        badgeMat,
        pos: new THREE.Vector3(),
      });
    });
  }

  public setTheme(isDark: boolean): void {
    const blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.glassMats.forEach((m) => {
      m.blending = blending;
      m.needsUpdate = true;
    });
    this.orbitPathMats.forEach((m) => {
      m.blending = blending;
      m.needsUpdate = true;
    });
    this.barLimeMat.blending = blending;
    this.barLimeMat.needsUpdate = true;
    this.barCyanMat.blending = blending;
    this.barCyanMat.needsUpdate = true;
    this.nodes.forEach((n) => {
      n.haloMat.blending = blending;
      n.haloMat.needsUpdate = true;
      n.haloMat2.blending = blending;
      n.haloMat2.needsUpdate = true;
      if (n.ringMat) {
        n.ringMat.blending = blending;
        n.ringMat.needsUpdate = true;
      }
      if (n.waveArcs) {
        n.waveArcs.forEach((w) => {
          w.mat.blending = blending;
          w.mat.needsUpdate = true;
        });
      }
      if (n.badgeMat) {
        n.badgeMat.blending = blending;
        const tint =
          n.spec.kind === 'lime'
            ? isDark
              ? this.palette.darkLime
              : this.palette.lightLime
            : n.spec.kind === 'cyan'
            ? isDark
              ? this.palette.darkCyan
              : this.palette.lightCyan
            : this._white;
        n.badgeMat.color.copy(tint);
        n.badgeMat.needsUpdate = true;
      }
    });
    this.linkMat.blending = blending;
    this.linkMat.opacity = isDark ? 0.34 : 0.5;
    this.linkMat.needsUpdate = true;
    this.packetMat.blending = blending;
    this.packetMat.needsUpdate = true;
  }

  /** Same path formula as the rendered orbit lines, so nodes sit exactly on their orbit. */
  private orbitPoint(pathIdx: number, angle: number, out: THREE.Vector3): void {
    const path = ORBIT_PATHS[pathIdx];
    const wobble = 1 + Math.sin(angle * 3 + pathIdx * 1.3) * 0.028;
    out.set(
      Math.cos(angle) * path.a * wobble,
      Math.sin(angle * 2 + pathIdx) * 0.14,
      Math.sin(angle) * path.b * wobble
    );
    this._pathEuler.set(path.rx, path.ry, path.rz);
    out.applyEuler(this._pathEuler);
  }

  /** Called once per frame; allocates zero objects. */
  public update(
    t: number,
    themeMix: number,
    reveal: number,
    cameraQuat: THREE.Quaternion
  ): void {
    this._lime.copy(this.palette.darkLime).lerp(this.palette.lightLime, themeMix);
    this._cyan.copy(this.palette.darkCyan).lerp(this.palette.lightCyan, themeMix);

    this.glassMats.forEach((m) => {
      m.uniforms.uThemeMix.value = themeMix;
    });
    this.orbitPathMats.forEach((m) => {
      m.uniforms.uTime.value = t;
      m.uniforms.uThemeMix.value = themeMix;
    });

    this.barLimeMat.color.copy(this._lime);
    this.barCyanMat.color.copy(this._cyan);

    // Update orbital node positions and pulse states
    this.nodes.forEach((n, idx) => {
      const s = n.spec;
      const angle = t * s.speed + s.angleOffset;
      this.orbitPoint(s.orbitIndex, angle, this._pos);
      this._pos.y += Math.sin(t * s.bobFreq + s.angleOffset) * s.bobAmp;
      n.group.position.copy(this._pos);
      n.pos.copy(this._pos);

      const breathe = 1 + Math.sin(t * 2.1 + idx * 1.15) * (s.kind === 'lime' ? 0.14 : 0.08);
      // Inner core gently pulses inside the glass shell
      const corePulse = 0.44 + 0.025 * Math.sin(t * 2.2 + idx * 1.3);
      if (s.kind === 'lime') {
        // Luminous near-white core tinted with lime, inside a translucent glass shell
        n.coreMat.color
          .copy(this._lime)
          .lerp(this._white, themeMix < 0.5 ? 0.4 : 0.16)
          .multiplyScalar(themeMix < 0.5 ? 1.12 : 1.05);
        n.haloMat.color.copy(this._lime);
        n.haloMat.opacity = (0.36 + Math.sin(t * 1.9 + idx) * 0.07) * reveal * (themeMix < 0.5 ? 1 : 0.85);
      } else if (s.kind === 'cyan') {
        n.coreMat.color
          .copy(this._cyan)
          .lerp(this._white, themeMix < 0.5 ? 0.42 : 0.18)
          .multiplyScalar(themeMix < 0.5 ? 1.12 : 1.05);
        n.haloMat.color.copy(this._cyan);
        n.haloMat.opacity = (0.3 + Math.sin(t * 1.6 + idx) * 0.06) * reveal * (themeMix < 0.5 ? 1 : 0.85);
      } else {
        n.coreMat.color.copy(this._white).lerp(this._cyan, 0.35 + themeMix * 0.45);
        n.haloMat.color.copy(this._cyan);
        n.haloMat.opacity = 0.2 * reveal * (themeMix < 0.5 ? 1 : 0.7);
      }
      n.haloMat2.color.copy(s.kind === 'lime' ? this._lime : this._cyan);
      n.haloMat2.opacity = (s.kind === 'micro' ? 0.09 : 0.13) * reveal * (themeMix < 0.5 ? 1 : 0.75);
      n.coreMesh.scale.setScalar(s.radius * corePulse);

      if (n.ringMesh && n.ringMat) {
        const pulse = (t * 0.52 + idx * 0.37) % 1;
        n.ringMesh.quaternion.copy(cameraQuat);
        n.ringMesh.scale.setScalar(s.radius * (0.95 + pulse * 1.15) * breathe);
        n.ringMat.color.copy(this._lime);
        n.ringMat.opacity = (1 - pulse) * 0.46 * reveal * (themeMix < 0.5 ? 1 : 0.92);
      }

      if (n.waveArcs) {
        n.waveArcs.forEach((w) => {
          const p = (t * 0.55 + w.offset + idx * 0.25) % 1;
          w.mesh.quaternion.copy(cameraQuat);
          w.mesh.rotateZ(-0.42 + idx * 0.2);
          w.mesh.scale.setScalar(s.radius * (1.12 + p * 1.0));
          w.mat.color.copy(this._cyan);
          w.mat.opacity = Math.sin(p * Math.PI) * 0.42 * reveal * (themeMix < 0.5 ? 1 : 0.9);
        });
      }

      if (n.bars) {
        for (let b = 0; b < n.bars.length; b++) {
          const bar = n.bars[b];
          const level = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(t * 2.4 + bar.seed * 1.3));
          const barH = s.radius * 0.42 * level;
          bar.mesh.scale.y = barH;
          bar.mesh.position.y = -s.radius * 1.5 + barH * 0.5;
          // Keep equalizer bars facing the camera so they never turn edge-on
          bar.mesh.quaternion.copy(cameraQuat);
        }
      }

      if (n.badgeMat) {
        n.badgeMat.opacity = (0.6 + Math.sin(t * 1.25 + idx * 1.4) * 0.1) * reveal;
      }
    });

    // Update dynamic line segments & instanced signal packets in-place
    this.packetMat.color.copy(this._lime).lerp(this._white, themeMix < 0.5 ? 0.35 : 0.12);
    this.packetMat.opacity = 0.9 * reveal;
    this.linkMat.opacity = (themeMix < 0.5 ? 0.3 : 0.46) * reveal;

    for (let i = 0; i < LINKS.length; i++) {
      const link = LINKS[i];
      const targetNode = this.nodes[link.to];
      this._pB.copy(targetNode.pos);

      if (link.from === -1) {
        this._dir.copy(targetNode.pos).normalize();
        this._pA.copy(this._dir).multiplyScalar(this.coreRadius * 0.99);
      } else {
        this._pA.copy(this.nodes[link.from].pos);
      }

      const vi = i * 6;
      this.linkPositions[vi] = this._pA.x;
      this.linkPositions[vi + 1] = this._pA.y;
      this.linkPositions[vi + 2] = this._pA.z;
      this.linkPositions[vi + 3] = this._pB.x;
      this.linkPositions[vi + 4] = this._pB.y;
      this.linkPositions[vi + 5] = this._pB.z;

      if (link.colorKind === 'lime') {
        this._tmpColor.copy(this._lime);
        this.linkColors[vi] = this._cyan.r * 0.6;
        this.linkColors[vi + 1] = this._cyan.g * 0.6;
        this.linkColors[vi + 2] = this._cyan.b * 0.6;
        this.linkColors[vi + 3] = this._tmpColor.r;
        this.linkColors[vi + 4] = this._tmpColor.g;
        this.linkColors[vi + 5] = this._tmpColor.b;
      } else if (link.colorKind === 'blend') {
        this.linkColors[vi] = this._lime.r;
        this.linkColors[vi + 1] = this._lime.g;
        this.linkColors[vi + 2] = this._lime.b;
        this.linkColors[vi + 3] = this._cyan.r;
        this.linkColors[vi + 4] = this._cyan.g;
        this.linkColors[vi + 5] = this._cyan.b;
      } else {
        this.linkColors[vi] = this._cyan.r;
        this.linkColors[vi + 1] = this._cyan.g;
        this.linkColors[vi + 2] = this._cyan.b;
        this.linkColors[vi + 3] = this._cyan.r * 0.72;
        this.linkColors[vi + 4] = this._cyan.g * 0.72;
        this.linkColors[vi + 5] = this._cyan.b * 0.72;
      }

      // Travelling data packet along link
      const u = (t * (0.28 + (i % 3) * 0.06) + i * 0.17) % 1;
      const inv = 1 - u;
      this._mid.copy(this._pA).add(this._pB).multiplyScalar(0.5);
      this._pos.set(
        inv * this._pA.x + u * this._pB.x,
        inv * this._pA.y + u * this._pB.y,
        inv * this._pA.z + u * this._pB.z
      );
      const sPacket = Math.sin(u * Math.PI) * 1.15 * reveal;
      this._scale.setScalar(Math.max(0.001, sPacket));
      this._quat.identity();
      this._mat4.compose(this._pos, this._quat, this._scale);
      this.packetInstanced.setMatrixAt(i, this._mat4);
    }

    (this.linkGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.linkGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    this.packetInstanced.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.haloTex.dispose();
    this.badgeTextures.forEach((tex) => tex.dispose());
    this.badgeTextures.clear();
    this.orbitPathMats.forEach((m) => m.dispose());
    this.glassMats.forEach((m) => m.dispose());
    this.barLimeMat.dispose();
    this.barCyanMat.dispose();
    this.linkGeo.dispose();
    this.linkMat.dispose();
    this.packetInstanced.geometry.dispose();
    this.packetMat.dispose();

    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        geometries.add(obj.geometry);
        if (Array.isArray(obj.material)) obj.material.forEach((m) => materials.add(m));
        else materials.add(obj.material);
      } else if (obj instanceof THREE.Sprite) {
        materials.add(obj.material);
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  }
}
