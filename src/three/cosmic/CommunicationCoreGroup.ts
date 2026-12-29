import * as THREE from 'three';
import { NetworkNodes } from '../scenes/NetworkNodes';
import { buildEnergyRibbons } from './EnergyRibbonBuilder';

const CORE_RADIUS = 1.48;
const DARK_CYAN = new THREE.Color('#45C9ED');
const DARK_LIME = new THREE.Color('#B5F45C');
const LIGHT_CYAN = new THREE.Color('#2BB9E4');
const LIGHT_LIME = new THREE.Color('#9FE64A');

function createFlareTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.2, 'rgba(200, 245, 255, 0.44)');
    grad.addColorStop(0.55, 'rgba(120, 220, 255, 0.12)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Luminous multilayered glass communication core:
 * - Clear transparent glass interior with cyan (left/lower) and lime (upper/right) Fresnel rims
 * - Intertwined 3D infinity / figure-eight energy ribbons (fine parallel filaments + soft halos)
 * - Bright energy points along the ribbons and balanced NetworkNodes on elliptical orbits
 */
export class CommunicationCoreGroup {
  public readonly root = new THREE.Group();
  public readonly coreGroup = new THREE.Group();
  public readonly waveGroup = new THREE.Group();
  public readonly counterWaveGroup = new THREE.Group();
  public readonly engravingGroup = new THREE.Group();
  public readonly spinGroup = new THREE.Group();
  public readonly networkNodes: NetworkNodes;

  private darkInteriorMat!: THREE.ShaderMaterial;
  private outerGlassMat!: THREE.MeshPhysicalMaterial;
  private fresnelMat!: THREE.ShaderMaterial;
  private innerGlassMat!: THREE.ShaderMaterial;
  private backGlowMat!: THREE.ShaderMaterial;
  private backGlowMesh!: THREE.Mesh;
  private flareTex!: THREE.CanvasTexture;
  private coreFlareMat!: THREE.SpriteMaterial;
  private limeFlareMat!: THREE.SpriteMaterial;
  private coreFlare!: THREE.Sprite;
  private limeFlare!: THREE.Sprite;
  private waveMats: THREE.ShaderMaterial[] = [];
  private engravingMats: THREE.ShaderMaterial[] = [];
  private ringMeshes: THREE.Mesh[] = [];
  private glintMats: THREE.SpriteMaterial[] = [];
  private sparkMat!: THREE.ShaderMaterial;
  private isDark: boolean;

  constructor(initialThemeMix: number, lowDetail = false) {
    this.isDark = initialThemeMix < 0.5;
    this.root.add(this.coreGroup);
    // The glass shells and the two crossing rings turn on the sphere's own axis (48 s).
    // The wide energy bands stay in the core frame so they remain wide and horizontal
    // at every moment of the turn, with only a gentle sway.
    this.coreGroup.add(this.spinGroup, this.waveGroup, this.counterWaveGroup);
    this.spinGroup.add(this.engravingGroup);

    this.buildGlassLayers(initialThemeMix);
    this.buildInternalWaveforms(initialThemeMix, lowDetail);

    this.networkNodes = new NetworkNodes(
      CORE_RADIUS,
      {
        darkLime: DARK_LIME,
        lightLime: LIGHT_LIME,
        darkCyan: DARK_CYAN,
        lightCyan: LIGHT_CYAN,
      },
      initialThemeMix,
      { design: 'hero' }
    );
    this.root.add(this.networkNodes.group);
  }

  private buildGlassLayers(themeMix: number): void {
    const additive = this.isDark ? THREE.AdditiveBlending : THREE.NormalBlending;

    // 1. Soft cyan/lime ambient backlight behind the sphere (illuminated-from-within glow)
    this.backGlowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive,
      uniforms: {
        uReveal: { value: 1 },
        uThemeMix: { value: themeMix },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uReveal;
        uniform float uThemeMix;
        varying vec2 vUv;
        void main() {
          vec2 uv = vUv - 0.5;
          float d = length(uv) * 2.0;
          float glow = pow(max(0.0, 1.0 - d), 3.0);
          float corner = smoothstep(-0.15, 0.55, uv.x * 0.75 + uv.y * 0.85);
          vec3 core = mix(vec3(0.24, 0.74, 0.92), vec3(0.62, 0.94, 0.42), corner * 0.5);
          vec3 col = mix(vec3(0.18, 0.62, 0.78), core, glow * 0.55);
          float alpha = glow * mix(0.22, 0.2, uThemeMix) * uReveal;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.backGlowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(CORE_RADIUS * 3.5, CORE_RADIUS * 3.5),
      this.backGlowMat
    );
    this.backGlowMesh.position.z = -0.35;
    this.coreGroup.add(this.backGlowMesh);

    // 1b. Soft pulsing energy glow at the core center + lime accent glow
    this.flareTex = createFlareTexture();
    this.coreFlareMat = new THREE.SpriteMaterial({
      map: this.flareTex,
      color: new THREE.Color('#BDF3FF'),
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      depthTest: false,
      blending: additive,
    });
    this.coreFlare = new THREE.Sprite(this.coreFlareMat);
    this.coreFlare.scale.setScalar(CORE_RADIUS * 1.7);
    this.coreFlare.renderOrder = 0.6;
    this.coreGroup.add(this.coreFlare);

    this.limeFlareMat = new THREE.SpriteMaterial({
      map: this.flareTex,
      color: new THREE.Color('#B5F45C'),
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      depthTest: false,
      blending: additive,
    });
    this.limeFlare = new THREE.Sprite(this.limeFlareMat);
    this.limeFlare.position.set(CORE_RADIUS * 0.34, CORE_RADIUS * 0.32, -0.2);
    this.limeFlare.scale.setScalar(CORE_RADIUS * 1.15);
    this.limeFlare.renderOrder = 0.6;
    this.coreGroup.add(this.limeFlare);

    // 2. Clear transparent glass interior (normal blending, kept light so ribbons read clearly)
    this.darkInteriorMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uReveal: { value: 1 },
        uThemeMix: { value: themeMix },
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
        uniform float uReveal;
        uniform float uThemeMix;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
          // Clear tinted glass center, slightly denser toward the rim for optical depth
          vec3 darkCol = mix(vec3(0.11, 0.26, 0.34), vec3(0.05, 0.13, 0.19), ndotv);
          // Light mode keeps a smoked teal glass interior so the inner glow reads like dark mode
          vec3 lightCol = mix(vec3(0.12, 0.27, 0.35), vec3(0.06, 0.15, 0.22), ndotv);
          vec3 col = mix(darkCol, lightCol, uThemeMix);
          float alpha = mix(0.09 - ndotv * 0.04, 0.78 - ndotv * 0.04, uThemeMix) * uReveal;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.65));
        }
      `,
    });
    const darkInterior = new THREE.Mesh(
      new THREE.SphereGeometry(CORE_RADIUS * 0.985, 72, 72),
      this.darkInteriorMat
    );
    darkInterior.renderOrder = 1;
    this.spinGroup.add(darkInterior);

    // 2b. Inner transparent glass shell: faint cyan/lime Fresnel rim for layered optical depth
    this.innerGlassMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: additive,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 1 },
        uPulse: { value: 0 },
        uThemeMix: { value: themeMix },
        uDarkCyan: { value: DARK_CYAN.clone() },
        uDarkLime: { value: DARK_LIME.clone() },
        uLightCyan: { value: LIGHT_CYAN.clone() },
        uLightLime: { value: LIGHT_LIME.clone() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vLocal;
        void main() {
          vLocal = normalize(position);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uReveal;
        uniform float uPulse;
        uniform float uThemeMix;
        uniform vec3 uDarkCyan;
        uniform vec3 uDarkLime;
        uniform vec3 uLightCyan;
        uniform vec3 uLightLime;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vLocal;
        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewDir);
          float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float rim = pow(1.0 - ndotv, 3.4);
          float swirl = 0.5 + 0.5 * sin(vLocal.y * 3.2 + vLocal.x * 2.4 + uTime * 0.22);
          float limeMix = smoothstep(0.55, 0.96, swirl) * 0.45;
          vec3 cyan = mix(uDarkCyan, uLightCyan, uThemeMix);
          vec3 lime = mix(uDarkLime, uLightLime, uThemeMix);
          float causticA = pow(0.5 + 0.5 * sin(vLocal.y * 8.0 + vLocal.x * 6.0 + uTime * 0.35), 4.0);
          float causticB = pow(0.5 + 0.5 * sin(vLocal.y * -5.0 + vLocal.z * 7.0 - uTime * 0.28), 4.0);
          float caustic = (causticA + causticB) * rim;
          vec3 col = mix(cyan, lime, limeMix) * (rim * 0.78 + 0.05)
                   + mix(cyan, lime, limeMix) * caustic * 0.16;
          // Heartbeat gently brightens the inner glass glow
          col *= 0.86 + 0.32 * uPulse;
          float alpha = (rim * 0.42 + 0.05 + caustic * 0.1) * (0.86 + 0.3 * uPulse) * uReveal;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
        }
      `,
    });
    const innerGlass = new THREE.Mesh(
      new THREE.SphereGeometry(CORE_RADIUS * 0.88, 64, 64),
      this.innerGlassMat
    );
    innerGlass.renderOrder = 1;
    this.spinGroup.add(innerGlass);

    // 3. Outer physical clearcoat shell catching studio softbox PMREM reflections
    this.outerGlassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#071219'),
      metalness: 0.05,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.025,
      reflectivity: 0.95,
      ior: 1.5,
      specularIntensity: 1.0,
      envMapIntensity: this.isDark ? 1.4 : 1.25,
      transparent: true,
      opacity: this.isDark ? 0.12 : 0.1,
      depthWrite: false,
    });
    const outerGlass = new THREE.Mesh(
      new THREE.SphereGeometry(CORE_RADIUS, 88, 88),
      this.outerGlassMat
    );
    outerGlass.renderOrder = 4;
    this.spinGroup.add(outerGlass);

    // 4. Crisp double Fresnel rim: cyan outer edge with lime inner arc + studio speculars
    this.fresnelMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 1 },
        uPulse: { value: 0 },
        uThemeMix: { value: themeMix },
        uDarkCyan: { value: DARK_CYAN.clone() },
        uDarkLime: { value: DARK_LIME.clone() },
        uLightCyan: { value: LIGHT_CYAN.clone() },
        uLightLime: { value: LIGHT_LIME.clone() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vLocal;
        void main() {
          vLocal = normalize(position);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uReveal;
        uniform float uPulse;
        uniform float uThemeMix;
        uniform vec3 uDarkCyan;
        uniform vec3 uDarkLime;
        uniform vec3 uLightCyan;
        uniform vec3 uLightLime;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vLocal;
        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewDir);
          float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);

          // Luminous glass edge: pale cyan-white with a subtle lime accent
          float rimTight = pow(1.0 - ndotv, 4.0);
          float rimMid = pow(1.0 - ndotv, 2.4) * 0.26;

          float limeArc = smoothstep(0.02, 0.78, vLocal.x * 0.66 + vLocal.y * 0.74 + 0.05 * sin(uTime * 0.35 + vLocal.z * 2.5));
          vec3 cyan = mix(uDarkCyan, uLightCyan, uThemeMix);
          vec3 lime = mix(uDarkLime, uLightLime, uThemeMix);
          vec3 rimCol = mix(cyan, lime, limeArc * 0.42);
          rimCol = mix(rimCol, vec3(0.86, 0.97, 1.0), 0.34);

          // Inner lime rim band just inside the outer edge
          float rimLime = pow(1.0 - ndotv, 3.2) * smoothstep(0.08, 0.82, vLocal.y * 0.72 + vLocal.x * 0.44);

          // Crisp subtle studio glass specular reflections
          vec3 L1 = normalize(vec3(-0.54, 0.72, 0.56));
          vec3 H1 = normalize(L1 + V);
          float specPin = pow(max(0.0, dot(N, H1)), 120.0);
          float specArc = pow(max(0.0, dot(N, H1)), 22.0) * 0.16;

          vec3 L2 = normalize(vec3(0.72, 0.36, 0.42));
          vec3 H2 = normalize(L2 + V);
          float specRight = pow(max(0.0, dot(N, H2)), 64.0);

          vec3 col = rimCol * (rimTight * 1.0 + rimMid)
                   + lime * rimLime * 0.24
                   + cyan * rimTight * 0.16
                   + vec3(0.86, 0.96, 1.0) * (specPin * 0.8 + specArc * mix(0.62, 0.55, uThemeMix))
                   + lime * (specRight * 0.34);
          col *= 0.88 + 0.24 * uPulse;

          float alpha = (rimTight * 0.68 + rimMid * 0.6 + rimLime * 0.2 + specPin * 0.58 + specArc * 0.35 + specRight * 0.28)
                      * (0.88 + 0.22 * uPulse) * uReveal;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
        }
      `,
    });
    const fresnelMesh = new THREE.Mesh(
      new THREE.SphereGeometry(CORE_RADIUS * 1.01, 88, 88),
      this.fresnelMat
    );
    fresnelMesh.renderOrder = 5;
    this.spinGroup.add(fresnelMesh);

    // 5. Two crossing tilted rings (lime + cyan), hugging the glass shell. Each ring
    //    tumbles about its own axis in a different direction (driven from CosmicEngine).
    const ringDefs: {
      color: 'lime' | 'cyan';
      r: number;
      tube: number;
      tilt: [number, number, number];
      phase: number;
      opacity: number;
    }[] = [
      { color: 'lime', r: CORE_RADIUS * 0.96, tube: 0.012, tilt: [1.02, 0.0, 0.38], phase: 0.0, opacity: 0.72 },
      { color: 'cyan', r: CORE_RADIUS * 0.995, tube: 0.011, tilt: [-0.72, 0.05, -0.56], phase: 1.9, opacity: 0.68 },
    ];
    ringDefs.forEach((cfg) => {
      const darkCol = cfg.color === 'lime' ? DARK_LIME : DARK_CYAN;
      const lightCol = cfg.color === 'lime' ? LIGHT_LIME : LIGHT_CYAN;
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: additive,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: cfg.opacity },
          uPhase: { value: cfg.phase },
          uReveal: { value: 1 },
          uPulse: { value: 0 },
          uThemeMix: { value: themeMix },
          uDarkCol: { value: darkCol.clone() },
          uLightCol: { value: lightCol.clone() },
        },
        vertexShader: /* glsl */ `
          varying float vU;
          void main() {
            vU = uv.x;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uOpacity;
          uniform float uPhase;
          uniform float uReveal;
          uniform float uPulse;
          uniform float uThemeMix;
          uniform vec3 uDarkCol;
          uniform vec3 uLightCol;
          varying float vU;
          void main() {
            vec3 col = mix(uDarkCol, uLightCol, uThemeMix);
            float a = vU * 6.2831853;
            // Bright energy pulses travelling around the ring
            float pulse = pow(0.5 + 0.5 * sin(a * 2.0 - uTime * 0.9 + uPhase), 3.0);
            float fade = 0.42 + 0.58 * (0.5 + 0.5 * sin(a + uPhase * 1.7 + uTime * 0.22));
            col = mix(col, vec3(0.9, 0.98, 1.0), pulse * 0.35);
            float alpha = uOpacity * (0.5 + 0.5 * pulse) * fade * (0.85 + 0.3 * uPulse) * uReveal;
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
          }
        `,
      });
      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.set(cfg.tilt[0], cfg.tilt[1], cfg.tilt[2]);
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(cfg.r, cfg.tube, 8, 160), mat);
      mesh.renderOrder = 1.5;
      tiltGroup.add(mesh);
      this.engravingGroup.add(tiltGroup);
      this.ringMeshes.push(mesh);
      this.engravingMats.push(mat);
    });

    // 6. Two soft light glints that ride on the glass surface inside spinGroup, so the
    //    48 s turn of the sphere reads as a slow rotating reflection.
    const glintDefs: { pos: [number, number, number]; scale: number; color: string; opacity: number }[] = [
      { pos: [0.72, 0.52, 0.62], scale: 0.58, color: '#D4F7FF', opacity: 0.42 },
      { pos: [-0.62, -0.38, 0.7], scale: 0.42, color: '#C7F78A', opacity: 0.28 },
    ];
    glintDefs.forEach((cfg) => {
      const dir = new THREE.Vector3(cfg.pos[0], cfg.pos[1], cfg.pos[2]).normalize();
      const mat = new THREE.SpriteMaterial({
        map: this.flareTex,
        color: new THREE.Color(cfg.color),
        transparent: true,
        opacity: cfg.opacity,
        depthWrite: false,
        blending: additive,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(dir).multiplyScalar(CORE_RADIUS * 0.9);
      sprite.scale.setScalar(CORE_RADIUS * cfg.scale);
      sprite.renderOrder = 5.5;
      this.spinGroup.add(sprite);
      this.glintMats.push(mat);
    });
  }

  private buildInternalWaveforms(themeMix: number, lowDetail: boolean): void {
    // Ribbons and sparks are always additive: they sit inside the dark glass interior.
    const waveBlending = THREE.AdditiveBlending;
    const { objects, sparkPositions, sparkSeeds } = buildEnergyRibbons(CORE_RADIUS, themeMix, lowDetail);

    objects.forEach((entry) => {
      const targetGroup = entry.counter ? this.counterWaveGroup : this.waveGroup;
      targetGroup.add(entry.object);
      this.waveMats.push(entry.material);
    });

    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.Float32BufferAttribute(sparkPositions, 3));
    sparkGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(sparkSeeds, 1));
    this.sparkMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: waveBlending,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 1 },
        uPulse: { value: 0 },
        uThemeMix: { value: themeMix },
        uDarkCyan: { value: DARK_CYAN.clone() },
        uDarkLime: { value: DARK_LIME.clone() },
        uLightCyan: { value: LIGHT_CYAN.clone() },
        uLightLime: { value: LIGHT_LIME.clone() },
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        varying float vTwinkle;
        varying float vTone;
        void main() {
          vec3 p = position;
          p.y += sin(uTime * 1.05 + aSeed) * 0.03;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vTwinkle = 0.5 + 0.5 * sin(uTime * 1.7 + aSeed * 2.1);
          vTone = fract(aSeed * 0.37);
          gl_PointSize = (6.0 + vTwinkle * 10.0) * (9.0 / max(4.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uReveal;
        uniform float uPulse;
        uniform float uThemeMix;
        uniform vec3 uDarkCyan;
        uniform vec3 uDarkLime;
        uniform vec3 uLightCyan;
        uniform vec3 uLightLime;
        varying float vTwinkle;
        varying float vTone;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float glow = smoothstep(0.5, 0.0, d);
          vec3 cyan = mix(uDarkCyan, uLightCyan, uThemeMix);
          vec3 lime = mix(uDarkLime, uLightLime, uThemeMix);
          vec3 ice = mix(uLightCyan, vec3(0.92, 0.98, 1.0), 0.6);
          vec3 col = vTone > 0.8 ? ice : (vTone > 0.52 ? lime : cyan);
          gl_FragColor = vec4(col * 1.2, glow * glow * vTwinkle * 0.85 * (0.8 + 0.35 * uPulse) * uReveal);
        }
      `,
    });
    const sparks = new THREE.Points(sparkGeo, this.sparkMat);
    sparks.renderOrder = 3;
    this.waveGroup.add(sparks);
  }

  public setTheme(isDark: boolean): void {
    this.isDark = isDark;
    this.outerGlassMat.color.set('#071219');
    this.outerGlassMat.envMapIntensity = isDark ? 1.4 : 1.25;
    this.outerGlassMat.opacity = isDark ? 0.12 : 0.1;
    this.outerGlassMat.needsUpdate = true;

    // Inner glows stay additive in both themes (they sit inside the dark glass orb)
    this.coreFlareMat.blending = THREE.AdditiveBlending;
    this.coreFlareMat.color.set('#BDF3FF');
    this.coreFlareMat.needsUpdate = true;
    this.limeFlareMat.blending = THREE.AdditiveBlending;
    this.limeFlareMat.color.set('#B5F45C');
    this.limeFlareMat.needsUpdate = true;

    // Back glow and outer rim sit against the page background: normal blend on light pages
    this.backGlowMat.blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.backGlowMat.needsUpdate = true;
    this.fresnelMat.blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.fresnelMat.needsUpdate = true;

    [this.innerGlassMat, this.sparkMat, ...this.waveMats, ...this.engravingMats].forEach((m) => {
      m.blending = THREE.AdditiveBlending;
      m.needsUpdate = true;
    });
    this.networkNodes.setTheme(isDark);
  }

  public update(
    t: number,
    themeMix: number,
    reveal: number,
    cameraQuat: THREE.Quaternion,
    rotations: { sphereRotY: number; waveRotZ: number; counterRotY: number; ringA: number; ringB: number }
  ): void {
    // Heartbeat: a soft "lub-dub" about every 2 seconds
    const beatPhase = t * ((Math.PI * 2) / 2.0);
    const lub = Math.pow(Math.max(0, Math.sin(beatPhase)), 8);
    const dub = Math.pow(Math.max(0, Math.sin(beatPhase - 0.62)), 8);
    const heartbeat = Math.min(1.2, lub + 0.55 * dub);

    // Glass sphere, rings and glints turn slowly on the sphere's own axis (~48 s per turn)
    this.spinGroup.rotation.y = rotations.sphereRotY;
    this.spinGroup.scale.setScalar(1 + 0.014 * heartbeat);

    // Wide horizontal energy bands keep a gentle sway; the two crossing rings turn in other directions
    this.waveGroup.rotation.z = rotations.waveRotZ;
    this.counterWaveGroup.rotation.y = rotations.counterRotY;
    this.counterWaveGroup.rotation.x = Math.sin(t * 0.26) * 0.1;
    if (this.glintMats[0]) this.glintMats[0].opacity = 0.42 * reveal * (0.88 + 0.22 * heartbeat);
    if (this.glintMats[1]) this.glintMats[1].opacity = 0.28 * reveal * (0.88 + 0.22 * heartbeat);
    if (this.ringMeshes[0]) this.ringMeshes[0].rotation.y = rotations.ringA;
    if (this.ringMeshes[1]) this.ringMeshes[1].rotation.x = rotations.ringB;
    this.coreGroup.position.y = Math.sin(t * 0.58) * 0.05;

    this.coreFlareMat.opacity = (0.24 + 0.1 * heartbeat) * reveal;
    this.coreFlare.scale.setScalar(CORE_RADIUS * (1.62 + 0.12 * heartbeat));
    this.limeFlareMat.opacity = (0.12 + 0.07 * (0.5 + 0.5 * Math.sin(t * 0.7 + 1.3)) + 0.05 * heartbeat) * reveal;

    this.backGlowMesh.quaternion.copy(cameraQuat);
    this.backGlowMat.uniforms.uReveal.value = reveal;
    this.backGlowMat.uniforms.uThemeMix.value = themeMix;

    this.darkInteriorMat.uniforms.uReveal.value = reveal;
    this.darkInteriorMat.uniforms.uThemeMix.value = themeMix;

    this.innerGlassMat.uniforms.uTime.value = t;
    this.innerGlassMat.uniforms.uReveal.value = reveal;
    this.innerGlassMat.uniforms.uThemeMix.value = themeMix;
    this.innerGlassMat.uniforms.uPulse.value = heartbeat;

    this.fresnelMat.uniforms.uTime.value = t;
    this.fresnelMat.uniforms.uReveal.value = reveal;
    this.fresnelMat.uniforms.uThemeMix.value = themeMix;
    this.fresnelMat.uniforms.uPulse.value = heartbeat;

    this.sparkMat.uniforms.uTime.value = t;
    this.sparkMat.uniforms.uReveal.value = reveal;
    this.sparkMat.uniforms.uThemeMix.value = themeMix;
    this.sparkMat.uniforms.uPulse.value = heartbeat;

    for (let i = 0; i < this.waveMats.length; i++) {
      this.waveMats[i].uniforms.uTime.value = t;
      this.waveMats[i].uniforms.uReveal.value = reveal;
      this.waveMats[i].uniforms.uThemeMix.value = themeMix;
      this.waveMats[i].uniforms.uPulse.value = heartbeat;
    }

    for (let i = 0; i < this.engravingMats.length; i++) {
      this.engravingMats[i].uniforms.uTime.value = t;
      this.engravingMats[i].uniforms.uReveal.value = reveal;
      this.engravingMats[i].uniforms.uThemeMix.value = themeMix;
      this.engravingMats[i].uniforms.uPulse.value = heartbeat;
    }

    this.networkNodes.update(t, themeMix, reveal, cameraQuat);
  }

  public dispose(): void {
    this.flareTex.dispose();
    this.networkNodes.dispose();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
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
