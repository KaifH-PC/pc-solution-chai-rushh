import * as THREE from 'three';
import { BOSS_PROFILE, ChaiTier, CharacterProfile, SkinDefinition } from './types';
import { createChaserBadgeTexture } from './textures';
import {
  ChaserAccessoryKind,
  ChaserAppearanceConfig,
  cloneMixamoCharacter,
  generateChaserAppearance,
  MixamoActorController,
  MixamoAssetsBundle,
  MixamoModelKey,
} from './mixamoAssets';

export type RunnerAnimMode =
  | 'idle'
  | 'intro_grin'
  | 'run'
  | 'jump'
  | 'slide'
  | 'stumble'
  | 'uturn_panic'
  | 'empty_pockets'
  | 'celebrate'
  | 'happy_clink'
  | 'sad_hungry'
  | 'sad_embarrassed'
  | 'crying_work'
  | 'scolded';

export type BossAnimMode =
  | 'idle'
  | 'praise'
  | 'vip_party'
  | 'double_clink'
  | 'inspect_half_empty'
  | 'tilt_empty_drip'
  | 'scold'
  | 'angry_work';

export type CustomerPackMode =
  | 'hidden'
  | 'burst_out'
  | 'chase'
  | 'pacified_follow'
  | 'search_confused'
  | 'overshoot_uturn'
  | 'vip_sip_party'
  | 'jealous_peek'
  | 'point_demanding';

export interface RunnerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  proceduralGroup: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shieldAura: THREE.Mesh;
  magnetRing: THREE.Mesh;
  dashFlame: THREE.Mesh;
  hoverboard: THREE.Group;
  carriedCup: THREE.Group;
  carriedTwoCup: THREE.Group;
  carriedTray: THREE.Group;
  carriedSteam: THREE.Mesh[];
  chaiStainLight: THREE.Mesh;
  chaiStainHeavy: THREE.Mesh;
  sweatDrop: THREE.Mesh;
  tearsGroup: THREE.Group;
  tearDrops: THREE.Mesh[];
  shadowBlob: THREE.Mesh;
  faceMaterial: THREE.MeshStandardMaterial;
  profile: CharacterProfile;
  skin: SkinDefinition;
  mixamo?: MixamoActorController;
}

export interface BossRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  proceduralGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  bossCup: THREE.Group;
  bossCupLiquid: THREE.Mesh;
  bossDripDrop: THREE.Mesh;
  angerAura: THREE.Group;
  praiseGlow: THREE.Mesh;
  faceMaterial: THREE.MeshStandardMaterial;
  mixamo?: MixamoActorController;
}

export type ChaserDynamicState = 'chasing' | 'tumbling' | 'sidewalk_enter';

export interface NeedyCustomerMember {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  proceduralGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  chaiCup: THREE.Group;
  badgeSprite: THREE.Sprite;
  dustPuff: THREE.Mesh;
  propKind: 'laptop' | 'printer' | 'ups';
  slotIndex: number;
  baseOffsetX: number;
  baseOffsetZ: number;
  phaseOffset: number;
  // Dynamic street chase & traffic knockback physics
  status: ChaserDynamicState;
  worldX: number;
  worldY: number;
  worldZ: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  respawnTimer: number;
  sidewalkSide: -1 | 1;
  mixamo?: MixamoActorController;
  mixamoAccessoryGroup?: THREE.Group;
  mixamoRepairProp?: THREE.Group;
  currentAccessory?: ChaserAccessoryKind;
}

export interface NeedyCustomerPack {
  root: THREE.Group;
  members: NeedyCustomerMember[];
}

function makeGroundShadowBlob(radius: number, contactShadowMap?: THREE.Texture): THREE.Mesh {
  if (contactShadowMap) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2.35, radius * 2.35),
      new THREE.MeshBasicMaterial({
        map: contactShadowMap,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.024;
    return mesh;
  }

  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 24),
    new THREE.MeshBasicMaterial({
      color: 0x0a0908,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.024;
  return mesh;
}

function makeShoe(color: number): THREE.Group {
  const g = new THREE.Group();
  const sole = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.06, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.72 })
  );
  sole.position.set(0, 0.03, 0.04);
  const upper = new THREE.Mesh(
    new THREE.BoxGeometry(0.17, 0.1, 0.28),
    new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1 })
  );
  upper.position.set(0, 0.09, 0.02);
  upper.castShadow = true;
  g.add(sole, upper);
  return g;
}

/**
 * Golden-hour lit oval photo-portrait medallion seamlessly integrated into the 3D head
 * using MeshStandardMaterial + warm soft fill so characters blend naturally into scene lighting.
 */
function createPhotoFacePlate(
  faceTexture: THREE.Texture,
  skinHex: number,
  radius = 0.355
): { plate: THREE.Mesh; material: THREE.MeshStandardMaterial } {
  const mat = new THREE.MeshStandardMaterial({
    map: faceTexture,
    color: 0xfff2e2,
    emissive: 0xffe4c4,
    emissiveMap: faceTexture,
    emissiveIntensity: 0.28,
    roughness: 0.72,
    metalness: 0.02,
    transparent: true,
  });
  const geo = new THREE.CircleGeometry(radius, 36);
  const plate = new THREE.Mesh(geo, mat);
  plate.scale.set(0.95, 1.08, 1);
  plate.position.set(0, 0.02, 0.255);
  plate.castShadow = false;
  plate.receiveShadow = true;

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.99, radius * 0.99, 0.045, 32),
    new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.65 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(0.96, 1, 1.09);
  rim.position.set(0, 0, -0.024);
  plate.add(rim);

  return { plate, material: mat };
}

/**
 * Attaches the existing feathered oval portrait medallion onto any Mixamo Head bone
 * (scale-agnostic via boneMeterScale), sharing the exact same faceMaterial.
 */
function createMixamoPortraitMedallion(
  faceMaterial: THREE.MeshStandardMaterial,
  _skinHex: number,
  boneMeterScale: number,
  radius = 0.355,
  yOffset = 0.102,
  zOffset = 0.132,
  medallionScale = 0.41
): THREE.Group {
  const holder = new THREE.Group();
  // Snug front-of-face placement: clearly legible from front (Title/Cutscenes) with zero halo from rear chase camera
  holder.position.set(0, yOffset * boneMeterScale, zOffset * boneMeterScale);
  holder.scale.setScalar(medallionScale * boneMeterScale);

  const plate = new THREE.Mesh(new THREE.CircleGeometry(radius, 36), faceMaterial);
  plate.scale.set(0.92, 1.05, 1);
  plate.castShadow = false;
  plate.receiveShadow = true;

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, 0.028, 28),
    new THREE.MeshStandardMaterial({ color: 0x1b1918, roughness: 0.85 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(0.92, 1, 1.05);
  rim.position.set(0, 0, -0.018);
  plate.add(rim);

  holder.add(plate);
  return holder;
}

/**
 * Builds distinct 3D Indian street-wear head accessories in Mixamo cm coordinates
 * for attaching directly to each chaser's mixamorigHead bone.
 */
function createChaserHeadAccessory(kind: ChaserAccessoryKind, accentColor: number): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'turban') {
    const clothMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.72,
      metalness: 0.04,
    });
    const foldMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentColor).offsetHSL(0.03, 0.05, -0.1),
      roughness: 0.78,
    });
    const jewelMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xb45309,
      emissiveIntensity: 0.3,
      roughness: 0.25,
      metalness: 0.2,
    });

    const mainWrap = new THREE.Mesh(new THREE.TorusGeometry(9.8, 3.3, 12, 24), clothMat);
    mainWrap.rotation.x = Math.PI / 2 - 0.16;
    mainWrap.position.set(0, 16.4, 0.4);
    mainWrap.castShadow = true;
    g.add(mainWrap);

    const upperWrap = new THREE.Mesh(new THREE.TorusGeometry(8.5, 2.8, 10, 22), foldMat);
    upperWrap.rotation.x = Math.PI / 2 + 0.14;
    upperWrap.rotation.y = 0.22;
    upperWrap.position.set(0, 19.6, 0.0);
    upperWrap.castShadow = true;
    g.add(upperWrap);

    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(9.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      clothMat
    );
    crown.position.set(0, 15.8, 0.2);
    g.add(crown);

    const kalgi = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), jewelMat);
    kalgi.scale.set(0.85, 1.45, 0.5);
    kalgi.position.set(0, 19.8, 10.6);
    g.add(kalgi);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 11.5, 1.4), foldMat);
    tail.position.set(7.8, 11.2, -7.2);
    tail.rotation.set(0.28, -0.25, -0.22);
    g.add(tail);
    return g;
  }

  if (kind === 'spectacles') {
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x151518,
      roughness: 0.28,
      metalness: 0.18,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x0284c7,
      emissiveIntensity: 0.2,
      roughness: 0.1,
      transparent: true,
      opacity: 0.42,
    });

    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.88, 10, 20), frameMat);
      ring.scale.set(1.12, 0.92, 1);
      ring.position.set(side * 4.35, 9.6, 11.5);
      g.add(ring);

      const lens = new THREE.Mesh(new THREE.CircleGeometry(2.85, 16), lensMat);
      lens.scale.set(1.1, 0.9, 1);
      lens.position.set(side * 4.35, 9.6, 11.45);
      g.add(lens);

      const temple = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 11.5), frameMat);
      temple.position.set(side * 8.1, 9.8, 5.8);
      g.add(temple);
    }

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 1.1), frameMat);
    bridge.position.set(0, 10.2, 11.7);
    g.add(bridge);
    return g;
  }

  if (kind === 'cap') {
    const capMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.62,
    });
    const brimMat = new THREE.MeshStandardMaterial({
      color: 0x181b22,
      roughness: 0.48,
    });

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(10.1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      capMat
    );
    dome.scale.set(1.02, 0.95, 1.08);
    dome.position.set(0, 14.5, 0.6);
    dome.castShadow = true;
    g.add(dome);

    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(9.6, 10.2, 1.1, 18, 1, false, -Math.PI * 0.44, Math.PI * 0.88),
      brimMat
    );
    brim.position.set(0, 14.6, 6.2);
    brim.rotation.x = 0.14;
    brim.castShadow = true;
    g.add(brim);

    const frontStripe = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 3.6, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 })
    );
    frontStripe.position.set(0, 17.8, 9.6);
    frontStripe.rotation.x = -0.28;
    g.add(frontStripe);

    const topButton = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 8), brimMat);
    topButton.position.set(0, 24.1, 0.5);
    g.add(topButton);
    return g;
  }

  // Big dramatic handlebar mustache!
  const stacheMat = new THREE.MeshStandardMaterial({
    color: 0x161210,
    roughness: 0.82,
  });
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 4.9, 11.4),
      new THREE.Vector3(side * 2.8, 4.7, 11.7),
      new THREE.Vector3(side * 5.8, 3.8, 10.7),
      new THREE.Vector3(side * 8.4, 5.1, 9.6),
      new THREE.Vector3(side * 9.2, 6.8, 9.2),
    ]);
    const half = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 1.25, 8, false), stacheMat);
    half.castShadow = true;
    g.add(half);
  }
  const centerKnot = new THREE.Mesh(new THREE.SphereGeometry(1.45, 10, 10), stacheMat);
  centerKnot.scale.set(1.2, 0.85, 0.9);
  centerKnot.position.set(0, 4.9, 11.5);
  g.add(centerKnot);
  return g;
}

