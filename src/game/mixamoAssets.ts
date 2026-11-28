import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export type MixamoClipKey = 'idle' | 'run' | 'carry_run' | 'jump' | 'slide' | 'stumble';

export type MixamoModelKey = 'ch06' | 'bigVegas' | 'ch26' | 'ch39';

export type ChaserAccessoryKind = 'turban' | 'spectacles' | 'cap' | 'mustache';

export interface MixamoModelTemplate {
  key: MixamoModelKey;
  scene: THREE.Group;
  naturalHeight: number;
  minY: number;
}

export interface MixamoAssetsBundle {
  models: Partial<Record<MixamoModelKey, MixamoModelTemplate>>;
  clips: Record<MixamoClipKey, THREE.AnimationClip>;
}

export interface MixamoPlayOptions {
  fade?: number;
  loopOnce?: boolean;
  timeScale?: number;
  forceRestart?: boolean;
}

export interface MixamoActorController {
  root: THREE.Group;
  modelRoot: THREE.Group;
  modelKey: MixamoModelKey;
  mixer: THREE.AnimationMixer;
  actions: Record<MixamoClipKey, THREE.AnimationAction>;
  currentClip: MixamoClipKey;
  headBone: THREE.Object3D | null;
  rightHandBone: THREE.Object3D | null;
  rightForeArmBone: THREE.Object3D | null;
  leftHandBone: THREE.Object3D | null;
  leftForeArmBone: THREE.Object3D | null;
  spineBone: THREE.Object3D | null;
  hipsBone: THREE.Object3D | null;
  clonedMaterials: THREE.MeshStandardMaterial[];
  play: (clip: MixamoClipKey, opts?: MixamoPlayOptions) => void;
  update: (dt: number) => void;
  /** Returns uniform local scale factor needed to place a 1-meter-unit child inside a given bone */
  getBoneMeterScale: (bone: THREE.Object3D) => number;
  dispose: () => void;
}

export interface ChaserAppearanceConfig {
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  accessory: ChaserAccessoryKind;
  accessoryColor: number;
}

const MIXAMO_MODEL_URLS: Record<MixamoModelKey, string> = {
  ch06: '/assets/aistudio/Ch06_nonPBR.glb',
  bigVegas: '/assets/aistudio/Big-Vegas.glb',
  ch26: '/assets/aistudio/Ch26_nonPBR.glb',
  ch39: '/assets/aistudio/Ch39_nonPBR.glb',
};

const MIXAMO_CLIP_URLS: Record<MixamoClipKey, string> = {
  idle: '/assets/aistudio/Idle.glb',
  run: '/assets/aistudio/Running.glb',
  carry_run: '/assets/aistudio/Rifle-Run.glb',
  jump: '/assets/aistudio/Running-Jump.glb',
  slide: '/assets/aistudio/Running-Slide.glb',
  stumble: '/assets/aistudio/Jogging-Stumble.glb',
};

const CHASER_ACCESSORIES: readonly ChaserAccessoryKind[] = [
  'turban',
  'spectacles',
  'cap',
  'mustache',
];

const CHASER_ACCESSORY_COLORS: readonly number[] = [
  0xf97316, // Marigold Saffron
  0x14b8a6, // Peacock Teal
  0xfacc15, // Royal Gold
  0xef4444, // Festive Crimson
  0x38bdf8, // Sky Cyan
  0xa855f7, // Vivid Violet
];

/** Normalizes Mixamo bone names like "mixamorig9:Head" or "mixamorigHead" for reliable matching */
export function normalizeBoneName(name: string): string {
  return name.replace(/[^a-z0-9]/gi, '').toLowerCase();
}

/** Returns true for Babylon/FBX helper scale-compensation wrapper nodes that should never be targeted as bones */
export function isScaleCompensationNode(name: string): boolean {
  return name.toLowerCase().includes('scalecompensation');
}

/**
 * Extracts the canonical Mixamo joint suffix (e.g. "mixamorig9:RightHand" -> "righthand",
 * "mixamorig:Hips" -> "hips") so shared animation clips retarget cleanly across different
 * Mixamo characters (Ch06, Big-Vegas, Ch26, Ch39) even when their bone prefixes differ.
 */
