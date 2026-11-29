import * as THREE from 'three';
import { ObstacleKind, PowerUpKind, RoadblockKind, TurnAvailability, WeatherId } from './types';
import { LANE_X } from './progression';

export const SEGMENT_LENGTH = 18;
export const ROAD_WIDTH = 7.8;

export interface BazaarTexturePack {
  roadMap: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  facades: THREE.CanvasTexture[];
  titleFacades: THREE.CanvasTexture[];
  pcSolution: {
    epsonBoard: THREE.CanvasTexture;
    asusBoard: THREE.CanvasTexture;
    mainBoard: THREE.CanvasTexture;
    printerBox: THREE.CanvasTexture;
  };
  fragileBoxMap: THREE.CanvasTexture;
  repairBannerMap: THREE.CanvasTexture;
  teaShopSign: THREE.CanvasTexture;
  khataBookMap: THREE.CanvasTexture;
  coinMap: THREE.CanvasTexture;
  rupee1Map: THREE.CanvasTexture;
  rupee2Map: THREE.CanvasTexture;
  rupee5Map: THREE.CanvasTexture;
  rupee10Map: THREE.CanvasTexture;
  techCoinMap: THREE.CanvasTexture;
  turnLeftSign: THREE.CanvasTexture;
  turnRightSign: THREE.CanvasTexture;
  turnBothSign: THREE.CanvasTexture;
}

// Shared reusable low-overhead geometries & materials for smooth mobile performance
const sharedGeos = {
  roadPlane: new THREE.PlaneGeometry(ROAD_WIDTH, SEGMENT_LENGTH),
  sidewalkBox: new THREE.BoxGeometry(3.6, 0.22, SEGMENT_LENGTH),
  curbBlock: new THREE.BoxGeometry(0.2, 0.24, SEGMENT_LENGTH / 6 - 0.04),
  windowLintel: new THREE.BoxGeometry(0.32, 0.14, 1.66),
  windowSill: new THREE.BoxGeometry(0.36, 0.14, 1.62),
  acUnit: new THREE.BoxGeometry(0.42, 0.56, 0.86),
  acFan: new THREE.CylinderGeometry(0.18, 0.18, 0.06, 12),
  elecBox: new THREE.BoxGeometry(0.28, 0.72, 0.52),
  printerBox: new THREE.BoxGeometry(0.84, 0.5, 0.64),
  lampPole: new THREE.CylinderGeometry(0.08, 0.11, 5.6, 8),
  lampArm: new THREE.BoxGeometry(1.3, 0.08, 0.08),
  lampBulb: new THREE.SphereGeometry(0.2, 10, 10),
  waterTank: new THREE.CylinderGeometry(0.65, 0.65, 1.25, 12),
  buntingFlag: new THREE.ConeGeometry(0.24, 0.46, 3),
  shadowPlane: new THREE.PlaneGeometry(1, 1),
};
sharedGeos.acFan.rotateZ(Math.PI / 2);

const sharedMats = {
  curbYellow: new THREE.MeshStandardMaterial({ color: 0xf4be21, roughness: 0.62 }),
  curbCharcoal: new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.82 }),
  windowFrame: new THREE.MeshStandardMaterial({ color: 0x2a1f18, roughness: 0.72 }),
  windowSill: new THREE.MeshStandardMaterial({ color: 0xdcc4a2, roughness: 0.78 }),
  acBody: new THREE.MeshStandardMaterial({ color: 0xded9cf, roughness: 0.55, metalness: 0.18 }),
  acGrille: new THREE.MeshStandardMaterial({ color: 0x292d34, roughness: 0.7, metalness: 0.35 }),
  elecBox: new THREE.MeshStandardMaterial({ color: 0x56606b, roughness: 0.52, metalness: 0.42 }),
  lampMetal: new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.62, roughness: 0.4 }),
  lampBulb: new THREE.MeshBasicMaterial({ color: 0xffe49e }),
  tankBlue: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 }),
  tankDark: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.58 }),
  awningPalette: [
    new THREE.MeshStandardMaterial({ color: 0xc25432, roughness: 0.72 }), // Terracotta
    new THREE.MeshStandardMaterial({ color: 0x1a7274, roughness: 0.72 }), // Teal
    new THREE.MeshStandardMaterial({ color: 0xc98c2b, roughness: 0.72 }), // Ochre
    new THREE.MeshStandardMaterial({ color: 0x9c4134, roughness: 0.72 }), // Warm brick
  ],
  buntingPalette: [
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.58 }),
    new THREE.MeshStandardMaterial({ color: 0xd94826, roughness: 0.58 }),
    new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.58 }),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.58 }),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.58 }),
  ],
};

/**
 * Rich procedural Golden-Hour / Vibrant Afternoon Sky Gradient Dome
 * replaces flat grey/pale backgrounds with warm atmospheric depth.
 */
export function createGoldenSkyDome(): THREE.Mesh {
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x3a76b8) },
      uMidColor: { value: new THREE.Color(0xc88e66) },
      uHorizonColor: { value: new THREE.Color(0xf6bd78) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.32, -0.82).normalize() },
      uSunColor: { value: new THREE.Color(0xfff1c4) },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vWorldDir;
      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.22, 0.78, h));

        // Soft glowing golden afternoon sun halo
        float sunAmt = max(dot(dir, uSunDir), 0.0);
        col += uSunColor * pow(sunAmt, 10.0) * 0.34;
        col += vec3(1.0, 0.98, 0.88) * pow(sunAmt, 140.0) * 0.65;

        // Warm hazy glow near horizon
        float horizonGlow = pow(1.0 - h, 4.0) * 0.16;
        col += uHorizonColor * horizonGlow;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(148, 24, 16), skyMat);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  return dome;
}

/** Updates the procedural sky dome colors & sun angle cleanly for Easy / Medium / Hard sceneries */
export function updateSkyDomeTheme(
  dome: THREE.Mesh,
  topHex: number,
  horizonHex: number,
  midHex?: number,
  sunDir?: [number, number, number]
): void {
  const mat = dome.material as THREE.ShaderMaterial;
  if (!mat.uniforms) return;
  const top = new THREE.Color(topHex);
  const horizon = new THREE.Color(horizonHex);
  const mid = midHex !== undefined ? new THREE.Color(midHex) : top.clone().lerp(horizon, 0.56);
  mat.uniforms.uTopColor.value.copy(top);
  mat.uniforms.uMidColor.value.copy(mid);
  mat.uniforms.uHorizonColor.value.copy(horizon);
  if (sunDir) {
    mat.uniforms.uSunDir.value.set(sunDir[0], sunDir[1], sunDir[2]).normalize();
  }
}

/**
 * Shared dark asphalt road material enhanced with a lightweight world-space shader grain
 * & subtle warm golden specular glint while preserving full Three.js soft shadows & fog.
 */