/** Builds a chaser's handheld PC Solution repair device (broken laptop, jammed printer, or UPS box in meters) */
function createChaserRepairProp(kind: 'laptop' | 'printer' | 'ups'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'laptop') {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.04, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.22, roughness: 0.35 })
    );
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.3, 0.03),
      new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        emissive: 0x2563eb,
        emissiveIntensity: 0.95,
      })
    );
    screen.position.set(0, 0.15, -0.14);
    g.add(base, screen);
  } else if (kind === 'printer') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.26, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42 })
    );
    const paperJam = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.24, 0.03),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    paperJam.position.set(0, 0.2, 0.02);
    paperJam.rotation.z = 0.28;
    g.add(box, paperJam);
  } else {
    // Faulty PC UPS battery backup box with glowing red overload LED & hazard stripe
    const upsChassis = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.34, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.55, metalness: 0.18 })
    );
    const frontPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.23, 0.29, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 })
    );
    frontPanel.position.set(0, 0, 0.195);
    const overloadLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 1.5,
      })
    );
    overloadLed.position.set(0, 0.08, 0.21);
    const warningStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.045, 0.015),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    warningStripe.position.set(0, -0.07, 0.205);
    g.add(upsChassis, frontPanel, overloadLed, warningStripe);
  }
  return g;
}

/**
 * Builds subtle 3D attached Runner outfit accessories (without recoloring or tinting the Mixamo texture):
 * - LED Sprinter: sleek glowing cyan tech backpack + glowing shoulder strap + glowing cyan wristbands
 * - Kurta Tech Runner: warm saffron/gold collar scarf (stole) with draped front & back tails
 */
function attachMixamoRunnerAccessories(
  actor: MixamoActorController,
  profile: CharacterProfile,
  skin: SkinDefinition
): void {
  const isLedSprinter =
    skin.hasLedStrip || (profile.id === 'neon_smile' && !skin.hasKurtaButtons && !skin.hasScarf);

  if (actor.spineBone) {
    const spineMeterScale = actor.getBoneMeterScale(actor.spineBone);
    const holder = new THREE.Group();
    holder.scale.setScalar(spineMeterScale / 100);

    if (isLedSprinter) {
      const cyanColor = skin.ledColor && skin.id !== 'led_classic' ? skin.ledColor : 0x22d3ee;
      const packShellMat = new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.34,
        metalness: 0.25,
      });
      const packTrimMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.45,
        metalness: 0.18,
      });
      const cyanGlowMat = new THREE.MeshStandardMaterial({
        color: cyanColor,
        emissive: cyanColor,
        emissiveIntensity: 1.75,
        roughness: 0.18,
      });

      // Sleek matte-dark sculpted tech backpack on upper back
      const packMain = new THREE.Mesh(new THREE.BoxGeometry(24, 30, 11), packShellMat);
      packMain.position.set(0, 3, -17.5);
      packMain.castShadow = true;
      holder.add(packMain);

      const packCap = new THREE.Mesh(new THREE.BoxGeometry(20, 7, 12.5), packTrimMat);
      packCap.position.set(0, 16, -16.8);
      holder.add(packCap);

      // Glowing cyan twin vertical LED bars + central reactor ring on backpack
      for (const side of [-1, 1]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 22, 1.8), cyanGlowMat);
        bar.position.set(side * 8.6, 3, -23.2);
        holder.add(bar);
      }
      const coreRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 1.05, 10, 20), cyanGlowMat);
      coreRing.position.set(0, 5, -23.3);
      holder.add(coreRing);

      // Subtle glowing cyan collar/shoulder runner harness visible from front Title Screen
      const shoulderCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-12, 16, -14),
        new THREE.Vector3(-15, 20, 1),
        new THREE.Vector3(-12, 13, 14.5),
        new THREE.Vector3(0, 7, 16),
        new THREE.Vector3(12, 13, 14.5),
        new THREE.Vector3(15, 20, 1),
        new THREE.Vector3(12, 16, -14),
      ]);
      holder.add(new THREE.Mesh(new THREE.TubeGeometry(shoulderCurve, 26, 1.35, 8, false), cyanGlowMat));
    } else {
      // Warm saffron & gold collar scarf (stole) for Kurta Tech Runner
      const saffronColor = skin.hasScarf ? skin.accentColor : 0xf59e0b;
      const saffronMat = new THREE.MeshStandardMaterial({
        color: saffronColor,
        roughness: 0.72,
        metalness: 0.04,
      });
      const goldBorderMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0x92400e,
        emissiveIntensity: 0.25,
        roughness: 0.3,
        metalness: 0.22,
      });

      const collarWrap = new THREE.Mesh(new THREE.TorusGeometry(13.2, 3.1, 10, 24), saffronMat);
      collarWrap.rotation.x = Math.PI / 2 + 0.14;
      collarWrap.position.set(0, 19.5, 0.8);
      collarWrap.castShadow = true;
      holder.add(collarWrap);

      const goldCollarRim = new THREE.Mesh(new THREE.TorusGeometry(13.6, 0.85, 8, 24), goldBorderMat);
      goldCollarRim.rotation.x = Math.PI / 2 + 0.14;
      goldCollarRim.position.set(0, 17.6, 1.3);
      holder.add(goldCollarRim);

      // Front draped saffron stole tail over left chest
      const frontTail = new THREE.Mesh(new THREE.BoxGeometry(7.2, 24, 1.6), saffronMat);
      frontTail.position.set(9.2, 6.2, 14.2);
      frontTail.rotation.set(-0.08, 0.12, -0.06);
      frontTail.castShadow = true;
      holder.add(frontTail);

      const frontGoldHem = new THREE.Mesh(new THREE.BoxGeometry(7.4, 3.2, 1.8), goldBorderMat);
      frontGoldHem.position.set(9.5, -5.2, 14.6);
      holder.add(frontGoldHem);

      // Rear draped saffron stole tail over right shoulder (visible during gameplay chase!)
      const backTail = new THREE.Mesh(new THREE.BoxGeometry(7.6, 26, 1.6), saffronMat);
      backTail.position.set(-8.6, 5.4, -14.2);
      backTail.rotation.set(0.14, -0.1, 0.08);
      backTail.castShadow = true;
      holder.add(backTail);

      const backGoldHem = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.4, 1.8), goldBorderMat);
      backGoldHem.position.set(-9.1, -6.4, -15.4);
      holder.add(backGoldHem);
    }

    actor.spineBone.add(holder);
  }

  // Glowing cyan tech wristbands on both forearms for LED Sprinter
  if (isLedSprinter) {
    const cyanColor = skin.ledColor && skin.id !== 'led_classic' ? skin.ledColor : 0x22d3ee;
    const bandBaseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.35,
      metalness: 0.22,
    });
    const bandGlowMat = new THREE.MeshStandardMaterial({
      color: cyanColor,
      emissive: cyanColor,
      emissiveIntensity: 1.9,
      roughness: 0.16,
    });

    for (const forearm of [actor.leftForeArmBone, actor.rightForeArmBone]) {
      if (!forearm) continue;
      const meterScale = actor.getBoneMeterScale(forearm);
      const wristHolder = new THREE.Group();
      wristHolder.scale.setScalar(meterScale / 100);
      // Mixamo ForeArm bone +Y runs from elbow toward wrist (~20–23cm)
      wristHolder.position.set(0, 0.19 * meterScale, 0);

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 3.8, 4.2, 16), bandBaseMat);
      const ledRing = new THREE.Mesh(new THREE.TorusGeometry(4.25, 0.8, 8, 18), bandGlowMat);
      ledRing.rotation.x = Math.PI / 2;
      wristHolder.add(cuff, ledRing);
      forearm.add(wristHolder);
    }
  }
}

/** Single steaming kulhad tea cup */
function createMiniKulhad(includeSaucer = true, scale = 1): {
  group: THREE.Group;
  liquid: THREE.Mesh;
  steamPuffs: THREE.Mesh[];
} {
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  if (includeSaucer) {
    const saucer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.12, 0.03, 18),
      new THREE.MeshStandardMaterial({ color: 0xfaf3e0, roughness: 0.25, metalness: 0.05 })
    );
    group.add(saucer);
  }

  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.085, 0.19, 18),
    new THREE.MeshStandardMaterial({ color: 0xc96c3b, roughness: 0.65 })
  );
  cup.position.y = 0.11;
  group.add(cup);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.015, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.205;
  group.add(rim);

  const liquid = new THREE.Mesh(
    new THREE.CircleGeometry(0.105, 18),
    new THREE.MeshStandardMaterial({
      color: 0xd98a3b,
      emissive: 0x5c2e08,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    })
  );
  liquid.rotation.x = -Math.PI / 2;
  liquid.position.y = 0.198;
  group.add(liquid);

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.015, 8, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xc96c3b, roughness: 0.65 })
  );
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.115, 0.115, 0);
  group.add(handle);

  const steamPuffs: THREE.Mesh[] = [];
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xfffdf5,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.042 + i * 0.01, 10, 10), steamMat);
    puff.position.set((i - 1) * 0.03, 0.28 + i * 0.11, 0);
    group.add(puff);
    steamPuffs.push(puff);
  }

  return { group, liquid, steamPuffs };
}

/** Tier 2: Cardboard 2-Cup Holder for Boss + Me */
function createTwoCupHolder(): THREE.Group {
  const g = new THREE.Group();
  const holder = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.09, 0.26),
    new THREE.MeshStandardMaterial({ color: 0xb08354, roughness: 0.85 })
  );
  holder.position.y = 0.045;
  g.add(holder);
  for (const x of [-0.14, 0.14]) {
    const cup = createMiniKulhad(false, 0.92).group;
    cup.position.set(x, 0.06, 0);
    g.add(cup);
  }
  return g;
}

/** Tier 3: Full 5-Cup Cardboard Tray for Boss + Me + 3 Needy Customers */
function createFiveCupTray(): THREE.Group {
  const g = new THREE.Group();
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.08, 0.48),
    new THREE.MeshStandardMaterial({ color: 0xa47449, roughness: 0.85 })
  );
  tray.position.y = 0.04;
  g.add(tray);
  const positions: [number, number][] = [
    [-0.2, -0.11],
    [0.2, -0.11],
    [-0.2, 0.11],
    [0.2, 0.11],
    [0, 0],
  ];
  for (const [cx, cz] of positions) {
    const cup = createMiniKulhad(false, 0.72).group;
    cup.position.set(cx, 0.05, cz);
    g.add(cup);
  }
  return g;
}

function createChaiHoverboard(): THREE.Group {
  const board = new THREE.Group();
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.09, 1.85),
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.45,
    })
  );
  deck.position.y = 0.14;
  deck.castShadow = true;
  board.add(deck);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.1, 1.72),
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    })
  );
  stripe.position.y = 0.145;
  board.add(stripe);

  const thrusterMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.85,
  });
  for (const z of [-0.62, 0.62]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.06, 16), thrusterMat);
    ring.position.set(0, 0.07, z);
    board.add(ring);
  }

  board.visible = false;
  return board;
}