export function canonicalMixamoBoneKey(name: string): string {
  const norm = normalizeBoneName(name);
  return norm.replace(/^mixamorig\d*/, '');
}

/**
 * Strips horizontal (X and Z) root-motion displacement from the Hips .position track
 * while preserving vertical (Y) height bounce/jump/slide so gameplay movement stays in-lane.
 */
export function stripHorizontalRootMotion(clip: THREE.AnimationClip): THREE.AnimationClip {
  const cloned = clip.clone();
  for (const track of cloned.tracks) {
    if (!track.name.endsWith('.position')) continue;
    const targetPart = track.name.slice(0, -'.position'.length);
    const key = canonicalMixamoBoneKey(targetPart);
    if (key !== 'hips') continue;

    const values = track.values;
    if (values.length < 3) continue;
    const baseX = values[0];
    const baseZ = values[2];
    for (let i = 0; i < values.length; i += 3) {
      values[i] = baseX;
      values[i + 2] = baseZ;
    }
  }
  cloned.optimize();
  return cloned;
}

/**
 * Retargets a shared Mixamo AnimationClip onto a specific target skeleton's exact node names
 * and rest Hips height so clips exported on Ch06 drive Big-Vegas, Ch26, and Ch39 seamlessly.
 */
export function retargetClipForSkeleton(
  clip: THREE.AnimationClip,
  targetRoot: THREE.Object3D
): THREE.AnimationClip {
  const boneNameByKey = new Map<string, string>();
  let targetHipsRestY: number | null = null;
  let targetHipsRestX = 0;
  let targetHipsRestZ = 0;

  targetRoot.traverse((obj) => {
    if (!obj.name || isScaleCompensationNode(obj.name)) return;
    const key = canonicalMixamoBoneKey(obj.name);
    if (!key) return;
    if (!boneNameByKey.has(key)) {
      boneNameByKey.set(key, obj.name);
    }
    if (key === 'hips' && targetHipsRestY === null) {
      targetHipsRestX = obj.position.x;
      targetHipsRestY = obj.position.y;
      targetHipsRestZ = obj.position.z;
    }
  });

  const retargetedTracks: THREE.KeyframeTrack[] = [];
  for (const track of clip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx <= 0) continue;
    const srcNode = track.name.slice(0, dotIdx);
    const prop = track.name.slice(dotIdx);
    const key = canonicalMixamoBoneKey(srcNode);
    const dstNode = boneNameByKey.get(key);
    if (!dstNode) continue;

    const clonedTrack = track.clone();
    clonedTrack.name = `${dstNode}${prop}`;

    // Scale Hips vertical bounce proportionally to target skeleton's rest Hips height
    if (key === 'hips' && prop === '.position' && targetHipsRestY !== null) {
      const vals = clonedTrack.values;
      if (vals.length >= 3) {
        const srcBaseY = Math.abs(vals[1]) > 1e-4 ? vals[1] : 1;
        const yRatio = targetHipsRestY / srcBaseY;
        for (let i = 0; i < vals.length; i += 3) {
          vals[i] = targetHipsRestX;
          vals[i + 1] = vals[i + 1] * yRatio;
          vals[i + 2] = targetHipsRestZ;
        }
      }
    }

    retargetedTracks.push(clonedTrack);
  }

  return new THREE.AnimationClip(clip.name, clip.duration, retargetedTracks);
}

/**
 * Generates randomized height/width (0.92–1.10) and a randomized 3D head accessory
 * (without tinting the underlying Mixamo skin/clothes texture).
 */
export function generateChaserAppearance(
  slotIndex: number,
  rng: () => number = Math.random,
  excludeAccessory?: ChaserAccessoryKind
): ChaserAppearanceConfig {
  const randRange = (min: number, max: number) => min + rng() * (max - min);
  const scaleY = Number(randRange(0.92, 1.1).toFixed(3));
  const widthFactor = Number(randRange(0.92, 1.1).toFixed(3));
  const depthFactor = Number(
    THREE.MathUtils.clamp(widthFactor + randRange(-0.04, 0.04), 0.92, 1.1).toFixed(3)
  );

  const colorIdx =
    (Math.abs(slotIndex) * 2 + Math.floor(rng() * 2)) % CHASER_ACCESSORY_COLORS.length;
  const accessoryColor = CHASER_ACCESSORY_COLORS[colorIdx];

  const pool = excludeAccessory
    ? CHASER_ACCESSORIES.filter((a) => a !== excludeAccessory)
    : CHASER_ACCESSORIES;
  const accIdx = (Math.abs(slotIndex) + Math.floor(rng() * pool.length)) % pool.length;
  const accessory = pool[accIdx];

  return {
    scaleX: widthFactor,
    scaleY,
    scaleZ: depthFactor,
    accessory,
    accessoryColor,
  };
}