export function createAsphaltShaderMaterial(
  roadMap: THREE.CanvasTexture,
  roadBump: THREE.CanvasTexture
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: roadMap,
    bumpMap: roadBump,
    bumpScale: 0.045,
    roughness: 0.86,
    metalness: 0.06,
  });

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vAsphaltWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vAsphaltWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vAsphaltWorldPos;
        float asphaltHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // Subtle world-space stone aggregate micro-grain & warm tarmac patina
        float microGrain = asphaltHash(floor(vAsphaltWorldPos.xz * 18.0));
        float macroWear = sin(vAsphaltWorldPos.z * 0.24) * 0.5 + 0.5;
        diffuseColor.rgb *= (0.94 + microGrain * 0.11 - macroWear * 0.03);`
      );
  };
  mat.customProgramCacheKey = () => 'pc-solution-asphalt-v1';
  return mat;
}

/** Smoothly adjusts dark asphalt tarmac between dry grain and rain-slicked Monsoon wet sheen */
export function setAsphaltWetness(mat: THREE.MeshStandardMaterial, wetness: number): void {
  const w = THREE.MathUtils.clamp(wetness, 0, 1);
  mat.roughness = THREE.MathUtils.lerp(0.86, 0.28, w);
  mat.metalness = THREE.MathUtils.lerp(0.06, 0.34, w);
  mat.color.setRGB(
    THREE.MathUtils.lerp(1.0, 0.72, w),
    THREE.MathUtils.lerp(1.0, 0.76, w),
    THREE.MathUtils.lerp(1.0, 0.84, w)
  );
}

export interface WeatherEffectsRig {
  root: THREE.Group;
  rainLines: THREE.LineSegments;
  rainPositions: Float32Array;
  dustPoints: THREE.Points;
  dustPositions: Float32Array;
  winterPoints: THREE.Points;
  winterPositions: Float32Array;
}

/**
 * Lightweight GPU-friendly 3D Indian weather particle rig:
 * - Monsoon: angled falling raindrop streaks
 * - Summer Loo: blowing warm orange-ochre dust motes across the lanes
 * - Winter Fog: drifting crisp cold-air/snow-flurry particles
 */
export function createWeatherEffectsRig(): WeatherEffectsRig {
  const root = new THREE.Group();

  // 1. Monsoon angled raindrop streaks (260 lines = 520 vertices)
  const rainCount = 260;
  const rainPositions = new Float32Array(rainCount * 6);
  for (let i = 0; i < rainCount; i++) {
    const x = (Math.random() - 0.5) * 22;
    const y = Math.random() * 14;
    const z = 8 - Math.random() * 44;
    const idx = i * 6;
    rainPositions[idx] = x;
    rainPositions[idx + 1] = y;
    rainPositions[idx + 2] = z;
    rainPositions[idx + 3] = x - 0.16;
    rainPositions[idx + 4] = y - 0.95;
    rainPositions[idx + 5] = z + 0.18;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xcbe4ff,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.visible = false;
  rainLines.frustumCulled = false;
  root.add(rainLines);

  // 2. Summer Loo blowing hot dust particles (180 points)
  const dustCount = 180;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 20;
    dustPositions[i * 3 + 1] = 0.3 + Math.random() * 6.5;
    dustPositions[i * 3 + 2] = 8 - Math.random() * 40;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xf4b06a,
    size: 0.22,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.visible = false;
  dustPoints.frustumCulled = false;
  root.add(dustPoints);

  // 3. Winter Fog crisp cold-air mist & snow-flurry particles (200 points)
  const winterCount = 200;
  const winterPositions = new Float32Array(winterCount * 3);
  for (let i = 0; i < winterCount; i++) {
    winterPositions[i * 3] = (Math.random() - 0.5) * 22;
    winterPositions[i * 3 + 1] = 0.4 + Math.random() * 11;
    winterPositions[i * 3 + 2] = 8 - Math.random() * 42;
  }
  const winterGeo = new THREE.BufferGeometry();
  winterGeo.setAttribute('position', new THREE.BufferAttribute(winterPositions, 3));
  const winterMat = new THREE.PointsMaterial({
    color: 0xe6f4ff,
    size: 0.19,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const winterPoints = new THREE.Points(winterGeo, winterMat);
  winterPoints.visible = false;
  winterPoints.frustumCulled = false;
  root.add(winterPoints);

  return {
    root,
    rainLines,
    rainPositions,
    dustPoints,
    dustPositions,
    winterPoints,
    winterPositions,
  };
}

export function updateWeatherEffectsRig(
  rig: WeatherEffectsRig,
  weather: WeatherId,
  dt: number,
  runSpeed: number,
  t: number
): void {
  rig.rainLines.visible = weather === 'monsoon';
  rig.dustPoints.visible = weather === 'summer_loo';
  rig.winterPoints.visible = weather === 'winter_fog';

  if (weather === 'monsoon') {
    const pos = rig.rainPositions;
    const count = pos.length / 6;
    const fallY = 25 * dt;
    const driftX = -4.2 * dt;
    const advZ = runSpeed * 0.45 * dt;
    for (let i = 0; i < count; i++) {
      const idx = i * 6;
      let x = pos[idx] + driftX;
      let y = pos[idx + 1] - fallY;
      let z = pos[idx + 2] + advZ;
      if (y < 0.1 || z > 10 || x < -12) {
        x = (Math.random() - 0.4) * 24;
        y = 11 + Math.random() * 4;
        z = 6 - Math.random() * 44;
      }
      pos[idx] = x;
      pos[idx + 1] = y;
      pos[idx + 2] = z;
      pos[idx + 3] = x - 0.18;
      pos[idx + 4] = y - 1.05;
      pos[idx + 5] = z + 0.16;
    }
    rig.rainLines.geometry.attributes.position.needsUpdate = true;
  } else if (weather === 'summer_loo') {
    const pos = rig.dustPositions;
    const count = pos.length / 3;
    const gustX = (9.5 + Math.sin(t * 2.1) * 3.5) * dt;
    const advZ = runSpeed * 0.55 * dt;
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      let x = pos[idx] + gustX;
      let y = pos[idx + 1] + Math.sin(t * 3 + i) * 0.65 * dt;
      let z = pos[idx + 2] + advZ;
      if (x > 11 || z > 10 || y < 0.2 || y > 7.5) {
        x = -11 + Math.random() * 4;
        y = 0.4 + Math.random() * 5.8;
        z = 6 - Math.random() * 40;
      }
      pos[idx] = x;
      pos[idx + 1] = y;
      pos[idx + 2] = z;
    }
    rig.dustPoints.geometry.attributes.position.needsUpdate = true;
  } else if (weather === 'winter_fog') {
    const pos = rig.winterPositions;
    const count = pos.length / 3;
    const fallY = 2.4 * dt;
    const advZ = runSpeed * 0.35 * dt;
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      let x = pos[idx] + Math.sin(t * 1.8 + i * 0.7) * 1.1 * dt;
      let y = pos[idx + 1] - fallY;
      let z = pos[idx + 2] + advZ;
      if (y < 0.2 || z > 10) {
        x = (Math.random() - 0.5) * 22;
        y = 8.5 + Math.random() * 3.5;
        z = 6 - Math.random() * 42;
      }
      pos[idx] = x;
      pos[idx + 1] = y;
      pos[idx + 2] = z;
    }
    rig.winterPoints.geometry.attributes.position.needsUpdate = true;
  }
}

/** Ground-contact radial shadow disc added beneath obstacles and props */
function createContactShadowDisc(
  shadowMap: THREE.CanvasTexture,
  width: number,
  depth: number,
  opacity = 0.62
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(sharedGeos.shadowPlane, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(width, depth, 1);
  mesh.position.y = 0.022;
  return mesh;
}

/**
 * Authentic 3D "PC SOLUTION — COMPUTER SALES & SERVICE" storefront with golden-hour shadows,
 * textured dark asphalt foreground apron, crisp yellow curbs, and cohesive flanking shop props
 * (AC units, electrical boxes, stacked Canon printer boxes — ZERO red 'LAPT' signage).
 */
export function createPCSolutionLandmark(
  textures: BazaarTexturePack,
  roadMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group;
  workDesk: THREE.Group;
} {
  const group = new THREE.Group();

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 0.36, 4.6),
    new THREE.MeshStandardMaterial({ color: 0xb79f82, roughness: 0.82 })
  );
  plinth.position.set(0, 0.18, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(11.2, 8.8, 4.2),
    new THREE.MeshStandardMaterial({ color: 0x262932, roughness: 0.82 })
  );
  shell.position.set(0, 4.65, -0.3);
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);

  // Warm golden-lit interior depth visible through the shop glass (rich amber-bronze contrast!)
  const interior = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 3.6),
    new THREE.MeshStandardMaterial({
      color: 0x4a311e,
      emissive: 0xc27728,
      emissiveIntensity: 0.36,
      roughness: 0.65,
    })
  );
  interior.position.set(-0.3, 2.15, 1.82);
  group.add(interior);

  // Subtle dark shop shelving depth inside the glass window
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.8 });
  for (const sy of [1.25, 2.05, 2.85]) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.08, 0.12), shelfMat);
    shelf.position.set(-0.3, sy, 1.84);
    group.add(shelf);
  }

  // Foreground dark textured asphalt apron matching the gameplay road shader seamlessly!
  const apronMat = roadMat.clone();
  const entranceApron = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 24), apronMat);
  entranceApron.rotation.x = -Math.PI / 2;
  entranceApron.position.set(0, 0.002, 11.4);
  entranceApron.receiveShadow = true;
  group.add(entranceApron);

  // Flanking sandstone sidewalks & yellow curbs extending cleanly forward into the Title camera view
  const sideMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkMap,
    roughness: 0.85,
  });
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.24, 26), sideMat);
    sw.position.set(side * (ROAD_WIDTH / 2 + 3.25), 0.12, 11.0);
    sw.receiveShadow = true;
    group.add(sw);

    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.27, 26), sharedMats.curbYellow);
    curb.position.set(side * (ROAD_WIDTH / 2 + 0.12), 0.135, 11.0);
    curb.castShadow = true;
    curb.receiveShadow = true;
    group.add(curb);
  }

  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 3.6),
    new THREE.MeshStandardMaterial({
      color: 0x628eab,
      roughness: 0.16,
      metalness: 0.42,
      transparent: true,
      opacity: 0.28,
    })
  );
  glass.position.set(-0.3, 2.15, 1.88);
  group.add(glass);

  const redPillarMat = new THREE.MeshStandardMaterial({ color: 0xb82e2e, roughness: 0.52 });
  for (const x of [-3.35, 2.75]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 3.85, 0.45), redPillarMat);
    pillar.position.set(x, 2.25, 1.85);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);
  }

  const doorBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 3.6, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.72, roughness: 0.3 })
  );
  doorBar.position.set(-0.3, 2.15, 1.92);
  group.add(doorBar);

  // Razor-sharp PC SOLUTION main green sign + ASUS + EPSON boards with rich, un-washed-out contrast
  const mainBoard = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 2.05, 0.34),
    new THREE.MeshStandardMaterial({
      map: textures.pcSolution.mainBoard,
      roughness: 0.48,
      metalness: 0.04,
      emissive: 0xfff5e0,
      emissiveMap: textures.pcSolution.mainBoard,
      emissiveIntensity: 0.05,
    })
  );
  mainBoard.position.set(0, 4.95, 1.98);
  mainBoard.castShadow = true;
  mainBoard.receiveShadow = true;
  group.add(mainBoard);

  const asusBoard = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 1.75, 0.3),
    new THREE.MeshStandardMaterial({
      map: textures.pcSolution.asusBoard,
      roughness: 0.5,
      emissive: 0xfff5e0,
      emissiveMap: textures.pcSolution.asusBoard,
      emissiveIntensity: 0.04,
    })
  );
  asusBoard.position.set(0, 6.82, 1.96);
  asusBoard.castShadow = true;
  asusBoard.receiveShadow = true;
  group.add(asusBoard);

  const epsonBoard = new THREE.Mesh(
    new THREE.BoxGeometry(9.8, 1.65, 0.28),
    new THREE.MeshStandardMaterial({
      map: textures.pcSolution.epsonBoard,
      roughness: 0.48,
      emissive: 0xfff5e0,
      emissiveMap: textures.pcSolution.epsonBoard,
      emissiveIntensity: 0.04,
    })
  );
  epsonBoard.position.set(0, 8.5, 1.92);
  epsonBoard.castShadow = true;
  epsonBoard.receiveShadow = true;
  group.add(epsonBoard);

  // Stacked Canon printer boxes on both sides of the PC Solution entrance
  const boxMat = new THREE.MeshStandardMaterial({
    map: textures.pcSolution.printerBox,
    roughness: 0.48,
  });
  for (let i = 0; i < 5; i++) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 0.72), boxMat);
    box.position.set(3.55, 0.64 + i * 0.56, 2.25 + (i % 2) * 0.04);
    box.rotation.y = -0.1 + (i % 2) * 0.05;
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);
  }
  for (let i = 0; i < 3; i++) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.55, 0.7), boxMat);
    box.position.set(-4.2, 0.63 + i * 0.55, 2.2);
    box.rotation.y = 0.12;
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);
  }

  // Cohesive golden-lit flanking bazaar architectural wings (replaces any clipped red left-side signage!)
  const leftFacadeTex = textures.titleFacades[0] ?? textures.facades[0];
  const rightFacadeTex = textures.titleFacades[1] ?? textures.facades[1];

  const leftWing = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 9.4, 4.8),
    new THREE.MeshStandardMaterial({ map: leftFacadeTex, roughness: 0.82 })
  );
  leftWing.position.set(-9.05, 4.7, -0.35);
  leftWing.castShadow = true;
  leftWing.receiveShadow = true;
  group.add(leftWing);

  const rightWing = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 9.8, 4.8),
    new THREE.MeshStandardMaterial({ map: rightFacadeTex, roughness: 0.82 })
  );
  rightWing.position.set(9.05, 4.9, -0.35);
  rightWing.castShadow = true;
  rightWing.receiveShadow = true;
  group.add(rightWing);

  // Detailed golden-lit storefront props on the flanking wings: AC condensers, electrical box, awnings
  const leftAwning = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.18, 1.45),
    sharedMats.awningPalette[1]
  );
  leftAwning.position.set(-8.8, 3.65, 2.45);
  leftAwning.rotation.x = 0.24;
  leftAwning.castShadow = true;
  group.add(leftAwning);

  const rightAwning = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.18, 1.45),
    sharedMats.awningPalette[2]
  );
  rightAwning.position.set(8.8, 3.65, 2.45);
  rightAwning.rotation.x = 0.24;
  rightAwning.castShadow = true;
  group.add(rightAwning);

  for (const [ax, ay, az] of [
    [-6.35, 2.85, 2.12],
    [6.35, 2.95, 2.12],
  ]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.58, 0.44), sharedMats.acBody);
    ac.position.set(ax, ay, az);
    ac.castShadow = true;
    ac.receiveShadow = true;
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 14), sharedMats.acGrille);
    fan.rotation.x = Math.PI / 2;
    fan.position.set(ax - 0.12, ay, az + 0.22);
    group.add(ac, fan);
  }

  const elecBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.28), sharedMats.elecBox);
  elecBox.position.set(-5.85, 1.55, 2.08);
  elecBox.castShadow = true;
  group.add(elecBox);

  // Forced-to-Work Repair Desk (toggled visible if needed)
  const workDesk = new THREE.Group();
  workDesk.visible = false;
  workDesk.position.set(0, 0, 3.35);

  const deskTop = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.12, 1.05),
    new THREE.MeshStandardMaterial({ color: 0x7c4a28, roughness: 0.62 })
  );
  deskTop.position.set(0, 0.88, 0);
  workDesk.add(deskTop);

  const legMat = new THREE.MeshStandardMaterial({ color: 0x2d323b, metalness: 0.4, roughness: 0.5 });
  for (const [lx, lz] of [
    [-1.08, -0.44],
    [1.08, -0.44],
    [-1.08, 0.44],
    [1.08, 0.44],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.88, 0.1), legMat);
    leg.position.set(lx, 0.44, lz);
    workDesk.add(leg);
  }

  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.85,
  });
  for (const x of [-0.52, 0.46]) {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.05, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.35 })
    );
    base.position.set(x, 0.96, 0.06);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 0.04), screenMat);
    screen.position.set(x, 1.15, -0.14);
    screen.rotation.x = -0.15;
    workDesk.add(base, screen);
  }

  for (let i = 0; i < 3; i++) {
    const pbox = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.58), boxMat);
    pbox.position.set(-1.55, 0.23 + i * 0.45, 0.1);
    pbox.rotation.y = 0.2 - i * 0.08;
    workDesk.add(pbox);
  }

  group.add(workDesk);

  return { group, workDesk };
}

/**
 * Authentic Indian Roadside Tea Tapri ("SHARMA CHAI TAPRI — ₹10 CHAI"):
 * Ribbed corrugated tin awning, warm hanging yellow tungsten bulb + point light,
 * steaming aluminum tea boiler over glowing burner, glass biscuit jars, colorful hanging snack packets,
 * lined-up clay kulhads & cutting tea glasses, red Udhaar Khata book, Tea Uncle, and roadside wooden bench.
 */
export function createTeaShopLandmark(
  textures: BazaarTexturePack,
  roadMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group;
  kettleSteam: THREE.Mesh[];
  vendorHead: THREE.Mesh;
} {
  const teaShopSign = textures.teaShopSign;
  const khataBookMap = textures.khataBookMap;
  const group = new THREE.Group();

  // Foreground dark asphalt road & flanking sidewalks extending cleanly toward the approaching runner
  const apronMat = roadMat.clone();
  const entranceApron = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 24), apronMat);
  entranceApron.rotation.x = -Math.PI / 2;
  entranceApron.position.set(0, 0.002, 11.4);
  entranceApron.receiveShadow = true;
  group.add(entranceApron);

  const sideMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkMap,
    roughness: 0.85,
  });
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.22, 26), sideMat);
    sw.position.set(side * (ROAD_WIDTH / 2 + 3.25), 0.11, 11.0);
    sw.receiveShadow = true;
    group.add(sw);

    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 26), sharedMats.curbYellow);
    curb.position.set(side * (ROAD_WIDTH / 2 + 0.1), 0.12, 11.0);
    curb.castShadow = true;
    curb.receiveShadow = true;
    group.add(curb);
  }

  // Raised bazaar market terrace slab spanning across the storefront block (not isolated in asphalt!)
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(ROAD_WIDTH + 13.0, 0.26, 6.2),
    sideMat
  );
  base.position.set(0, 0.13, -0.3);
  base.receiveShadow = true;
  group.add(base);

  // Upper 2-story Indian market building rising naturally behind & above Sharma Chai Tapri
  const rearBlockFacade = textures.facades[2] ?? textures.facades[0];
  const upperBuilding = new THREE.Mesh(
    new THREE.BoxGeometry(10.6, 9.4, 4.6),
    new THREE.MeshStandardMaterial({ map: rearBlockFacade, roughness: 0.84 })
  );
  upperBuilding.position.set(0, 4.7, -3.7);
  upperBuilding.castShadow = true;
  upperBuilding.receiveShadow = true;
  group.add(upperBuilding);

  const roofTank = new THREE.Mesh(sharedGeos.waterTank, sharedMats.tankBlue);
  roofTank.position.set(2.8, 10.0, -3.4);
  roofTank.castShadow = true;
  group.add(roofTank);

  // Bustling flanking Indian market buildings framing Sharma Chai Tapri on both sides
  const leftFacadeTex = textures.facades[0] ?? textures.titleFacades[0];
  const rightFacadeTex = textures.facades[1] ?? textures.titleFacades[1];

  const leftWing = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 9.6, 5.4),
    new THREE.MeshStandardMaterial({ map: leftFacadeTex, roughness: 0.82 })
  );
  leftWing.position.set(-8.65, 4.8, -0.6);
  leftWing.castShadow = true;
  leftWing.receiveShadow = true;
  group.add(leftWing);

  const rightWing = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 9.2, 5.4),
    new THREE.MeshStandardMaterial({ map: rightFacadeTex, roughness: 0.82 })
  );
  rightWing.position.set(8.65, 4.6, -0.6);
  rightWing.castShadow = true;
  rightWing.receiveShadow = true;
  group.add(rightWing);

  const leftAwning = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.18, 1.45),
    sharedMats.awningPalette[0]
  );
  leftAwning.position.set(-8.4, 3.65, 2.55);
  leftAwning.rotation.x = 0.24;
  leftAwning.castShadow = true;
  group.add(leftAwning);

  const rightAwning = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.18, 1.45),
    sharedMats.awningPalette[1]
  );
  rightAwning.position.set(8.4, 3.65, 2.55);
  rightAwning.rotation.x = 0.24;
  rightAwning.castShadow = true;
  group.add(rightAwning);

  for (const [ax, ay, az] of [
    [-6.15, 2.85, 2.2],
    [6.15, 2.95, 2.2],
  ]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.58, 0.44), sharedMats.acBody);
    ac.position.set(ax, ay, az);
    ac.castShadow = true;
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 14), sharedMats.acGrille);
    fan.rotation.x = Math.PI / 2;
    fan.position.set(ax - 0.12, ay, az + 0.22);
    group.add(ac, fan);
  }

  // Classic teal-and-wood Indian roadside tapri counter
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(6.9, 1.18, 1.32),
    new THREE.MeshStandardMaterial({ color: 0x165b63, roughness: 0.72 })
  );
  counter.position.set(0, 0.85, 1.18);
  counter.castShadow = true;
  counter.receiveShadow = true;
  group.add(counter);

  // Wooden slatted trim across counter front
  const trimWoodMat = new THREE.MeshStandardMaterial({ color: 0x8b4c24, roughness: 0.75 });
  for (let i = 0; i < 6; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.12, 0.06), trimWoodMat);
    slat.position.set(-2.9 + i * 1.16, 0.85, 1.85);
    group.add(slat);
  }

  // Brushed stainless-steel counter top
  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(7.1, 0.09, 1.48),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.65, roughness: 0.34 })
  );
  counterTop.position.set(0, 1.48, 1.18);
  counterTop.receiveShadow = true;
  group.add(counterTop);

  // Classic Red Udhaar Khata Ledger Book resting right on the counter
  const khataBook = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.08, 0.74),
    new THREE.MeshStandardMaterial({ map: khataBookMap, roughness: 0.55 })
  );
  khataBook.position.set(0.32, 1.56, 1.42);
  khataBook.rotation.y = -0.18;
  group.add(khataBook);

  // Weathered ochre back wall with wooden shelf
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(8.4, 4.2, 0.35),
    new THREE.MeshStandardMaterial({ color: 0xe6bf7a, roughness: 0.86 })
  );
  backWall.position.set(0, 2.3, -1.65);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  // Back wall wooden spice/jar shelf
  const backShelf = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.12, 0.42), trimWoodMat);
  backShelf.position.set(0, 2.45, -1.28);
  group.add(backShelf);

  // Galvanized steel support pipes
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.6,
    roughness: 0.45,
  });
  for (const [px, pz] of [
    [-3.95, 1.9],
    [3.95, 1.9],
    [-3.95, -1.55],
    [3.95, -1.55],
  ]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 4.3, 10), poleMat);
    pole.position.set(px, 2.25, pz);
    pole.castShadow = true;
    group.add(pole);
  }

  // Ribbed Corrugated Tin Awning Roof
  const tinMatA = new THREE.MeshStandardMaterial({
    color: 0x8a9aa8,
    metalness: 0.58,
    roughness: 0.48,
  });
  const tinMatB = new THREE.MeshStandardMaterial({
    color: 0x6b7c8a,
    metalness: 0.52,
    roughness: 0.54,
  });
  const tinRustMat = new THREE.MeshStandardMaterial({
    color: 0x8f5634,
    metalness: 0.35,
    roughness: 0.68,
  });
  for (let i = 0; i < 16; i++) {
    const mat = i % 5 === 0 ? tinRustMat : i % 2 === 0 ? tinMatA : tinMatB;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08 + (i % 2) * 0.04, 4.65), mat);
    rib.position.set(-4.2 + i * 0.56, 4.35, 0.25);
    rib.rotation.x = 0.14;
    rib.castShadow = true;
    rib.receiveShadow = true;
    group.add(rib);
  }

  // Vibrant painted "SHARMA CHAI TAPRI — ₹10 CHAI" signboard above awning
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(7.8, 1.72, 0.24),
    new THREE.MeshStandardMaterial({
      map: teaShopSign,
      emissive: 0xfff2cc,
      emissiveMap: teaShopSign,
      emissiveIntensity: 0.18,
      roughness: 0.4,
    })
  );
  sign.position.set(0, 5.28, 1.98);
  sign.castShadow = true;
  group.add(sign);

  // Warm Hanging Yellow Tungsten Bulb on Black Cord + cozy PointLight!
  const wire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 1.05, 6),
    new THREE.MeshBasicMaterial({ color: 0x111111 })
  );
  wire.position.set(-0.35, 3.75, 1.48);
  group.add(wire);

  const bulbCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.14, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 })
  );
  bulbCap.position.set(-0.35, 3.24, 1.48);
  group.add(bulbCap);

  const tungstenBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe57f })
  );
  tungstenBulb.position.set(-0.35, 3.12, 1.48);
  group.add(tungstenBulb);

  const tapriLight = new THREE.PointLight(0xffc966, 3.4, 12, 1.4);
  tapriLight.position.set(-0.35, 3.0, 1.55);
  group.add(tapriLight);

  // Hanging Colorful Snack Packet Strips (chips & namkeen garlands along front beam!)
  const packetColors = [0xef4444, 0xfacc15, 0x22c55e, 0x3b82f6, 0xf97316, 0xec4899];
  for (const sx of [-3.35, -2.8, 2.85, 3.4]) {
    for (let p = 0; p < 4; p++) {
      const pkt = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.34, 0.09),
        new THREE.MeshStandardMaterial({
          color: packetColors[(Math.abs(Math.round(sx * 2)) + p) % packetColors.length],
          roughness: 0.32,
          metalness: 0.18,
        })
      );
      pkt.position.set(sx, 3.65 - p * 0.38, 1.94);
      pkt.rotation.y = (p % 2 === 0 ? 1 : -1) * 0.12;
      pkt.castShadow = true;
      group.add(pkt);
    }
  }

  // Glowing Stove Burner + Steaming Brushed Aluminum Tea Kettle / Boiler!
  const burner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.52, 0.24, 16),
    new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.5, metalness: 0.65 })
  );
  burner.position.set(-1.55, 1.65, 1.18);
  group.add(burner);

  const flameRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.04, 8, 16),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  flameRing.rotation.x = Math.PI / 2;
  flameRing.position.set(-1.55, 1.78, 1.18);
  group.add(flameRing);

  const aluminumMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    metalness: 0.86,
    roughness: 0.22,
  });
  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.4, 0.62, 18), aluminumMat);
  kettle.position.set(-1.55, 2.1, 1.18);
  kettle.castShadow = true;
  group.add(kettle);

  const kettleLid = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 18), aluminumMat);
  kettleLid.position.set(-1.55, 2.42, 1.18);
  group.add(kettleLid);

  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.42, 10), aluminumMat);
  spout.position.set(-1.08, 2.15, 1.18);
  spout.rotation.z = -0.82;
  group.add(spout);

  const kettleSteam: THREE.Mesh[] = [];
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xfff8e7,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  for (let i = 0; i < 5; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.14 + i * 0.045, 10, 10), steamMat);
    puff.position.set(-1.55, 2.55 + i * 0.34, 1.18);
    group.add(puff);
    kettleSteam.push(puff);
  }

  // Clear Glass Biscuit Jars with golden biscuits inside + red screw lids!
  const glassJarMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.1,
    metalness: 0.15,
    transparent: true,
    opacity: 0.42,
  });
  const lidMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const biscuitMat = new THREE.MeshStandardMaterial({ color: 0xd9923b, roughness: 0.78 });
  for (const [jx, jr] of [
    [-0.45, 0.24],
    [2.55, 0.22],
  ]) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(jr, jr, 0.56, 14), glassJarMat);
    jar.position.set(jx, 1.81, 1.12);
    group.add(jar);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(jr * 0.88, jr * 0.88, 0.08, 14), lidMat);
    lid.position.set(jx, 2.12, 1.12);
    group.add(lid);
    for (let b = 0; b < 4; b++) {
      const bisc = new THREE.Mesh(
        new THREE.CylinderGeometry(jr * 0.68, jr * 0.68, 0.07, 10),
        biscuitMat
      );
      bisc.position.set(jx + (b % 2 === 0 ? 0.02 : -0.02), 1.6 + b * 0.1, 1.12);
      group.add(bisc);
    }
  }

  // Pyramid of terracotta clay kulhads + cutting-chai glass rack on the counter
  const clayMat = new THREE.MeshStandardMaterial({ color: 0xc26334, roughness: 0.72 });
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4 - row; col++) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.2, 12), clayMat);
      cup.position.set(1.15 + col * 0.25 + row * 0.125, 1.62 + row * 0.2, 1.28);
      group.add(cup);
    }
  }

  // Cutting-chai glasses lined up on steel rack
  const cutGlassMat = new THREE.MeshStandardMaterial({
    color: 0xe69f47,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.85,
  });
  for (let g = 0; g < 4; g++) {
    const cutGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 0.22, 10), cutGlassMat);
    cutGlass.position.set(1.05 + g * 0.22, 1.64, 0.88);
    group.add(cutGlass);
  }

  // Friendly Tea Uncle behind the counter
  const vendor = new THREE.Group();
  vendor.position.set(0.1, 0.26, -0.15);
  const vTorso = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.75, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 })
  );
  vTorso.position.y = 1.35;
  vTorso.castShadow = true;
  const vendorHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xb97c54, roughness: 0.65 })
  );
  vendorHead.position.y = 1.98;
  const turban = new THREE.Mesh(
    new THREE.TorusGeometry(0.21, 0.09, 10, 18),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 })
  );
  turban.rotation.x = Math.PI / 2;
  turban.position.y = 0.14;
  vendorHead.add(turban);
  vendor.add(vTorso, vendorHead);
  group.add(vendor);

  // Classic Wooden Roadside Tea Bench outside on the right side of the tapri!
  const benchGroup = new THREE.Group();
  benchGroup.position.set(3.25, 0, 2.75);
  benchGroup.rotation.y = -0.25;
  const benchPlank = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.62), trimWoodMat);
  benchPlank.position.y = 0.56;
  benchPlank.castShadow = true;
  benchPlank.receiveShadow = true;
  benchGroup.add(benchPlank);
  for (const bx of [-0.82, 0.82]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.52), trimWoodMat);
    leg.position.set(bx, 0.28, 0);
    leg.castShadow = true;
    benchGroup.add(leg);
  }
  group.add(benchGroup);

  return { group, kettleSteam, vendorHead };
}

/** Composite 3D Steaming Tea Cup collectible */
export function createSteamingTeaCupMesh(): THREE.Group {
  const group = new THREE.Group();

  const saucer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.32, 0.07, 20),
    new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.1,
    })
  );
  saucer.position.y = -0.22;
  group.add(saucer);

  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.22, 0.48, 20),
    new THREE.MeshStandardMaterial({
      color: 0xd96b27,
      emissive: 0x9a3412,
      emissiveIntensity: 0.32,
      roughness: 0.35,
      metalness: 0.08,
    })
  );
  cup.position.y = 0.04;
  group.add(cup);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.036, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.7, roughness: 0.2 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.28;
  group.add(rim);

  const teaTop = new THREE.Mesh(
    new THREE.CircleGeometry(0.29, 20),
    new THREE.MeshStandardMaterial({
      color: 0xe69f47,
      emissive: 0x92400e,
      emissiveIntensity: 0.4,
      roughness: 0.18,
    })
  );
  teaTop.rotation.x = -Math.PI / 2;
  teaTop.position.y = 0.265;
  group.add(teaTop);

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.04, 10, 18, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.5, roughness: 0.25 })
  );
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.31, 0.05, 0);
  group.add(handle);

  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.78,
  });
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.095 + i * 0.02, 10, 10), steamMat);
    puff.position.set((i - 1) * 0.09, 0.44 + i * 0.16, 0);
    group.add(puff);
  }

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.035, 10, 28),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.72,
    })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);

  return group;
}

/**
 * Glowing, floating 3D collectible Power-Ups spawned directly in street lanes:
 * - 'chai_board': Emerald Chai-Board Shield hoverboard
 * - 'coin_magnet': Golden U-Shaped Coin Magnet
 * - 'kadak_boost': Fiery Orange-Gold Kadak Speed Boost orb
 */
export function createPowerUpMesh(kind: PowerUpKind): THREE.Group {
  const group = new THREE.Group();

  const auraColors: Record<PowerUpKind, number> = {
    chai_board: 0x34d399,
    coin_magnet: 0xf5c851,
    kadak_boost: 0xfb923c,
  };

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.045, 10, 28),
    new THREE.MeshBasicMaterial({
      color: auraColors[kind],
      transparent: true,
      opacity: 0.85,
    })
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.14;
  group.add(halo);

  const innerHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.54, 0.028, 8, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.62,
    })
  );
  innerHalo.rotation.y = Math.PI / 4;
  group.add(innerHalo);

  if (kind === 'chai_board') {
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.09, 1.05),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.5,
      })
    );
    deck.rotation.z = 0.25;
    deck.rotation.x = 0.2;
    group.add(deck);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.1, 0.96),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    stripe.rotation.copy(deck.rotation);
    group.add(stripe);

    const thrusterMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
    for (const z of [-0.36, 0.36]) {
      const th = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.06, 12), thrusterMat);
      th.position.set(0, -0.07, z);
      group.add(th);
    }
    return group;
  }

  if (kind === 'coin_magnet') {
    const magnetGroup = new THREE.Group();
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.1, 10, 20, Math.PI),
      new THREE.MeshStandardMaterial({
        color: 0xeab308,
        emissive: 0xa16207,
        emissiveIntensity: 0.55,
        metalness: 0.72,
        roughness: 0.22,
      })
    );
    arch.position.y = 0.08;
    magnetGroup.add(arch);

    const redPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.105, 0.24, 12),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0x991b1b,
        emissiveIntensity: 0.5,
        roughness: 0.25,
      })
    );
    redPole.position.set(-0.32, -0.08, 0);
    const bluePole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.105, 0.24, 12),
      new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.5,
        roughness: 0.25,
      })
    );
    bluePole.position.set(0.32, -0.08, 0);
    magnetGroup.add(redPole, bluePole);
    group.add(magnetGroup);
    return group;
  }

  // 'kadak_boost' — Fiery orange-gold speed boost crystal
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.38, 0),
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.85,
      roughness: 0.18,
      metalness: 0.35,
    })
  );
  core.scale.set(0.88, 1.35, 0.88);
  group.add(core);

  const flameRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.055, 8, 20),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  flameRing.rotation.x = Math.PI / 3;
  group.add(flameRing);
  return group;
}

/** Authentic Indian Rupee Coin (~35% more grounded proportions so coins sit naturally in lanes) */
export function createRupeeCoinMesh(
  coinMap: THREE.CanvasTexture,
  value: 1 | 2 | 5 | 10 = 5
): THREE.Group {
  const group = new THREE.Group();
  const isTen = value === 10;
  const isSmallSilver = value === 1 || value === 2;
  const radius = isTen ? 0.31 : value === 5 ? 0.27 : value === 2 ? 0.23 : 0.21;
  const geo = new THREE.CylinderGeometry(radius, radius, isSmallSilver ? 0.055 : 0.072, 20);
  geo.rotateZ(Math.PI / 2);
  geo.rotateY(Math.PI / 2);
  const edgeMat = new THREE.MeshStandardMaterial({
    color: isSmallSilver ? 0xe2e8f0 : isTen ? 0xf8fafc : 0xf5c542,
    metalness: 0.88,
    roughness: 0.2,
    emissive: isTen ? 0xb45309 : isSmallSilver ? 0x334155 : 0x78350f,
    emissiveIntensity: isTen ? 0.36 : isSmallSilver ? 0.12 : 0.22,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: coinMap,
    metalness: isSmallSilver ? 0.78 : 0.68,
    roughness: 0.22,
    emissive: isTen ? 0x92400e : isSmallSilver ? 0x1e293b : 0x6b4508,
    emissiveIntensity: isTen ? 0.38 : isSmallSilver ? 0.14 : 0.24,
  });
  const disc = new THREE.Mesh(geo, [edgeMat, faceMat, faceMat]);
  group.add(disc);

  if (isTen) {
    const glintRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.022, 8, 22),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.76 })
    );
    group.add(glintRing);
  }
  return group;
}

/** Glowing Cyan-and-Gold PC Tech Coin token (~35% refined scale for crisp lane readability) */
export function createTechCoinMesh(techCoinMap: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.29, 0.29, 0.078, 8);
  geo.rotateZ(Math.PI / 2);
  geo.rotateY(Math.PI / 2);
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xf5c842,
    metalness: 0.85,
    roughness: 0.2,
    emissive: 0x0891b2,
    emissiveIntensity: 0.48,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: techCoinMap,
    metalness: 0.55,
    roughness: 0.22,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.42,
  });
  group.add(new THREE.Mesh(geo, [edgeMat, faceMat, faceMat]));

  const cyanAura = new THREE.Mesh(
    new THREE.TorusGeometry(0.35, 0.024, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.78 })
  );
  group.add(cyanAura);
  return group;
}

/** Legacy alias */
export function createCoinMesh(coinMap: THREE.CanvasTexture): THREE.Group {
  return createRupeeCoinMesh(coinMap, 5);
}

function makeBazaarWorker(shirtColor: number): THREE.Group {
  const w = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb97c54, roughness: 0.65 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.28), shirtMat);
  torso.position.y = 1.15;
  torso.castShadow = true;
  w.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), skinMat);
  head.position.y = 1.66;
  head.castShadow = true;
  w.add(head);

  for (const sx of [-0.12, 0.12]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.82, 8), pantsMat);
    leg.position.set(sx, 0.41, 0);
    leg.castShadow = true;
    w.add(leg);
  }
  for (const sx of [-0.24, 0.24]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.56, 8), skinMat);
    arm.position.set(sx, 1.68, 0);
    w.add(arm);
  }
  return w;
}

/**
 * Builds all 11 Authentic Indian Computer-Market Street Obstacles with soft grounded contact shadows,
 * shadow-casting geometry, and toggleable glowing brake lights for moving traffic vehicles.
 */
export function createObstacleMesh(
  kind: ObstacleKind,
  textures: BazaarTexturePack
): { mesh: THREE.Group; halfDepth: number; isMovingVehicle: boolean; brakeLights?: THREE.Group } {
  const group = new THREE.Group();

  // 1. JUMPABLE LOW: Tangled Blue CAT6 LAN Cables & Power Extension Board
  if (kind === 'cat6_cables') {
    group.add(createContactShadowDisc(textures.contactShadowMap, 2.25, 1.35, 0.55));
    const cat6Mat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.45,
      metalness: 0.1,
    });
    const cat6LightMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.4,
    });
    for (let i = 0; i < 4; i++) {
      const coil = new THREE.Mesh(
        new THREE.TorusGeometry(0.42 + (i % 2) * 0.1, 0.075, 8, 18),
        i % 2 === 0 ? cat6Mat : cat6LightMat
      );
      coil.position.set(-0.62 + i * 0.42, 0.36 + (i % 2) * 0.12, i % 2 === 0 ? -0.1 : 0.12);
      coil.rotation.set(0.4 + i * 0.3, i * 0.5, 0.25);
      coil.castShadow = true;
      group.add(coil);
    }

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.18, 0.38),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38 })
    );
    strip.position.set(0, 0.1, 0.35);
    strip.castShadow = true;
    group.add(strip);

    const redSwitch = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.08, 0.14),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    redSwitch.position.set(-0.42, 0.22, 0.35);
    group.add(redSwitch);

    const plugMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 });
    for (const px of [-0.1, 0.18, 0.42]) {
      const plug = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.16), plugMat);
      plug.position.set(px, 0.28, 0.35);
      group.add(plug);
    }

    return { mesh: group, halfDepth: 0.58, isMovingVehicle: false };
  }

  // 2. JUMPABLE LOW: Stacked Empty Canon/Epson Printer Boxes with 'FRAGILE' Tape
  if (kind === 'printer_boxes') {
    group.add(createContactShadowDisc(textures.contactShadowMap, 2.3, 1.35, 0.62));
    const fragileMat = new THREE.MeshStandardMaterial({
      map: textures.fragileBoxMap,
      roughness: 0.65,
    });
    const canonMat = new THREE.MeshStandardMaterial({
      map: textures.pcSolution.printerBox,
      roughness: 0.52,
    });

    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.68, 0.78), fragileMat);
    b1.position.set(-0.46, 0.34, 0);
    b1.rotation.y = 0.08;
    b1.castShadow = true;
    b1.receiveShadow = true;
    group.add(b1);

    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.74), canonMat);
    b2.position.set(0.48, 0.31, 0.06);
    b2.rotation.y = -0.1;
    b2.castShadow = true;
    b2.receiveShadow = true;
    group.add(b2);

    const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.62), fragileMat);
    b3.position.set(0.02, 0.76, -0.02);
    b3.rotation.y = 0.18;
    b3.castShadow = true;
    group.add(b3);

    return { mesh: group, halfDepth: 0.54, isMovingVehicle: false };
  }

  // 3. JUMPABLE LOW: Open Smoking SMPS/UPS Unit Sparking on the Road
  if (kind === 'smoking_ups') {
    group.add(createContactShadowDisc(textures.contactShadowMap, 1.9, 1.3, 0.64));
    const caseMat = new THREE.MeshStandardMaterial({
      color: 0x1f242c,
      metalness: 0.55,
      roughness: 0.42,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.64, 0.76), caseMat);
    body.position.y = 0.32;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.08, 0.58),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 })
    );
    pcb.position.set(0, 0.65, 0);
    group.add(pcb);

    const coil = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.26, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.65, roughness: 0.3 })
    );
    coil.position.set(-0.24, 0.76, 0);
    group.add(coil);

    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const cyanSparkMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.12, 0),
        i % 2 === 0 ? sparkMat : cyanSparkMat
      );
      sp.position.set(-0.35 + i * 0.24, 0.85 + (i % 2) * 0.16, 0.12 * (i % 2 === 0 ? 1 : -1));
      group.add(sp);
    }

    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0x4b5563,
      transparent: true,
      opacity: 0.65,
    });
    for (let s = 0; s < 3; s++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.16 + s * 0.04, 10, 10), smokeMat);
      puff.position.set(0.18 + (s - 1) * 0.14, 0.92 + s * 0.22, 0);
      group.add(puff);
    }

    return { mesh: group, halfDepth: 0.55, isMovingVehicle: false };
  }

  // 4. JUMPABLE LOW: Sleeping Stray Indian Street Dog
  if (kind === 'stray_dog') {
    group.add(createContactShadowDisc(textures.contactShadowMap, 2.25, 1.15, 0.6));
    const furMat = new THREE.MeshStandardMaterial({ color: 0xc68b53, roughness: 0.85 });
    const darkFurMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.85 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x181512, roughness: 0.4 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.92, 8, 14), furMat);
    body.rotation.z = Math.PI / 2;
    body.position.set(0, 0.34, 0);
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), furMat);
    head.position.set(-0.68, 0.32, 0.12);
    head.castShadow = true;
    group.add(head);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.18), furMat);
    snout.position.set(-0.88, 0.24, 0.16);
    group.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), noseMat);
    nose.position.set(-0.99, 0.27, 0.16);
    group.add(nose);

    for (const ez of [-0.14, 0.18]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.08), darkFurMat);
      ear.position.set(-0.62, 0.36, 0.12 + ez);
      ear.rotation.x = ez > 0 ? 0.35 : -0.35;
      group.add(ear);
    }

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.035, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
    );
    collar.rotation.y = Math.PI / 2;
    collar.position.set(-0.46, 0.34, 0.08);
    group.add(collar);

    const tail = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.055, 8, 12, Math.PI * 1.2),
      darkFurMat
    );
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0.68, 0.26, 0.08);
    group.add(tail);

    const zMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    for (let z = 0; z < 2; z++) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.07 + z * 0.03, 8, 8), zMat);
      orb.position.set(-0.72 - z * 0.12, 0.72 + z * 0.18, 0.1);
      group.add(orb);
    }

    return { mesh: group, halfDepth: 0.54, isMovingVehicle: false };
  }

  // 5. SLIDE-UNDER HIGH: Sagging Overhead Hanging Fiber / Broadband Cable Loops
  if (kind === 'fiber_loops') {
    group.add(createContactShadowDisc(textures.contactShadowMap, 2.75, 0.95, 0.38));
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.55,
      roughness: 0.45,
    });
    for (const sx of [-1.22, 1.22]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 2.95, 10), poleMat);
      pole.position.set(sx, 1.475, 0);
      pole.castShadow = true;
      group.add(pole);
    }

    const blackWireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55 });
    const yellowFiberMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x854d0e,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    for (let i = 0; i < 4; i++) {
      const sag = 1.48 + i * 0.18;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.22, 2.55 - i * 0.06, (i - 1.5) * 0.08),
        new THREE.Vector3(-0.5, sag + 0.14, (i - 1.5) * 0.09),
        new THREE.Vector3(0, sag, (i - 1.5) * 0.08),
        new THREE.Vector3(0.5, sag + 0.14, (i - 1.5) * 0.09),
        new THREE.Vector3(1.22, 2.55 - i * 0.06, (i - 1.5) * 0.08),
      ]);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 18, i === 0 ? 0.065 : 0.05, 8, false),
        i === 0 ? yellowFiberMat : blackWireMat
      );
      group.add(tube);
    }

    const spliceBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.34, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 })
    );
    spliceBox.position.set(0, 1.52, 0);
    spliceBox.castShadow = true;
    group.add(spliceBox);

    const warningStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.08, 0.24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    warningStripe.position.set(0, 1.44, 0);
    group.add(warningStripe);

    return { mesh: group, halfDepth: 0.54, isMovingVehicle: false };
  }

  // 6. SLIDE-UNDER HIGH: Shopkeeper's Ladder + Hanging 'LAPTOP REPAIR' Banner
  if (kind === 'repair_banner') {
    group.add(createContactShadowDisc(textures.contactShadowMap, 2.8, 1.05, 0.42));
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92572a, roughness: 0.78 });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.55,
      roughness: 0.4,
    });

    for (const lz of [-0.26, 0.26]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.85, 0.08), woodMat);
      rail.position.set(-1.18, 1.4, lz);
      rail.rotation.x = lz > 0 ? -0.1 : 0.1;
      rail.castShadow = true;
      group.add(rail);
    }
    for (let r = 0; r < 5; r++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.56), woodMat);
      rung.position.set(-1.18, 0.48 + r * 0.48, 0);
      group.add(rung);
    }

    const rightPole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 2.85, 10), metalMat);
    rightPole.position.set(1.18, 1.425, 0);
    rightPole.castShadow = true;
    group.add(rightPole);

    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(2.38, 0.94, 0.16),
      new THREE.MeshStandardMaterial({
        map: textures.repairBannerMap,
        roughness: 0.4,
        emissive: 0xffffff,
        emissiveMap: textures.repairBannerMap,
        emissiveIntensity: 0.16,
      })
    );
    banner.position.set(0, 1.82, 0);
    banner.castShadow = true;
    group.add(banner);

    return { mesh: group, halfDepth: 0.54, isMovingVehicle: false };
  }

  // 7. SLIDE-UNDER HIGH: Two Guys Carrying a Wide 32-Inch LED Monitor Across the Road
  if (kind === 'monitor_carriers') {
    group.add(createContactShadowDisc(textures.contactShadowMap, 2.9, 1.05, 0.48));
    const guyLeft = makeBazaarWorker(0x0d9488);
    guyLeft.position.set(-1.12, 0, 0);
    guyLeft.rotation.y = Math.PI / 2;
    group.add(guyLeft);

    const guyRight = makeBazaarWorker(0xea580c);
    guyRight.position.set(1.12, 0, 0);
    guyRight.rotation.y = -Math.PI / 2;
    group.add(guyRight);

    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.96, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.4 })
    );
    bezel.position.set(0, 1.88, 0);
    bezel.castShadow = true;
    group.add(bezel);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.98, 0.8),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.72,
        roughness: 0.15,
      })
    );
    screen.position.set(0, 1.88, 0.07);
    group.add(screen);

    return { mesh: group, halfDepth: 0.56, isMovingVehicle: false };
  }

  // 8. MOVING VEHICLE: Yellow-and-Green Indian Auto-Rickshaw
  if (kind === 'rickshaw') {
    group.add(createContactShadowDisc(textures.contactShadowMap, 2.15, 3.2, 0.72));
    const greenMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.32,
      metalness: 0.28,
    });
    const yellowMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.3,
      metalness: 0.18,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.72 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.68, 2.38), greenMat);
    base.position.y = 0.64;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const yellowBand = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.38, 2.42), yellowMat);
    yellowBand.position.y = 1.12;
    yellowBand.castShadow = true;
    group.add(yellowBand);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.82, 0.55), yellowMat);
    nose.position.set(0, 0.88, 1.22);
    nose.castShadow = true;
    group.add(nose);

    const headlight = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.08, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff9c4 })
    );
    headlight.rotation.x = Math.PI / 2;
    headlight.position.set(0, 0.82, 1.52);
    group.add(headlight);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.24, 2.15), roofMat);
    canopy.position.set(0, 1.98, -0.05);
    canopy.castShadow = true;
    group.add(canopy);
    for (const [px, pz] of [
      [-0.7, 0.9],
      [0.7, 0.9],
      [-0.7, -0.95],
      [0.7, -0.95],
    ]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 8), roofMat);
      pillar.position.set(px, 1.62, pz);
      group.add(pillar);
    }

    const frontWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 12), wheelMat);
    frontWheel.rotation.z = Math.PI / 2;
    frontWheel.position.set(0, 0.28, 1.18);
    group.add(frontWheel);
    for (const wx of [-0.78, 0.78]) {
      const rw = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12), wheelMat);
      rw.rotation.z = Math.PI / 2;
      rw.position.set(wx, 0.3, -0.82);
      group.add(rw);
    }

    // Toggleable red brake-light / hazard flashers when braking behind an obstacle!
    const brakeLights = new THREE.Group();
    const brakeMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    for (const bx of [-0.58, 0.58]) {
      const frontHazard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.08), brakeMat);
      frontHazard.position.set(bx, 0.72, 1.52);
      const rearBrake = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.08), brakeMat);
      rearBrake.position.set(bx, 0.82, -1.23);
      brakeLights.add(frontHazard, rearBrake);
    }
    brakeLights.visible = false;
    group.add(brakeLights);

    return { mesh: group, halfDepth: 1.38, isMovingVehicle: true, brakeLights };
  }

  // 9. MOVING VEHICLE: Delivery Scooter Loaded High with Stacked PC CPU Cabinets
  if (kind === 'cpu_scooter') {
    group.add(createContactShadowDisc(textures.contactShadowMap, 1.5, 2.8, 0.68));
    const scooterMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.32,
      metalness: 0.35,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.75 });
    const cpuMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      metalness: 0.45,
      roughness: 0.38,
    });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.38, 1.95), scooterMat);
    deck.position.set(0, 0.48, 0);
    deck.castShadow = true;
    group.add(deck);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.86, 0.24), scooterMat);
    apron.position.set(0, 0.88, 0.85);
    apron.castShadow = true;
    group.add(apron);

    const headlight = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff9c4 })
    );
    headlight.rotation.x = Math.PI / 2;
    headlight.position.set(0, 1.15, 0.99);
    group.add(headlight);

    const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.08), darkMat);
    handlebar.position.set(0, 1.24, 0.74);
    group.add(handlebar);

    for (const wz of [0.8, -0.78]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12), darkMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(0, 0.28, wz);
      group.add(wheel);
    }

    const riderBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.56, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.7 })
    );
    riderBody.position.set(0, 1.12, 0.22);
    riderBody.castShadow = true;
    group.add(riderBody);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25 })
    );
    helmet.position.set(0, 1.58, 0.24);
    group.add(helmet);

    const rgbMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    for (let c = 0; c < 3; c++) {
      const cpu = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.44, 0.64), cpuMat);
      cpu.position.set(c % 2 === 0 ? -0.06 : 0.06, 0.9 + c * 0.46, -0.58);
      cpu.castShadow = true;
      group.add(cpu);

      const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.04), rgbMat);
      led.position.set(0.32, 0.9 + c * 0.46, -0.25);
      group.add(led);
    }

    const brakeLights = new THREE.Group();
    const brakeMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    for (const bx of [-0.26, 0.26]) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.08), brakeMat);
      bl.position.set(bx, 0.85, 0.99);
      brakeLights.add(bl);
    }
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.08), brakeMat);
    tail.position.set(0, 0.62, -1.0);
    brakeLights.add(tail);
    brakeLights.visible = false;
    group.add(brakeLights);

    return { mesh: group, halfDepth: 1.25, isMovingVehicle: true, brakeLights };
  }

  // 10. MOVING VEHICLE: Oncoming Indian Compact Hatchback / City Cab
  if (kind === 'compact_car') {
    group.add(createContactShadowDisc(textures.contactShadowMap, 2.35, 3.85, 0.74));
    const paintPalette = [0xf8fafc, 0x2563eb, 0xe11d48, 0xf59e0b, 0x0d9488];
    const bodyMat = new THREE.MeshStandardMaterial({
      color: paintPalette[Math.floor(Math.random() * paintPalette.length)],
      roughness: 0.28,
      metalness: 0.42,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.14,
      metalness: 0.65,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.78 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.68, 3.25), bodyMat);
    chassis.position.set(0, 0.66, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.66, 1.82), bodyMat);
    cabin.position.set(0, 1.28, -0.18);
    cabin.castShadow = true;
    group.add(cabin);

    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.52, 0.08), glassMat);
    frontGlass.position.set(0, 1.28, 0.75);
    frontGlass.rotation.x = -0.22;
    group.add(frontGlass);

    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.44, 1.48), glassMat);
    sideGlass.position.set(0, 1.28, -0.18);
    group.add(sideGlass);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.24, 0.2), trimMat);
    bumper.position.set(0, 0.44, 1.62);
    group.add(bumper);

    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff8c2 });
    for (const hx of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), headlightMat);
      hl.position.set(hx, 0.74, 1.63);
      group.add(hl);
    }

    // Taxi / luggage roof rail
    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 1.12), trimMat);
    roofRack.position.set(0, 1.65, -0.22);
    group.add(roofRack);

    for (const [wx, wz] of [
      [-0.88, 1.05],
      [0.88, 1.05],
      [-0.88, -1.02],
      [0.88, -1.02],
    ]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), trimMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.32, wz);
      group.add(wheel);
    }

    // Bright toggleable red brake lights & front hazard flashers
    const brakeLights = new THREE.Group();
    const brakeMat = new THREE.MeshBasicMaterial({ color: 0xff2020 });
    for (const bx of [-0.66, 0.66]) {
      const frontHazard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.09), brakeMat);
      frontHazard.position.set(bx, 0.56, 1.65);
      const rearBrake = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.09), brakeMat);
      rearBrake.position.set(bx, 0.76, -1.64);
      brakeLights.add(frontHazard, rearBrake);
    }
    brakeLights.visible = false;
    group.add(brakeLights);

    return { mesh: group, halfDepth: 1.72, isMovingVehicle: true, brakeLights };
  }

  // 11. LANE-BLOCKING HAZARD: Annoying Walk-in Customer Holding Up Broken Laptop
  const shirtColors = [0xec4899, 0x06b6d4, 0x84cc16, 0xf97316, 0x8b5cf6];
  const shirtMat = new THREE.MeshStandardMaterial({
    color: shirtColors[Math.floor(Math.random() * shirtColors.length)],
    roughness: 0.7,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xbc8258, roughness: 0.65 });

  group.add(createContactShadowDisc(textures.contactShadowMap, 1.28, 1.28, 0.66));

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.68, 0.32), shirtMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 14), skinMat);
  head.position.y = 1.74;
  head.castShadow = true;
  group.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x181512, roughness: 0.85 })
  );
  hair.position.y = 1.77;
  group.add(hair);

  for (const sx of [-0.15, 0.15]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.84, 10), pantsMat);
    leg.position.set(sx, 0.42, 0);
    leg.castShadow = true;
    group.add(leg);
  }

  for (const sx of [-0.34, 0.34]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.52, 10), skinMat);
    arm.position.set(sx, 1.32, 0.24);
    arm.rotation.x = -1.25;
    group.add(arm);
  }

  const laptopBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.05, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.35 })
  );
  laptopBase.position.set(0, 1.38, 0.52);
  group.add(laptopBase);

  const bsodScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.38, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.95,
    })
  );
  bsodScreen.position.set(0, 1.56, 0.36);
  group.add(bsodScreen);

  const excl = new THREE.Mesh(
    new THREE.ConeGeometry(0.12, 0.34, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  excl.rotation.x = Math.PI;
  excl.position.y = 2.34;
  group.add(excl);

  return { mesh: group, halfDepth: 0.68, isMovingVehicle: false };
}

/**
 * One 18m Indian Computer-Market Street segment using shared asphalt shader,
 * InstancedMesh curbs/recessed window bays/AC units/electrical boxes/Canon printer stacks,
 * and rich terracotta/teal/cream/ochre market architecture.
 */
export function createStreetSegment(
  segIndex: number,
  textures: BazaarTexturePack,
  roadMat: THREE.MeshStandardMaterial,
  openTurnSides?: { left: boolean; right: boolean },
  clearOverhead = false
): THREE.Group {
  const seg = new THREE.Group();
  const isTitleZone = segIndex === 0;

  const road = new THREE.Mesh(sharedGeos.roadPlane, roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, -SEGMENT_LENGTH / 2);
  road.receiveShadow = true;
  seg.add(road);

  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkMap,
    roughness: 0.85,
  });

  // InstancedMesh collectors per segment to keep mobile draw calls ultra-low
  const dummy = new THREE.Object3D();
  const yellowCurbMatrices: THREE.Matrix4[] = [];
  const darkCurbMatrices: THREE.Matrix4[] = [];
  const windowLintelMatrices: THREE.Matrix4[] = [];
  const windowSillMatrices: THREE.Matrix4[] = [];
  const acBodyMatrices: THREE.Matrix4[] = [];
  const acFanMatrices: THREE.Matrix4[] = [];
  const elecBoxMatrices: THREE.Matrix4[] = [];
  const printerBoxMatrices: THREE.Matrix4[] = [];

  const facadePool = isTitleZone ? textures.titleFacades : textures.facades;

  for (const side of [-1, 1]) {
    const sideOpen = side < 0 ? Boolean(openTurnSides?.left) : Boolean(openTurnSides?.right);

    if (sideOpen) {
      // Leave the entire turn mouth (z = -0.8..-11.2) 100% open for the real intersecting asphalt side street!
      const rearSw = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.22, 6.2), sidewalkMat);
      rearSw.position.set(side * (ROAD_WIDTH / 2 + 1.8), 0.11, -14.9);
      rearSw.receiveShadow = true;
      seg.add(rearSw);

      // Only place rear curbs past the intersection mouth
      for (let k = 4; k < 6; k++) {
        dummy.position.set(
          side * (ROAD_WIDTH / 2 + 0.1),
          0.12,
          -1.5 - k * (SEGMENT_LENGTH / 6)
        );
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        if (k % 2 === 0) yellowCurbMatrices.push(dummy.matrix.clone());
        else darkCurbMatrices.push(dummy.matrix.clone());
      }
    } else {
      const sw = new THREE.Mesh(sharedGeos.sidewalkBox, sidewalkMat);
      sw.position.set(side * (ROAD_WIDTH / 2 + 1.8), 0.11, -SEGMENT_LENGTH / 2);
      sw.receiveShadow = true;
      seg.add(sw);

      for (let k = 0; k < 6; k++) {
        dummy.position.set(
          side * (ROAD_WIDTH / 2 + 0.1),
          0.12,
          -1.5 - k * (SEGMENT_LENGTH / 6)
        );
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        if (k % 2 === 0) {
          yellowCurbMatrices.push(dummy.matrix.clone());
        } else {
          darkCurbMatrices.push(dummy.matrix.clone());
        }
      }
    }

    for (let b = 0; b < 2; b++) {
      // At a 90-degree turn opening, skip the front building completely so there is ZERO solid wall blocking the turn!
      if (sideOpen && b === 0) continue;

      const seed = segIndex * 11 + b * 5 + (side > 0 ? 3 : 0);
      const facadeIdx = (segIndex * 4 + (side > 0 ? 2 : 0) + b) % facadePool.length;
      const height = 7.6 + ((segIndex * 7 + b * 3 + (side > 0 ? 1 : 0)) % 4) * 1.45;
      const bWidth = 6.2;
      const bDepth = sideOpen ? 5.8 : SEGMENT_LENGTH / 2 - 0.32;
      const buildingCenterZ = sideOpen
        ? -14.9
        : -bDepth / 2 - b * (SEGMENT_LENGTH / 2) - 0.16;
      const wallFaceX = side * (ROAD_WIDTH / 2 + 3.05);

      const bMesh = new THREE.Mesh(
        new THREE.BoxGeometry(bWidth, height, bDepth),
        new THREE.MeshStandardMaterial({
          map: facadePool[facadeIdx],
          roughness: 0.82,
        })
      );
      bMesh.position.set(side * (ROAD_WIDTH / 2 + 3.05 + bWidth / 2), height / 2, buildingCenterZ);
      bMesh.castShadow = true;
      bMesh.receiveShadow = true;
      seg.add(bMesh);

      if (!isTitleZone) {
        for (const wy of [4.85, 6.95]) {
          if (wy + 0.85 > height) continue;
          const dzList = sideOpen ? [0] : [-2.1, 2.1];
          for (const dz of dzList) {
            dummy.position.set(wallFaceX - side * 0.06, wy + 0.72, buildingCenterZ + dz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(0.75, 1, 1);
            dummy.updateMatrix();
            windowLintelMatrices.push(dummy.matrix.clone());

            dummy.position.set(wallFaceX - side * 0.07, wy - 0.72, buildingCenterZ + dz);
            dummy.updateMatrix();
            windowSillMatrices.push(dummy.matrix.clone());
          }
        }
      }

      const awningMat = sharedMats.awningPalette[(facadeIdx + b) % sharedMats.awningPalette.length];
      const awning = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.16, bDepth - 0.55), awningMat);
      awning.position.set(side * (ROAD_WIDTH / 2 + 2.3), 3.35, buildingCenterZ);
      awning.rotation.z = side * 0.24;
      awning.castShadow = true;
      awning.receiveShadow = true;
      seg.add(awning);

      if ((seed % 2 === 0 || isTitleZone) && !sideOpen) {
        const acZ = buildingCenterZ + (b === 0 ? 1.8 : -1.8);
        dummy.position.set(wallFaceX - side * 0.22, 3.85, acZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        acBodyMatrices.push(dummy.matrix.clone());

        dummy.position.set(wallFaceX - side * 0.44, 3.85, acZ);
        dummy.updateMatrix();
        acFanMatrices.push(dummy.matrix.clone());
      }

      if ((seed % 3 === 1 || isTitleZone) && !sideOpen) {
        dummy.position.set(wallFaceX - side * 0.16, 1.48, buildingCenterZ + (b === 0 ? -2.4 : 2.2));
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        elecBoxMatrices.push(dummy.matrix.clone());
      }

      if (seed % 3 === 0 && !sideOpen) {
        const stackCount = 2 + (seed % 2);
        const stackZ = buildingCenterZ + (b === 0 ? -1.4 : 1.5);
        for (let s = 0; s < stackCount; s++) {
          dummy.position.set(wallFaceX - side * 0.72, 0.49 + s * 0.5, stackZ);
          dummy.rotation.set(0, (s % 2 === 0 ? 0.12 : -0.08) * side, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          printerBoxMatrices.push(dummy.matrix.clone());
        }
      }

      if ((segIndex + b) % 2 === 0) {
        const tank = new THREE.Mesh(
          sharedGeos.waterTank,
          (segIndex + b) % 3 === 0 ? sharedMats.tankBlue : sharedMats.tankDark
        );
        tank.position.set(side * (ROAD_WIDTH / 2 + 4.4), height + 0.62, buildingCenterZ);
        tank.castShadow = true;
        seg.add(tank);
      }
    }

    if (!isTitleZone && !sideOpen && !clearOverhead) {
      const lampPole = new THREE.Mesh(sharedGeos.lampPole, sharedMats.lampMetal);
      lampPole.position.set(side * (ROAD_WIDTH / 2 + 0.65), 2.8, -SEGMENT_LENGTH * 0.5);
      lampPole.castShadow = true;
      seg.add(lampPole);

      const lampArm = new THREE.Mesh(sharedGeos.lampArm, sharedMats.lampMetal);
      lampArm.position.set(side * (ROAD_WIDTH / 2 + 0.15), 5.55, -SEGMENT_LENGTH * 0.5);
      seg.add(lampArm);

      const bulb = new THREE.Mesh(sharedGeos.lampBulb, sharedMats.lampBulb);
      bulb.position.set(side * (ROAD_WIDTH / 2 - 0.35), 5.42, -SEGMENT_LENGTH * 0.5);
      seg.add(bulb);
    }
  }

  const addInstanced = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[],
    cast = false,
    receive = true
  ) => {
    if (matrices.length === 0) return;
    const im = new THREE.InstancedMesh(geo, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      im.setMatrixAt(i, matrices[i]);
    }
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = cast;
    im.receiveShadow = receive;
    seg.add(im);
  };

  addInstanced(sharedGeos.curbBlock, sharedMats.curbYellow, yellowCurbMatrices, false, true);
  addInstanced(sharedGeos.curbBlock, sharedMats.curbCharcoal, darkCurbMatrices, false, true);
  addInstanced(sharedGeos.windowLintel, sharedMats.windowSill, windowLintelMatrices, true, true);
  addInstanced(sharedGeos.windowSill, sharedMats.windowSill, windowSillMatrices, true, true);
  addInstanced(sharedGeos.acUnit, sharedMats.acBody, acBodyMatrices, true, true);
  addInstanced(sharedGeos.acFan, sharedMats.acGrille, acFanMatrices, false, false);
  addInstanced(sharedGeos.elecBox, sharedMats.elecBox, elecBoxMatrices, true, true);

  if (printerBoxMatrices.length > 0) {
    const printerMat = new THREE.MeshStandardMaterial({
      map: textures.pcSolution.printerBox,
      roughness: 0.5,
    });
    addInstanced(sharedGeos.printerBox, printerMat, printerBoxMatrices, true, true);
  }

  if (segIndex % 2 === 1 && !clearOverhead) {
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const x = -ROAD_WIDTH / 2 - 0.5 + t * (ROAD_WIDTH + 1.0);
      const sag = Math.sin(t * Math.PI) * 0.65;
      const flag = new THREE.Mesh(
        sharedGeos.buntingFlag,
        sharedMats.buntingPalette[i % sharedMats.buntingPalette.length]
      );
      flag.rotation.x = Math.PI;
      flag.position.set(x, 6.2 - sag, -SEGMENT_LENGTH * 0.5);
      seg.add(flag);
    }
  }

  return seg;
}

/**
 * Long, caved-in, muddy/waterlogged Indian road-damage lane-closure spanning an entire 18m segment
 * (paired across 2 consecutive segments = 36m total). Takes 1 of the 3 lanes completely out of play
 * with broken asphalt lips, shimmering muddy water, red bricks, and tilted orange traffic cones.
 */
export function createPotholeLaneClosureMesh(
  laneIndex: number,
  part: 0 | 1
): THREE.Group {
  const g = new THREE.Group();
  const lx = LANE_X[laneIndex];
  const laneSpanW = 2.08;
  const segLen = SEGMENT_LENGTH;

  // Dark caved-in crater sub-bed sitting slightly above the asphalt plane to visually recess the lane
  const craterRimMat = new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.94 });
  const mudWaterMat = new THREE.MeshStandardMaterial({
    color: 0x4c3a25,
    emissive: 0x221910,
    emissiveIntensity: 0.25,
    roughness: 0.14,
    metalness: 0.36,
  });
  const mudBankMat = new THREE.MeshStandardMaterial({ color: 0x5c432b, roughness: 0.9 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0xa63f2b, roughness: 0.85 });
  const coneOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0x9a3412,
    emissiveIntensity: 0.22,
    roughness: 0.42,
  });
  const coneStripeMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });

  // Sunken muddy perimeter rim frame
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(laneSpanW, 0.04, segLen - 0.12), craterRimMat);
  basePlate.position.set(lx, 0.02, -segLen / 2);
  basePlate.receiveShadow = true;
  g.add(basePlate);

  // Shimmering muddy waterlogged surface inside the caved-in trench
  const waterPool = new THREE.Mesh(
    new THREE.PlaneGeometry(laneSpanW - 0.34, segLen - 0.6),
    mudWaterMat
  );
  waterPool.rotation.x = -Math.PI / 2;
  waterPool.position.set(lx, 0.048, -segLen / 2);
  waterPool.receiveShadow = true;
  g.add(waterPool);

  // Jagged broken asphalt edges & muddy rubble along left & right sides of the closed lane
  for (let i = 0; i < 8; i++) {
    const z = -1.2 - i * 2.25;
    for (const side of [-1, 1]) {
      const chunkW = 0.24 + ((i * 7 + (side > 0 ? 3 : 0)) % 3) * 0.08;
      const chunk = new THREE.Mesh(
        new THREE.BoxGeometry(chunkW, 0.13, 1.55),
        i % 3 === 0 ? mudBankMat : craterRimMat
      );
      chunk.position.set(lx + side * (laneSpanW / 2 - chunkW * 0.45), 0.065, z);
      chunk.rotation.y = (side * 0.12) * ((i % 2) ? 1 : -1);
      chunk.castShadow = true;
      chunk.receiveShadow = true;
      g.add(chunk);
    }

    // Scattered half-submerged terracotta bricks & asphalt rubble inside the puddle
    if (i % 2 === 0) {
      const brick = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.16), brickMat);
      brick.position.set(lx + ((i % 4 === 0 ? -1 : 1) * 0.48), 0.06, z - 0.5);
      brick.rotation.set(0.18, i * 0.9, -0.14);
      g.add(brick);
    }
  }

  // Helper for classic Indian orange-and-white tilted road-work warning cone
  const makeCone = (x: number, z: number, tiltX: number, tiltZ: number) => {
    const c = new THREE.Group();
    const baseSq = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), craterRimMat);
    baseSq.position.y = 0.03;
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.64, 12), coneOrangeMat);
    body.position.y = 0.35;
    body.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.12, 0.13, 12), coneStripeMat);
    stripe.position.y = 0.39;
    c.add(baseSq, body, stripe);
    c.position.set(x, 0.04, z);
    c.rotation.set(tiltX, 0, tiltZ);
    return c;
  };

  if (part === 0) {
    // Entry warning barricade lip + 2 unmistakable tilted orange cones + brick stack
    const entryLip = new THREE.Mesh(new THREE.BoxGeometry(laneSpanW + 0.08, 0.12, 0.38), craterRimMat);
    entryLip.position.set(lx, 0.06, -0.32);
    g.add(entryLip);
    g.add(makeCone(lx - 0.55, -0.75, 0.12, 0.18));
    g.add(makeCone(lx + 0.52, -1.15, -0.08, -0.22));
    g.add(makeCone(lx + 0.72, -10.4, 0.14, -0.16));
  } else {
    // Continuation cones + exit lip
    g.add(makeCone(lx - 0.68, -6.5, -0.1, 0.2));
    g.add(makeCone(lx + 0.58, -16.8, 0.16, -0.18));
    const exitLip = new THREE.Mesh(new THREE.BoxGeometry(laneSpanW + 0.08, 0.11, 0.36), craterRimMat);
    exitLip.position.set(lx, 0.055, -segLen + 0.32);
    g.add(exitLip);
  }

  return g;
}

/**
 * Authentic Open-Air Indian Tight Gali (Narrow Bazaar Alleyway):
 * - 100% open sky above (NO ceiling, roof, overhead beams, or camera-blocking wires)
 * - Encroaching market shopfront walls on closed outer side(s) squeezing the road to 1–2 playable lanes
 * - Authentic Indian alley wall details: corrugated metal shutters, colorful bazaar posters,
 *   vertical iron/PVC drainpipes, yellow-black striped entry bollards, and painted lane-guide strips
 */
export function createTightGaliOverlay(
  allowedLanes: number[],
  textures: BazaarTexturePack
): THREE.Group {
  const g = new THREE.Group();
  const blockLeft = !allowedLanes.includes(0);
  const blockRight = !allowedLanes.includes(2);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a4724, roughness: 0.84 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.28 });
  const shutterMat = new THREE.MeshStandardMaterial({
    color: 0x2d6a6a,
    roughness: 0.52,
    metalness: 0.35,
  });
  const shutterAltMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d61,
    roughness: 0.56,
    metalness: 0.32,
  });
  const shutterSlatMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
    metalness: 0.4,
  });
  const pipeMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.48,
    metalness: 0.55,
  });
  const pipeClampMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.6,
    metalness: 0.4,
  });
  const posterMats = [
    new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    new THREE.MeshBasicMaterial({ color: 0xec4899 }),
    new THREE.MeshBasicMaterial({ color: 0x06b6d4 }),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    new THREE.MeshBasicMaterial({ color: 0x84cc16 }),
  ];
  const posterFrameMat = new THREE.MeshBasicMaterial({ color: 0xfff7ed });
  const corniceMat = new THREE.MeshStandardMaterial({ color: 0xd6bfa2, roughness: 0.85 });
  const guideMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const buildEncroachingSide = (side: -1 | 1) => {
    const encroachWidth = 2.45;
    const centerX = side * (ROAD_WIDTH / 2 - encroachWidth / 2 + 0.15);
    const facadeTex = textures.facades[side < 0 ? 0 : 1] ?? textures.facades[0];
    // Inner face pointing toward the open alley lanes
    const innerFaceX = centerX - side * (encroachWidth / 2);

    // Tall open-air bazaar shopfront side-wall blocking the closed lane (no roof spanning the road!)
    const shopWall = new THREE.Mesh(
      new THREE.BoxGeometry(encroachWidth, 5.8, SEGMENT_LENGTH - 0.15),
      new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.84 })
    );
    shopWall.position.set(centerX, 2.9, -SEGMENT_LENGTH / 2);
    shopWall.castShadow = true;
    shopWall.receiveShadow = true;
    g.add(shopWall);

    // Masonry rooftop parapet trim strictly on top of the side building wall itself
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(encroachWidth + 0.14, 0.24, SEGMENT_LENGTH - 0.1),
      corniceMat
    );
    parapet.position.set(centerX, 5.9, -SEGMENT_LENGTH / 2);
    g.add(parapet);

    // Corrugated rolled-down metal shop shutters recessed along the lower alley wall
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const sz = -3.2 - sIdx * 5.6;
      const shutter = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 2.25, 3.6),
        sIdx % 2 === 0 ? shutterMat : shutterAltMat
      );
      shutter.position.set(innerFaceX - side * 0.03, 1.18, sz);
      g.add(shutter);

      // Horizontal shutter ribs + bottom steel lock bar
      for (let r = 0; r < 4; r++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 3.56), shutterSlatMat);
        rib.position.set(innerFaceX - side * 0.04, 0.42 + r * 0.52, sz);
        g.add(rib);
      }

      // Small compact shop signboard flush above each shutter
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.48, 3.2),
        posterMats[(sIdx + (side > 0 ? 2 : 0)) % posterMats.length]
      );
      signBoard.position.set(innerFaceX - side * 0.05, 2.66, sz);
      g.add(signBoard);
    }

    // Colorful Indian market posters pasted flush onto the alley wall pillars & upper plaster
    for (let pIdx = 0; pIdx < 4; pIdx++) {
      const pz = -1.3 - pIdx * 4.7;
      const py = pIdx % 2 === 0 ? 1.55 : 3.55;
      const posterBg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 0.72), posterFrameMat);
      posterBg.position.set(innerFaceX - side * 0.03, py, pz);
      g.add(posterBg);

      const posterArt = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.78, 0.58),
        posterMats[(pIdx + (side < 0 ? 1 : 3)) % posterMats.length]
      );
      posterArt.position.set(innerFaceX - side * 0.04, py, pz);
      g.add(posterArt);
    }

    // Vertical galvanized iron/PVC side drainpipes & mounting clamps running up the alley wall
    for (let dIdx = 0; dIdx < 3; dIdx++) {
      const dz = -0.75 - dIdx * 6.0;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 5.45, 7), pipeMat);
      pipe.position.set(innerFaceX - side * 0.08, 2.8, dz);
      g.add(pipe);

      // Small pipe elbow feeding out of the upper wall
      const elbow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12), pipeClampMat);
      elbow.position.set(innerFaceX - side * 0.04, 5.45, dz);
      g.add(elbow);

      for (const clampY of [1.2, 3.1, 4.7]) {
        const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.16), pipeClampMat);
        clamp.position.set(innerFaceX - side * 0.06, clampY, dz);
        g.add(clamp);
      }
    }

    // Wall buttress pilasters & flush wooden bazaar crates
    for (let p = 0; p < 3; p++) {
      const pz = -5.9 - p * 5.6;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.7, 0.28), pillarMat);
      pillar.position.set(innerFaceX - side * 0.04, 2.85, pz);
      g.add(pillar);

      if (p === 1) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.62), woodMat);
        crate.position.set(innerFaceX - side * 0.14, 0.26, pz + 0.5);
        crate.castShadow = true;
        g.add(crate);
      }
    }

    // High-contrast yellow/black striped corner warning pillar at the alley entry
    for (let s = 0; s < 5; s++) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.54, 0.28),
        s % 2 === 0 ? sharedMats.curbYellow : sharedMats.curbCharcoal
      );
      strip.position.set(innerFaceX - side * 0.05, 0.3 + s * 0.54, -0.25);
      g.add(strip);
    }
  };

  if (blockLeft) buildEncroachingSide(-1);
  if (blockRight) buildEncroachingSide(1);

  // Painted bright cyan lane-guide dashes down the 1–2 open playable lane(s)
  for (const lane of allowedLanes) {
    const lx = LANE_X[lane];
    for (let d = 0; d < 4; d++) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 2.2), guideMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(lx, 0.032, -2.2 - d * 4.3);
      g.add(dash);
    }
  }

  return g;
}

export interface RoadblockIntersectionVisual {
  group: THREE.Group;
  kind: RoadblockKind;
  turnAvailability: TurnAvailability;
  trainGroup?: THREE.Group;
  trainDir?: -1 | 1;
  redLightLeft?: THREE.Mesh;
  redLightRight?: THREE.Mesh;
  hazardLights?: THREE.Mesh[];
  elephantTrunk?: THREE.Group;
  elephantEars?: THREE.Mesh[];
  rhinoHead?: THREE.Group;
  cowParts?: THREE.Group[];
}

/**
 * Builds a REAL intersecting 90-degree Assam street junction (Left Only, Right Only, or Both T-Junction)
 * with open branching asphalt side street(s), glowing road-painted turn arrows, corner buildings,
 * overhead diversion board, and one of 5 iconic Assam roadblocks blocking the straight path:
 * 1. train_crossing  2. road_accident  3. elephant  4. rhino  5. cows
 */
export function createAssamRoadblockIntersection(
  kind: RoadblockKind,
  turnAvailability: TurnAvailability,
  textures: BazaarTexturePack,
  roadMat: THREE.MeshStandardMaterial
): RoadblockIntersectionVisual {
  const group = new THREE.Group();
  const openLeft = turnAvailability === 'left' || turnAvailability === 'both';
  const openRight = turnAvailability === 'right' || turnAvailability === 'both';

  const sideRoadMat = roadMat.clone();
  const arrowGoldMat = new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide });
  const arrowCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });

  const buildBranchingSideRoad = (dir: -1 | 1) => {
    // 28m long, 9.6m wide real intersecting asphalt side street branching cleanly into the side opening!
    const sideRoad = new THREE.Mesh(new THREE.PlaneGeometry(28, 9.6), sideRoadMat);
    sideRoad.rotation.x = -Math.PI / 2;
    sideRoad.position.set(dir * (ROAD_WIDTH / 2 + 14), 0.016, -6.0);
    sideRoad.receiveShadow = true;
    group.add(sideRoad);

    // Painted center dashed divider lines down the branching side street
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    for (let i = 0; i < 6; i++) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.2), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(dir * (ROAD_WIDTH / 2 + 2.5 + i * 4.2), 0.025, -6.0);
      group.add(dash);
    }

    // Yellow/black corner curbs framing the near (z = -1.1) and far (z = -10.9) edges of the side street
    for (const edgeZ of [-1.1, -10.9]) {
      for (let k = 0; k < 8; k++) {
        const curb = new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 0.24, 0.24),
          k % 2 === 0 ? sharedMats.curbYellow : sharedMats.curbCharcoal
        );
        curb.position.set(dir * (ROAD_WIDTH / 2 + 1.6 + k * 2.9), 0.12, edgeZ);
        group.add(curb);
      }
    }

    // Corner bazaar buildings flanking the far side of the branching road so it reads like a real city street!
    for (let b = 0; b < 2; b++) {
      const bTex = textures.facades[(b + (dir > 0 ? 2 : 0)) % textures.facades.length];
      const farCorner = new THREE.Mesh(
        new THREE.BoxGeometry(8.2, 8.4 + b * 1.4, 5.2),
        new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.82 })
      );
      farCorner.position.set(dir * (ROAD_WIDTH / 2 + 6.5 + b * 9.5), (8.4 + b * 1.4) / 2, -14.1);
      farCorner.castShadow = true;
      group.add(farCorner);
    }

    // Glowing road-painted turn chevron arrows guiding into the open side street!
    for (let i = 0; i < 3; i++) {
      const chev = new THREE.Mesh(
        new THREE.ConeGeometry(0.68, 1.25, 3),
        i === 0 ? arrowCyanMat : arrowGoldMat
      );
      chev.rotation.x = -Math.PI / 2;
      chev.rotation.z = dir === -1 ? Math.PI / 2 : -Math.PI / 2;
      chev.position.set(dir * (0.65 + i * 2.3), 0.052, -6.0);
      group.add(chev);
    }
  };

  if (openLeft) buildBranchingSideRoad(-1);
  if (openRight) buildBranchingSideRoad(1);

  // Overhead Glowing Directional Diversion Signboard mounted above the roadblock at z = -11.55
  const postWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const postRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  for (const side of [-1, 1]) {
    const px = side * (ROAD_WIDTH / 2 + 0.35);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.4, 0.32), postWhiteMat);
    post.position.set(px, 2.2, -11.55);
    post.castShadow = true;
    group.add(post);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.6, 0.35), postRedMat);
    stripe.position.set(px, 1.4, -11.55);
    group.add(stripe);
  }

  const signTex =
    turnAvailability === 'both'
      ? textures.turnBothSign
      : turnAvailability === 'left'
        ? textures.turnLeftSign
        : textures.turnRightSign;
  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 2.55, 0.24),
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xfff3b0,
      emissiveMap: signTex,
      emissiveIntensity: 0.44,
      roughness: 0.32,
    })
  );
  signMesh.position.set(0, 4.35, -11.55);
  signMesh.castShadow = true;
  group.add(signMesh);

  const visual: RoadblockIntersectionVisual = {
    group,
    kind,
    turnAvailability,
  };

  // === BUILD THE SPECIFIC ASSAM STREET ROADBLOCK AT z = -11.6 ===
  if (kind === 'train_crossing') {
    const trainDir: -1 | 1 = openLeft && !openRight ? -1 : 1;
    visual.trainDir = trainDir;

    const ballast = new THREE.Mesh(
      new THREE.BoxGeometry(52, 0.14, 4.4),
      new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.96 })
    );
    ballast.position.set(0, 0.07, -14.2);
    ballast.receiveShadow = true;
    group.add(ballast);

    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.92 });
    for (let x = -22; x <= 22; x += 1.45) {
      const sleeper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 2.75), sleeperMat);
      sleeper.position.set(x, 0.14, -14.2);
      group.add(sleeper);
    }

    const railMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.82,
      roughness: 0.28,
    });
    for (const rz of [-13.35, -15.05]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(52, 0.14, 0.13), railMat);
      rail.position.set(0, 0.22, rz);
      group.add(rail);
    }

    // Yellow-and-black striped boom bar across all 3 lanes
    const stripeCount = 12;
    const barWidth = ROAD_WIDTH + 0.4;
    const stepW = barWidth / stripeCount;
    for (let s = 0; s < stripeCount; s++) {
      const segBar = new THREE.Mesh(
        new THREE.BoxGeometry(stepW, 0.26, 0.18),
        s % 2 === 0 ? sharedMats.curbYellow : sharedMats.curbCharcoal
      );
      segBar.position.set(-barWidth / 2 + stepW * (s + 0.5), 1.32, -11.55);
      segBar.castShadow = true;
      group.add(segBar);
    }

    const makeBeacon = (x: number): THREE.Mesh => {
      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.54, 0.3),
        sharedMats.curbCharcoal
      );
      housing.position.set(x, 3.1, -11.45);
      group.add(housing);
      const light = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      light.position.set(x, 3.1, -11.25);
      group.add(light);
      return light;
    };
    visual.redLightLeft = makeBeacon(-ROAD_WIDTH / 2 - 0.35);
    visual.redLightRight = makeBeacon(ROAD_WIDTH / 2 + 0.35);

    const trainGroup = new THREE.Group();
    trainGroup.position.set(-22 * trainDir, 0.3, -14.2);

    const locoRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.28 });
    const locoYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.36 });
    const coachBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.22 });
    const coachStripeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 });
    const windowGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.5 });

    const locoBody = new THREE.Mesh(new THREE.BoxGeometry(10.5, 3.3, 2.6), locoRedMat);
    locoBody.position.set(0, 1.95, 0);
    locoBody.castShadow = true;
    trainGroup.add(locoBody);

    const locoBand = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.65, 2.66), locoYellowMat);
    locoBand.position.set(0, 1.45, 0);
    trainGroup.add(locoBand);

    const locoRoof = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.32, 2.2), darkMetalMat);
    locoRoof.position.set(0, 3.72, 0);
    trainGroup.add(locoRoof);

    for (const noseSide of [-1, 1]) {
      const headlight = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.14, 12),
        new THREE.MeshBasicMaterial({ color: 0xfff7cc })
      );
      headlight.rotation.z = Math.PI / 2;
      headlight.position.set(noseSide * 5.3, 2.8, 0);
      trainGroup.add(headlight);
    }

    for (let c = 1; c <= 3; c++) {
      const cx = -c * 11.4 * trainDir;
      const coach = new THREE.Mesh(new THREE.BoxGeometry(10.8, 3.25, 2.58), coachBlueMat);
      coach.position.set(cx, 1.92, 0);
      coach.castShadow = true;
      trainGroup.add(coach);

      const creamStripe = new THREE.Mesh(new THREE.BoxGeometry(10.9, 0.34, 2.64), coachStripeMat);
      creamStripe.position.set(cx, 2.95, 0);
      trainGroup.add(creamStripe);

      for (let w = -3; w <= 3; w++) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.82, 2.65), windowGlowMat);
        win.position.set(cx + w * 1.38, 2.18, 0);
        trainGroup.add(win);
      }

      const bogie = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.45, 2.1), darkMetalMat);
      bogie.position.set(cx, 0.25, 0);
      trainGroup.add(bogie);
    }

    group.add(trainGroup);
    visual.trainGroup = trainGroup;
  } else if (kind === 'road_accident') {
    // Angled crashed auto-rickshaw + compact hatchback car with blinking amber hazard lights & cones!
    const hazardLights: THREE.Mesh[] = [];
    const autoGreen = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.48 });
    const autoYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    const carWhite = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.36, metalness: 0.2 });
    const carBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.6 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });

    // Crashed Auto-Rickshaw angled across left/center lanes
    const autoGroup = new THREE.Group();
    autoGroup.position.set(-1.55, 0, -11.9);
    autoGroup.rotation.set(0.06, 0.65, -0.14);
    const autoLower = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.82, 2.55), autoGreen);
    autoLower.position.y = 0.62;
    autoLower.castShadow = true;
    const autoTop = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.85, 2.15), autoYellow);
    autoTop.position.set(0, 1.42, -0.1);
    autoTop.castShadow = true;
    const autoWind = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.56, 0.12), glassMat);
    autoWind.position.set(0, 1.38, 1.04);
    autoGroup.add(autoLower, autoTop, autoWind);
    for (const [hx, hz] of [[-0.58, 1.29], [0.58, 1.29]]) {
      const hLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b })
      );
      hLight.position.set(hx, 0.72, hz);
      autoGroup.add(hLight);
      hazardLights.push(hLight);
    }
    group.add(autoGroup);

    // Crashed Compact Car angled across center/right lanes
    const carGroup = new THREE.Group();
    carGroup.position.set(1.65, 0, -12.3);
    carGroup.rotation.set(-0.04, -0.52, 0.06);
    const carChassis = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.74, 3.65), carWhite);
    carChassis.position.y = 0.58;
    carChassis.castShadow = true;
    const carCabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.64, 1.85), carBlue);
    carCabin.position.set(0, 1.22, -0.2);
    carCabin.castShadow = true;
    const carGlass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.45, 1.45), glassMat);
    carGlass.position.set(0, 1.24, -0.18);
    carGroup.add(carChassis, carCabin, carGlass);
    for (const wx of [-0.94, 0.94]) {
      for (const wz of [-1.1, 1.1]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), tireMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.32, wz);
        carGroup.add(w);
      }
    }
    for (const [hx, hz] of [[-0.72, 1.84], [0.72, 1.84]]) {
      const hLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b })
      );
      hLight.position.set(hx, 0.66, hz);
      carGroup.add(hLight);
      hazardLights.push(hLight);
    }
    group.add(carGroup);

    // Road cones & light hood steam puffs
    for (const cx of [-2.8, -0.1, 2.9]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.65, 10), coneMat);
      cone.position.set(cx, 0.33, -10.45);
      cone.rotation.z = cx * 0.06;
      group.add(cone);
    }
    visual.hazardLights = hazardLights;
  } else if (kind === 'elephant') {
    // Majestic Assam Elephant blocking the road with festive woven cloth & animated swaying trunk!
    const ele = new THREE.Group();
    ele.position.set(0, 0, -12.1);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.88 });
    const darkSkinMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.9 });
    const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xfef9e7, roughness: 0.35 });
    const clothRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 });
    const clothGold = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });

    // Large barrel body spanning across center & side lanes
    const torso = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.15, 2.25), skinMat);
    torso.position.set(0.35, 2.1, 0);
    torso.castShadow = true;
    ele.add(torso);

    // Festive Assamese red & gold saddle blanket draped over back
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.35, 2.38), clothRed);
    blanket.position.set(0.45, 2.55, 0);
    ele.add(blanket);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.22, 2.42), clothGold);
    trim.position.set(0.45, 1.98, 0);
    ele.add(trim);

    // 4 thick columnar legs
    for (const lx of [-1.25, 1.85]) {
      for (const lz of [-0.72, 0.72]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 1.55, 10), darkSkinMat);
        leg.position.set(lx, 0.78, lz);
        leg.castShadow = true;
        ele.add(leg);
      }
    }

    // Large rounded head facing toward left-front so runner sees trunk & tusks clearly
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.55, 1.65), skinMat);
    head.position.set(-2.25, 2.45, 0.25);
    head.castShadow = true;
    ele.add(head);

    // Flapping elephant ears
    const ears: THREE.Mesh[] = [];
    for (const ez of [-0.95, 0.95]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.35, 0.95), darkSkinMat);
      ear.position.set(-1.7, 2.45, 0.25 + ez);
      ele.add(ear);
      ears.push(ear);
    }
    visual.elephantEars = ears;

    // White curved ivory tusks
    for (const tz of [-0.36, 0.36]) {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1.15, 8), ivoryMat);
      tusk.position.set(-2.95, 1.72, 0.4 + tz);
      tusk.rotation.z = 1.15;
      tusk.rotation.y = tz * 0.4;
      ele.add(tusk);
    }

    // Articulated swaying trunk
    const trunkGroup = new THREE.Group();
    trunkGroup.position.set(-2.85, 2.1, 0.55);
    const trunkUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 1.25, 10), skinMat);
    trunkUpper.position.set(-0.2, -0.55, 0.22);
    trunkUpper.rotation.set(0.35, 0, -0.22);
    const trunkTip = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.13, 0.95, 10), darkSkinMat);
    trunkTip.position.set(-0.32, -1.45, 0.52);
    trunkTip.rotation.set(0.65, 0, -0.1);
    trunkGroup.add(trunkUpper, trunkTip);
    ele.add(trunkGroup);
    visual.elephantTrunk = trunkGroup;

    // Tail
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 1.1, 6), darkSkinMat);
    tail.position.set(2.68, 1.65, 0);
    tail.rotation.z = 0.28;
    ele.add(tail);

    group.add(ele);
  } else if (kind === 'rhino') {
    // Classic Assam Kaziranga One-Horned Indian Rhino standing solidly across the street!
    const rhino = new THREE.Group();
    rhino.position.set(0, 0, -12.1);

    const armorMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.85 });
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.88 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55 });

    // Armored barrel torso + folded Kaziranga skin plates
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.82, 1.95), armorMat);
    body.position.set(0.3, 1.68, 0);
    body.castShadow = true;
    rhino.add(body);

    const shoulderPlate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.9, 2.1), plateMat);
    shoulderPlate.position.set(-0.95, 1.72, 0);
    const hipPlate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.85, 2.08), plateMat);
    hipPlate.position.set(1.45, 1.7, 0);
    rhino.add(shoulderPlate, hipPlate);

    // 4 sturdy rhino legs
    for (const lx of [-1.2, 1.65]) {
      for (const lz of [-0.65, 0.65]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 1.25, 8), plateMat);
        leg.position.set(lx, 0.62, lz);
        leg.castShadow = true;
        rhino.add(leg);
      }
    }

    // Articulated head with unmistakable single curved Kaziranga horn!
    const rhinoHead = new THREE.Group();
    rhinoHead.position.set(-1.9, 1.78, 0.22);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.08, 1.18), armorMat);
    skull.position.set(-0.55, 0, 0);
    skull.castShadow = true;
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.78, 0.92), plateMat);
    snout.position.set(-1.35, -0.1, 0);
    const singleHorn = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.12, 10), hornMat);
    singleHorn.position.set(-1.52, 0.65, 0);
    singleHorn.rotation.z = 0.28;
    rhinoHead.add(skull, snout, singleHorn);
    for (const ez of [-0.42, 0.42]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 6), plateMat);
      ear.position.set(-0.15, 0.65, ez);
      rhinoHead.add(ear);
    }
    rhino.add(rhinoHead);
    visual.rhinoHead = rhinoHead;

    group.add(rhino);
  } else {
    // Stubborn Indian Street Cows (3 cows resting & standing across all 3 lanes!)
    const cowParts: THREE.Group[] = [];
    const cowConfigs = [
      { x: -2.25, z: -11.6, rotY: 0.42, lying: false, coat: 0xf5f5f4, spot: 0x78350f },
      { x: 0.15, z: -12.15, rotY: -0.25, lying: true, coat: 0xe7d3b4, spot: 0x57534e },
      { x: 2.35, z: -11.75, rotY: -0.58, lying: false, coat: 0xd6d3d1, spot: 0x292524 },
    ];

    for (const cfg of cowConfigs) {
      const cow = new THREE.Group();
      cow.position.set(cfg.x, 0, cfg.z);
      cow.rotation.y = cfg.rotY;

      const coatMat = new THREE.MeshStandardMaterial({ color: cfg.coat, roughness: 0.82 });
      const spotMat = new THREE.MeshStandardMaterial({ color: cfg.spot, roughness: 0.85 });
      const hornMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });

      const bodyY = cfg.lying ? 0.55 : 1.18;
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.92, 1.02), coatMat);
      body.position.set(0, bodyY, 0);
      body.castShadow = true;
      cow.add(body);

      // Classic Zebu shoulder hump + spotted patch
      const hump = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), coatMat);
      hump.position.set(-0.48, bodyY + 0.52, 0);
      const patch = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 1.06), spotMat);
      patch.position.set(0.28, bodyY + 0.08, 0);
      cow.add(hump, patch);

      if (!cfg.lying) {
        for (const lx of [-0.72, 0.72]) {
          for (const lz of [-0.34, 0.34]) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.82, 8), coatMat);
            leg.position.set(lx, 0.41, lz);
            cow.add(leg);
          }
        }
      }

      const headGroup = new THREE.Group();
      headGroup.position.set(-1.12, bodyY + 0.25, 0);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.54), coatMat);
      head.position.set(-0.22, 0, 0);
      headGroup.add(head);
      for (const hz of [-0.22, 0.22]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.38, 6), hornMat);
        horn.position.set(-0.18, 0.34, hz);
        horn.rotation.x = hz * 1.4;
        headGroup.add(horn);
      }
      cow.add(headGroup);
      cowParts.push(headGroup);

      group.add(cow);
    }
    visual.cowParts = cowParts;
  }

  return visual;
}