export function createRunnerRig(
  profile: CharacterProfile,
  skin: SkinDefinition,
  faceTexture: THREE.Texture,
  contactShadowMap?: THREE.Texture
): RunnerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const proceduralGroup = new THREE.Group();
  bodyPivot.add(proceduralGroup);
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: profile.skinHex, roughness: 0.65 });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: skin.primaryColor,
    roughness: skin.hasGoldTrim ? 0.35 : 0.72,
    metalness: skin.hasGoldTrim ? 0.22 : 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: skin.accentColor,
    roughness: 0.32,
    metalness: skin.hasGoldTrim ? 0.22 : 0.15,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: skin.pantsColor, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171412, roughness: 0.84 });

  const shadowBlob = makeGroundShadowBlob(0.62, contactShadowMap);
  root.add(shadowBlob);

  // Torso group
  const torso = new THREE.Group();
  torso.position.y = 1.05;
  proceduralGroup.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.32), shirtMat);
  chest.position.y = 0.24;
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.3), pantsMat);
  hips.position.y = -0.14;
  hips.castShadow = true;
  torso.add(hips);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.33), trimMat);
  belt.position.y = -0.04;
  torso.add(belt);

  // Signature Black Embroidered Kurta placket & cream buttons
  if (skin.hasKurtaButtons) {
    const placket = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.44, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x2a2c32, roughness: 0.6 })
    );
    placket.position.set(0, 0.35, 0.165);
    torso.add(placket);

    const btnMat = new THREE.MeshStandardMaterial({
      color: 0xf4ead5,
      roughness: 0.3,
      metalness: 0.2,
    });
    for (let b = 0; b < 4; b++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.015, 10), btnMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, 0.48 - b * 0.095, 0.178);
      torso.add(btn);
    }

    const motifMat = new THREE.MeshStandardMaterial({
      color: 0x52555e,
      roughness: 0.5,
      metalness: 0.3,
    });
    for (const [mx, my] of [
      [-0.17, 0.42],
      [0.17, 0.42],
      [-0.15, 0.22],
      [0.15, 0.22],
      [-0.17, 0.04],
      [0.17, 0.04],
    ]) {
      const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), motifMat);
      diamond.scale.set(1, 1, 0.2);
      diamond.position.set(mx, my, 0.165);
      torso.add(diamond);
    }
  }

  if (skin.hasGoldTrim) {
    const trimStripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.62, 0.34), trimMat);
    trimStripe.position.y = 0.25;
    torso.add(trimStripe);
  }

  if (skin.hasLedStrip) {
    const ledMat = new THREE.MeshStandardMaterial({
      color: skin.ledColor ?? 0xfff0b0,
      emissive: skin.ledColor ?? 0xffe082,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    });
    const ledCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.32, 0.52, -0.02),
      new THREE.Vector3(-0.22, 0.56, 0.17),
      new THREE.Vector3(0.0, 0.38, 0.2),
      new THREE.Vector3(0.22, 0.56, 0.17),
      new THREE.Vector3(0.32, 0.52, -0.02),
    ]);
    torso.add(new THREE.Mesh(new THREE.TubeGeometry(ledCurve, 20, 0.028, 8, false), ledMat));

    if (skin.hasTwinLed) {
      const lowerLed = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.29, 0.28, 0.17),
        new THREE.Vector3(0, 0.16, 0.21),
        new THREE.Vector3(0.29, 0.28, 0.17),
      ]);
      torso.add(new THREE.Mesh(new THREE.TubeGeometry(lowerLed, 16, 0.022, 8, false), ledMat));
    }
  }

  if (skin.hasScarf) {
    const scarfMat = new THREE.MeshStandardMaterial({ color: skin.accentColor, roughness: 0.72 });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.055, 8, 20), scarfMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.56;
    torso.add(collar);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.05), scarfMat);
    tail.position.set(0.14, 0.32, -0.19);
    tail.rotation.x = 0.22;
    torso.add(tail);
  }

  // Visible 3D Masala Chai Stains on chest
  const stainMat = new THREE.MeshBasicMaterial({
    color: 0x9a4e1c,
    transparent: true,
    opacity: 0.92,
  });
  const chaiStainLight = new THREE.Mesh(new THREE.CircleGeometry(0.125, 16), stainMat);
  chaiStainLight.scale.set(1.15, 0.85, 1);
  chaiStainLight.position.set(0.08, 0.28, 0.178);
  chaiStainLight.visible = false;
  torso.add(chaiStainLight);

  const chaiStainHeavy = new THREE.Mesh(new THREE.CircleGeometry(0.18, 16), stainMat);
  chaiStainHeavy.scale.set(0.95, 1.32, 1);
  chaiStainHeavy.position.set(-0.07, 0.18, 0.18);
  chaiStainHeavy.visible = false;
  torso.add(chaiStainHeavy);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.14, 14), skinMat);
  neck.position.y = 0.62;
  torso.add(neck);

  // Head with golden-lit oval portrait likeness
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.98, 0.02);
  torso.add(headGroup);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.325, 24, 20), skinMat);
  skull.scale.set(0.96, 1.06, 0.68);
  skull.castShadow = true;
  skull.receiveShadow = true;
  headGroup.add(skull);

  const { plate: facePlate, material: faceMaterial } = createPhotoFacePlate(
    faceTexture,
    profile.skinHex,
    0.355
  );
  headGroup.add(facePlate);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), skinMat);
    ear.scale.set(0.55, 1.1, 0.7);
    ear.position.set(side * 0.33, -0.01, 0.02);
    headGroup.add(ear);
  }

  const backHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat
  );
  backHair.scale.set(1, 1, 0.76);
  backHair.position.set(0, 0.055, -0.055);
  backHair.rotation.x = -0.32;
  backHair.castShadow = true;
  headGroup.add(backHair);

  if (profile.hairStyle === 'spiky') {
    for (let i = 0; i < 11; i++) {
      const angle = (i / 10 - 0.5) * 2.05;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.17, 7), hairMat);
      spike.position.set(Math.sin(angle) * 0.24, 0.36 + Math.cos(angle) * 0.045, 0.02);
      spike.rotation.z = -angle * 0.55;
      spike.rotation.x = 0.22;
      headGroup.add(spike);
    }
  } else {
    for (let i = 0; i < 7; i++) {
      const angle = (i / 6 - 0.5) * 1.5;
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.1, 7), hairMat);
      tuft.position.set(Math.sin(angle) * 0.22, 0.35 + Math.cos(angle) * 0.03, 0.01);
      tuft.rotation.z = -angle * 0.4;
      headGroup.add(tuft);
    }
  }

  const sweatDrop = new THREE.Mesh(
    new THREE.ConeGeometry(0.055, 0.16, 10),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.6,
      roughness: 0.12,
    })
  );
  sweatDrop.position.set(0.32, 0.16, 0.26);
  sweatDrop.visible = false;
  headGroup.add(sweatDrop);

  const tearsGroup = new THREE.Group();
  tearsGroup.visible = false;
  headGroup.add(tearsGroup);

  const tearMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.92,
  });

  for (const side of [-1, 1]) {
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.56, 10), tearMat);
    stream.position.set(side * 0.11, -0.22, 0.34);
    stream.rotation.z = side * -0.14;
    tearsGroup.add(stream);
  }

  const tearDrops: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), tearMat);
    drop.scale.set(0.85, 1.35, 0.85);
    drop.position.set((i % 2 === 0 ? -1 : 1) * 0.12, -0.05 - Math.floor(i / 2) * 0.18, 0.355);
    tearsGroup.add(drop);
    tearDrops.push(drop);
  }

  const makeArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.37, 0.5, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.088, 0.28, 12), shirtMat);
    sleeve.position.y = -0.11;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.34, 12), skinMat);
    forearm.position.y = -0.38;
    forearm.castShadow = true;
    arm.add(forearm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 10), skinMat);
    hand.position.y = -0.57;
    arm.add(hand);
    return arm;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  const singleCup = createMiniKulhad(true, 1.0);
  const carriedCup = singleCup.group;
  carriedCup.position.set(0, -0.56, 0.22);
  carriedCup.visible = false;
  rightArm.add(carriedCup);

  const carriedTwoCup = createTwoCupHolder();
  carriedTwoCup.position.set(0, -0.56, 0.24);
  carriedTwoCup.visible = false;
  rightArm.add(carriedTwoCup);

  const carriedTray = createFiveCupTray();
  carriedTray.position.set(-0.08, -0.56, 0.28);
  carriedTray.visible = false;
  rightArm.add(carriedTray);

  const makeLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.155, 0.9, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.46, 12), pantsMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.078, 0.42, 12), pantsMat);
    shin.position.y = -0.62;
    shin.castShadow = true;
    leg.add(shin);
    const shoe = makeShoe(skin.shoeColor);
    shoe.position.y = -0.88;
    leg.add(shoe);
    return leg;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  proceduralGroup.add(leftLeg, rightLeg);

  const hoverboard = createChaiHoverboard();
  bodyPivot.add(hoverboard);

  const shieldAura = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 22, 18),
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.24,
      roughness: 0.15,
      depthWrite: false,
    })
  );
  shieldAura.position.y = 1.15;
  shieldAura.visible = false;
  bodyPivot.add(shieldAura);

  const magnetRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.22, 0.055, 10, 32),
    new THREE.MeshBasicMaterial({
      color: 0xf5c851,
      transparent: true,
      opacity: 0.85,
    })
  );
  magnetRing.rotation.x = Math.PI / 2;
  magnetRing.position.y = 1.05;
  magnetRing.visible = false;
  bodyPivot.add(magnetRing);

  const dashFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.62, 2.2, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  dashFlame.rotation.x = Math.PI / 2;
  dashFlame.position.set(0, 1.08, 1.25);
  dashFlame.visible = false;
  bodyPivot.add(dashFlame);

  return {
    root,
    bodyPivot,
    proceduralGroup,
    torso,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shieldAura,
    magnetRing,
    dashFlame,
    hoverboard,
    carriedCup,
    carriedTwoCup,
    carriedTray,
    carriedSteam: singleCup.steamPuffs,
    chaiStainLight,
    chaiStainHeavy,
    sweatDrop,
    tearsGroup,
    tearDrops,
    shadowBlob,
    faceMaterial,
    profile,
    skin,
  };
}

/**
 * Upgrades a RunnerRig to use Ch06_nonPBR.glb (~1.78m, feet at y=0) via SkeletonUtils.clone()
 * keeping its clean natural original texture, attaching ONLY the Runner portrait to mixamorigHead,
 * toggling 3D attached accessories (LED backpack/wristbands vs. Kurta saffron/gold scarf), and carried chai props.
 */