let cachedAssetsPromise: Promise<MixamoAssetsBundle | null> | null = null;
let cachedAssetsResolved: MixamoAssetsBundle | null = null;

export function getCachedMixamoAssets(): MixamoAssetsBundle | null {
  return cachedAssetsResolved;
}

/**
 * Safely fetches and parses a GLB binary file using GLTFLoader.parse(), verifying the glTF binary
 * magic header ("glTF") so missing optional character GLBs never throw parse errors or crash.
 */
async function loadGlbSafe(
  loader: GLTFLoader,
  url: string
): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] } | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    if (buffer.byteLength < 12) return null;
    // Check binary glTF magic: 0x46546C67 ('glTF')
    const magic = new DataView(buffer).getUint32(0, true);
    if (magic !== 0x46546c67) return null;

    return await new Promise((resolve, reject) => {
      loader.parse(buffer, '', resolve, reject);
    });
  } catch {
    return null;
  }
}

function measureModelBounds(scene: THREE.Group): { height: number; minY: number } {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  if (box.isEmpty()) {
    return { height: 1.8, minY: 0 };
  }
  const height = Math.max(0.25, box.max.y - box.min.y);
  return { height, minY: box.min.y };
}

/**
 * Loads the 6 shared Mixamo AnimationClips ONCE (discarding their extra scene meshes)
 * and loads the 4 character GLBs (Ch06, Big-Vegas, Ch26, Ch39) in parallel.
 * Missing optional character GLBs gracefully fall back to Ch06_nonPBR.glb; total failure returns null
 * so procedural rigs remain active as a silent fallback.
 */
export function loadMixamoAssets(): Promise<MixamoAssetsBundle | null> {
  if (cachedAssetsPromise) return cachedAssetsPromise;

  const loader = new GLTFLoader();
  cachedAssetsPromise = Promise.all([
    loadGlbSafe(loader, MIXAMO_MODEL_URLS.ch06),
    loadGlbSafe(loader, MIXAMO_MODEL_URLS.bigVegas),
    loadGlbSafe(loader, MIXAMO_MODEL_URLS.ch26),
    loadGlbSafe(loader, MIXAMO_MODEL_URLS.ch39),
    loadGlbSafe(loader, MIXAMO_CLIP_URLS.idle),
    loadGlbSafe(loader, MIXAMO_CLIP_URLS.run),
    loadGlbSafe(loader, MIXAMO_CLIP_URLS.carry_run),
    loadGlbSafe(loader, MIXAMO_CLIP_URLS.jump),
    loadGlbSafe(loader, MIXAMO_CLIP_URLS.slide),
    loadGlbSafe(loader, MIXAMO_CLIP_URLS.stumble),
  ])
    .then(([ch06, bigVegas, ch26, ch39, idle, run, carryRun, jump, slide, stumble]) => {
      const models: Partial<Record<MixamoModelKey, MixamoModelTemplate>> = {};

      const registerModel = (
        key: MixamoModelKey,
        gltf: { scene: THREE.Group; animations: THREE.AnimationClip[] } | null
      ) => {
        if (!gltf) return;
        const { height, minY } = measureModelBounds(gltf.scene);
        models[key] = {
          key,
          scene: gltf.scene,
          naturalHeight: height,
          minY,
        };
      };

      registerModel('ch06', ch06);
      registerModel('bigVegas', bigVegas);
      registerModel('ch26', ch26);
      registerModel('ch39', ch39);

      if (Object.keys(models).length === 0) {
        cachedAssetsResolved = null;
        return null;
      }

      // Extract ONLY AnimationClips from the shared animation GLBs (discarding their extra scene meshes)
      const pickClip = (
        gltf: { scene: THREE.Group; animations: THREE.AnimationClip[] } | null,
        fallbackName: string,
        fallbackClip?: THREE.AnimationClip
      ): THREE.AnimationClip => {
        const raw = gltf?.animations?.[0];
        if (!raw) return fallbackClip ? fallbackClip.clone() : new THREE.AnimationClip(fallbackName, 1, []);
        return stripHorizontalRootMotion(raw);
      };

      const runClip = pickClip(run, 'Running');
      const bundle: MixamoAssetsBundle = {
        models,
        clips: {
          idle: pickClip(idle, 'Idle'),
          run: runClip,
          carry_run: pickClip(carryRun, 'RifleRun', runClip),
          jump: pickClip(jump, 'RunningJump'),
          slide: pickClip(slide, 'RunningSlide'),
          stumble: pickClip(stumble, 'JoggingStumble'),
        },
      };
      cachedAssetsResolved = bundle;
      return bundle;
    })
    .catch(() => {
      cachedAssetsResolved = null;
      return null;
    });

  return cachedAssetsPromise;
}