export function attachMixamoToRunnerRig(rig: RunnerRig, assets: MixamoAssetsBundle): void {
  if (rig.mixamo) return;

  const actor = cloneMixamoCharacter(assets, {
    preferredModel: 'ch06',
    targetHeightMeters: 1.78,
    initialClip: 'idle',
  });
  if (!actor) return;

  if (actor.headBone) {
    const headMeterScale = actor.getBoneMeterScale(actor.headBone);
    const portrait = createMixamoPortraitMedallion(
      rig.faceMaterial,
      rig.profile.skinHex,
      headMeterScale,
      0.355
    );
    actor.headBone.add(portrait);

    // Move expressive sweat/tears to Mixamo head bone
    const fxHolder = new THREE.Group();
    fxHolder.position.set(0, 0.11 * headMeterScale, 0.04 * headMeterScale);
    fxHolder.scale.setScalar(0.5 * headMeterScale);
    fxHolder.add(rig.sweatDrop, rig.tearsGroup);
    actor.headBone.add(fxHolder);
  }

  attachMixamoRunnerAccessories(actor, rig.profile, rig.skin);

  if (actor.spineBone) {
    const spineMeterScale = actor.getBoneMeterScale(actor.spineBone);
    // Keep carried chai cups upright and clearly visible in front-right carry position
    const chaiAnchor = new THREE.Group();
    chaiAnchor.position.set(-0.22 * spineMeterScale, 0, 0.32 * spineMeterScale);
    chaiAnchor.scale.setScalar(spineMeterScale);
    rig.carriedCup.position.set(0, 0, 0);
    rig.carriedTwoCup.position.set(0, 0, 0.02);
    rig.carriedTray.position.set(0.06, 0, 0.06);
    chaiAnchor.add(rig.carriedCup, rig.carriedTwoCup, rig.carriedTray);
    actor.spineBone.add(chaiAnchor);
  }

  rig.proceduralGroup.visible = false;
  rig.bodyPivot.add(actor.root);
  rig.mixamo = actor;
}

export function animateRunnerRig(
  rig: RunnerRig,
  opts: {
    mode: RunnerAnimMode;
    runTime: number;
    dt?: number;
    laneLean: number;
    carryingChai: boolean;
    chaiTier?: ChaiTier | null;
    stainLevel?: 0 | 1 | 2;
    hoverboardActive: boolean;
    rollProgress?: number;
    boostActive?: boolean;
  }
): void {
  const {
    mode,
    runTime,
    dt = 0.016,
    laneLean,
    carryingChai,
    chaiTier = 'boss_only',
    stainLevel = 0,
    hoverboardActive,
    rollProgress = 0,
    boostActive = false,
  } = opts;

  const canCarryProp =
    carryingChai &&
    mode !== 'crying_work' &&
    mode !== 'uturn_panic' &&
    mode !== 'sad_hungry' &&
    mode !== 'empty_pockets';

  rig.carriedCup.visible =
    canCarryProp && (chaiTier === 'boss_only' || chaiTier === 'udhaar' || !chaiTier);
  rig.carriedTwoCup.visible = canCarryProp && chaiTier === 'boss_and_me';
  rig.carriedTray.visible = canCarryProp && chaiTier === 'vip_tray';

  rig.chaiStainLight.visible = stainLevel >= 1;
  rig.chaiStainHeavy.visible = stainLevel >= 2;
  rig.sweatDrop.visible =
    mode === 'sad_embarrassed' || mode === 'scolded' || mode === 'empty_pockets';
  rig.hoverboard.visible = hoverboardActive && (mode === 'run' || mode === 'jump' || mode === 'stumble');
  rig.tearsGroup.visible = mode === 'crying_work';

  if (rig.sweatDrop.visible) {
    rig.sweatDrop.position.y = 0.18 - ((runTime * 0.45) % 0.12);
  }

  if (rig.carriedCup.visible) {
    rig.carriedSteam.forEach((puff, idx) => {
      const cycle = (runTime * 2.4 + idx * 0.35) % 1;
      puff.position.y = 0.24 + cycle * 0.34;
      puff.position.x = Math.sin(runTime * 5 + idx) * 0.04;
      const s = 0.65 + cycle * 0.75;
      puff.scale.set(s, s, s);
    });
  }

  // Mixamo skeletal animation path with smooth 0.15s–0.2s cross-fades
  if (rig.mixamo) {
    rig.bodyPivot.rotation.set(0, 0, 0);
    rig.bodyPivot.position.y =
      hoverboardActive && (mode === 'run' || mode === 'jump' || mode === 'stumble') ? 0.22 : 0;

    if (mode === 'stumble' || mode === 'uturn_panic') {
      rig.mixamo.play('stumble', {
        fade: 0.15,
        loopOnce: mode === 'stumble',
        timeScale: mode === 'uturn_panic' ? 1.35 : 1.15,
      });
      rig.bodyPivot.rotation.z = laneLean * 0.35;
    } else if (mode === 'slide' || rollProgress > 0.01) {
      rig.mixamo.play('slide', {
        fade: 0.15,
        loopOnce: true,
        timeScale: rollProgress > 0.01 ? 1.55 : 1.25,
      });
      rig.bodyPivot.rotation.z = laneLean * 0.32;
    } else if (mode === 'jump') {
      rig.mixamo.play('jump', { fade: 0.15, loopOnce: true, timeScale: 1.18 });
      rig.bodyPivot.rotation.z = laneLean * 0.52;
    } else if (mode === 'run') {
      if (hoverboardActive) {
        const hoverBob = Math.sin(runTime * 8) * 0.045;
        rig.bodyPivot.position.y = 0.24 + hoverBob;
        rig.bodyPivot.rotation.y = 0.28;
        rig.bodyPivot.rotation.z = laneLean * 0.56;
        rig.mixamo.play('idle', { fade: 0.18, loopOnce: false, timeScale: 1.1 });
      } else {
        rig.bodyPivot.rotation.z = laneLean * (boostActive ? 0.58 : 0.46);
        rig.mixamo.play('run', {
          fade: 0.16,
          loopOnce: false,
          timeScale: boostActive ? 1.48 : 1.18,
        });
      }
    } else {
      rig.mixamo.play('idle', { fade: 0.2, loopOnce: false, timeScale: 1.0 });
      if (mode === 'celebrate' || mode === 'happy_clink') {
        rig.bodyPivot.position.y = Math.abs(Math.sin(runTime * 5.5)) * 0.1;
      } else if (mode === 'crying_work') {
        rig.tearDrops.forEach((drop, idx) => {
          const side = idx % 2 === 0 ? -1 : 1;
          const cycle = (runTime * 2.8 + idx * 0.29) % 1;
          drop.position.set(
            side * (0.11 + cycle * 0.045),
            -0.02 - cycle * 0.56,
            0.355 + Math.sin(cycle * Math.PI) * 0.04
          );
          const s = 0.75 + (1 - cycle) * 0.55;
          drop.scale.set(s * 0.85, s * 1.35, s * 0.85);
        });
      }
    }

    rig.mixamo.update(dt);
    return;
  }

  rig.torso.rotation.set(0, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
  rig.bodyPivot.rotation.set(0, 0, 0);
  rig.bodyPivot.position.y = hoverboardActive && (mode === 'run' || mode === 'jump') ? 0.22 : 0;

  if (mode === 'idle') {
    const breath = Math.sin(runTime * 2.6);
    rig.torso.position.y = 1.05 + breath * 0.02;
    rig.leftArm.rotation.set(0.08, 0, 0.12);
    rig.rightArm.rotation.set(0.08, 0, -0.12);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    rig.headGroup.rotation.y = Math.sin(runTime * 1.4) * 0.14;
    return;
  }

  if (mode === 'empty_pockets') {
    const pat = Math.sin(runTime * 9.5);
    rig.torso.position.y = 1.03;
    rig.torso.rotation.x = 0.1;
    rig.headGroup.rotation.y = Math.sin(runTime * 4.5) * 0.26;
    rig.headGroup.rotation.x = 0.14;
    rig.leftArm.rotation.set(-0.45 + pat * 0.25, 0.25, -0.18);
    rig.rightArm.rotation.set(-0.45 - pat * 0.25, -0.25, 0.18);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    return;
  }

  if (mode === 'intro_grin') {
    const nod = Math.sin(runTime * 9.5) * 0.12;
    rig.torso.position.y = 1.05 + Math.abs(Math.sin(runTime * 6)) * 0.04;
    rig.headGroup.rotation.x = nod;
    rig.headGroup.rotation.y = Math.sin(runTime * 4) * 0.12;
    rig.leftArm.rotation.set(-0.55, 0, 0.25);
    rig.rightArm.rotation.set(-0.95, 0, -0.25);
    rig.leftLeg.rotation.set(0.15, 0, 0);
    rig.rightLeg.rotation.set(-0.15, 0, 0);
    return;
  }

  if (mode === 'uturn_panic') {
    const panicShake = Math.sin(runTime * 26);
    rig.torso.position.y = 1.08 + Math.abs(panicShake) * 0.06;
    rig.torso.rotation.x = -0.18;
    rig.headGroup.rotation.z = panicShake * 0.22;
    rig.leftArm.rotation.set(-2.65, 0, -0.45);
    rig.rightArm.rotation.set(-2.65, 0, 0.45);
    rig.leftLeg.rotation.set(panicShake * 0.65, 0, 0);
    rig.rightLeg.rotation.set(-panicShake * 0.65, 0, 0);
    return;
  }

  if (mode === 'crying_work') {
    const sob = Math.sin(runTime * 12.5);
    rig.torso.position.y = 0.88 + Math.abs(sob) * 0.03;
    rig.torso.rotation.x = 0.26;
    rig.headGroup.rotation.x = 0.14 + sob * 0.08;
    rig.headGroup.rotation.z = Math.sin(runTime * 5.2) * 0.14;
    rig.leftArm.rotation.set(-1.15 + Math.sin(runTime * 15) * 0.18, 0.15, 0.15);
    rig.rightArm.rotation.set(-1.35 + Math.cos(runTime * 11) * 0.22, -0.15, -0.25);
    rig.leftLeg.rotation.set(-1.2, 0, 0);
    rig.rightLeg.rotation.set(-1.2, 0, 0);

    rig.tearDrops.forEach((drop, idx) => {
      const side = idx % 2 === 0 ? -1 : 1;
      const cycle = (runTime * 2.8 + idx * 0.29) % 1;
      drop.position.set(
        side * (0.11 + cycle * 0.045),
        -0.02 - cycle * 0.56,
        0.355 + Math.sin(cycle * Math.PI) * 0.04
      );
      const s = 0.75 + (1 - cycle) * 0.55;
      drop.scale.set(s * 0.85, s * 1.35, s * 0.85);
    });
    return;
  }

  if (mode === 'happy_clink') {
    const cheer = Math.abs(Math.sin(runTime * 4.5));
    rig.torso.position.y = 1.06 + cheer * 0.08;
    rig.headGroup.rotation.z = Math.sin(runTime * 3) * 0.08;
    rig.leftArm.rotation.set(-0.35, 0, 0.25);
    rig.rightArm.rotation.set(-1.55 + Math.sin(runTime * 4.5) * 0.15, -0.25, -0.18);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    return;
  }

  if (mode === 'celebrate') {
    const hop = Math.abs(Math.sin(runTime * 6.5));
    rig.torso.position.y = 1.05 + hop * 0.16;
    rig.leftArm.rotation.set(-2.55, 0, 0.35);
    rig.rightArm.rotation.set(canCarryProp ? -1.45 : -2.55, 0, -0.35);
    rig.leftLeg.rotation.set(hop * 0.35, 0, 0);
    rig.rightLeg.rotation.set(-hop * 0.35, 0, 0);
    return;
  }

  if (mode === 'sad_hungry') {
    const sigh = Math.sin(runTime * 3.0);
    rig.torso.position.y = 1.01 + sigh * 0.015;
    rig.torso.rotation.x = 0.18;
    rig.headGroup.rotation.x = 0.26;
    rig.headGroup.rotation.y = 0.22;
    rig.leftArm.rotation.set(-0.78, 0.55, -0.28);
    rig.rightArm.rotation.set(-0.78, -0.55, 0.28);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    return;
  }

  if (mode === 'sad_embarrassed' || mode === 'scolded') {
    rig.torso.position.y = 1.0;
    rig.torso.rotation.x = 0.18;
    rig.headGroup.rotation.x = 0.24;
    rig.headGroup.rotation.y = Math.sin(runTime * 2.2) * 0.14;
    rig.leftArm.rotation.set(-0.25, 0.2, 0.1);
    rig.rightArm.rotation.set(-0.95, -0.25, 0.35);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    return;
  }

  // Distinct Fast-Drop Somersault Roll!
  if (rollProgress > 0.01) {
    rig.bodyPivot.position.y = 0.45 * Math.sin(rollProgress * Math.PI) - 0.12;
    rig.bodyPivot.rotation.x = -Math.PI * 2 * rollProgress;
    rig.bodyPivot.rotation.z = laneLean * 0.25;
    rig.torso.position.y = 0.92;
    rig.torso.rotation.x = 0.45;
    rig.leftLeg.rotation.set(-1.35, 0, 0);
    rig.rightLeg.rotation.set(-1.25, 0, 0);
    rig.leftArm.rotation.set(-1.1, 0.35, 0.3);
    rig.rightArm.rotation.set(-1.1, -0.35, -0.3);
    return;
  }

  if (mode === 'slide') {
    rig.bodyPivot.position.y = -0.36;
    rig.torso.position.y = 0.9;
    rig.torso.rotation.x = -0.95;
    rig.bodyPivot.rotation.z = laneLean * 0.32;
    rig.leftLeg.rotation.set(-1.35, 0, 0);
    rig.rightLeg.rotation.set(-1.05, 0, 0);
    rig.leftArm.rotation.set(-0.55, 0, 0.48);
    rig.rightArm.rotation.set(canCarryProp ? -0.95 : -0.55, 0, -0.48);
    return;
  }

  // Distinct energetic Jump Tuck
  if (mode === 'jump') {
    rig.torso.position.y = 1.14;
    rig.torso.rotation.x = 0.24;
    rig.bodyPivot.rotation.z = laneLean * 0.58;
    rig.leftLeg.rotation.set(-1.05, 0, 0.12);
    rig.rightLeg.rotation.set(0.62, 0, -0.1);
    rig.leftArm.rotation.set(-1.55, 0, 0.42);
    rig.rightArm.rotation.set(canCarryProp ? -1.35 : -1.05, 0, -0.38);
    return;
  }

  if (hoverboardActive) {
    const hoverBob = Math.sin(runTime * 8) * 0.045;
    rig.bodyPivot.position.y = 0.24 + hoverBob;
    rig.bodyPivot.rotation.y = 0.35;
    rig.bodyPivot.rotation.z = laneLean * 0.6;
    rig.torso.position.y = 1.04;
    rig.torso.rotation.x = 0.16;
    rig.leftArm.rotation.set(-0.45, 0, 0.65);
    rig.rightArm.rotation.set(canCarryProp ? -1.25 : -0.45, 0, -0.65);
    rig.leftLeg.rotation.set(0.22, 0, 0.14);
    rig.rightLeg.rotation.set(-0.22, 0, -0.14);
    return;
  }

  // Energetic sprint — with distinct aerodynamic Boost Lean when Kadak Boost / Tea Rush active!
  const freq = boostActive ? 19.5 : 15.5;
  const stride = Math.sin(runTime * freq);
  const bob = Math.abs(Math.cos(runTime * freq)) * (boostActive ? 0.13 : 0.1);
  rig.torso.position.y = 1.05 + bob;
  rig.torso.rotation.x = boostActive ? 0.36 : 0.17;
  rig.bodyPivot.rotation.z = laneLean * (boostActive ? 0.62 : 0.52);
  rig.leftLeg.rotation.set(stride * (boostActive ? 1.08 : 0.92), 0, 0);
  rig.rightLeg.rotation.set(-stride * (boostActive ? 1.08 : 0.92), 0, 0);
  rig.leftArm.rotation.set(-stride * (boostActive ? 1.05 : 0.85), 0, boostActive ? 0.28 : 0.16);
  rig.rightArm.rotation.set(
    canCarryProp ? -1.35 + Math.sin(runTime * freq) * 0.08 : stride * (boostActive ? 1.05 : 0.85),
    0,
    canCarryProp ? -0.1 : boostActive ? -0.28 : -0.16
  );
}

/**
 * 3D PC Solution Boss blended cleanly into the golden-hour lighting with grounded contact shadow.
 */
export function createBossRig(
  faceTexture: THREE.Texture,
  contactShadowMap?: THREE.Texture
): BossRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const proceduralGroup = new THREE.Group();
  bodyPivot.add(proceduralGroup);
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: BOSS_PROFILE.skinHex, roughness: 0.64 });
  const poloMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.58 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.45 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x222731, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a1919, roughness: 0.85 });

  root.add(makeGroundShadowBlob(0.66, contactShadowMap));

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.74, 0.36), poloMat);
  torso.position.y = 1.32;
  torso.castShadow = true;
  torso.receiveShadow = true;
  proceduralGroup.add(torso);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.38), trimMat);
  collar.position.set(0, 1.68, 0.01);
  proceduralGroup.add(collar);

  const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.03), trimMat);
  emblem.position.set(0.16, 1.44, 0.185);
  proceduralGroup.add(emblem);

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.88, 12), pantsMat);
    leg.position.set(side * 0.16, 0.5, 0);
    leg.castShadow = true;
    proceduralGroup.add(leg);
    const shoe = makeShoe(0x1f1b18);
    shoe.position.set(side * 0.16, 0, 0);
    proceduralGroup.add(shoe);
  }

  const makeBossArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.41, 1.58, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.098, 0.28, 12), poloMat);
    sleeve.position.y = -0.12;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.102, 0.055, 12), trimMat);
    cuff.position.y = -0.25;
    arm.add(cuff);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.072, 0.34, 12), skinMat);
    forearm.position.y = -0.42;
    forearm.castShadow = true;
    arm.add(forearm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), skinMat);
    hand.position.y = -0.6;
    arm.add(hand);
    return arm;
  };
  const leftArm = makeBossArm(-1);
  const rightArm = makeBossArm(1);
  proceduralGroup.add(leftArm, rightArm);

  const cupBuilt = createMiniKulhad(false, 1.15);
  const bossCup = cupBuilt.group;
  bossCup.position.set(0, -0.58, 0.18);
  bossCup.visible = false;
  rightArm.add(bossCup);

  const bossDripDrop = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 10, 10),
    new THREE.MeshStandardMaterial({
      color: 0xb45309,
      emissive: 0x78350f,
      emissiveIntensity: 0.4,
      roughness: 0.15,
    })
  );
  bossDripDrop.scale.set(0.8, 1.45, 0.8);
  bossDripDrop.visible = false;
  bodyPivot.add(bossDripDrop);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.04, 0.02);
  proceduralGroup.add(headGroup);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 20), skinMat);
  skull.scale.set(0.96, 1.07, 0.68);
  skull.castShadow = true;
  skull.receiveShadow = true;
  headGroup.add(skull);

  const { plate, material: faceMaterial } = createPhotoFacePlate(
    faceTexture,
    BOSS_PROFILE.skinHex,
    0.35
  );
  plate.position.set(0, 0.01, 0.255);
  headGroup.add(plate);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.33, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
    hairMat
  );
  hair.scale.set(1, 1, 0.76);
  hair.position.set(0, 0.05, -0.05);
  hair.rotation.x = -0.25;
  hair.castShadow = true;
  headGroup.add(hair);

  const angerAura = new THREE.Group();
  angerAura.visible = false;
  const redSteamMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.78,
  });
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.11 + (i % 2) * 0.04, 10, 10),
      redSteamMat
    );
    puff.position.set((i < 2 ? -1 : 1) * (0.42 + (i % 2) * 0.14), 2.15 + (i % 2) * 0.24, 0.05);
    angerAura.add(puff);
  }
  bodyPivot.add(angerAura);

  const praiseGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1.08, 28),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    })
  );
  praiseGlow.position.set(0, 1.4, -0.28);
  praiseGlow.visible = false;
  bodyPivot.add(praiseGlow);

  return {
    root,
    bodyPivot,
    proceduralGroup,
    headGroup,
    leftArm,
    rightArm,
    bossCup,
    bossCupLiquid: cupBuilt.liquid,
    bossDripDrop,
    angerAura,
    praiseGlow,
    faceMaterial,
  };
}

/**
 * Upgrades the PC Solution Boss to use Big-Vegas.glb (~1.85m, feet at y=0, clean natural untinted texture)
 * playing looping Idle.glb with ONLY the feathered Boss portrait attached to mixamorigHead.
 */
export function attachMixamoToBossRig(rig: BossRig, assets: MixamoAssetsBundle): void {
  if (rig.mixamo) return;

  const actor = cloneMixamoCharacter(assets, {
    preferredModel: 'bigVegas',
    targetHeightMeters: 1.85,
    initialClip: 'idle',
  });
  if (!actor) return;

  if (actor.headBone) {
    const headMeterScale = actor.getBoneMeterScale(actor.headBone);
    const isBigVegas = actor.modelKey === 'bigVegas';
    const portrait = createMixamoPortraitMedallion(
      rig.faceMaterial,
      BOSS_PROFILE.skinHex,
      headMeterScale,
      0.355,
      isBigVegas ? 0.158 : 0.102,
      isBigVegas ? 0.198 : 0.132,
      isBigVegas ? 0.51 : 0.41
    );
    actor.headBone.add(portrait);
  }

  if (actor.rightHandBone) {
    const handMeterScale = actor.getBoneMeterScale(actor.rightHandBone);
    const cupHolder = new THREE.Group();
    cupHolder.position.set(0, 0.08 * handMeterScale, 0.08 * handMeterScale);
    cupHolder.scale.setScalar(handMeterScale);
    rig.bossCup.position.set(0, 0, 0);
    cupHolder.add(rig.bossCup);
    actor.rightHandBone.add(cupHolder);
  }

  // Offset idle phase slightly so Boss doesn't breathe in exact sync with Runner
  actor.actions.idle.time = 2.4;

  rig.proceduralGroup.visible = false;
  rig.bodyPivot.add(actor.root);
  rig.mixamo = actor;
}