const _worldScaleScratch = new THREE.Vector3();

/**
 * Clones a Mixamo material cleanly for an individual character instance so its original
 * baked skin & clothing texture renders naturally with zero color tinting or emissive wash.
 */
function cloneNaturalMixamoMaterial(
  source: THREE.Material,
  registry: THREE.MeshStandardMaterial[]
): THREE.Material {
  const cloned = source.clone();
  if (cloned instanceof THREE.MeshStandardMaterial) {
    cloned.color.setHex(0xffffff);
    cloned.emissive.setHex(0x000000);
    cloned.emissiveIntensity = 0;
    cloned.metalness = Math.min(0.15, cloned.metalness ?? 0);
    cloned.needsUpdate = true;
    registry.push(cloned);
  }
  return cloned;
}

/**
 * Clones a requested Mixamo model (falling back cleanly to ch06 if that specific model file isn't
 * uploaded yet) using SkeletonUtils.clone(), auto-scales to targetHeightMeters with feet grounded
 * at y = 0, clones clean untinted materials per instance, retargets all shared AnimationClips,
 * and binds its own AnimationMixer.
 */
export function cloneMixamoCharacter(
  assets: MixamoAssetsBundle,
  opts: {
    preferredModel: MixamoModelKey;
    targetHeightMeters?: number;
    initialClip?: MixamoClipKey;
  }
): MixamoActorController | null {
  const { preferredModel, targetHeightMeters = 1.78, initialClip = 'idle' } = opts;

  const template =
    assets.models[preferredModel] ??
    assets.models.ch06 ??
    Object.values(assets.models)[0];
  if (!template) return null;

  const wrapperRoot = new THREE.Group();
  const clonedScene = SkeletonUtils.clone(template.scene) as THREE.Group;

  // Auto-scale to requested height and ground feet strictly at y = 0
  const scaleFactor = targetHeightMeters / Math.max(0.25, template.naturalHeight);
  clonedScene.scale.multiplyScalar(scaleFactor);
  clonedScene.position.y -= template.minY * scaleFactor;
  wrapperRoot.add(clonedScene);
  wrapperRoot.updateMatrixWorld(true);

  let headBone: THREE.Object3D | null = null;
  let rightHandBone: THREE.Object3D | null = null;
  let rightForeArmBone: THREE.Object3D | null = null;
  let leftHandBone: THREE.Object3D | null = null;
  let leftForeArmBone: THREE.Object3D | null = null;
  let spineBone: THREE.Object3D | null = null;
  let hipsBone: THREE.Object3D | null = null;
  const clonedMaterials: THREE.MeshStandardMaterial[] = [];

  clonedScene.traverse((obj) => {
    if (obj.name && !isScaleCompensationNode(obj.name)) {
      const key = canonicalMixamoBoneKey(obj.name);
      if (!headBone && key === 'head') headBone = obj;
      if (!rightHandBone && key === 'righthand') rightHandBone = obj;
      if (!rightForeArmBone && key === 'rightforearm') rightForeArmBone = obj;
      if (!leftHandBone && key === 'lefthand') leftHandBone = obj;
      if (!leftForeArmBone && key === 'leftforearm') leftForeArmBone = obj;
      if (!hipsBone && key === 'hips') hipsBone = obj;
      if (key === 'spine2') {
        spineBone = obj;
      } else if (!spineBone && (key === 'spine1' || key === 'spine')) {
        spineBone = obj;
      }
    }

    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // Prevent SkinnedMesh bounding-sphere culling during jumps, slides, or knockback tumbles
      mesh.frustumCulled = false;

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => cloneNaturalMixamoMaterial(m, clonedMaterials));
      } else if (mesh.material) {
        mesh.material = cloneNaturalMixamoMaterial(mesh.material, clonedMaterials);
      }
    }
  });

  // Retarget shared clips to match this specific character skeleton's bone names & rest height
  const mixer = new THREE.AnimationMixer(clonedScene);
  const actions: Record<MixamoClipKey, THREE.AnimationAction> = {
    idle: mixer.clipAction(retargetClipForSkeleton(assets.clips.idle, clonedScene)),
    run: mixer.clipAction(retargetClipForSkeleton(assets.clips.run, clonedScene)),
    carry_run: mixer.clipAction(retargetClipForSkeleton(assets.clips.carry_run, clonedScene)),
    jump: mixer.clipAction(retargetClipForSkeleton(assets.clips.jump, clonedScene)),
    slide: mixer.clipAction(retargetClipForSkeleton(assets.clips.slide, clonedScene)),
    stumble: mixer.clipAction(retargetClipForSkeleton(assets.clips.stumble, clonedScene)),
  };

  actions.idle.setLoop(THREE.LoopRepeat, Infinity);
  actions.run.setLoop(THREE.LoopRepeat, Infinity);
  actions.carry_run.setLoop(THREE.LoopRepeat, Infinity);
  actions.jump.setLoop(THREE.LoopOnce, 1);
  actions.jump.clampWhenFinished = true;
  actions.slide.setLoop(THREE.LoopOnce, 1);
  actions.slide.clampWhenFinished = true;
  actions.stumble.setLoop(THREE.LoopOnce, 1);
  actions.stumble.clampWhenFinished = true;

  let currentClip: MixamoClipKey = initialClip;
  actions[initialClip].reset().play();

  const play = (clip: MixamoClipKey, playOpts: MixamoPlayOptions = {}): void => {
    const { fade = 0.16, loopOnce, timeScale = 1.0, forceRestart = false } = playOpts;
    const nextAction = actions[clip];
    if (!nextAction) return;

    nextAction.timeScale = timeScale;
    if (loopOnce !== undefined) {
      nextAction.setLoop(loopOnce ? THREE.LoopOnce : THREE.LoopRepeat, loopOnce ? 1 : Infinity);
      nextAction.clampWhenFinished = loopOnce;
    }

    if (clip === currentClip && !forceRestart) {
      if (!nextAction.isRunning()) {
        nextAction.play();
      }
      return;
    }

    const prevAction = actions[currentClip];
    nextAction.enabled = true;
    nextAction.reset();
    nextAction.setEffectiveWeight(1);
    nextAction.play();

    if (prevAction && prevAction !== nextAction) {
      prevAction.crossFadeTo(nextAction, fade, false);
    }
    currentClip = clip;
  };

  const getBoneMeterScale = (bone: THREE.Object3D): number => {
    wrapperRoot.updateMatrixWorld(true);
    bone.getWorldScale(_worldScaleScratch);
    const avgScale =
      (_worldScaleScratch.x + _worldScaleScratch.y + _worldScaleScratch.z) / 3;
    return avgScale > 1e-4 ? 1 / avgScale : 100;
  };

  return {
    root: wrapperRoot,
    modelRoot: clonedScene,
    modelKey: template.key,
    mixer,
    actions,
    get currentClip() {
      return currentClip;
    },
    set currentClip(val: MixamoClipKey) {
      currentClip = val;
    },
    headBone,
    rightHandBone,
    rightForeArmBone,
    leftHandBone,
    leftForeArmBone,
    spineBone,
    hipsBone,
    clonedMaterials,
    play,
    update: (dt: number) => {
      mixer.update(dt);
    },
    getBoneMeterScale,
    dispose: () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(clonedScene);
      for (const mat of clonedMaterials) {
        mat.dispose();
      }
    },
  };
}