export function animateBossRig(rig: BossRig, mode: BossAnimMode, t: number, dt = 0.016): void {
  rig.angerAura.visible = mode === 'angry_work';
  rig.praiseGlow.visible = mode === 'praise' || mode === 'vip_party' || mode === 'double_clink';
  rig.bossCup.visible =
    mode === 'praise' ||
    mode === 'vip_party' ||
    mode === 'double_clink' ||
    mode === 'inspect_half_empty' ||
    mode === 'tilt_empty_drip';
  rig.bossCup.rotation.set(0, 0, 0);
  rig.bossCupLiquid.visible = mode !== 'tilt_empty_drip';
  rig.bossCupLiquid.position.y = mode === 'inspect_half_empty' ? 0.105 : 0.198;
  rig.bossDripDrop.visible = mode === 'tilt_empty_drip';

  rig.bodyPivot.position.y = 0;

  if (rig.mixamo) {
    rig.mixamo.play('idle', { fade: 0.2, loopOnce: false, timeScale: 1.0 });
    if (mode === 'praise' || mode === 'vip_party' || mode === 'double_clink') {
      rig.praiseGlow.rotation.z = t * 1.1;
      rig.bodyPivot.position.y = Math.abs(Math.sin(t * 4.5)) * 0.05;
    } else if (mode === 'tilt_empty_drip') {
      rig.bossCup.rotation.z = Math.PI;
      const dripCycle = (t * 0.85) % 1;
      rig.bossDripDrop.position.set(0.24, 1.56 - dripCycle * 1.38, 0.56);
      rig.bossDripDrop.scale.set(0.75, 1.0 + dripCycle * 0.7, 0.75);
    } else if (mode === 'angry_work') {
      rig.bodyPivot.position.y = Math.abs(Math.sin(t * 20)) * 0.05;
      rig.angerAura.children.forEach((child, idx) => {
        const cycle = (t * 2.2 + idx * 0.25) % 1;
        child.position.y = 2.0 + cycle * 0.65;
        const s = 0.7 + Math.sin(cycle * Math.PI) * 0.65;
        child.scale.set(s, s, s);
      });
    }
    rig.mixamo.update(dt);
    return;
  }

  rig.headGroup.rotation.set(0, 0, 0);

  if (mode === 'vip_party' || mode === 'double_clink') {
    const cheer = Math.abs(Math.sin(t * 4.8));
    rig.bodyPivot.position.y = cheer * 0.08;
    rig.leftArm.rotation.set(-2.15, 0, 0.35);
    rig.rightArm.rotation.set(-1.5 + Math.sin(t * 4.5) * 0.16, 0.25, -0.15);
    rig.praiseGlow.rotation.z = t * 1.1;
    rig.headGroup.rotation.z = Math.sin(t * 3.5) * 0.08;
    return;
  }

  if (mode === 'praise') {
    const sip = Math.sin(t * 2.8);
    rig.bodyPivot.position.y = Math.abs(sip) * 0.04;
    rig.leftArm.rotation.set(-2.15, 0, 0.3);
    rig.rightArm.rotation.set(-1.65 + sip * 0.18, 0.35, -0.15);
    rig.praiseGlow.rotation.z = t * 1.1;
    return;
  }

  if (mode === 'inspect_half_empty') {
    rig.leftArm.rotation.set(-0.6, 0.65, 0.25);
    rig.rightArm.rotation.set(-1.55, 0.25, -0.05);
    rig.bossCup.rotation.z = Math.sin(t * 3.2) * 0.22;
    rig.headGroup.rotation.y = Math.sin(t * 2.8) * 0.28;
    rig.headGroup.rotation.z = -0.12;
    return;
  }

  if (mode === 'tilt_empty_drip') {
    rig.leftArm.rotation.set(-0.55, 0.65, 0.28);
    rig.rightArm.rotation.set(-1.62, 0.35, 0);
    rig.bossCup.rotation.z = Math.PI;
    rig.headGroup.rotation.set(0.05, 0.25, 0);

    const dripCycle = (t * 0.85) % 1;
    rig.bossDripDrop.position.set(0.24, 1.56 - dripCycle * 1.38, 0.56);
    const scaleY = 1.0 + dripCycle * 0.7;
    rig.bossDripDrop.scale.set(0.75, scaleY, 0.75);
    return;
  }

  if (mode === 'scold') {
    rig.leftArm.rotation.set(-0.95, 0.55, 0.35);
    rig.rightArm.rotation.set(-1.35 + Math.sin(t * 11) * 0.28, -0.15, -0.18);
    rig.headGroup.rotation.y = Math.sin(t * 6.5) * 0.22;
    return;
  }

  if (mode === 'angry_work') {
    const shake = Math.sin(t * 24) * 0.05;
    rig.bodyPivot.position.y = Math.abs(shake) * 1.4;
    rig.headGroup.rotation.z = shake * 2.2;
    rig.leftArm.rotation.set(-1.75 + Math.sin(t * 14) * 0.25, 0.3, 0.22);
    rig.rightArm.rotation.set(-1.45, -0.45, -0.32);
    rig.angerAura.children.forEach((child, idx) => {
      const cycle = (t * 2.2 + idx * 0.25) % 1;
      child.position.y = 2.0 + cycle * 0.65;
      const s = 0.7 + Math.sin(cycle * Math.PI) * 0.65;
      child.scale.set(s, s, s);
    });
    return;
  }

  rig.leftArm.rotation.set(-0.22, 0, 0.14);
  rig.rightArm.rotation.set(-0.35 + Math.sin(t * 2.2) * 0.08, 0, -0.14);
  rig.headGroup.rotation.y = Math.sin(t * 1.2) * 0.18;
}

/**
 * Pack of 3 Expressive Chasing Customers with handheld tech props (BSOD laptop, jammed printer,
 * cracked glowing smartphone), floating overhead 3D sprite badges (💻!, 🖨️!, 💢), footstep dust puffs,
 * physical traffic knockback tumbling, and continuous sidewalk relay entries.
 */
export function createNeedyCustomerPack(contactShadowMap?: THREE.Texture): NeedyCustomerPack {
  const root = new THREE.Group();
  const configs = [
    {
      shirt: 0x2563eb,
      pants: 0x1e293b,
      skin: 0xc28a62,
      offsetX: -1.16,
      offsetZ: 0.45,
      prop: 'laptop',
      badge: '💻!' as const,
      badgeAccent: '#2563eb',
      phase: 0,
    },
    {
      shirt: 0xea580c,
      pants: 0x292524,
      skin: 0xb0764f,
      offsetX: 0.0,
      offsetZ: 0.0,
      prop: 'printer',
      badge: '🖨️!' as const,
      badgeAccent: '#ea580c',
      phase: 1.9,
    },
    {
      shirt: 0x7c3aed,
      pants: 0x1f2937,
      skin: 0xc99268,
      offsetX: 1.16,
      offsetZ: 0.55,
      prop: 'ups',
      badge: '💢' as const,
      badgeAccent: '#dc2626',
      phase: 3.7,
    },
  ] as const;

  const dustGeo = new THREE.SphereGeometry(0.18, 8, 8);
  const dustMat = new THREE.MeshBasicMaterial({
    color: 0xe8d5b8,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });

  const members: NeedyCustomerMember[] = configs.map((cfg, idx) => {
    const mRoot = new THREE.Group();
    const bodyPivot = new THREE.Group();
    const proceduralGroup = new THREE.Group();
    bodyPivot.add(proceduralGroup);
    mRoot.add(bodyPivot);

    const skinMat = new THREE.MeshStandardMaterial({ color: cfg.skin, roughness: 0.68 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: cfg.shirt, roughness: 0.72 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: cfg.pants, roughness: 0.8 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.85 });

    mRoot.add(makeGroundShadowBlob(0.54, contactShadowMap));

    const dustPuff = new THREE.Mesh(dustGeo, dustMat.clone());
    dustPuff.position.set(0, 0.14, 0.36);
    mRoot.add(dustPuff);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.28), shirtMat);
    torso.position.y = 1.22;
    torso.castShadow = true;
    torso.receiveShadow = true;
    proceduralGroup.add(torso);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.76, 0);
    proceduralGroup.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), skinMat);
    head.castShadow = true;
    headGroup.add(head);
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.23, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hairMat
    );
    hair.position.y = 0.03;
    headGroup.add(hair);

    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), whiteMat);
      eye.position.set(side * 0.08, 0.02, 0.195);
      headGroup.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), darkMat);
      pupil.position.set(side * 0.08, 0.02, 0.225);
      headGroup.add(pupil);
    }
    const mouth = new THREE.Mesh(
      new THREE.CircleGeometry(0.056, 12),
      new THREE.MeshBasicMaterial({ color: 0x6b1414 })
    );
    mouth.position.set(0, -0.08, 0.215);
    headGroup.add(mouth);

    // Floating crisp overhead 3D sprite badge (💻!, 🖨️!, 💢)
    const badgeTex = createChaserBadgeTexture(cfg.badge, cfg.badgeAccent);
    const badgeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: badgeTex,
        transparent: true,
        depthTest: false,
      })
    );
    badgeSprite.scale.set(0.48, 0.48, 1);
    badgeSprite.position.set(0, 2.28, 0);
    bodyPivot.add(badgeSprite);

    const makeLimb = (x: number, y: number, w: number, h: number, mat: THREE.Material) => {
      const g = new THREE.Group();
      g.position.set(x, y, 0);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(w, w * 0.85, h, 10), mat);
      mesh.position.y = -h * 0.45;
      mesh.castShadow = true;
      g.add(mesh);
      return g;
    };

    const leftArm = makeLimb(-0.32, 1.46, 0.075, 0.52, shirtMat);
    const rightArm = makeLimb(0.32, 1.46, 0.075, 0.52, shirtMat);
    const leftLeg = makeLimb(-0.14, 0.88, 0.09, 0.82, pantsMat);
    const rightLeg = makeLimb(0.14, 0.88, 0.09, 0.82, pantsMat);
    proceduralGroup.add(leftArm, rightArm, leftLeg, rightLeg);

    const chaiCup = createMiniKulhad(false, 0.9).group;
    chaiCup.position.set(0, -0.48, 0.16);
    chaiCup.visible = false;
    leftArm.add(chaiCup);

    if (cfg.prop === 'laptop') {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.04, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.35 })
      );
      base.position.set(0, -0.52, 0.14);
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.32, 0.03),
        new THREE.MeshStandardMaterial({
          color: 0x1d4ed8,
          emissive: 0x2563eb,
          emissiveIntensity: 0.95,
        })
      );
      screen.position.set(0, -0.37, 0.0);
      rightArm.add(base, screen);
    } else if (cfg.prop === 'printer') {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.28, 0.34),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
      );
      box.position.set(0, -0.48, 0.18);
      const paperJam = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.24, 0.03),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      paperJam.position.set(0, -0.27, 0.2);
      paperJam.rotation.z = 0.28;
      rightArm.add(box, paperJam);
    } else {
      // Cracked glowing smartphone held up angrily!
      const phoneBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.32, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.5 })
      );
      phoneBody.position.set(0, -0.46, 0.14);
      const phoneScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.15, 0.27),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      phoneScreen.position.set(0, -0.46, 0.165);
      const crack = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.025, 0.01),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      crack.position.set(0, -0.45, 0.17);
      crack.rotation.z = 0.65;
      rightArm.add(phoneBody, phoneScreen, crack);
    }

    mRoot.position.set(cfg.offsetX, 0, cfg.offsetZ);
    root.add(mRoot);

    return {
      root: mRoot,
      bodyPivot,
      proceduralGroup,
      headGroup,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      chaiCup,
      badgeSprite,
      dustPuff,
      propKind: cfg.prop,
      slotIndex: idx,
      baseOffsetX: cfg.offsetX,
      baseOffsetZ: cfg.offsetZ,
      phaseOffset: cfg.phase,
      status: 'chasing',
      worldX: cfg.offsetX,
      worldY: 0,
      worldZ: 4.5 + cfg.offsetZ,
      vx: 0,
      vy: 0,
      vz: 0,
      rotX: 0,
      rotZ: 0,
      respawnTimer: 0,
      sidewalkSide: idx % 2 === 0 ? -1 : 1,
    };
  });

  return { root, members };
}

function applyRandomizedChaserAppearance(
  member: NeedyCustomerMember,
  appearance: ChaserAppearanceConfig
): void {
  if (!member.mixamo) return;

  // Randomize height and width slightly (0.92–1.10) while preserving natural untinted Mixamo textures
  member.mixamo.root.scale.set(appearance.scaleX, appearance.scaleY, appearance.scaleZ);

  if (member.mixamo.headBone) {
    if (member.mixamoAccessoryGroup) {
      member.mixamo.headBone.remove(member.mixamoAccessoryGroup);
    }
    const headMeterScale = member.mixamo.getBoneMeterScale(member.mixamo.headBone);
    const isBigVegas = member.mixamo.modelKey === 'bigVegas';
    const holder = new THREE.Group();
    holder.scale.setScalar((headMeterScale / 100) * (isBigVegas ? 1.16 : 1.0));
    if (isBigVegas) {
      holder.position.set(0, 0.038 * headMeterScale, 0.015 * headMeterScale);
    }
    holder.add(createChaserHeadAccessory(appearance.accessory, appearance.accessoryColor));
    member.mixamo.headBone.add(holder);
    member.mixamoAccessoryGroup = holder;
    member.currentAccessory = appearance.accessory;
  }
}

/**
 * Upgrades all 3 pooled Chasing Customers to independent SkeletonUtils.clone() Mixamo instances
 * using Ch26_nonPBR.glb, Ch39_nonPBR.glb, and Big-Vegas.glb with their clean natural 3D faces/clothes
 * (NO photo portraits, NO color tinting), randomized proportions (0.92–1.10), random 3D head accessories,
 * looping Rifle-Run ('carry_run') animation, and broken repair props carried in front of Spine2 between both hands.
 */
export function attachMixamoToCustomerPack(
  pack: NeedyCustomerPack,
  assets: MixamoAssetsBundle
): void {
  const chaserModels: readonly MixamoModelKey[] = ['ch26', 'ch39', 'bigVegas'];
  const usedAccessories = new Set<ChaserAccessoryKind>();

  pack.members.forEach((m, idx) => {
    if (m.mixamo) return;

    const preferredModel = chaserModels[idx % chaserModels.length];
    const actor = cloneMixamoCharacter(assets, {
      preferredModel,
      targetHeightMeters: 1.78,
      initialClip: 'carry_run',
    });
    if (!actor) return;

    // Guarantee initial 3 chasers have distinct 3D head accessories & randomized proportions
    let appearance = generateChaserAppearance(idx);
    let tries = 0;
    while (usedAccessories.has(appearance.accessory) && tries < 6) {
      appearance = generateChaserAppearance(idx + tries + 1, Math.random, appearance.accessory);
      tries++;
    }
    usedAccessories.add(appearance.accessory);

    m.mixamo = actor;
    applyRandomizedChaserAppearance(m, appearance);

    // Stagger carry_run cycle phase so the 3 customers never sprint in robotic lockstep
    const carryDuration = Math.max(0.2, actor.actions.carry_run.getClip().duration);
    actor.actions.carry_run.time = ((idx * 0.31) % 1) * carryDuration;

    // Attach broken laptop, jammed printer, or UPS box cleanly to mixamorigSpine2 right between both raised hands
    const chestHost = actor.spineBone ?? actor.hipsBone;
    if (chestHost) {
      const chestMeterScale = actor.getBoneMeterScale(chestHost);
      const isBigVegas = actor.modelKey === 'bigVegas';
      const propHolder = new THREE.Group();
      propHolder.position.set(
        0,
        (isBigVegas ? 0.04 : 0.05) * chestMeterScale,
        (isBigVegas ? 0.42 : 0.36) * chestMeterScale
      );
      propHolder.rotation.set(0.08, 0, 0);
      propHolder.scale.setScalar(chestMeterScale);
      propHolder.add(createChaserRepairProp(m.propKind));
      chestHost.add(propHolder);
      m.mixamoRepairProp = propHolder;
    }

    // Move pacified chai cup onto left hand bone
    if (actor.leftHandBone) {
      const leftMeterScale = actor.getBoneMeterScale(actor.leftHandBone);
      const cupHolder = new THREE.Group();
      cupHolder.position.set(0, 0.08 * leftMeterScale, 0.08 * leftMeterScale);
      cupHolder.scale.setScalar(leftMeterScale);
      m.chaiCup.position.set(0, 0, 0);
      cupHolder.add(m.chaiCup);
      actor.leftHandBone.add(cupHolder);
    }

    m.proceduralGroup.visible = false;
    m.bodyPivot.add(actor.root);
  });
}

/** Resets all 3 chasers cleanly behind the player at run start or leg transition */
export function resetCustomerPackPhysics(
  pack: NeedyCustomerPack,
  targetX: number,
  baseZ: number
): void {
  pack.members.forEach((m, idx) => {
    m.status = 'chasing';
    m.worldX = targetX + m.baseOffsetX;
    m.worldY = 0;
    m.worldZ = baseZ + m.baseOffsetZ;
    m.vx = 0;
    m.vy = 0;
    m.vz = 0;
    m.rotX = 0;
    m.rotZ = 0;
    m.respawnTimer = 0;
    m.sidewalkSide = idx % 2 === 0 ? -1 : 1;
    m.root.visible = true;
    m.root.position.set(m.worldX, 0, m.worldZ);
    m.bodyPivot.rotation.set(0, 0, 0);
    m.mixamo?.play('carry_run', { fade: 0.16, loopOnce: false, timeScale: 1.14 + idx * 0.06 });
  });
}

/** Knocks a chaser tumbling hilariously backward out of the chase when hit by traffic/barrier */
export function knockOutChaser(member: NeedyCustomerMember, pushDirX = 1): void {
  if (member.status === 'tumbling') return;
  member.status = 'tumbling';
  member.vy = 6.6 + Math.random() * 1.8;
  member.vz = 11.5 + Math.random() * 4.0; // flies backward away from player!
  member.vx = (pushDirX >= 0 ? 1 : -1) * (2.6 + Math.random() * 2.4);
  member.rotX = 0;
  member.rotZ = 0;
  member.respawnTimer = 1.65 + Math.random() * 0.9;
  member.mixamo?.play('stumble', {
    fade: 0.15,
    loopOnce: true,
    timeScale: 1.25,
    forceRestart: true,
  });
}

/**
 * Spawns a fresh angry customer on the left/right flanking sidewalk slightly BEHIND or BESIDE the player
 * so they merge into the chase behind the runner—NEVER directly in front of the player's running lane!
 */
export function spawnSidewalkRelayChaser(
  member: NeedyCustomerMember,
  baseZ = 4.2,
  side?: -1 | 1
): void {
  const s: -1 | 1 = side ?? (Math.random() < 0.5 ? -1 : 1);
  member.status = 'sidewalk_enter';
  member.sidewalkSide = s;
  member.worldX = s * 5.35;
  member.worldY = 0.26;
  // Strictly >= 1.85 (behind/beside player at z=0) so relay chasers never ghost in front of the runner!
  member.worldZ = Math.max(1.85, baseZ + 0.35 + Math.random() * 1.9);
  member.vx = 0;
  member.vy = 0;
  member.vz = 0;
  member.rotX = 0;
  member.rotZ = 0;
  member.root.visible = true;
  member.root.position.set(member.worldX, member.worldY, member.worldZ);
  member.bodyPivot.rotation.set(0, 0, 0);

  // Give the newly arriving relay customer fresh randomized proportions and head accessory
  if (member.mixamo) {
    const freshAppearance = generateChaserAppearance(
      member.slotIndex + Math.floor(Math.random() * 3),
      Math.random,
      member.currentAccessory
    );
    applyRandomizedChaserAppearance(member, freshAppearance);
    member.mixamo.play('carry_run', { fade: 0.12, loopOnce: false, timeScale: 1.18 });
  }
}

export function animateNeedyCustomerPack(
  pack: NeedyCustomerPack,
  opts: {
    mode: CustomerPackMode;
    t: number;
    dt?: number;
    targetX: number;
    baseZ: number;
    runSpeed?: number;
  }
): void {
  const { mode, t, dt = 0.016, targetX, baseZ } = opts;
  if (mode === 'hidden') {
    pack.root.visible = false;
    return;
  }
  pack.root.visible = true;

  const hasChai = mode === 'pacified_follow' || mode === 'vip_sip_party';

  pack.members.forEach((m, idx) => {
    m.chaiCup.visible = hasChai;
    if (m.mixamoRepairProp) {
      m.mixamoRepairProp.visible = !hasChai;
    }
    const ph = t * 17.5 + m.phaseOffset;

    if (mode === 'vip_sip_party') {
      m.root.visible = true;
      m.badgeSprite.visible = false;
      m.dustPuff.visible = false;
      m.bodyPivot.rotation.set(0, 0, 0);
      m.root.rotation.y = idx === 0 ? 0.35 : idx === 2 ? -0.35 : 0;
      if (m.mixamo) {
        m.bodyPivot.position.y = Math.abs(Math.sin(t * 3 + idx)) * 0.03;
        m.mixamo.play('idle', { fade: 0.16, loopOnce: false, timeScale: 1.0 });
        m.mixamo.update(dt);
        return;
      }
      const sip = Math.sin(t * 2.5 + idx * 1.4);
      m.bodyPivot.position.y = Math.abs(Math.sin(t * 3 + idx)) * 0.04;
      m.headGroup.rotation.y = Math.sin(t * 2 + idx) * 0.22;
      m.leftArm.rotation.set(-1.45 + sip * 0.22, -0.2, 0.12);
      m.rightArm.rotation.set(-0.55, 0, -0.15);
      m.leftLeg.rotation.set(0, 0, 0);
      m.rightLeg.rotation.set(0, 0, 0);
      return;
    }

    if (mode === 'jealous_peek') {
      m.root.visible = true;
      m.badgeSprite.visible = true;
      m.dustPuff.visible = false;
      m.bodyPivot.rotation.set(0, 0, 0);
      m.root.rotation.y = 0.55;
      m.bodyPivot.position.y = 0;
      if (m.mixamo) {
        m.mixamo.play('idle', { fade: 0.16, loopOnce: false, timeScale: 1.0 });
        m.mixamo.update(dt);
        return;
      }
      m.headGroup.rotation.y = -0.35 + Math.sin(t * 2.5 + idx) * 0.15;
      m.leftArm.rotation.set(-0.3, 0, 0.12);
      m.rightArm.rotation.set(-0.85, 0, -0.12);
      m.leftLeg.rotation.set(0, 0, 0);
      m.rightLeg.rotation.set(0, 0, 0);
      return;
    }

    if (mode === 'pacified_follow') {
      m.root.visible = true;
      m.badgeSprite.visible = false;
      m.dustPuff.visible = false;
      m.bodyPivot.rotation.set(0, 0, 0);
      m.worldX = targetX + m.baseOffsetX * 1.15 + Math.sin(t * 2 + idx) * 0.2;
      m.worldY = 0;
      m.worldZ = baseZ + m.baseOffsetZ;
      m.root.position.set(m.worldX, 0, m.worldZ);
      m.root.rotation.y = Math.PI;
      if (m.mixamo) {
        m.bodyPivot.position.y = 0;
        m.mixamo.play('run', { fade: 0.14, loopOnce: false, timeScale: 0.78 });
        m.mixamo.update(dt);
        return;
      }
      const calmPh = t * 9.5 + m.phaseOffset;
      const stride = Math.sin(calmPh);
      m.bodyPivot.position.y = Math.abs(Math.cos(calmPh)) * 0.06;
      m.headGroup.rotation.y = Math.sin(t * 2.8 + idx) * 0.14;
      m.leftLeg.rotation.set(stride * 0.52, 0, 0);
      m.rightLeg.rotation.set(-stride * 0.52, 0, 0);
      m.leftArm.rotation.set(-1.35 + Math.sin(t * 3 + idx) * 0.12, 0, 0.12);
      m.rightArm.rotation.set(-0.65 + stride * 0.2, 0, -0.15);
      return;
    }

    if (mode === 'search_confused') {
      m.root.visible = true;
      m.badgeSprite.visible = true;
      m.dustPuff.visible = false;
      m.bodyPivot.rotation.set(0, 0, 0);
      m.root.position.set(
        targetX + m.baseOffsetX * 1.45 + Math.sin(t * 2.1 + idx * 2) * 0.55,
        0,
        baseZ + m.baseOffsetZ
      );
      m.root.rotation.y = Math.PI + Math.sin(t * 2.6 + idx * 1.7) * 0.85;
      if (m.mixamo) {
        m.bodyPivot.position.y = 0;
        m.mixamo.play('idle', { fade: 0.16, loopOnce: false, timeScale: 1.1 });
        m.mixamo.update(dt);
        return;
      }
      m.bodyPivot.position.y = Math.abs(Math.sin(t * 4.5 + idx)) * 0.04;
      m.headGroup.rotation.y = Math.sin(t * 4.8 + idx * 1.3) * 0.65;
      m.leftArm.rotation.set(-0.7, 0, 0.55);
      m.rightArm.rotation.set(-1.35 + Math.sin(t * 5 + idx) * 0.2, 0, -0.3);
      m.leftLeg.rotation.set(Math.sin(t * 4 + idx) * 0.25, 0, 0);
      m.rightLeg.rotation.set(-Math.sin(t * 4 + idx) * 0.25, 0, 0);
      return;
    }

    if (mode === 'overshoot_uturn' || mode === 'point_demanding') {
      m.root.visible = true;
      m.badgeSprite.visible = true;
      m.dustPuff.visible = false;
      m.bodyPivot.rotation.set(0, 0, 0);
      m.root.rotation.y =
        mode === 'overshoot_uturn'
          ? Math.PI + Math.sin(t * 14 + idx) * 0.45
          : idx === 0
            ? 0.5
            : idx === 2
              ? -0.5
              : 0;
      if (m.mixamo) {
        m.bodyPivot.position.y = 0;
        m.mixamo.play(mode === 'overshoot_uturn' ? 'stumble' : 'idle', {
          fade: 0.12,
          loopOnce: false,
          timeScale: mode === 'overshoot_uturn' ? 1.3 : 1.0,
        });
        m.mixamo.update(dt);
        return;
      }
      m.bodyPivot.position.y = Math.abs(Math.sin(t * 14 + idx)) * 0.12;
      m.leftArm.rotation.set(-2.2, 0, 0.38);
      m.rightArm.rotation.set(-2.3, 0, -0.38);
      m.leftLeg.rotation.set(mode === 'overshoot_uturn' ? Math.sin(t * 20 + idx) * 0.9 : 0, 0, 0);
      m.rightLeg.rotation.set(mode === 'overshoot_uturn' ? -Math.sin(t * 20 + idx) * 0.9 : 0, 0, 0);
      return;
    }

    // === ACTIVE CHASE MODE WITH PHYSICAL KNOCKBACK & BEHIND-PLAYER SIDEWALK RELAY ===
    m.badgeSprite.visible = true;
    m.badgeSprite.position.y = 2.28 + Math.sin(t * 8 + m.phaseOffset) * 0.08;

    if (m.status === 'tumbling') {
      // Hilarious flying tumble backward after colliding with oncoming traffic or heavy barrier!
      m.worldX += m.vx * dt;
      m.worldZ += m.vz * dt;
      m.vy -= 22.0 * dt;
      m.worldY += m.vy * dt;
      if (m.worldY < 0) {
        m.worldY = 0;
        m.vy = Math.abs(m.vy) * 0.38;
        m.vx *= 0.72;
      }
      m.rotX += 9.5 * dt;
      m.rotZ += (m.vx >= 0 ? -1 : 1) * 7.8 * dt;
      m.root.position.set(m.worldX, m.worldY, m.worldZ);
      m.bodyPivot.rotation.set(m.rotX, 0, m.rotZ);
      m.bodyPivot.position.y = 0.5;
      m.dustPuff.visible = false;

      if (m.mixamo) {
        m.mixamo.play('stumble', { fade: 0.06, loopOnce: true, timeScale: 1.25 });
        m.mixamo.update(dt);
      } else {
        m.leftArm.rotation.set(-2.6, 0, 0.8);
        m.rightArm.rotation.set(-2.6, 0, -0.8);
        m.leftLeg.rotation.set(0.9, 0, 0.35);
        m.rightLeg.rotation.set(-0.9, 0, -0.35);
      }

      m.respawnTimer -= dt;
      if (m.respawnTimer <= 0 || m.worldZ > 15) {
        spawnSidewalkRelayChaser(m, baseZ);
      }
      return;
    }

    if (m.status === 'sidewalk_enter') {
      // Fresh angry customer leaps off flanking sidewalk BESIDE/BEHIND player and merges directly into the chase!
      const desiredX = THREE.MathUtils.clamp(targetX + m.baseOffsetX, -3.5, 3.5);
      const desiredZ = Math.max(1.75, baseZ + m.baseOffsetZ);
      m.worldX = THREE.MathUtils.lerp(m.worldX, desiredX, Math.min(1, dt * 4.4));
      m.worldZ = THREE.MathUtils.lerp(m.worldZ, desiredZ, Math.min(1, dt * 4.8));
      m.worldY = Math.max(0, m.worldY - dt * 1.4);
      m.root.position.set(m.worldX, m.worldY, m.worldZ);

      // Angled leap inward from curb toward the runner's heels, never forward of z = 0
      const inwardBias = m.sidewalkSide > 0 ? -0.42 : 0.42;
      m.root.rotation.y = Math.PI + inwardBias * Math.min(1, Math.abs(m.worldX - desiredX) * 0.4);

      m.dustPuff.visible = true;
      const dCycle = (t * 4.5 + idx * 0.3) % 1;
      m.dustPuff.scale.setScalar(0.55 + dCycle * 0.8);
      m.dustPuff.position.set(0, 0.12 + dCycle * 0.16, 0.3);

      if (m.mixamo) {
        m.bodyPivot.rotation.set(0, 0, 0);
        m.bodyPivot.position.y = 0;
        m.mixamo.play('carry_run', { fade: 0.12, loopOnce: false, timeScale: 1.2 + idx * 0.05 });
        m.mixamo.update(dt);
      } else {
        m.bodyPivot.rotation.set(0.16, 0, 0);
        const stride = Math.sin(ph * 1.12);
        m.bodyPivot.position.y = Math.abs(Math.cos(ph * 1.12)) * 0.16;
        m.leftLeg.rotation.set(stride * 1.05, 0, 0);
        m.rightLeg.rotation.set(-stride * 1.05, 0, 0);
        m.leftArm.rotation.set(-2.45 + stride * 0.6, 0, 0.42);
        m.rightArm.rotation.set(-2.55 - stride * 0.52, 0, -0.36);
      }

      if (Math.abs(m.worldX - desiredX) < 0.45) {
        m.status = 'chasing';
        m.worldY = 0;
      }
      return;
    }

    // Active frantic sprint chase behind player with dust puffs!
    const swayX = Math.sin(t * 4.5 + m.phaseOffset) * 0.24;
    const goalX = THREE.MathUtils.clamp(targetX + m.baseOffsetX + swayX, -3.6, 3.6);
    const goalZ = baseZ + m.baseOffsetZ;
    m.worldX = THREE.MathUtils.lerp(m.worldX, goalX, Math.min(1, dt * 5.8));
    m.worldZ = THREE.MathUtils.lerp(m.worldZ, goalZ, Math.min(1, dt * 6.5));
    m.worldY = 0;

    m.root.position.set(m.worldX, 0, m.worldZ);
    m.root.rotation.y = Math.PI;

    if (m.mixamo) {
      m.bodyPivot.rotation.set(0, 0, Math.sin(t * 6.5 + m.phaseOffset) * 0.05);
      m.bodyPivot.position.y = 0;
      m.mixamo.play('carry_run', { fade: 0.14, loopOnce: false, timeScale: 1.14 + idx * 0.06 });
      m.mixamo.update(dt);
    } else {
      m.bodyPivot.rotation.set(0.18, 0, Math.sin(t * 7 + m.phaseOffset) * 0.08);
      const stride = Math.sin(ph);
      m.bodyPivot.position.y = Math.abs(Math.cos(ph)) * 0.17;
      m.headGroup.rotation.y = Math.sin(t * 7.5 + idx) * 0.26;
      m.leftLeg.rotation.set(stride * 1.12, 0, 0);
      m.rightLeg.rotation.set(-stride * 1.12, 0, 0);
      m.leftArm.rotation.set(-2.35 + stride * 0.65, 0, 0.4 + Math.sin(ph * 0.5) * 0.18);
      m.rightArm.rotation.set(-2.58 - stride * 0.52, 0, -0.34);
    }

    // Animated footstep dust puff
    m.dustPuff.visible = true;
    const dCycle = (t * 5.2 + m.phaseOffset) % 1;
    m.dustPuff.position.set(Math.sin(ph) * 0.18, 0.1 + dCycle * 0.22, 0.34 + dCycle * 0.38);
    const ds = 0.45 + Math.sin(dCycle * Math.PI) * 0.9;
    m.dustPuff.scale.setScalar(ds);
  });
}
