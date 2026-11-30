import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BOSS_PROFILE,
  CHARACTERS,
  ChaiTier,
  CurrencyKind,
  DifficultyId,
  EndingSfxKind,
  GamePhase,
  ObstacleKind,
  PlayerMood,
  PowerUpKind,
  RoadblockKind,
  RoadZoneKind,
  RunLeg,
  RunStats,
  SaveData,
  SKINS,
  StartPerkId,
  TurnAvailability,
  WeatherId,
} from './types';
import {
  CameraShakeState,
  ImpactSeverity,
  createCameraShakeState,
  stepCameraShake,
  triggerCameraShake,
} from './cameraShake';
import {
  SpeedBlurState,
  createSpeedBlurState,
  stepSpeedBlur,
} from './speedBlur';
import {
  CHAI_TIER_PRICES,
  checkMissedRoadblockTurn,
  checkObstacleHit,
  checkPotholeLaneHazard,
  checkRailwayTurnInput,
  checkTightGaliCollision,
  clampChaserXToValidLanes,
  computeGearStats,
  computeRunnerSpeed,
  createLaneClearanceTracker,
  evaluateBossVerdict,
  generateSegmentPattern,
  getChaiTierPrices,
  getDifficultyConfig,
  getDifficultyPhaseNumber,
  getLegStartPerk,
  getNextDifficulty,
  getStreetPhase,
  getWeatherConfig,
  isHeavyImpactObstacle,
  LANE_X,
  LaneClearanceTracker,
  MAX_TEA_HITS,
  purchaseStartPerk,
  resolveSegmentZone,
  resolveStreetHit,
  resolveTeaTasteTier,
  resolveTeaTierPurchase,
  rollRandomWeather,
  SECOND_WIND_COST,
  SECOND_WIND_WINDOW_SEC,
  SegmentZoneMeta,
  settleUdhaarWithRupees,
  settleUdhaarWithTechCoins,
} from './progression';
import {
  computeCrosswindSway,
  formatWeatherChallengeToast,
  getWeatherChallengeProfile,
} from './weatherChallenge';
import {
  WorldObstacleBox,
  WorldZoneSpan,
  evaluateTrafficManeuver,
  getOpenLanesAtWorldZ,
} from './laneOccupancy';
import { mapOutcomeToEndingKey } from './achievements';
import {
  createAsphaltRoadTextures,
  createBazaarFacadeTexture,
  createCoinEmblemTexture,
  createFragilePrinterBoxTexture,
  createKhataBookTexture,
  createLaptopRepairBannerTexture,
  createPCSolutionSignTextures,
  createRupeeCoinTexture,
  createSidewalkTexture,
  createSoftContactShadowTexture,
  createTeaShopSignTexture,
  createTechCoinTexture,
  createTurnSignTexture,
  loadPortraitCutoutTexture,
} from './textures';
import {
  animateBossRig,
  animateNeedyCustomerPack,
  animateRunnerRig,
  BossRig,
  createBossRig,
  createNeedyCustomerPack,
  createRunnerRig,
  knockOutChaser,
  NeedyCustomerPack,
  resetCustomerPackPhysics,
  RunnerAnimMode,
  RunnerRig,
} from './characterMesh';
import {
  BazaarTexturePack,
  createAsphaltShaderMaterial,
  createAssamRoadblockIntersection,
  createGoldenSkyDome,
  createObstacleMesh,
  createPCSolutionLandmark,
  createPotholeLaneClosureMesh,
  createPowerUpMesh,
  createRupeeCoinMesh,
  createSteamingTeaCupMesh,
  createStreetSegment,
  createTeaShopLandmark,
  createTechCoinMesh,
  createTightGaliOverlay,
  createWeatherEffectsRig,
  RoadblockIntersectionVisual,
  SEGMENT_LENGTH,
  setAsphaltWetness,
  updateSkyDomeTheme,
  updateWeatherEffectsRig,
  WeatherEffectsRig,
} from './worldBuilder';
import { GameAudio } from './audio';
import { HapticsManager } from './haptics';

export type MidRunCutsceneKind = 'tea_arrive' | 'tea_leave' | 'tea_spill_uturn';

interface ActiveObstacle {
  vehicleId: number;
  mesh: THREE.Group;
  kind: ObstacleKind;
  lane: number;
  targetLane: number;
  currentX: number;
  laneShiftCooldown: number;
  halfDepth: number;
  isMovingVehicle: boolean;
  brakeLights?: THREE.Group;
  currentTrafficSpeed: number;
  braking: boolean;
  brakeHornPlayed: boolean;
  passByPlayed: boolean;
  localZ: number;
  hit: boolean;
  nearMissed: boolean;
}

interface ActivePickup {
  mesh: THREE.Object3D;
  type: 'coin' | 'powerup';
  currencyKind?: CurrencyKind;
  currencyValue?: number;
  powerUpKind?: PowerUpKind;
  lane: number;
  baseY: number;
  collected: boolean;
}

interface SegmentRecord {
  group: THREE.Group;
  index: number;
  zone: SegmentZoneMeta;
  railwayVisual?: RoadblockIntersectionVisual;
  railwayBellPlayed?: boolean;
  railwayTurnCompleted?: boolean;
  railwayCrashed?: boolean;
  zoneAnnounced?: boolean;
  obstacles: ActiveObstacle[];
  pickups: ActivePickup[];
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  spin: number;
}

export interface EngineCallbacks {
  onPhaseChange: (phase: GamePhase) => void;
  onStatsChange: (stats: RunStats) => void;
  onSaveUpdate: (updater: (prev: SaveData) => SaveData) => void;
  onMidRunCutscene?: (kind: MidRunCutsceneKind) => void;
}

const PACIFIED_REMINDERS = [
  'Chai khatam hote hi mera Windows install kar dena!',
  'Mera printer bhi dekh lena bhai!',
  'Arre bhaiya, kadak chai hai! Bas Wi-Fi driver daal dena!',
];

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();

function createResilientWebGLRenderer(): THREE.WebGLRenderer {
  const attempts: THREE.WebGLRendererParameters[] = [
    {
      antialias: true,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    },
    {
      antialias: false,
      powerPreference: 'low-power',
      alpha: false,
      stencil: false,
      failIfMajorPerformanceCaveat: false,
    },
  ];
  let lastError: unknown;
  for (const opts of attempts) {
    try {
      return new THREE.WebGLRenderer(opts);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('THREE.WebGLRenderer: Error creating WebGL context.');
}

function isSoftwareContext(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
  if (!gl) return true;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class TempleRunEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private save: SaveData;
  private audio: GameAudio;
  private haptics: HapticsManager;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget | null = null;

  private skyDome: THREE.Mesh;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private weatherRig!: WeatherEffectsRig;

  private textures: BazaarTexturePack;
  private asphaltMaterial: THREE.MeshStandardMaterial;
  private faceTextures: Map<string, THREE.CanvasTexture> = new Map();
  private bossFaceTexture: THREE.CanvasTexture;

  private worldGroup: THREE.Group;
  private segments: SegmentRecord[] = [];
  private nextSegmentIndex = 0;
  private nextVehicleId = 1;
  private laneTracker: LaneClearanceTracker = createLaneClearanceTracker();

  private runner!: RunnerRig;
  private bossRig!: BossRig;
  private customerPack!: NeedyCustomerPack;
  private pcSolution!: { group: THREE.Group; workDesk: THREE.Group };
  private teaShop!: { group: THREE.Group; kettleSteam: THREE.Mesh[]; vendorHead: THREE.Mesh };
  private flyingCup!: THREE.Group;

  private particles: Particle[] = [];
  private particleGeo = new THREE.SphereGeometry(0.11, 8, 8);
  private speedStreakGroup = new THREE.Group();
  private speedStreaks: {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    baseX: number;
    baseY: number;
    speedScale: number;
  }[] = [];
  private speedBlur: SpeedBlurState = createSpeedBlurState();

  // Core game state
  private phase: GamePhase = 'title';
  private difficulty: DifficultyId = 'easy';
  private weather: WeatherId = 'clear';
  private weatherToastText: string | null = null;
  private weatherToastTimer = 0;
  private streetPhase = 1;
  private leg: RunLeg = 'to_teashop';
  private legDistance = 0;
  private customLegTarget: number | null = null;
  private totalDistance = 0;
  private persistedDistanceCursor = 0;
  private persistedLeg2TechCoins = 0;
  private score = 0;
  /** Leg 1 Indian Rupees (₹1 / ₹2 / ₹5 / ₹10) used ONLY at Sharma Chai Tapri */
  private leg1Rupees = 0;
  /** Leg 2 PC Tech Coins earned on return sprint (persisted to Shop & Gear bank) */
  private leg2TechCoins = 0;
  private chaiMoneyReadyTriggered = false;
  private chaiTier: ChaiTier | null = null;
  private pendingLeg2Tier: ChaiTier | null = null;
  private customersPacified = false;
  private inCoinDashLoop = false;
  private pacifiedChatterTimer = 5.0;
  private waitingForMidRunCutscene = false;

  private teaCupsCollected = 0;
  private teaHitsRemaining = MAX_TEA_HITS;
  private refillCount = 0;
  private elapsedSec = 0;
  private paidWithUdhaar = false;
  private udhaarPenaltySec = 0;
  private walkedBackEmptyHanded = false;

  private speed = 18.2;
  private speedMultiplier = 1;
  private teaRushTimer = 0;
  private teaRushMax = 4.5;
  private shields = 0;
  private maxShields = 0;
  private secondWindAvailable = false;
  private spillShieldAvailable = false;
  private rupeeSurgeTimer = 0;
  private turboHeadstartRemaining = 0;
  private secondWindWindowTimer = 0;

  // Special Indian street zone & 90° Assam roadblock turn state
  private activeZoneKind: RoadZoneKind = 'normal';
  private turnPromptDir: -1 | 1 | null = null;
  private turnAvailability: TurnAvailability | null = null;
  private turnRoadblockKind: RoadblockKind | null = null;
  private turnPromptUrgent = false;
  private turnVisualYaw = 0;
  private turnAnimTimer = 0;
  private turnAnimDuration = 0.35;
  private turnAnimDir: -1 | 1 = 1;

  // Needy Customer chase proximity
  private customerProximity = 0.25;
  private stumbleWarningTimer = 0;
  private runnerStumbleAnimTimer = 0;
  private invulnerableTimer = 0;

  // Ability & Collectible 3D Lane Power-Up state
  private abilityCooldown = 0;
  private abilityMaxCooldown = 15;
  private abilityActiveTimer = 0;
  private abilityActiveMax = 6;
  private storedPowerUp: PowerUpKind | null = null;
  private activePowerUpKind: PowerUpKind | null = null;
  private lastPowerUpLabel: string | null = null;
  private lastPowerUpAccent: string | null = null;
  private powerUpToastTimer = 0;

  // Cutscene timers
  private introTimer = 0;
  private uturnTimer = 0;
  private flyingCupVel = new THREE.Vector3();

  // Player kinematics
  private currentLane = 1;
  private playerX = 0;
  private playerY = 0;
  private velocityY = 0;
  private isSliding = false;
  private slideTimer = 0;
  private fastDropRollTimer = 0;
  private laneLean = 0;
  private runAnimTime = 0;
  private cameraShake: CameraShakeState = createCameraShakeState();
  private coinCombo = 0;
  private coinComboTimer = 0;
  private obstacleCalloutCooldown = 0;

  // Boss outcome & HUD callout state
  private bossVerdict: RunStats['bossVerdict'] = null;
  private playerMood: PlayerMood | null = null;
  private chaiConditionLabel = 'Fresh Hot Chai';
  private bossQuote: string | null = null;
  private stageBonusCoins = 0;
  private isNewBest = false;
  private bannerText: string | null = null;
  private bannerSubtext: string | null = null;
  private bannerTimer = 0;
  private calloutText: string | null = null;
  private calloutAccent: string | null = null;
  private calloutTimer = 0;

  // Camera state
  private camPos = new THREE.Vector3(0, 2.55, 6.45);
  private camLook = new THREE.Vector3(0.05, 2.55, -2.5);
  private currentFov = 56;

  // Loop & input state
  private disposed = false;
  private contextLost = false;
  private frameId = 0;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private pointerStart: { x: number; y: number; time: number } | null = null;
  private lastTapTime = 0;

  constructor(container: HTMLElement, initialSave: SaveData, callbacks: EngineCallbacks) {
    this.container = container;
    this.save = initialSave;
    this.callbacks = callbacks;
    this.audio = new GameAudio(initialSave.muted);
    this.haptics = new HapticsManager(initialSave.hapticsEnabled ?? true);

    this.renderer = createResilientWebGLRenderer();
    this.isSoftwareGl = isSoftwareContext(this.renderer.getContext());

    const isNarrowMobile = (container.clientWidth || window.innerWidth) < 768;
    const maxDpr = this.isSoftwareGl ? 1 : isNarrowMobile ? 1.5 : 2;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.className = 'touch-canvas';
    container.appendChild(this.renderer.domElement);

    this.difficulty = initialSave.difficulty ?? 'easy';
    this.streetPhase = getDifficultyPhaseNumber(this.difficulty);
    this.scene = new THREE.Scene();
    const firstDiff = getDifficultyConfig(this.difficulty);
    this.scene.background = new THREE.Color(firstDiff.fogColor);
    this.scene.fog = new THREE.FogExp2(firstDiff.fogColor, firstDiff.fogDensity);

    // Rich procedural sky dome tailored to Easy / Medium / Hard scenery
    this.skyDome = createGoldenSkyDome();
    updateSkyDomeTheme(
      this.skyDome,
      firstDiff.skyTop,
      firstDiff.fogColor,
      firstDiff.skyMid,
      firstDiff.sunDir
    );
    this.scene.add(this.skyDome);

    if (!this.isSoftwareGl) {
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
        this.scene.environment = this.envRT.texture;
        pmrem.dispose();
      } catch {
        this.envRT = null;
      }
    }

    const initAspect = width / Math.max(1, height);
    this.camera = new THREE.PerspectiveCamera(56, initAspect, 0.1, 175);
    this.currentFov = this.getResponsiveFov(56, 80);
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();
    const initTitleCam = this.computeTitleCameraTarget(0);
    this.camPos.copy(initTitleCam.pos);
    this.camLook.copy(initTitleCam.look);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Directional sun + rich sky/ground hemisphere bounce matched to selected difficulty scenery
    this.hemiLight = new THREE.HemisphereLight(firstDiff.hemiSky, firstDiff.hemiGround, 0.94);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(firstDiff.sunColor, firstDiff.sunIntensity);
    this.sunLight.position.set(16, 22, 18);
    this.scene.add(this.sunLight.target);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 85;
      this.sunLight.shadow.camera.left = -22;
      this.sunLight.shadow.camera.right = 22;
      this.sunLight.shadow.camera.top = 24;
      this.sunLight.shadow.camera.bottom = -20;
      this.sunLight.shadow.bias = -0.0004;
      this.sunLight.shadow.normalBias = 0.025;
      this.sunLight.shadow.radius = 3;
    }
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xffb86c, 0.72);
    this.rimLight.position.set(-12, 10, -16);
    this.scene.add(this.rimLight);

    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const roadTex = createAsphaltRoadTextures(aniso);
    this.asphaltMaterial = createAsphaltShaderMaterial(roadTex.map, roadTex.bumpMap);

    // Cohesive Terracotta, Teal, Cream, and Ochre Indian market palettes (ZERO harsh red 'LAPT' signage!)
    const facades = [
      createBazaarFacadeTexture(aniso, '#c96a4b', '#87432a', '#246669', 'SHREE PRINTERS'),
      createBazaarFacadeTexture(aniso, '#2f7e82', '#1d4f52', '#c88c32', 'METRO CABLES'),
      createBazaarFacadeTexture(aniso, '#ebd8b7', '#9e6b3b', '#335d6e', 'RAM & SSD MART'),
      createBazaarFacadeTexture(aniso, '#d49b3d', '#8c5a18', '#2a5f63', 'TONER REFILLS'),
      createBazaarFacadeTexture(aniso, '#b96d54', '#703828', '#3c6970', 'SHARMA XEROX'),
      createBazaarFacadeTexture(aniso, '#e2cca3', '#2d686c', '#b45c3c', 'BHARAT TECH'),
    ];
    // Text-free golden-lit architectural facades flanking PC Solution on the Title screen
    const titleFacades = [
      createBazaarFacadeTexture(aniso, '#c96a4b', '#7d3d28', '#266669'),
      createBazaarFacadeTexture(aniso, '#2f7e82', '#1d4d50', '#c99135'),
      createBazaarFacadeTexture(aniso, '#ebd8b7', '#9c6838', '#2f6c70'),
      createBazaarFacadeTexture(aniso, '#d49b3d', '#8a591a', '#9c4c34'),
    ];

    this.textures = {
      roadMap: roadTex.map,
      roadBump: roadTex.bumpMap,
      sidewalkMap: createSidewalkTexture(aniso),
      contactShadowMap: createSoftContactShadowTexture(),
      facades,
      titleFacades,
      pcSolution: createPCSolutionSignTextures(aniso),
      fragileBoxMap: createFragilePrinterBoxTexture(aniso),
      repairBannerMap: createLaptopRepairBannerTexture(aniso),
      teaShopSign: createTeaShopSignTexture(aniso),
      khataBookMap: createKhataBookTexture(aniso),
      coinMap: createCoinEmblemTexture(aniso),
      rupee1Map: createRupeeCoinTexture(aniso, 1),
      rupee2Map: createRupeeCoinTexture(aniso, 2),
      rupee5Map: createRupeeCoinTexture(aniso, 5),
      rupee10Map: createRupeeCoinTexture(aniso, 10),
      techCoinMap: createTechCoinTexture(aniso),
      turnLeftSign: createTurnSignTexture(aniso, 'left'),
      turnRightSign: createTurnSignTexture(aniso, 'right'),
      turnBothSign: createTurnSignTexture(aniso, 'both'),
    };

    for (const profile of CHARACTERS) {
      const tex = loadPortraitCutoutTexture(profile, aniso, (readyTex) => {
        if (this.save.selectedCharacter === profile.id && this.runner) {
          this.runner.faceMaterial.map = readyTex;
          this.runner.faceMaterial.emissiveMap = readyTex;
          this.runner.faceMaterial.needsUpdate = true;
        }
      });
      this.faceTextures.set(profile.id, tex);
    }

    this.bossFaceTexture = loadPortraitCutoutTexture(BOSS_PROFILE, aniso, (readyTex) => {
      if (this.bossRig) {
        this.bossRig.faceMaterial.map = readyTex;
        this.bossRig.faceMaterial.emissiveMap = readyTex;
        this.bossRig.faceMaterial.needsUpdate = true;
      }
    });

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.pcSolution = createPCSolutionLandmark(this.textures, this.asphaltMaterial);
    this.scene.add(this.pcSolution.group);

    this.teaShop = createTeaShopLandmark(this.textures, this.asphaltMaterial);
    this.teaShop.group.visible = false;
    this.scene.add(this.teaShop.group);

    this.bossRig = createBossRig(this.bossFaceTexture, this.textures.contactShadowMap);
    this.scene.add(this.bossRig.root);

    this.customerPack = createNeedyCustomerPack(this.textures.contactShadowMap);
    this.scene.add(this.customerPack.root);

    this.flyingCup = createSteamingTeaCupMesh();
    this.flyingCup.scale.setScalar(0.55);
    this.flyingCup.visible = false;
    this.scene.add(this.flyingCup);

    this.weatherRig = createWeatherEffectsRig();
    this.scene.add(this.weatherRig.root);

    this.initSpeedStreaks();
    this.scene.add(this.speedStreakGroup);

    this.rebuildRunnerMesh();
    this.resetWorldSegments();
    this.positionTitleShowcase();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.attachEventListeners();
    this.emitHud();

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private scheduleNextFrame(): void {
    if (this.disposed || this.contextLost) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed || this.contextLost) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && !gl.isContextLost() && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed || this.contextLost) {
          if (sync && !gl.isContextLost()) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private rebuildRunnerMesh(): void {
    const prevPos = this.runner ? this.runner.root.position.clone() : new THREE.Vector3(0, 0, 0);
    const prevRotY = this.runner ? this.runner.root.rotation.y : 0;
    if (this.runner) {
      this.scene.remove(this.runner.root);
    }
    const profile =
      CHARACTERS.find((c) => c.id === this.save.selectedCharacter) ?? CHARACTERS[0];
    const skin = SKINS.find((s) => s.id === this.save.equippedSkin) ?? SKINS[0];
    const faceTex = this.faceTextures.get(profile.id)!;
    this.runner = createRunnerRig(profile, skin, faceTex, this.textures.contactShadowMap);
    this.runner.root.position.copy(prevPos);
    this.runner.root.rotation.y = prevRotY;
    this.scene.add(this.runner.root);
  }

  private clearSegments(): void {
    for (const seg of this.segments) {
      this.worldGroup.remove(seg.group);
    }
    this.segments = [];
    this.nextSegmentIndex = 0;
    this.laneTracker = createLaneClearanceTracker();
  }

  private resetWorldSegments(): void {
    this.clearSegments();
    // Trailing backdrop segment covering z = +SEGMENT_LENGTH..0 so asphalt extends cleanly behind the chase camera from frame 0
    const trailingGroup = createStreetSegment(0, this.textures, this.asphaltMaterial);
    trailingGroup.position.z = SEGMENT_LENGTH;
    this.worldGroup.add(trailingGroup);
    this.segments.push({
      group: trailingGroup,
      index: -1,
      zone: { kind: 'normal' },
      obstacles: [],
      pickups: [],
    });

    for (let i = 0; i < 8; i++) {
      this.spawnNextSegment(-i * SEGMENT_LENGTH);
    }
  }

  private spawnNextSegment(zPos: number): void {
    const index = this.nextSegmentIndex++;
    const diffCfg = getDifficultyConfig(this.difficulty);
    const activeTarget = this.customLegTarget ?? diffCfg.legDistance;
    const spawnedDist = this.legDistance + Math.max(0, -zPos);
    const isTitlePhase = this.phase === 'title';
    const nearLandmark = this.phase === 'playing' && spawnedDist >= activeTarget - 54;
    const atLandmarkDoor = this.phase === 'playing' && spawnedDist >= activeTarget - 18;

    const zone = resolveSegmentZone(index, nearLandmark || isTitlePhase, Math.random);
    const prevSeg = this.segments[this.segments.length - 1];
    const prevZone1: SegmentZoneMeta | undefined =
      prevSeg && prevSeg.index === index - 1
        ? prevSeg.zone
        : index > 0
          ? resolveSegmentZone(index - 1, isTitlePhase)
          : undefined;
    const nextZone1 = resolveSegmentZone(
      index + 1,
      isTitlePhase || (this.phase === 'playing' && spawnedDist + SEGMENT_LENGTH >= activeTarget - 54)
    );
    const nextZone2 = resolveSegmentZone(
      index + 2,
      isTitlePhase || (this.phase === 'playing' && spawnedDist + SEGMENT_LENGTH * 2 >= activeTarget - 54)
    );

    const openTurnSides =
      zone.kind === 'railway_turn'
        ? {
            left: zone.turnAvailability === 'left' || zone.turnAvailability === 'both',
            right: zone.turnAvailability === 'right' || zone.turnAvailability === 'both',
          }
        : undefined;

    const segGroup = createStreetSegment(
      index,
      this.textures,
      this.asphaltMaterial,
      openTurnSides,
      zone.kind === 'tight_gali'
    );
    segGroup.position.z = zPos;

    let railwayVisual: RoadblockIntersectionVisual | undefined;

    if (zone.kind === 'pothole_lane' && zone.potholeLane !== undefined) {
      segGroup.add(createPotholeLaneClosureMesh(zone.potholeLane, zone.potholePart ?? 0));
    } else if (zone.kind === 'tight_gali' && zone.galiAllowedLanes) {
      segGroup.add(createTightGaliOverlay(zone.galiAllowedLanes, this.textures));
    } else if (zone.kind === 'railway_turn') {
      railwayVisual = createAssamRoadblockIntersection(
        zone.roadblockKind ?? 'train_crossing',
        zone.turnAvailability ?? 'both',
        this.textures,
        this.asphaltMaterial
      );
      segGroup.add(railwayVisual.group);
    }

    const pattern = generateSegmentPattern(index, this.streetPhase, Math.random, {
      leg: this.leg,
      difficulty: this.difficulty,
      weatherId: this.weather,
      laneTracker: this.laneTracker,
      zone,
      nextZone1,
      nextZone2,
      prevZone1,
      spawnedDistMeters: spawnedDist,
      legTargetDistanceMeters: activeTarget,
    });
    const obstacles: ActiveObstacle[] = [];
    const pickups: ActivePickup[] = [];

    if (!nearLandmark) {
      for (const spec of pattern.obstacles) {
        const built = createObstacleMesh(spec.kind, this.textures);
        const startX = LANE_X[spec.lane];
        built.mesh.position.set(startX, 0, spec.zOffset);
        segGroup.add(built.mesh);
        obstacles.push({
          vehicleId: this.nextVehicleId++,
          mesh: built.mesh,
          kind: spec.kind,
          lane: spec.lane,
          targetLane: spec.lane,
          currentX: startX,
          laneShiftCooldown: 0.45,
          halfDepth: built.halfDepth,
          isMovingVehicle: built.isMovingVehicle,
          brakeLights: built.brakeLights,
          currentTrafficSpeed: built.isMovingVehicle ? diffCfg.trafficSpeed : 0,
          braking: false,
          brakeHornPlayed: false,
          passByPlayed: false,
          localZ: spec.zOffset,
          hit: false,
          nearMissed: false,
        });
      }
    }

    if (!atLandmarkDoor) {
      for (const pSpec of pattern.pickups) {
        let mesh: THREE.Object3D;
        if (pSpec.type === 'powerup' && pSpec.powerUpKind) {
          mesh = createPowerUpMesh(pSpec.powerUpKind);
        } else if (pSpec.currencyKind === 'tech_coin') {
          mesh = createTechCoinMesh(this.textures.techCoinMap);
        } else if (pSpec.currencyKind === 'rupee_10') {
          mesh = createRupeeCoinMesh(this.textures.rupee10Map, 10);
        } else if (pSpec.currencyKind === 'rupee_5') {
          mesh = createRupeeCoinMesh(this.textures.rupee5Map, 5);
        } else if (pSpec.currencyKind === 'rupee_2') {
          mesh = createRupeeCoinMesh(this.textures.rupee2Map, 2);
        } else {
          mesh = createRupeeCoinMesh(this.textures.rupee1Map, 1);
        }
        mesh.position.set(LANE_X[pSpec.lane], pSpec.y, pSpec.zOffset);
        segGroup.add(mesh);
        pickups.push({
          mesh,
          type: pSpec.type,
          currencyKind: pSpec.currencyKind,
          currencyValue: pSpec.currencyValue,
          powerUpKind: pSpec.powerUpKind,
          lane: pSpec.lane,
          baseY: pSpec.y,
          collected: false,
        });
      }
    }

    this.worldGroup.add(segGroup);
    this.segments.push({ group: segGroup, index, zone, railwayVisual, obstacles, pickups });
  }

  private positionTitleShowcase(): void {
    this.pcSolution.group.visible = true;
    this.pcSolution.group.position.set(0, 0, -4.6);
    this.pcSolution.group.rotation.y = 0;
    this.pcSolution.workDesk.visible = false;

    this.teaShop.group.visible = false;
    this.flyingCup.visible = false;

    // Grounded 3D Runner & Boss standing cleanly on dark golden-lit asphalt in front of PC Solution
    this.runner.root.position.set(-1.22, 0, -0.45);
    this.runner.root.rotation.y = 0.16;

    this.bossRig.root.visible = true;
    this.bossRig.root.position.set(1.26, 0, -0.62);
    this.bossRig.root.rotation.y = -0.22;

    this.customerPack.root.visible = false;
  }

  private applyDifficultyScenery(diff: DifficultyId, weather: WeatherId = 'clear'): void {
    const cfg = getDifficultyConfig(diff);
    let skyTop = cfg.skyTop;
    let skyMid = cfg.skyMid;
    let fogColor = cfg.fogColor;
    let fogDensity = cfg.fogDensity;
    let sunColor = cfg.sunColor;
    let sunIntensity = cfg.sunIntensity;
    let hemiSky = cfg.hemiSky;
    let hemiGround = cfg.hemiGround;
    let wetness = 0;

    const weatherProfile = getWeatherChallengeProfile(weather);
    if (weather === 'monsoon') {
      skyTop = 0x243447;
      skyMid = 0x45586e;
      fogColor = 0x5c6f82;
      fogDensity = weatherProfile.fogDensityOverride ?? 0.0175;
      sunColor = 0xdbeafe;
      sunIntensity = 1.15;
      hemiSky = 0x8ea4bd;
      hemiGround = 0x323b45;
      wetness = 1.0;
    } else if (weather === 'summer_loo') {
      skyTop = 0x9c5a2c;
      skyMid = 0xd98a42;
      fogColor = 0xe6a15c;
      fogDensity = weatherProfile.fogDensityOverride ?? 0.0195;
      sunColor = 0xffc670;
      sunIntensity = 2.65;
      hemiSky = 0xffdfb0;
      hemiGround = 0x7c4a21;
      wetness = 0;
    } else if (weather === 'winter_fog') {
      skyTop = 0x7b98b8;
      skyMid = 0xbcd3e8;
      fogColor = 0xcfe1f0;
      fogDensity = weatherProfile.fogDensityOverride ?? 0.0315;
      sunColor = 0xe6f2ff;
      sunIntensity = 1.55;
      hemiSky = 0xdff0ff;
      hemiGround = 0x627385;
      wetness = 0.2;
    }

    this.scene.background = new THREE.Color(fogColor);
    updateSkyDomeTheme(this.skyDome, skyTop, fogColor, skyMid, cfg.sunDir);
    (this.scene.fog as THREE.FogExp2).color.setHex(fogColor);
    (this.scene.fog as THREE.FogExp2).density = fogDensity;
    this.sunLight.color.setHex(sunColor);
    this.sunLight.intensity = sunIntensity;
    this.hemiLight.color.setHex(hemiSky);
    this.hemiLight.groundColor.setHex(hemiGround);
    setAsphaltWetness(this.asphaltMaterial, wetness);
  }

  /** Live-previews Easy / Medium / Hard scenery lighting & sky dome immediately */
  public setDifficulty(diff: DifficultyId): void {
    this.difficulty = diff;
    this.streetPhase = getDifficultyPhaseNumber(diff);
    this.applyDifficultyScenery(diff, this.phase === 'playing' ? this.weather : 'clear');
    this.emitHud();
  }

  public updateSave(nextSave: SaveData): void {
    const needsRebuild =
      nextSave.selectedCharacter !== this.save.selectedCharacter ||
      nextSave.equippedSkin !== this.save.equippedSkin;
    const diffChanged = nextSave.difficulty !== this.difficulty;
    this.save = nextSave;
    this.audio.setMuted(nextSave.muted);
    const hapticsEnabled = nextSave.hapticsEnabled ?? true;
    this.haptics.setEnabled(hapticsEnabled);
    if (!hapticsEnabled) {
      this.cameraShake = createCameraShakeState();
    }
    if (needsRebuild) {
      this.rebuildRunnerMesh();
    }
    if (diffChanged && (this.phase === 'title' || this.phase === 'stageclear' || this.phase === 'caught')) {
      this.difficulty = nextSave.difficulty;
      this.streetPhase = getDifficultyPhaseNumber(this.difficulty);
      this.applyDifficultyScenery(this.difficulty, 'clear');
    }
    this.emitHud();
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  /** Pauses/resumes Web Audio & speechSynthesis cleanly when MP4 cutscenes play */
  public setExternalVideoPlaying(active: boolean): void {
    this.audio.setExternalVideoPlaying(active);
  }

  public prepareAudioUnlock(): void {
    this.audio.unlock();
  }

  public startRun(
    difficultyOverride?: DifficultyId | number,
    skipIntro = false,
    forcedWeather?: WeatherId
  ): void {
    this.audio.unlock();
    if (
      difficultyOverride === 'easy' ||
      difficultyOverride === 'medium' ||
      difficultyOverride === 'hard'
    ) {
      this.difficulty = difficultyOverride;
    } else {
      this.difficulty = this.save.difficulty ?? 'easy';
    }
    this.streetPhase = getDifficultyPhaseNumber(this.difficulty);
    const gear = computeGearStats(this.save.gearLevels);

    // Roll unpredictable Indian weather for every new run (or use explicit weather when specified)
    const rolledWeather = forcedWeather
      ? getWeatherConfig(forcedWeather)
      : rollRandomWeather();
    this.weather = rolledWeather.id;
    this.weatherToastText = formatWeatherChallengeToast(rolledWeather.forecastToast, this.weather);
    this.weatherToastTimer = 4.4;
    this.applyDifficultyScenery(this.difficulty, this.weather);
    this.waitingForMidRunCutscene = false;

    this.leg = 'to_teashop';
    this.legDistance = 0;
    this.customLegTarget = null;
    this.totalDistance = 0;
    this.persistedDistanceCursor = 0;
    this.persistedLeg2TechCoins = 0;
    this.score = 0;
    this.leg1Rupees = 0;
    this.leg2TechCoins = 0;
    this.chaiMoneyReadyTriggered = false;
    this.chaiTier = null;
    this.pendingLeg2Tier = null;
    this.customersPacified = false;
    this.inCoinDashLoop = false;
    this.pacifiedChatterTimer = 5.0;

    this.teaCupsCollected = 0;
    this.teaHitsRemaining = MAX_TEA_HITS;
    this.refillCount = 0;
    this.elapsedSec = 0;
    this.paidWithUdhaar = false;
    this.udhaarPenaltySec = 0;
    this.walkedBackEmptyHanded = false;

    this.teaRushTimer = 0;
    this.teaRushMax = gear.teaRushDuration;
    this.shields = 0;
    this.maxShields = 0;
    this.secondWindAvailable = false;
    this.spillShieldAvailable = false;
    this.rupeeSurgeTimer = 0;
    this.turboHeadstartRemaining = 0;
    this.secondWindWindowTimer = SECOND_WIND_WINDOW_SEC;
    this.activeZoneKind = 'normal';
    this.turnPromptDir = null;
    this.turnAvailability = null;
    this.turnRoadblockKind = null;
    this.turnPromptUrgent = false;
    this.turnVisualYaw = 0;
    this.turnAnimTimer = 0;
    this.abilityCooldown = 0;
    this.abilityMaxCooldown = 0;
    this.abilityActiveTimer = 0;
    this.abilityActiveMax = 6;
    this.storedPowerUp = null;
    this.activePowerUpKind = null;
    this.lastPowerUpLabel = null;
    this.lastPowerUpAccent = null;
    this.powerUpToastTimer = 0;

    this.customerProximity = 0.34;
    this.stumbleWarningTimer = 0;
    this.invulnerableTimer = 0;
    this.currentLane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.velocityY = 0;
    this.isSliding = false;
    this.slideTimer = 0;
    this.fastDropRollTimer = 0;
    this.laneLean = 0;
    this.cameraShake = createCameraShakeState();
    this.speedBlur = createSpeedBlurState();
    this.speedStreakGroup.visible = false;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.obstacleCalloutCooldown = 0;
    this.bossVerdict = null;
    this.playerMood = null;
    this.chaiConditionLabel = 'Fresh Hot Chai';
    this.bossQuote = null;
    this.stageBonusCoins = 0;
    this.isNewBest = false;
    this.flyingCup.visible = false;

    this.resetWorldSegments();

    if (skipIntro) {
      this.enterLeg1Playing();
      return;
    }

    this.positionTitleShowcase();
    this.runner.root.position.set(0, 0, 0.4);
    this.runner.root.rotation.y = 0;
    this.bossRig.root.position.set(2.05, 0, -1.6);
    this.customerPack.root.visible = true;
    resetCustomerPackPhysics(this.customerPack, 0, 4.8);
    this.introTimer = 1.25;
    this.setPhase('intro');
    this.showCallout('CHAI TIME! RUN!!', '#fbbf24');
    this.audio.speakLine('Jaldi chai le aa!', 'boss', true);
    this.emitHud();
  }

  private enterLeg1Playing(): void {
    this.pcSolution.group.visible = false;
    this.teaShop.group.visible = false;
    this.bossRig.root.visible = false;
    this.flyingCup.visible = false;

    this.runner.root.position.set(0, 0, 0);
    this.runner.root.rotation.y = Math.PI;
    this.customerPack.root.visible = true;
    this.customerProximity = 0.36;
    resetCustomerPackPhysics(this.customerPack, 0, 5.2);

    this.camPos.set(0, this.getGameplayChaseY(), this.getGameplayChaseZ());
    this.camLook.set(0, 1.55, -11);
    this.currentFov = this.getResponsiveFov(58, 80);
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();
    this.secondWindWindowTimer = SECOND_WIND_WINDOW_SEC;
    this.setPhase('playing');
    const diffCfg = getDifficultyConfig(this.difficulty);
    this.showBanner(
      `${diffCfg.label} · ${diffCfg.sceneryName}`,
      'Watch for Pothole Closures, Tight Galis & Assam Turns!'
    );
    this.emitHud();
  }

  /** Plays outcome-specific synthesized Web Audio SFX the moment the Boss Verdict / Ending Card appears */
  public playEndingCardSfx(kind: EndingSfxKind): void {
    this.audio.playEndingCardSfx(kind);
  }

  /** Settles an unpaid Sharma Chai Tapri Udhaar tab using Leg 1 Rupees right inside the Tea Shop */
  public settleUdhaarTabWithRupees(): boolean {
    this.audio.unlock();
    if (this.phase !== 'teashop') return false;
    const res = settleUdhaarWithRupees(this.save, this.leg1Rupees);
    if (!res.settled) return false;

    const spentRupees = Math.max(0, this.leg1Rupees - res.remainingRupees);
    this.leg1Rupees = res.remainingRupees;
    this.save = res.next;
    this.callbacks.onSaveUpdate((prev) => ({
      ...prev,
      rupeeBalance: Math.max(0, prev.rupeeBalance - spentRupees),
      udhaarCount: 0,
      udhaarOwedRupees: 0,
    }));
    this.audio.playPurchase();
    this.spawnBurst(0, 1.4, -1.2, 0x34d399, 16);
    this.emitHud();
    return true;
  }

  /** Settles an unpaid Sharma Chai Tapri Udhaar tab using saved PC Tech Coins (50 Tech Coins per ₹10 owed) */
  public settleUdhaarTabWithTechCoins(): boolean {
    this.audio.unlock();
    if (this.phase !== 'teashop') return false;
    const res = settleUdhaarWithTechCoins(this.save);
    if (!res.settled) return false;

    this.save = res.next;
    this.callbacks.onSaveUpdate((prev) => {
      const latest = settleUdhaarWithTechCoins(prev);
      return latest.settled ? latest.next : prev;
    });
    this.audio.playPurchase();
    this.spawnBurst(0, 1.4, -1.2, 0x38bdf8, 16);
    this.emitHud();
    return true;
  }

  /** Called when Udhaar is hard-refused (2 strikes unpaid) and player chooses to walk back empty-handed */
  public walkBackEmptyHanded(): void {
    if (this.phase !== 'teashop') return;
    this.audio.stopAllGameplayAudio();
    this.waitingForMidRunCutscene = false;
    this.bannerText = null;
    this.bannerSubtext = null;
    this.bannerTimer = 0;
    this.calloutText = null;
    this.calloutAccent = null;
    this.calloutTimer = 0;

    this.paidWithUdhaar = true;
    this.walkedBackEmptyHanded = true;
    this.bossVerdict = 'scolded';
    this.playerMood = 'sad_embarrassed';
    this.chaiConditionLabel = 'Empty-Handed';
    this.bossQuote =
      'Sharma Uncle ne tera udhaar band kar diya aur tu khaali haath wapas aa gaya?! Clear your ₹20 khata tab first!';
    this.stageBonusCoins = 0;

    const finalScore = Math.floor(this.score);
    const deltaDist = Math.max(0, Math.floor(this.totalDistance) - this.persistedDistanceCursor);
    this.persistedDistanceCursor += deltaDist;
    const endingKey = mapOutcomeToEndingKey('stageclear', this.bossVerdict);
    this.isNewBest = finalScore > this.save.bestScore;
    this.callbacks.onSaveUpdate((prev) => ({
      ...prev,
      totalDistance: prev.totalDistance + deltaDist,
      bestScore: Math.max(prev.bestScore, finalScore),
      bestDistance: Math.max(prev.bestDistance, Math.floor(this.totalDistance)),
      totalTeaCups: prev.totalTeaCups + this.teaCupsCollected,
      completedEndings:
        endingKey && !prev.completedEndings.includes(endingKey)
          ? [...prev.completedEndings, endingKey]
          : prev.completedEndings,
    }));

    this.positionTitleShowcase();
    this.emitHud();
    this.setPhase('stageclear');
  }

  /** Direct Tea Shop entry for automated URL inspection (?teashop=1) without visible debug UI */
  public openTeaShopDirect(rupees = 0): void {
    this.startRun(this.save.difficulty ?? 'easy', true);
    this.leg1Rupees = Math.max(0, Math.floor(rupees));
    this.enterTeaShopPitStop();
  }

  /**
   * Called from TeaShopModal for ₹10 (Boss Only), ₹20 (Boss + Me),
   * ₹50 (5-Cup Full Tray), OR Udhaar (1st strike +12s, 2nd shameless strike +18s, 3rd hard refusal).
   * Triggers /assets/aistudio/tea-shop-leave.mp4 before Leg 2 begins!
   */
  public selectChaiTierAndReturn(tier: ChaiTier): boolean {
    this.audio.unlock();
    if (this.phase !== 'teashop') return false;

    const result = resolveTeaTierPurchase({
      tier,
      runCoins: this.leg1Rupees,
      udhaarCount: this.save.udhaarCount,
      udhaarOwedRupees: this.save.udhaarOwedRupees,
    });

    if (!result.paid) return false;

    const spentRupees = Math.max(0, this.leg1Rupees - result.remainingRunCoins);
    this.leg1Rupees = result.remainingRunCoins;
    this.chaiTier = result.tier;
    this.pendingLeg2Tier = result.tier;
    this.paidWithUdhaar = result.usedUdhaar;
    this.udhaarPenaltySec = result.usedUdhaar ? result.timePenaltySec : 0;
    this.customersPacified = result.pacifiesCustomers;
    this.inCoinDashLoop = false;
    this.customLegTarget = null;

    if (result.usedUdhaar) {
      this.elapsedSec += result.timePenaltySec;
      this.save = {
        ...this.save,
        udhaarCount: result.nextUdhaarCount,
        udhaarOwedRupees: result.nextUdhaarOwedRupees,
      };
      this.callbacks.onSaveUpdate((prev) => ({
        ...prev,
        udhaarCount: result.nextUdhaarCount,
        udhaarOwedRupees: result.nextUdhaarOwedRupees,
      }));
    } else if (spentRupees > 0) {
      this.callbacks.onSaveUpdate((prev) => ({
        ...prev,
        rupeeBalance: Math.max(0, prev.rupeeBalance - spentRupees),
      }));
    }

    if (this.callbacks.onMidRunCutscene) {
      this.audio.stopAllGameplayAudio();
      this.waitingForMidRunCutscene = true;
      this.emitHud();
      this.callbacks.onMidRunCutscene('tea_leave');
      return true;
    }

    this.beginLeg2AfterLeaveCutscene();
    return true;
  }

  /** Resumes directly into Leg 2 (PC Tech Coin return sprint) after tea-shop-leave.mp4 finishes/skips */
  public beginLeg2AfterLeaveCutscene(): void {
    this.waitingForMidRunCutscene = false;
    const tier = this.pendingLeg2Tier ?? this.chaiTier ?? 'boss_only';
    this.pendingLeg2Tier = null;

    if (tier === 'udhaar') {
      this.audio.playBossScold();
    } else if (tier === 'vip_tray') {
      this.audio.playPurchase();
      this.audio.playCupClink();
      this.spawnBurst(0, 1.5, -1.2, 0x34d399, 26);
    } else if (tier === 'boss_and_me') {
      this.audio.playPurchase();
      this.audio.playCupClink();
      this.teaRushTimer = Math.max(this.teaRushTimer, 3.2);
      this.spawnBurst(0, 1.5, -1.2, 0xfacc15, 18);
    } else {
      this.audio.playPurchase();
    }

    // Launch Leg 2: Return Sprint back to PC Solution collecting PC Tech Coins!
    this.leg = 'to_pc_solution';
    this.legDistance = 0;
    this.teaHitsRemaining = MAX_TEA_HITS;
    this.shields = 0;
    this.maxShields = 0;
    this.spillShieldAvailable = false;
    this.secondWindAvailable = false;
    this.stumbleWarningTimer = 0;
    this.invulnerableTimer = 1.25;
    this.rupeeSurgeTimer = 0;
    this.secondWindWindowTimer = SECOND_WIND_WINDOW_SEC;
    this.customerProximity = this.customersPacified ? 0.2 : 0.44;
    this.pacifiedChatterTimer = 3.8;
    this.currentLane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.velocityY = 0;
    this.isSliding = false;
    this.fastDropRollTimer = 0;

    this.teaShop.group.visible = false;
    this.pcSolution.group.visible = false;
    this.bossRig.root.visible = false;
    this.runner.root.position.set(0, 0, 0);
    this.runner.root.rotation.y = Math.PI;
    this.customerPack.root.visible = true;
    resetCustomerPackPhysics(this.customerPack, 0, 5.2);

    this.resetWorldSegments();
    this.camPos.set(0, this.getGameplayChaseY(), this.getGameplayChaseZ());
    this.camLook.set(0, 1.55, -11);
    this.lastTimestamp = performance.now();
    this.setPhase('playing');

    if (tier === 'vip_tray') {
      this.showBanner(
        'FULL 5-CUP TRAY! CUSTOMERS PACIFIED!',
        'Collect glowing PC Tech Coins for Shop & Gear!'
      );
      this.showCallout('TECH COIN SPRINT!', '#22d3ee');
      this.audio.speakLine('Arre bhaiya, kadak chai hai!', 'happy_customer', true);
    } else if (tier === 'boss_and_me') {
      this.showBanner(
        '2 CUPS! BOSS + ME MORALE BOOST!',
        'Grab PC Tech Coins on the way back to PC Solution!'
      );
      this.showCallout('MORALE SPEED BOOST!', '#facc15');
    } else if (tier === 'udhaar') {
      const pen = this.udhaarPenaltySec || 12;
      this.showBanner(
        `UDHAAR CHAI (+${pen}s PENALTY!)`,
        'Grab PC Tech Coins & dash back before Boss gets mad!'
      );
      this.showCallout(`+${pen}s KHATA PENALTY!`, '#f97316');
    } else {
      this.showBanner(
        '1 CUP FOR BOSS! RETURN SPRINT!',
        'Protect the cup & collect glowing PC Tech Coins!'
      );
      this.showCallout('THEY SPOTTED YOU!!', '#fb923c');
      this.audio.speakLine('Arre ruk bhai!', 'customer_urgent', true);
    }

    this.emitHud();
  }

  /** Called by App.tsx after /assets/aistudio/tea-shop-arrive.mp4 finishes or is skipped */
  public completeTeaShopArrivalCutscene(): void {
    this.waitingForMidRunCutscene = false;
    this.lastTimestamp = performance.now();
    this.enterTeaShopPitStop();
  }

  /** Called by App.tsx after /assets/aistudio/tea-spill-uturn.mp4 finishes or is skipped */
  public beginUTurnAfterSpillCutscene(): void {
    this.waitingForMidRunCutscene = false;
    this.flyingCup.visible = false;
    this.leg = 'to_teashop';
    this.customLegTarget = null;
    const diffCfg = getDifficultyConfig(this.difficulty);
    this.legDistance = Math.floor(diffCfg.legDistance * 0.55);
    this.teaHitsRemaining = MAX_TEA_HITS;
    this.stumbleWarningTimer = 0;
    this.invulnerableTimer = 1.4;
    this.customerProximity = 0.42;
    this.runner.root.position.set(this.playerX, 0, 0);
    this.runner.root.rotation.y = Math.PI;
    resetCustomerPackPhysics(this.customerPack, this.playerX, 5.2);
    this.resetWorldSegments();
    this.camPos.set(this.playerX * 0.5, this.getGameplayChaseY(), this.getGameplayChaseZ());
    this.lastTimestamp = performance.now();
    this.setPhase('playing');
    this.showBanner('BACK TO SHARMA CHAI TAPRI!', 'Grab fresh chai before the Boss gets mad!');
    this.emitHud();
  }

  public startCoinDashLoop(): void {
    this.audio.unlock();
    if (this.phase !== 'teashop') return;

    this.inCoinDashLoop = true;
    this.leg = 'to_teashop';
    this.legDistance = 0;
    this.customLegTarget = 240;
    this.stumbleWarningTimer = 0;
    this.invulnerableTimer = 1.1;
    this.customerProximity = 0.34;
    this.currentLane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.velocityY = 0;
    this.isSliding = false;
    this.fastDropRollTimer = 0;

    this.teaShop.group.visible = false;
    this.pcSolution.group.visible = false;
    this.bossRig.root.visible = false;
    this.runner.root.position.set(0, 0, 0);
    this.runner.root.rotation.y = Math.PI;
    this.customerPack.root.visible = true;
    resetCustomerPackPhysics(this.customerPack, 0, 5.0);

    this.resetWorldSegments();
    this.camPos.set(0, this.getGameplayChaseY(), this.getGameplayChaseZ());
    this.camLook.set(0, 1.55, -11);
    this.setPhase('playing');
    this.audio.playAbility();
    this.showBanner('QUICK RUPEE DASH!', 'Grab ₹5 & ₹10 coins to buy fresh Tapri chai!');
    this.emitHud();
  }

  public startNextPhase(): void {
    this.startRun(this.save.difficulty, true);
  }

  public retryCurrentPhase(): void {
    this.startRun(this.difficulty, true);
  }

  public togglePause(): void {
    if (this.phase === 'playing' && !this.waitingForMidRunCutscene) {
      this.audio.stopAllGameplayAudio();
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.setPhase('playing');
      this.lastTimestamp = performance.now();
    }
    this.emitHud();
  }

  public returnToTitle(): void {
    this.flushProgressNow();
    this.waitingForMidRunCutscene = false;
    this.audio.stopAllGameplayAudio();
    this.weather = 'clear';
    this.weatherToastText = null;
    this.weatherToastTimer = 0;
    this.difficulty = this.save.difficulty ?? 'easy';
    this.streetPhase = getDifficultyPhaseNumber(this.difficulty);
    this.applyDifficultyScenery(this.difficulty, 'clear');
    this.resetWorldSegments();
    this.positionTitleShowcase();
    this.setPhase('title');
    this.emitHud();
  }

  /** Flushes any unpersisted run distance & Leg 2 Tech Coins immediately (e.g., on phone background/hide) */
  public flushProgressNow(): void {
    const deltaDist = Math.max(0, Math.floor(this.totalDistance) - this.persistedDistanceCursor);
    const deltaTech = Math.max(0, this.leg2TechCoins - this.persistedLeg2TechCoins);
    if (deltaDist <= 0 && deltaTech <= 0) return;
    this.persistedDistanceCursor += deltaDist;
    this.persistedLeg2TechCoins += deltaTech;
    const runDist = Math.floor(this.totalDistance);
    this.callbacks.onSaveUpdate((prev) => ({
      ...prev,
      coins: prev.coins + deltaTech,
      totalTechCoinsCollected: prev.totalTechCoinsCollected + deltaTech,
      totalDistance: prev.totalDistance + deltaDist,
      bestDistance: Math.max(prev.bestDistance, runDist),
    }));
  }

  /** Applies a freshly wiped save from Tester Reset and cleanly restores the Title Showcase */
  public applyResetSave(freshSave: SaveData): void {
    this.totalDistance = 0;
    this.persistedDistanceCursor = 0;
    this.leg2TechCoins = 0;
    this.persistedLeg2TechCoins = 0;
    this.leg1Rupees = 0;
    this.updateSave(freshSave);
    if (this.phase !== 'title') {
      this.returnToTitle();
    } else {
      this.difficulty = freshSave.difficulty;
      this.streetPhase = getDifficultyPhaseNumber(this.difficulty);
      this.applyDifficultyScenery(this.difficulty, 'clear');
      this.emitHud();
    }
  }

  /**
   * Immediately clears all active & stored lane power-ups, timers, and runner aura visuals
   * (called strictly when arriving at Sharma Chai Tapri so nothing bleeds into Leg 2).
   */
  private resetAllActivePowerUps(): void {
    this.abilityActiveTimer = 0;
    this.activePowerUpKind = null;
    this.storedPowerUp = null;
    this.teaRushTimer = 0;
    this.rupeeSurgeTimer = 0;
    this.turboHeadstartRemaining = 0;
    this.speedBlur = createSpeedBlurState();
    this.speedStreakGroup.visible = false;
    this.powerUpToastTimer = 0;
    this.lastPowerUpLabel = null;
    this.lastPowerUpAccent = null;
    if (this.runner) {
      this.runner.shieldAura.visible = false;
      this.runner.magnetRing.visible = false;
      this.runner.dashFlame.visible = false;
      this.runner.hoverboard.visible = false;
    }
  }

  /**
   * Severity-scaled decaying camera shake (translational + roll kick).
   * Differentiates quick minor stumbles from heavy, slow-decaying roadblock/crash impacts,
   * and strictly respects the user's haptic toggle state.
   */
  private triggerImpactShake(severity: ImpactSeverity): void {
    this.cameraShake = triggerCameraShake(
      this.cameraShake,
      severity,
      this.haptics.isEnabled()
    );
  }

  /**
   * Leg-specific Quick-Time Start Perks (first 4 seconds of each leg):
   * - Leg 1 (`rupee_surge`, 600 Tech Coins): Doubles all ₹ Rupee coin values for 15 seconds
   * - Leg 2 (`spill_shield`, 800 Tech Coins): Protects your tea tray from spilling on your first hit
   */
  public activateStartPerk(perkId: StartPerkId): boolean {
    if (
      this.phase !== 'playing' ||
      this.waitingForMidRunCutscene ||
      this.secondWindWindowTimer <= 0
    ) {
      return false;
    }
    const expectedPerk = getLegStartPerk(this.leg);
    if (perkId !== expectedPerk) {
      return false;
    }

    this.audio.unlock();
    const res = purchaseStartPerk(this.save, perkId);
    if (!res.purchased) {
      this.emitHud();
      return false;
    }

    this.callbacks.onSaveUpdate((prev) => purchaseStartPerk(prev, perkId).next);
    this.secondWindWindowTimer = 0;

    if (perkId === 'rupee_surge') {
      this.rupeeSurgeTimer = res.rupeeSurgeDurationSec;
      this.triggerImpactShake('micro');
      this.audio.playPowerUpActivate();
      this.haptics.shieldOrNearMiss();
      this.spawnBurst(this.playerX, this.playerY + 1.25, 0, 0xfde047, 26);
      this.showCallout('2X RUPEE SURGE · 15s!', '#fde047');
    } else {
      this.spillShieldAvailable = true;
      this.triggerImpactShake('micro');
      this.audio.playPowerUpActivate();
      this.haptics.shieldOrNearMiss();
      this.spawnBurst(this.playerX, this.playerY + 1.25, 0, 0x38bdf8, 24);
      this.showCallout('SPILL-PROOF SHIELD ARMED!', '#38bdf8');
    }

    this.emitHud();
    return true;
  }

  public activateSecondWindStartBoost(): boolean {
    return this.activateStartPerk(getLegStartPerk(this.leg));
  }

  /**
   * Activates a collected 3D lane power-up (Chai-Board, Coin Magnet, or Kadak Speed Boost).
   * Active power-ups come strictly from in-run lane pickups.
   */
  public triggerAbility(): void {
    if (this.phase !== 'playing' || this.waitingForMidRunCutscene) return;
    if (!this.storedPowerUp) return;

    const gear = computeGearStats(this.save.gearLevels);
    const kind = this.storedPowerUp;
    this.storedPowerUp = null;
    this.activePowerUpKind = kind;
    this.audio.unlock();
    this.audio.playPowerUpActivate();

    if (kind === 'chai_board') {
      const dur = 5.5 + gear.chaiBoardDurationBonus;
      this.abilityActiveTimer = dur;
      this.abilityActiveMax = dur;
      this.spawnBurst(this.playerX, this.playerY + 1.1, 0, 0x34d399, 18);
      this.showCallout('CHAI-BOARD (1-HIT SHIELD)!', '#34d399');
    } else if (kind === 'coin_magnet') {
      const dur = 7.5 + gear.activeMagnetDurationBonus;
      this.abilityActiveTimer = dur;
      this.abilityActiveMax = dur;
      this.spawnBurst(this.playerX, this.playerY + 1.1, 0, 0xf5c851, 18);
      this.showCallout('COIN MAGNET ACTIVE!', '#f5c851');
    } else if (kind === 'kadak_boost') {
      this.abilityActiveTimer = 4.2;
      this.abilityActiveMax = 4.2;
      this.triggerImpactShake('micro');
      this.spawnBurst(this.playerX, this.playerY + 1.1, 0, 0xfb923c, 20);
      this.showCallout('KADAK SPEED BOOST!', '#fb923c');
    }
    this.emitHud();
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    this.callbacks.onPhaseChange(next);
  }

  private showBanner(text: string, subtext: string): void {
    this.bannerText = text;
    this.bannerSubtext = subtext;
    this.bannerTimer = 2.6;
  }

  private showCallout(text: string, accent = '#fbbf24'): void {
    this.calloutText = text;
    this.calloutAccent = accent;
    this.calloutTimer = 1.6;
  }

  private showPowerUpToast(label: string, accent: string): void {
    this.lastPowerUpLabel = label;
    this.lastPowerUpAccent = accent;
    this.powerUpToastTimer = 1.85;
  }

  /**
   * Triggers authentic Indian computer-market Hinglish spoken voices + crisp SFX
   * (with strict 4–6s speech cooldown inside GameAudio so lines never overlap or spam).
   */
  private triggerObstacleComedy(kind: ObstacleKind, isHit: boolean): void {
    if (!isHit && this.obstacleCalloutCooldown > 0) return;
    this.obstacleCalloutCooldown = isHit ? 0.25 : 1.05;

    switch (kind) {
      case 'customer_blocker': {
        const line =
          Math.random() < 0.5
            ? 'Bhaiya, Windows 7 dal do!'
            : 'Printer offline aa raha hai!';
        this.showCallout(line, isHit ? '#ef4444' : '#38bdf8');
        this.audio.playComicAlert(true);
        this.audio.speakLine(line, 'customer_whiny', isHit);
        break;
      }
      case 'cat6_cables':
      case 'smoking_ups':
      case 'fiber_loops': {
        this.showCallout('Arre wire mat kaatna!', isHit ? '#f97316' : '#38bdf8');
        this.audio.playElectricZap();
        this.audio.speakLine('Arre wire mat kaatna!', 'shopkeeper', false);
        break;
      }
      case 'printer_boxes':
      case 'monitor_carriers': {
        this.showCallout('Dekh ke bhai, display toot jayega!', isHit ? '#f97316' : '#fbbf24');
        this.audio.playComicAlert(false);
        this.audio.speakLine('Dekh ke bhai!', 'shopkeeper', false);
        break;
      }
      case 'repair_banner': {
        this.showCallout('Arre seedhi sambhal ke bhai!', isHit ? '#f97316' : '#fbbf24');
        this.audio.playComicAlert(false);
        this.audio.speakLine('Arre ruk bhai!', 'shopkeeper', false);
        break;
      }
      case 'rickshaw':
      case 'cpu_scooter':
      case 'compact_car': {
        this.showCallout('Peep-peep! Side de bhai!', isHit ? '#ef4444' : '#facc15');
        this.audio.playScooterDoubleHorn();
        this.audio.speakLine('Side de bhai!', 'customer_urgent', false);
        break;
      }
      case 'stray_dog': {
        this.showCallout('Hatt! Bhau-bhau!', isHit ? '#f97316' : '#fbbf24');
        this.audio.playStrayDogBark();
        break;
      }
    }
  }

  private executeNinetyDegreeTurn(
    seg: SegmentRecord,
    delta: -1 | 1,
    autoTurn = false
  ): void {
    seg.railwayTurnCompleted = true;
    this.turnPromptDir = null;
    this.turnAvailability = null;
    this.turnRoadblockKind = null;
    this.turnPromptUrgent = false;

    // Smooth 0.35s 90-degree turn animation: camera & street swing smoothly around the corner while runner leans in!
    this.turnAnimDir = delta;
    this.turnAnimTimer = this.turnAnimDuration;
    this.turnVisualYaw = -delta * (Math.PI * 0.5);

    if (seg.railwayVisual) seg.railwayVisual.group.visible = false;
    this.currentLane = 1;
    this.laneLean = -delta * 1.15;
    this.score += Math.round(250 * this.speedMultiplier);
    this.invulnerableTimer = Math.max(this.invulnerableTimer, 0.72);
    this.audio.playTurnWhoosh();
    this.haptics.nearMissOrTurn();
    this.spawnBurst(this.playerX, this.playerY + 1.25, 0, 0xfacc15, 20);
    this.showCallout(
      autoTurn
        ? 'TURBO AUTO-TURN! +250'
        : delta < 0
          ? '90° LEFT TURN! +250'
          : '90° RIGHT TURN! +250',
      '#facc15'
    );
    this.emitHud();
  }

  private moveLane(delta: -1 | 1): void {
    if (this.phase !== 'playing') return;

    // Check if player is inside an active 90-degree Assam roadblock intersection turn window!
    for (const seg of this.segments) {
      if (
        seg.zone.kind === 'railway_turn' &&
        !seg.railwayTurnCompleted &&
        !seg.railwayCrashed
      ) {
        const avail = seg.zone.turnAvailability ?? seg.zone.turnDirection ?? null;
        const barrierWorldZ = seg.group.position.z - 11.6;
        const inTurnZone = barrierWorldZ >= -20.5 && barrierWorldZ <= 1.2;
        if (inTurnZone && avail !== null) {
          const turnRes = checkRailwayTurnInput(true, avail, delta);
          if (turnRes === 'turn_success') {
            this.executeNinetyDegreeTurn(seg, delta, false);
            return;
          }
        }
      }
    }

    const next = Math.max(0, Math.min(2, this.currentLane + delta));
    if (next !== this.currentLane) {
      this.currentLane = next;
      this.laneLean = -delta * 0.65;
      this.audio.playLaneSwitch();
      this.haptics.move();
    }
  }

  private jump(): void {
    if (this.phase !== 'playing') return;
    if (this.playerY <= 0.05) {
      const gear = computeGearStats(this.save.gearLevels);
      this.velocityY = gear.jumpVelocity;
      this.isSliding = false;
      this.slideTimer = 0;
      this.fastDropRollTimer = 0;
      this.audio.playJump();
      this.haptics.move();
    }
  }

  private slideOrFastDrop(): void {
    if (this.phase !== 'playing') return;
    if (this.playerY > 0.15) {
      this.velocityY = -36;
      this.isSliding = true;
      this.slideTimer = 0.68;
      this.fastDropRollTimer = 0.34;
      this.audio.playFastDrop();
      this.haptics.move();
      return;
    }
    if (!this.isSliding) {
      this.isSliding = true;
      this.slideTimer = 0.64;
      this.fastDropRollTimer = 0.28;
      this.audio.playSlide();
      this.haptics.move();
    }
  }

  private isHoverboardActive(): boolean {
    return this.abilityActiveTimer > 0 && this.activePowerUpKind === 'chai_board';
  }

  private isTurboDashActive(): boolean {
    return this.abilityActiveTimer > 0 && this.activePowerUpKind === 'kadak_boost';
  }

  private isMagnetActive(): boolean {
    return this.abilityActiveTimer > 0 && this.activePowerUpKind === 'coin_magnet';
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: string | number, count = 14): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 5.2;
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: 2.5 + Math.random() * 5.2,
        vz: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        spin: (Math.random() - 0.5) * 10,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.spin * dt;
      const s = Math.max(0.05, p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
    }
  }

  private enterTeaShopPitStop(): void {
    this.resetAllActivePowerUps();
    this.audio.stopAllGameplayAudio();
    this.audio.playTeaShopArrive();
    this.teaShop.group.visible = true;
    this.teaShop.group.position.set(0, 0, -4.4);
    this.pcSolution.group.visible = false;
    this.bossRig.root.visible = false;

    this.runner.root.position.set(0, 0, -1.65);
    this.runner.root.rotation.y = Math.PI;
    this.playerX = 0;
    this.playerY = 0;
    this.isSliding = false;
    this.fastDropRollTimer = 0;

    this.customerPack.root.visible = true;
    this.setPhase('teashop');

    if (this.leg1Rupees < CHAI_TIER_PRICES.boss_only) {
      this.showCallout('Pehle paisa, phir chai! Udhaar chahiye?', '#f97316');
    } else {
      this.showCallout('SHARMA CHAI TAPRI — ORDER FAST!', '#fbbf24');
    }
    this.emitHud();
  }

  private triggerDramaticFunnyUTurn(): void {
    this.refillCount += 1;
    this.audio.stopAllGameplayAudio();

    if (this.callbacks.onMidRunCutscene) {
      this.waitingForMidRunCutscene = true;
      this.emitHud();
      this.callbacks.onMidRunCutscene('tea_spill_uturn');
      return;
    }

    // Fallback if no video handler attached
    this.uturnTimer = 1.65;
    this.triggerImpactShake('heavy_crash');
    this.audio.playFunnyUTurn();
    this.flyingCup.visible = true;
    this.flyingCup.position.set(this.playerX + 0.3, this.playerY + 1.35, -0.2);
    this.flyingCupVel.set(2.2, 7.6, -4.5);
    this.spawnBurst(this.playerX, this.playerY + 1.2, -0.2, 0xf59e0b, 22);
    this.setPhase('uturn');
    this.emitHud();
  }

  /**
   * Direct Ending Flow: Immediately silences gameplay audio, persists ONLY Leg 2 PC Tech Coins
   * + Boss Verdict Tech Coin bonus, auto-advances difficulty (Easy -> Medium -> Hard), and
   * transitions directly to 'stageclear' so App.tsx launches the exact mapped ending MP4!
   */
  private enterStageClearAtPCSolution(): void {
    this.audio.stopAllGameplayAudio();
    this.waitingForMidRunCutscene = false;
    this.bannerText = null;
    this.bannerSubtext = null;
    this.bannerTimer = 0;
    this.calloutText = null;
    this.calloutAccent = null;
    this.calloutTimer = 0;
    this.lastPowerUpLabel = null;
    this.lastPowerUpAccent = null;
    this.powerUpToastTimer = 0;

    const gear = computeGearStats(this.save.gearLevels);
    const diffCfg = getDifficultyConfig(this.difficulty);
    const evaluation = evaluateBossVerdict({
      elapsedSec: this.elapsedSec,
      parTimeSec: diffCfg.parTimeSec,
      refillCount: this.refillCount,
      teaHitsRemaining: this.teaHitsRemaining,
      chaiTier: this.chaiTier ?? 'boss_only',
      teaCupsCollected: this.teaCupsCollected,
      streetPhase: this.streetPhase,
      teaScoreBonus: gear.teaScoreBonus,
      difficulty: this.difficulty,
    });

    this.bossVerdict = evaluation.verdict;
    this.playerMood = evaluation.mood;
    this.chaiConditionLabel = evaluation.chaiConditionLabel;
    this.bossQuote = evaluation.quote;
    this.stageBonusCoins = evaluation.bonusCoins;

    // Strictly persist ONLY unpersisted Leg 2 PC Tech Coins + Boss Verdict Tech Coin bonus (NEVER Leg 1 Rupees!)
    const unpersistedLeg2 = Math.max(0, this.leg2TechCoins - this.persistedLeg2TechCoins);
    this.persistedLeg2TechCoins = this.leg2TechCoins;
    const totalEarnedTechCoins = unpersistedLeg2 + evaluation.bonusCoins;
    const deltaDist = Math.max(0, Math.floor(this.totalDistance) - this.persistedDistanceCursor);
    this.persistedDistanceCursor += deltaDist;
    const finalScore = Math.floor(this.score + evaluation.bonusCoins * 8);
    this.score = finalScore;
    this.isNewBest = finalScore > this.save.bestScore;
    const nextDifficulty = getNextDifficulty(this.difficulty);
    const endingKey = mapOutcomeToEndingKey('stageclear', evaluation.verdict);

    this.callbacks.onSaveUpdate((prev) => ({
      ...prev,
      coins: prev.coins + totalEarnedTechCoins,
      totalTechCoinsCollected: prev.totalTechCoinsCollected + totalEarnedTechCoins,
      totalDistance: prev.totalDistance + deltaDist,
      difficulty: nextDifficulty,
      bestScore: Math.max(prev.bestScore, finalScore),
      bestDistance: Math.max(prev.bestDistance, Math.floor(this.totalDistance)),
      highestPhase: Math.max(prev.highestPhase, getDifficultyPhaseNumber(nextDifficulty)),
      totalTeaCups: prev.totalTeaCups + this.teaCupsCollected,
      completedEndings:
        endingKey && !prev.completedEndings.includes(endingKey)
          ? [...prev.completedEndings, endingKey]
          : prev.completedEndings,
    }));

    this.positionTitleShowcase();
    this.emitHud();
    this.setPhase('stageclear');
  }

  /**
   * Direct Caught Flow: Immediately silences gameplay audio, persists ONLY Leg 2 PC Tech Coins
   * (if any were earned before being caught), and transitions directly to 'caught' so App.tsx
   * immediately launches /assets/aistudio/ending-caught.mp4.
   */
  private enterCaughtForcedToWork(): void {
    this.audio.stopAllGameplayAudio();
    this.waitingForMidRunCutscene = false;
    this.bannerText = null;
    this.bannerSubtext = null;
    this.bannerTimer = 0;
    this.calloutText = null;
    this.calloutAccent = null;
    this.calloutTimer = 0;
    this.lastPowerUpLabel = null;
    this.lastPowerUpAccent = null;
    this.powerUpToastTimer = 0;

    this.bossVerdict = 'angry_work';
    this.playerMood = 'very_sad_crying';
    this.chaiConditionLabel = 'No Chai · Forced To Work!';
    this.bossQuote =
      'Customer ko chai bhi nahi pilayi aur kaam bhi nahi kiya?! Sit down and fix these laptops & printers RIGHT NOW!';
    this.stageBonusCoins = 0;

    const finalScore = Math.floor(this.score);
    this.isNewBest = finalScore > this.save.bestScore;
    const unpersistedLeg2 = Math.max(0, this.leg2TechCoins - this.persistedLeg2TechCoins);
    this.persistedLeg2TechCoins = this.leg2TechCoins;
    const deltaDist = Math.max(0, Math.floor(this.totalDistance) - this.persistedDistanceCursor);
    this.persistedDistanceCursor += deltaDist;
    const endingKey = mapOutcomeToEndingKey('caught', 'angry_work');

    this.callbacks.onSaveUpdate((prev) => ({
      ...prev,
      coins: prev.coins + unpersistedLeg2,
      totalTechCoinsCollected: prev.totalTechCoinsCollected + unpersistedLeg2,
      totalDistance: prev.totalDistance + deltaDist,
      bestScore: Math.max(prev.bestScore, finalScore),
      bestDistance: Math.max(prev.bestDistance, Math.floor(this.totalDistance)),
      totalTeaCups: prev.totalTeaCups + this.teaCupsCollected,
      completedEndings:
        endingKey && !prev.completedEndings.includes(endingKey)
          ? [...prev.completedEndings, endingKey]
          : prev.completedEndings,
    }));

    this.positionTitleShowcase();
    this.emitHud();
    this.setPhase('caught');
  }

  private tick(): void {
    if (this.disposed || this.contextLost) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (!this.waitingForMidRunCutscene) {
      this.runAnimTime += dt;
      this.updateParticles(dt);

      if (this.bannerTimer > 0) {
        this.bannerTimer -= dt;
        if (this.bannerTimer <= 0) {
          this.bannerText = null;
          this.bannerSubtext = null;
        }
      }
      if (this.calloutTimer > 0) {
        this.calloutTimer -= dt;
        if (this.calloutTimer <= 0) {
          this.calloutText = null;
          this.calloutAccent = null;
        }
      }
      if (this.powerUpToastTimer > 0) {
        this.powerUpToastTimer -= dt;
        if (this.powerUpToastTimer <= 0) {
          this.lastPowerUpLabel = null;
          this.lastPowerUpAccent = null;
        }
      }
      if (this.obstacleCalloutCooldown > 0) {
        this.obstacleCalloutCooldown = Math.max(0, this.obstacleCalloutCooldown - dt);
      }
      if (this.weatherToastTimer > 0) {
        this.weatherToastTimer -= dt;
        if (this.weatherToastTimer <= 0) {
          this.weatherToastText = null;
        }
      }

      const activeWeather: WeatherId =
        this.phase === 'playing' || this.phase === 'teashop' ? this.weather : 'clear';
      const activeDiffCfg = getDifficultyConfig(this.difficulty);
      const speedRatio = Math.max(0, Math.min(1, (this.speed - 18) / 26));
      this.audio.tick(dt, {
        phase: this.phase,
        speedRatio,
        customerProximity: this.customerProximity,
        customersPacified: this.customersPacified,
        weatherId: activeWeather,
        weather: activeWeather,
        difficulty: this.difficulty,
        sceneryName: activeDiffCfg.sceneryName,
        activeZoneKind: this.activeZoneKind,
        leg: this.leg,
      });
      updateWeatherEffectsRig(
        this.weatherRig,
        activeWeather,
        dt,
        this.speed,
        this.runAnimTime
      );

      if (this.phase === 'title' || this.phase === 'stageclear' || this.phase === 'caught') {
        this.speedBlur = createSpeedBlurState();
        this.speedStreakGroup.visible = false;
        this.updateTitleScene(dt);
      } else if (this.phase === 'intro') {
        this.speedBlur = createSpeedBlurState();
        this.speedStreakGroup.visible = false;
        this.updateIntroCutscene(dt);
      } else if (this.phase === 'playing') {
        this.updatePlaying(dt);
      } else if (this.phase === 'teashop') {
        this.speedBlur = createSpeedBlurState();
        this.speedStreakGroup.visible = false;
        this.updateTeaShopScene(dt);
      } else if (this.phase === 'uturn') {
        this.speedBlur = createSpeedBlurState();
        this.speedStreakGroup.visible = false;
        this.updateFunnyUTurnCutscene(dt);
      }
    }

    // Keep sky dome centered around camera & sun shadow frustum focused cleanly
    this.skyDome.position.copy(this.camera.position);
    if (this.phase === 'playing') {
      this.sunLight.target.position.set(this.playerX * 0.5, 0, -10);
      this.sunLight.position.set(this.playerX * 0.5 + 16, 22, 10);
    } else {
      this.sunLight.target.position.set(0, 1.5, -2.5);
      this.sunLight.position.set(16, 22, 16);
    }
    this.sunLight.target.updateMatrixWorld();

    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      if (this.phase === 'playing' || this.phase === 'intro' || this.phase === 'uturn') {
        this.emitHud();
      }
    }

    this.scheduleNextFrame();
  }

  private updateTitleScene(dt: number): void {
    animateRunnerRig(this.runner, {
      mode: 'idle',
      runTime: this.runAnimTime,
      dt,
      laneLean: 0,
      carryingChai: false,
      stainLevel: 0,
      hoverboardActive: false,
    });
    animateBossRig(this.bossRig, 'idle', this.runAnimTime);

    const sway = Math.sin(this.runAnimTime * 0.52) * 0.36;
    const titleCam = this.computeTitleCameraTarget(sway);
    this.dampCamera(titleCam.pos, titleCam.look, titleCam.fov, dt, 4.5);
  }

  private updateIntroCutscene(dt: number): void {
    this.introTimer -= dt;
    const progress = 1 - Math.max(0, this.introTimer) / 1.25;

    if (progress < 0.62) {
      animateRunnerRig(this.runner, {
        mode: 'intro_grin',
        runTime: this.runAnimTime,
        dt,
        laneLean: 0,
        carryingChai: false,
        stainLevel: 0,
        hoverboardActive: false,
      });
      animateBossRig(this.bossRig, 'idle', this.runAnimTime);
      animateNeedyCustomerPack(this.customerPack, {
        mode: 'chase',
        t: this.runAnimTime,
        dt,
        targetX: 0,
        baseZ: -2.6 + progress * 2.2,
      });

      _vec3A.set(0, 1.94, 2.0);
      _vec3B.set(0, 1.84, 0.35);
      this.dampCamera(_vec3A, _vec3B, 46, dt, 9);
    } else {
      const whip = (progress - 0.62) / 0.38;
      this.runner.root.rotation.y = THREE.MathUtils.lerp(0, Math.PI, whip);
      animateRunnerRig(this.runner, {
        mode: 'run',
        runTime: this.runAnimTime,
        dt,
        laneLean: 0,
        carryingChai: false,
        stainLevel: 0,
        hoverboardActive: false,
      });
      animateNeedyCustomerPack(this.customerPack, {
        mode: 'chase',
        t: this.runAnimTime,
        dt,
        targetX: 0,
        baseZ: 3.4,
      });

      const chaseY = this.getGameplayChaseY();
      const chaseZ = this.getGameplayChaseZ();
      const p = this.getPortraitFactor();
      _vec3A.set(
        0,
        THREE.MathUtils.lerp(2.2 + p * 0.4, chaseY, whip),
        THREE.MathUtils.lerp(2.6 + p * 1.1, chaseZ, whip)
      );
      _vec3B.set(0, 1.55, THREE.MathUtils.lerp(0, -11, whip));
      this.dampCamera(
        _vec3A,
        _vec3B,
        THREE.MathUtils.lerp(this.getResponsiveFov(48, 72), this.getResponsiveFov(58, 80), whip),
        dt,
        10
      );
    }

    if (this.introTimer <= 0) {
      this.enterLeg1Playing();
    }
  }

  private updateTeaShopScene(dt: number): void {
    const isEmptyPockets = this.leg1Rupees < CHAI_TIER_PRICES.boss_only;

    animateRunnerRig(this.runner, {
      mode: isEmptyPockets ? 'empty_pockets' : 'idle',
      runTime: this.runAnimTime,
      dt,
      laneLean: 0,
      carryingChai: false,
      stainLevel: 0,
      hoverboardActive: false,
    });

    this.teaShop.vendorHead.rotation.y = isEmptyPockets
      ? Math.sin(this.runAnimTime * 7.5) * 0.45
      : Math.sin(this.runAnimTime * 1.6) * 0.16;

    this.teaShop.kettleSteam.forEach((puff, idx) => {
      const cycle = (this.runAnimTime * 1.4 + idx * 0.22) % 1;
      puff.position.y = 2.48 + cycle * 1.55;
      puff.position.x = -1.55 + Math.sin(this.runAnimTime * 3 + idx) * 0.16;
      const s = 0.6 + Math.sin(cycle * Math.PI) * 0.85;
      puff.scale.setScalar(s);
    });

    animateNeedyCustomerPack(this.customerPack, {
      mode: 'search_confused',
      t: this.runAnimTime,
      dt,
      targetX: 0,
      baseZ: 2.8,
    });

    const orbit = Math.sin(this.runAnimTime * 0.6) * 0.8;
    const p = this.getPortraitFactor();
    _vec3A.set((2.4 + orbit) * (1 - p * 0.35), 3.05 + p * 0.85, 6.4 * (1 + p * 0.38));
    _vec3B.set(0, 1.8 + p * 0.35, -1.6);
    this.dampCamera(_vec3A, _vec3B, this.getResponsiveFov(56, 80), dt, 5);
  }

  private updateFunnyUTurnCutscene(dt: number): void {
    this.uturnTimer -= dt;
    const progress = 1 - Math.max(0, this.uturnTimer) / 1.65;

    if (this.flyingCup.visible) {
      this.flyingCupVel.y -= 19 * dt;
      this.flyingCup.position.addScaledVector(this.flyingCupVel, dt);
      this.flyingCup.rotation.x += 11 * dt;
      this.flyingCup.rotation.z += 9 * dt;
      if (this.flyingCup.position.y < 0.2) {
        this.flyingCup.position.y = 0.2;
        this.flyingCupVel.y *= -0.35;
      }
    }

    if (progress < 0.45 && Math.random() < 0.45) {
      this.spawnBurst(this.playerX, 0.12, 0.3, 0xd6c3a5, 2);
    }

    const hopY =
      progress > 0.3 && progress < 0.85
        ? Math.sin(((progress - 0.3) / 0.55) * Math.PI) * 1.15
        : 0;
    this.runner.root.position.set(this.playerX, hopY, 0);
    const spinAngle =
      progress < 0.25 ? Math.PI : Math.PI + ((progress - 0.25) / 0.75) * Math.PI * 2;
    this.runner.root.rotation.y = spinAngle;

    animateRunnerRig(this.runner, {
      mode: 'uturn_panic',
      runTime: this.runAnimTime,
      dt,
      laneLean: 0,
      carryingChai: false,
      stainLevel: 2,
      hoverboardActive: false,
    });

    animateNeedyCustomerPack(this.customerPack, {
      mode: 'overshoot_uturn',
      t: this.runAnimTime,
      dt,
      targetX: this.playerX,
      baseZ: 2.5 - progress * 11.5,
    });

    const uturnShake = stepCameraShake(this.cameraShake, dt, this.haptics.isEnabled());
    this.cameraShake = uturnShake.state;
    const camAngle = progress * Math.PI * 1.35;
    const uturnRadius = 5.2 * (1 + this.getPortraitFactor() * 0.32);
    _vec3A.set(
      this.playerX + Math.sin(camAngle) * uturnRadius + uturnShake.offset.offsetX,
      2.75 + hopY * 0.3 + this.getPortraitFactor() * 0.5 + uturnShake.offset.offsetY,
      Math.cos(camAngle) * uturnRadius
    );
    _vec3B.set(this.playerX, 1.35 + hopY * 0.4, 0);
    this.dampCamera(_vec3A, _vec3B, this.getResponsiveFov(56, 78), dt, 10);
    if (Math.abs(uturnShake.offset.rollZ) > 0.0005) {
      this.camera.rotation.z += uturnShake.offset.rollZ;
    }

    if (this.uturnTimer <= 0) {
      this.flyingCup.visible = false;
      this.leg = 'to_teashop';
      this.customLegTarget = null;
      this.legDistance = Math.floor(getStreetPhase(this.streetPhase).legDistance * 0.55);
      this.teaHitsRemaining = MAX_TEA_HITS;
      this.stumbleWarningTimer = 0;
      this.runnerStumbleAnimTimer = 0;
      this.invulnerableTimer = 1.4;
      this.customerProximity = 0.42;
      this.runner.root.position.set(this.playerX, 0, 0);
      this.runner.root.rotation.y = Math.PI;
      this.resetWorldSegments();
      this.camPos.set(this.playerX * 0.5, this.getGameplayChaseY(), this.getGameplayChaseZ());
      this.setPhase('playing');
      this.showBanner('BACK TO SHARMA CHAI STALL!', 'Grab a fresh cup before the Boss gets mad!');
      this.emitHud();
    }
  }

  private updatePlaying(dt: number): void {
    const gear = computeGearStats(this.save.gearLevels);
    const diffCfg = getDifficultyConfig(this.difficulty);

    this.elapsedSec += dt;
    if (this.secondWindWindowTimer > 0) {
      this.secondWindWindowTimer = Math.max(0, this.secondWindWindowTimer - dt);
    }

    // Smooth 0.35s 90-degree turn camera & runner curve animation
    let runnerTurnYawOffset = 0;
    if (this.turnAnimTimer > 0) {
      this.turnAnimTimer = Math.max(0, this.turnAnimTimer - dt);
      const progress = 1 - this.turnAnimTimer / this.turnAnimDuration;
      const easeOutCubic = 1 - Math.pow(1 - progress, 3);
      this.turnVisualYaw = -this.turnAnimDir * (Math.PI * 0.5) * (1 - easeOutCubic);
      runnerTurnYawOffset = this.turnAnimDir * Math.sin(progress * Math.PI) * 0.72;
    } else {
      this.turnVisualYaw = THREE.MathUtils.damp(this.turnVisualYaw, 0, 10, dt);
    }

    if (this.teaRushTimer > 0) this.teaRushTimer = Math.max(0, this.teaRushTimer - dt);
    if (this.rupeeSurgeTimer > 0) this.rupeeSurgeTimer = Math.max(0, this.rupeeSurgeTimer - dt);
    if (this.abilityCooldown > 0) this.abilityCooldown = Math.max(0, this.abilityCooldown - dt);
    if (this.abilityActiveTimer > 0) {
      this.abilityActiveTimer = Math.max(0, this.abilityActiveTimer - dt);
      if (this.abilityActiveTimer <= 0) {
        this.activePowerUpKind = null;
      }
    }
    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    }
    if (this.coinComboTimer > 0) {
      this.coinComboTimer -= dt;
      if (this.coinComboTimer <= 0) this.coinCombo = 0;
    }

    if (this.stumbleWarningTimer > 0) {
      this.stumbleWarningTimer = Math.max(0, this.stumbleWarningTimer - dt);
    }
    if (this.runnerStumbleAnimTimer > 0) {
      this.runnerStumbleAnimTimer = Math.max(0, this.runnerStumbleAnimTimer - dt);
    }

    if (this.leg === 'to_pc_solution' && this.customersPacified) {
      this.customerProximity = THREE.MathUtils.damp(this.customerProximity, 0.22, 2.0, dt);
      this.pacifiedChatterTimer -= dt;
      if (this.pacifiedChatterTimer <= 0) {
        this.pacifiedChatterTimer = 6.2 + Math.random() * 2.5;
        const reminder =
          PACIFIED_REMINDERS[Math.floor(Math.random() * PACIFIED_REMINDERS.length)];
        this.showCallout(reminder, '#34d399');
        this.audio.speakLine(reminder, 'happy_customer', false);
      }
    } else {
      const targetProx =
        this.stumbleWarningTimer > 0 ? 0.92 : this.leg === 'to_pc_solution' ? 0.36 : 0.24;
      this.customerProximity = THREE.MathUtils.damp(this.customerProximity, targetProx, 1.4, dt);
    }

    const isTurboHeadstart = this.turboHeadstartRemaining > 0;
    const computed = computeRunnerSpeed({
      streetPhase: this.streetPhase,
      difficulty: this.difficulty,
      teaCupsCollected: this.teaCupsCollected,
      teaRushTimer: this.teaRushTimer,
      isTurboDash: this.isTurboDashActive() || isTurboHeadstart,
      leg: this.leg,
      chaiTier: this.chaiTier,
    });
    this.speed = isTurboHeadstart ? Math.max(56, computed.speed) : computed.speed;
    this.speedMultiplier = computed.multiplier;
    const speedRatio = Math.max(0, Math.min(1, (this.speed - 18) / 26));

    const dz = this.speed * dt;
    this.legDistance += dz;
    this.totalDistance += dz;
    const distDeltaToPersist = Math.floor(this.totalDistance) - this.persistedDistanceCursor;
    if (distDeltaToPersist >= 50) {
      this.persistedDistanceCursor += distDeltaToPersist;
      const snapshotDist = Math.floor(this.totalDistance);
      this.callbacks.onSaveUpdate((prev) => ({
        ...prev,
        totalDistance: prev.totalDistance + distDeltaToPersist,
        bestDistance: Math.max(prev.bestDistance, snapshotDist),
      }));
    }
    this.score +=
      dz * 2.1 * this.speedMultiplier * (this.isTurboDashActive() || isTurboHeadstart ? 2 : 1);

    if (isTurboHeadstart) {
      this.turboHeadstartRemaining = Math.max(0, this.turboHeadstartRemaining - dz);
      if (this.turboHeadstartRemaining <= 0) {
        this.invulnerableTimer = Math.max(this.invulnerableTimer, 1.35);
        this.showCallout('TURBO HEADSTART COMPLETE!', '#fb923c');
      }
    }

    const activeLegTarget = this.customLegTarget ?? diffCfg.legDistance;
    const remainingDist = activeLegTarget - this.legDistance;
    if (remainingDist <= 0) {
      if (this.leg === 'to_teashop') {
        this.resetAllActivePowerUps();
        if (this.callbacks.onMidRunCutscene) {
          this.audio.stopAllGameplayAudio();
          this.waitingForMidRunCutscene = true;
          this.emitHud();
          this.callbacks.onMidRunCutscene('tea_arrive');
        } else {
          this.enterTeaShopPitStop();
        }
      } else {
        this.enterStageClearAtPCSolution();
      }
      return;
    }

    // Visible approaching destination landmark down the road during the final ~125m of each leg!
    if (remainingDist <= 125) {
      if (this.leg === 'to_teashop') {
        this.teaShop.group.visible = true;
        this.teaShop.group.position.set(0, 0, -(remainingDist + 4.4));
        this.pcSolution.group.visible = false;
        this.bossRig.root.visible = false;
        this.teaShop.kettleSteam.forEach((puff, idx) => {
          const cycle = (this.runAnimTime * 1.45 + idx * 0.22) % 1;
          puff.position.y = 2.48 + cycle * 1.55;
          puff.position.x = -1.55 + Math.sin(this.runAnimTime * 3 + idx) * 0.16;
          puff.scale.setScalar(0.6 + Math.sin(cycle * Math.PI) * 0.85);
        });
      } else {
        this.pcSolution.group.visible = true;
        this.pcSolution.group.position.set(0, 0, -(remainingDist + 4.6));
        this.pcSolution.workDesk.visible = false;
        this.teaShop.group.visible = false;
        this.bossRig.root.visible = true;
        this.bossRig.root.position.set(1.25, 0, -(remainingDist + 0.8));
        this.bossRig.root.rotation.y = -0.2;
        animateBossRig(this.bossRig, 'idle', this.runAnimTime);
      }
    } else {
      this.teaShop.group.visible = false;
      this.pcSolution.group.visible = false;
      this.bossRig.root.visible = false;
    }

    // Snappy 3-lane lateral motion & banking lean (modulated by weather surface grip, e.g., wet Monsoon asphalt)
    const weatherProfile = getWeatherChallengeProfile(this.weather);
    const targetX = LANE_X[this.currentLane];
    this.playerX = THREE.MathUtils.damp(
      this.playerX,
      targetX,
      gear.laneLerpSpeed * weatherProfile.lateralGripScale,
      dt
    );
    this.laneLean = THREE.MathUtils.damp(this.laneLean, (targetX - this.playerX) * 0.24, 14, dt);

    const wasAirborne = this.playerY > 0.08;
    if (this.playerY > 0 || this.velocityY > 0) {
      this.playerY += this.velocityY * dt;
      this.velocityY -= 38 * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.velocityY = 0;
        if (wasAirborne && this.isSliding) {
          this.spawnBurst(this.playerX, 0.14, 0.2, 0xd9c2a3, 7);
        }
      }
    }

    if (this.isSliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) this.isSliding = false;
    }
    if (this.fastDropRollTimer > 0) {
      this.fastDropRollTimer = Math.max(0, this.fastDropRollTimer - dt);
    }

    this.runner.root.position.set(this.playerX, this.playerY, 0);
    this.runner.root.rotation.y = Math.PI + runnerTurnYawOffset;
    this.runner.shadowBlob.scale.setScalar(Math.max(0.45, 1 - this.playerY * 0.16));

    const hoverActive = this.isHoverboardActive();
    const boostActive = this.isTurboDashActive() || this.teaRushTimer > 0 || isTurboHeadstart;
    this.runner.shieldAura.visible =
      hoverActive || this.invulnerableTimer > 0.15 || this.spillShieldAvailable;
    this.runner.magnetRing.visible = this.isMagnetActive();
    this.runner.magnetRing.rotation.z = this.runAnimTime * 4;
    this.runner.dashFlame.visible = boostActive;
    this.runner.dashFlame.scale.setScalar(0.9 + Math.sin(this.runAnimTime * 28) * 0.14);

    let animMode: RunnerAnimMode = 'run';
    if (this.isSliding && this.playerY <= 0.15) animMode = 'slide';
    else if (this.playerY > 0.18) animMode = 'jump';
    else if (this.runnerStumbleAnimTimer > 0) animMode = 'stumble';

    const rollProgress =
      this.fastDropRollTimer > 0 && this.playerY <= 0.35
        ? 1 - this.fastDropRollTimer / 0.34
        : 0;

    const liveStain: 0 | 1 | 2 =
      this.leg === 'to_pc_solution'
        ? this.teaHitsRemaining <= 1
          ? 2
          : this.teaHitsRemaining === 2
            ? 1
            : 0
        : 0;

    animateRunnerRig(this.runner, {
      mode: animMode,
      runTime: this.runAnimTime * (1 + speedRatio * 0.35),
      dt,
      laneLean: this.laneLean,
      carryingChai: this.leg === 'to_pc_solution',
      chaiTier: this.chaiTier,
      stainLevel: liveStain,
      hoverboardActive: hoverActive,
      rollProgress,
      boostActive,
    });

    // STRICT COIN MAGNET GATE: coins NEVER auto-pull unless Coin Magnet timer is actively > 0!
    const magnetActive = this.isMagnetActive();
    const magnetPullRadius = magnetActive ? gear.activeMagnetRadius : 0;
    // Turbo Dash, Turbo Headstart, & short post-hit i-frames are invincible; Chai-Board absorbs 1 hit then shatters!
    const isInvincible =
      this.isTurboDashActive() || isTurboHeadstart || this.invulnerableTimer > 0;

    // Advance segments first so world-Z positions are coherent for cross-segment braking, chaser clamping & zone checks
    for (const seg of this.segments) {
      seg.group.position.z += dz;
    }

    // Build unified WorldZoneSpan list once per frame for both Chaser steering & Traffic AI
    const worldZones: WorldZoneSpan[] = this.segments.map((seg) => ({
      kind: seg.zone.kind,
      segFrontZ: seg.group.position.z,
      segBackZ: seg.group.position.z - SEGMENT_LENGTH,
      potholeLane: seg.zone.potholeLane,
      galiAllowedLanes: seg.zone.galiAllowedLanes,
    }));

    // Compute valid open lanes at the chasers' Z band (z in [-1..9]) so chasers NEVER clip buildings, Tight Gali walls, or closed pothole lanes!
    let chaserAllowedLanes: number[] = [0, 1, 2];
    for (const wz of worldZones) {
      if (wz.segFrontZ >= -1.5 && wz.segBackZ <= 9.5) {
        if (wz.kind === 'pothole_lane' && wz.potholeLane !== undefined) {
          chaserAllowedLanes = chaserAllowedLanes.filter((l) => l !== wz.potholeLane);
        } else if (wz.kind === 'tight_gali' && wz.galiAllowedLanes) {
          chaserAllowedLanes = chaserAllowedLanes.filter((l) =>
            wz.galiAllowedLanes!.includes(l)
          );
        }
      }
    }
    if (chaserAllowedLanes.length === 0) chaserAllowedLanes = [1];

    const customerZ = this.customersPacified
      ? 4.35
      : THREE.MathUtils.lerp(5.2, 1.95, this.customerProximity);
    animateNeedyCustomerPack(this.customerPack, {
      mode: this.customersPacified ? 'pacified_follow' : 'chase',
      t: this.runAnimTime,
      dt,
      targetX: this.playerX * 0.85,
      baseZ: customerZ,
      runSpeed: this.speed,
      allowedLanes: chaserAllowedLanes,
    });

    // Strict per-chaser-Z lane clamp so every individual chaser stays out of potholes & Tight Gali walls at its exact worldZ
    for (const chaser of this.customerPack.members) {
      if (chaser.status !== 'chasing') continue;
      const openAtZ = getOpenLanesAtWorldZ(chaser.worldZ, worldZones);
      const clampedX = clampChaserXToValidLanes(chaser.worldX, openAtZ);
      if (Math.abs(clampedX - chaser.worldX) > 0.01) {
        chaser.worldX = THREE.MathUtils.damp(chaser.worldX, clampedX, 14, dt);
        chaser.root.position.x = chaser.worldX;
      }
    }

    // Special Indian street zones: Pothole Lane-Closures, Tight Galis & 5 Assam Roadblock 90° Turns
    let currentActiveZone: RoadZoneKind = 'normal';
    let nextTurnDir: -1 | 1 | null = null;
    let nextTurnAvail: TurnAvailability | null = null;
    let nextRoadblockKind: RoadblockKind | null = null;
    let nextTurnUrgent = false;

    for (const seg of this.segments) {
      const segZ = seg.group.position.z;

      if (!seg.zoneAnnounced && segZ > -24 && segZ < 2) {
        if (seg.zone.kind === 'pothole_lane' && seg.zone.potholePart === 0) {
          seg.zoneAnnounced = true;
          this.showCallout('POTHOLE LANE CLOSED! MERGE!', '#f97316');
        } else if (seg.zone.kind === 'tight_gali' && seg.zone.galiPart === 0) {
          seg.zoneAnnounced = true;
          this.showCallout('TIGHT GALI AHEAD!', '#fbbf24');
        }
      }

      if (seg.zone.kind === 'railway_turn' && seg.railwayVisual && !seg.railwayTurnCompleted) {
        const rv = seg.railwayVisual;
        const barrierWorldZ = segZ - 11.6;
        if (barrierWorldZ > -56 && barrierWorldZ < 14) {
          // Animate each of the 5 Assam roadblocks uniquely!
          if (rv.kind === 'train_crossing') {
            const blink = Math.floor(this.runAnimTime * 5.5) % 2 === 0;
            if (rv.redLightLeft && rv.redLightRight) {
              (rv.redLightLeft.material as THREE.MeshBasicMaterial).color.setHex(
                blink ? 0xff1e1e : 0x3b0707
              );
              (rv.redLightRight.material as THREE.MeshBasicMaterial).color.setHex(
                blink ? 0x3b0707 : 0xff1e1e
              );
            }
            if (rv.trainGroup) {
              const dir = rv.trainDir ?? 1;
              rv.trainGroup.position.x += dir * 24 * dt;
              if (dir > 0 && rv.trainGroup.position.x > 42) rv.trainGroup.position.x = -38;
              else if (dir < 0 && rv.trainGroup.position.x < -42) rv.trainGroup.position.x = 38;
            }
            if (!seg.railwayBellPlayed && barrierWorldZ > -38) {
              seg.railwayBellPlayed = true;
              this.audio.playRailwayBell();
              this.audio.playTrainRumble();
            }
          } else if (rv.kind === 'road_accident' && rv.hazardLights) {
            const blink = Math.floor(this.runAnimTime * 7.0) % 2 === 0;
            for (const hl of rv.hazardLights) {
              (hl.material as THREE.MeshBasicMaterial).color.setHex(blink ? 0xf59e0b : 0x3b1f05);
            }
            if (!seg.railwayBellPlayed && barrierWorldZ > -34) {
              seg.railwayBellPlayed = true;
              this.audio.playVehicleBrakeHorn();
            }
          } else if (rv.kind === 'elephant') {
            if (rv.elephantTrunk) {
              rv.elephantTrunk.rotation.z = Math.sin(this.runAnimTime * 3.1) * 0.34;
              rv.elephantTrunk.rotation.x = Math.cos(this.runAnimTime * 2.4) * 0.14;
            }
            if (rv.elephantEars) {
              rv.elephantEars[0].rotation.y = Math.sin(this.runAnimTime * 2.6) * 0.25;
              rv.elephantEars[1].rotation.y = -Math.sin(this.runAnimTime * 2.6) * 0.25;
            }
            if (!seg.railwayBellPlayed && barrierWorldZ > -34) {
              seg.railwayBellPlayed = true;
              this.audio.playElephantTrumpet();
            }
          } else if (rv.kind === 'rhino' && rv.rhinoHead) {
            rv.rhinoHead.rotation.z = Math.sin(this.runAnimTime * 2.2) * 0.1;
            rv.rhinoHead.rotation.y = Math.cos(this.runAnimTime * 1.6) * 0.14;
          } else if (rv.kind === 'cows' && rv.cowParts) {
            rv.cowParts.forEach((head, idx) => {
              head.rotation.x = Math.sin(this.runAnimTime * 2.4 + idx * 1.7) * 0.15;
              head.rotation.y = Math.cos(this.runAnimTime * 1.5 + idx) * 0.12;
            });
          }
        }

        const avail = seg.zone.turnAvailability ?? 'both';
        if (barrierWorldZ >= -22 && barrierWorldZ <= 1.0) {
          nextTurnAvail = avail;
          nextRoadblockKind = rv.kind;
          nextTurnDir = avail === 'left' ? -1 : avail === 'right' ? 1 : -1;
          nextTurnUrgent = barrierWorldZ >= -13.0;
        }

        // Solid, unavoidable 3-lane roadblock hitbox at the end of every turn zone (NO phasing through!)
        if (
          checkMissedRoadblockTurn(
            barrierWorldZ,
            Boolean(seg.railwayTurnCompleted),
            Boolean(seg.railwayCrashed)
          )
        ) {
          seg.railwayCrashed = true;
          this.turnPromptDir = null;
          this.turnAvailability = null;
          this.turnRoadblockKind = null;
          this.turnPromptUrgent = false;

          // Unique comedic crash outcome & SFX per Assam roadblock!
          let crashCallout = 'TRAIN HORN BLAST! GATE CRASH!';
          if (rv.kind === 'train_crossing') {
            this.audio.playTrainHornBlast();
            crashCallout = 'TRAIN HORN BLAST! GATE CRASH!';
          } else if (rv.kind === 'road_accident') {
            this.audio.playCarCrashHorn();
            crashCallout = 'HONK!! FENDER-BENDER PILEUP!';
          } else if (rv.kind === 'elephant') {
            this.audio.playElephantTrumpet();
            crashCallout = 'BAROOO!! ELEPHANT TRUNK TOSS!';
          } else if (rv.kind === 'rhino') {
            this.audio.playElephantTrumpet();
            crashCallout = 'KAZIRANGA RHINO CHARGE!';
          } else {
            this.audio.playCowMooBounce();
            crashCallout = 'MOOO!! STUBBORN COW BOUNCE!';
          }

          this.triggerImpactShake('heavy_crash');
          this.haptics.crashOrSpill();
          this.spawnBurst(this.playerX, 1.3, 0, 0xfacc15, 28);
          this.showCallout(crashCallout, '#ef4444');
          this.enterCaughtForcedToWork();
          return;
        }
      }

      // Active segment currently underneath the runner (z = 0 lies inside [segZ - SEGMENT_LENGTH, segZ])
      if (segZ >= 0 && segZ < SEGMENT_LENGTH) {
        currentActiveZone = seg.zone.kind;

        // During Turbo Headstart, gently guide runner into a safe open lane through potholes/Tight Galis
        if (isTurboHeadstart) {
          if (
            seg.zone.kind === 'pothole_lane' &&
            seg.zone.potholeLane === this.currentLane
          ) {
            this.currentLane = seg.zone.potholeLane === 1 ? 0 : 1;
          } else if (
            seg.zone.kind === 'tight_gali' &&
            seg.zone.galiAllowedLanes &&
            !seg.zone.galiAllowedLanes.includes(this.currentLane)
          ) {
            this.currentLane = seg.zone.galiAllowedLanes[0];
          }
        }

        if (
          seg.zone.kind === 'pothole_lane' &&
          seg.zone.potholeLane !== undefined &&
          !isInvincible &&
          checkPotholeLaneHazard(seg.zone.potholeLane, this.playerX, this.playerY)
        ) {
          const safeLane =
            seg.zone.potholeLane === 1 ? (this.playerX < 0 ? 0 : 2) : 1;
          this.currentLane = safeLane;
          this.audio.playPotholeSplash();
          this.triggerImpactShake('minor_stumble');
          this.haptics.shieldOrNearMiss();
          this.spawnBurst(this.playerX, 0.35, 0, 0x7c5c38, 16);
          this.spawnBurst(this.playerX, 0.45, 0, 0x93c5fd, 12);
          this.handleZoneHazardHit(
            'POTHOLE WIPEOUT!',
            'cat6_cables',
            isInvincible,
            hoverActive
          );
          if (this.phase !== 'playing' || this.waitingForMidRunCutscene) return;
        }

        if (seg.zone.kind === 'tight_gali' && seg.zone.galiAllowedLanes && !isInvincible) {
          const gali = checkTightGaliCollision(seg.zone.galiAllowedLanes, this.playerX);
          if (gali.hit) {
            this.currentLane = gali.pushLane;
            this.triggerImpactShake('minor_stumble');
            this.haptics.shieldOrNearMiss();
            this.spawnBurst(this.playerX, 1.0, 0, 0xfbbf24, 12);
            this.handleZoneHazardHit(
              'TIGHT GALI SCRAPE!',
              'printer_boxes',
              isInvincible,
              hoverActive
            );
            if (this.phase !== 'playing' || this.waitingForMidRunCutscene) return;
          }
        }
      }
    }

    this.activeZoneKind = currentActiveZone;
    this.turnPromptDir = nextTurnDir;
    this.turnAvailability = nextTurnAvail;
    this.turnRoadblockKind = nextRoadblockKind;
    this.turnPromptUrgent = nextTurnUrgent;

    // Build flat obstacle list for unified lane-occupancy merge-or-brake AI & chaser knockback checks
    const worldObstacleBoxes: WorldObstacleBox[] = [];
    for (const seg of this.segments) {
      for (const obs of seg.obstacles) {
        if (!obs.hit && obs.mesh.visible) {
          worldObstacleBoxes.push({
            id: obs.vehicleId,
            lane: obs.lane,
            worldZ: seg.group.position.z + obs.localZ,
            halfDepth: obs.halfDepth,
          });
        }
      }
    }

    for (const seg of this.segments) {
      for (const obs of seg.obstacles) {
        if (obs.isMovingVehicle && !obs.hit) {
          obs.laneShiftCooldown = Math.max(0, obs.laneShiftCooldown - dt);
          const myWorldZ = seg.group.position.z + obs.localZ;
          const canShiftNow =
            obs.laneShiftCooldown <= 0 &&
            Math.abs(obs.currentX - LANE_X[obs.targetLane]) < 0.25;

          const maneuver = evaluateTrafficManeuver({
            vehicleId: obs.vehicleId,
            currentLane: obs.lane,
            worldZ: myWorldZ,
            halfDepth: obs.halfDepth,
            canShiftNow,
            difficulty: this.difficulty,
            weatherId: this.weather,
            zones: worldZones,
            obstacles: worldObstacleBoxes,
          });

          if (maneuver.action === 'merge_left' || maneuver.action === 'merge_right') {
            obs.targetLane = maneuver.targetLane;
            obs.lane = maneuver.targetLane;
            obs.laneShiftCooldown = 1.65;
            obs.braking = false;
            if (obs.brakeLights) obs.brakeLights.visible = false;
            // Sync box lane immediately so following vehicles respect the merged lane this frame
            const box = worldObstacleBoxes.find((b) => b.id === obs.vehicleId);
            if (box) box.lane = obs.lane;
          } else if (maneuver.action === 'brake') {
            obs.braking = true;
            obs.currentTrafficSpeed = Math.max(0, obs.currentTrafficSpeed - 38 * dt);
            if (obs.brakeLights) obs.brakeLights.visible = true;
            if (!obs.brakeHornPlayed && myWorldZ > -44 && myWorldZ < 6) {
              obs.brakeHornPlayed = true;
              this.audio.playVehicleBrakeHorn();
            }
          } else {
            obs.braking = false;
            obs.currentTrafficSpeed = THREE.MathUtils.damp(
              obs.currentTrafficSpeed,
              diffCfg.trafficSpeed,
              4.2,
              dt
            );
            if (obs.brakeLights) obs.brakeLights.visible = false;
          }

          const targetLaneX = LANE_X[obs.targetLane];
          obs.currentX = THREE.MathUtils.damp(obs.currentX, targetLaneX, 7.5, dt);
          obs.mesh.position.x = obs.currentX;
          obs.mesh.rotation.y = THREE.MathUtils.clamp((targetLaneX - obs.currentX) * 0.18, -0.26, 0.26);

          obs.localZ += obs.currentTrafficSpeed * dt;
          obs.mesh.position.z = obs.localZ;
        }

        const worldZ = seg.group.position.z + obs.localZ;
        const obsX = obs.isMovingVehicle ? obs.currentX : LANE_X[obs.lane];

        // Subtle procedural doppler whoosh + horn blip when oncoming vehicle passes close to player!
        if (
          obs.isMovingVehicle &&
          !obs.hit &&
          !obs.passByPlayed &&
          worldZ > -1.0 &&
          worldZ < 2.4 &&
          Math.abs(this.playerX - obsX) < 3.6
        ) {
          obs.passByPlayed = true;
          this.audio.playVehiclePassBy(this.speed / 22);
        }

        // Physical chaser collision: oncoming traffic & heavy street barriers knock chasers flying!
        if (
          !obs.hit &&
          !this.customersPacified &&
          (obs.isMovingVehicle || isHeavyImpactObstacle(obs.kind) || obs.kind === 'printer_boxes' || obs.kind === 'monitor_carriers') &&
          worldZ > 0.8 &&
          worldZ < 9.5
        ) {
          for (const chaser of this.customerPack.members) {
            if (chaser.status !== 'chasing') continue;
            if (
              Math.abs(worldZ - chaser.worldZ) < obs.halfDepth + 0.65 &&
              Math.abs(obsX - chaser.worldX) < 1.05
            ) {
              knockOutChaser(chaser, chaser.worldX >= obsX ? 1 : -1);
              this.audio.playChaserTumble();
              this.spawnBurst(chaser.worldX, 1.15, chaser.worldZ, 0xfef08a, 10);
              this.showCallout('CUSTOMER WIPED OUT!!', '#facc15');
            }
          }
        }

        if (
          !obs.hit &&
          !obs.nearMissed &&
          worldZ > 0.35 &&
          worldZ < 2.4 &&
          Math.abs(this.playerX - obsX) < 3.05
        ) {
          obs.nearMissed = true;
          this.score += 50 * this.speedMultiplier;
          this.audio.playNearMiss();
          this.haptics.nearMissOrTurn();
          this.triggerObstacleComedy(obs.kind, false);
        }

        if (!obs.hit && Math.abs(worldZ) < obs.halfDepth + 1.0) {
          const hit = checkObstacleHit({
            kind: obs.kind,
            obstacleLane: obs.lane,
            obstacleZ: worldZ,
            playerX: this.playerX,
            playerY: this.playerY,
            playerZ: 0,
            isSliding: this.isSliding,
            halfDepth: obs.halfDepth,
          });
          if (hit) {
            obs.hit = true;
            this.handleObstacleImpact(obs, isInvincible, hoverActive);
            if (this.phase !== 'playing' || this.waitingForMidRunCutscene) return;
          }
        }
      }

      for (const pickup of seg.pickups) {
        if (pickup.collected) continue;
        pickup.mesh.rotation.y += (pickup.type === 'powerup' ? 2.8 : 3.2) * dt;
        const worldZ = seg.group.position.z + pickup.mesh.position.z;
        const worldX = pickup.mesh.position.x;

        const dx = this.playerX - worldX;
        const dy = this.playerY + 1.05 - pickup.mesh.position.y;
        const distZ = -worldZ;
        const distSq = dx * dx + dy * dy + distZ * distZ;

        // STRICT MAGNET FIX: ONLY pull coins when active Coin Magnet timer > 0!
        if (pickup.type === 'coin' && magnetActive && distSq < magnetPullRadius * magnetPullRadius) {
          pickup.mesh.position.x = THREE.MathUtils.damp(
            pickup.mesh.position.x,
            this.playerX,
            16,
            dt
          );
          pickup.mesh.position.y = THREE.MathUtils.damp(
            pickup.mesh.position.y,
            this.playerY + 1.05,
            16,
            dt
          );
          pickup.mesh.position.z = THREE.MathUtils.damp(
            pickup.mesh.position.z,
            -seg.group.position.z,
            16,
            dt
          );
        } else {
          pickup.mesh.position.y =
            pickup.baseY + Math.sin(this.runAnimTime * 4.2 + pickup.mesh.position.z) * 0.14;
        }

        const nx = this.playerX - pickup.mesh.position.x;
        const ny = this.playerY + 1.0 - pickup.mesh.position.y;
        const nz = -(seg.group.position.z + pickup.mesh.position.z);

        // Strict tight non-magnet pickup hitbox (0.95m) so staying in a clear lane lets players finish with ₹0!
        const pickupHit = magnetActive
          ? nx * nx + ny * ny + nz * nz < 1.38 * 1.38
          : Math.abs(nx) < 0.85 &&
            Math.abs(ny) < 1.0 &&
            Math.abs(nz) < 0.95 &&
            nx * nx + ny * ny + nz * nz < 0.95 * 0.95;

        if (pickupHit) {
          pickup.collected = true;
          pickup.mesh.visible = false;
          if (pickup.type === 'coin') {
            this.coinCombo += 1;
            this.coinComboTimer = 1.4;
            this.score += gear.coinPointValue * this.speedMultiplier;
            this.haptics.coin();

            if (this.leg === 'to_teashop' && pickup.currencyKind !== 'tech_coin') {
              const baseVal = pickup.currencyValue ?? 1;
              const isSurging = this.rupeeSurgeTimer > 0;
              const val = isSurging ? baseVal * 2 : baseVal;
              this.leg1Rupees += val;
              // Persist ₹ Rupees balance & cumulative Rupee counter immediately to phone storage
              this.callbacks.onSaveUpdate((prev) => ({
                ...prev,
                rupeeBalance: prev.rupeeBalance + val,
                totalRupeesCollected: prev.totalRupeesCollected + val,
              }));
              this.audio.playCoin(this.coinCombo);
              this.spawnBurst(
                this.playerX,
                this.playerY + 1.05,
                0,
                val >= 10 ? 0xfde047 : val >= 5 ? 0xf5c542 : 0xe2e8f0,
                val >= 10 ? 10 : val >= 5 ? 7 : 5
              );
              if (val >= 10) {
                this.showCallout(isSurging ? `+₹${val} 2X SURGE!` : `+₹${val} BONUS!`, '#fde047');
              }

              if (!this.chaiMoneyReadyTriggered && this.leg1Rupees >= CHAI_TIER_PRICES.boss_only) {
                this.chaiMoneyReadyTriggered = true;
                this.audio.playChaiMoneyReady();
                this.spawnBurst(this.playerX, this.playerY + 1.5, 0, 0x34d399, 18);
                this.showCallout('₹10 CHAI MONEY READY!', '#34d399');
              }
            } else {
              // Leg 2: PC Tech Coins (persisted immediately to Shop & Gear bank + phone storage!)
              const val = pickup.currencyValue ?? 1;
              this.leg2TechCoins += val;
              this.persistedLeg2TechCoins += val;
              this.callbacks.onSaveUpdate((prev) => ({
                ...prev,
                coins: prev.coins + val,
                totalTechCoinsCollected: prev.totalTechCoinsCollected + val,
              }));
              this.audio.playTechCoin(this.coinCombo);
              this.spawnBurst(this.playerX, this.playerY + 1.05, 0, 0x22d3ee, 7);
            }
          } else if (pickup.type === 'powerup' && pickup.powerUpKind) {
            this.haptics.coin();
            this.collectLanePowerUp(pickup.powerUpKind);
          }
        }
      }
    }

    if (this.segments.length > 0 && this.segments[0].group.position.z > SEGMENT_LENGTH + 14) {
      const old = this.segments.shift()!;
      this.worldGroup.remove(old.group);
      const tailZ = this.segments[this.segments.length - 1].group.position.z - SEGMENT_LENGTH;
      this.spawnNextSegment(tailZ);
    }

    this.speedBlur = stepSpeedBlur(
      this.speedBlur,
      {
        phase: this.phase,
        activePowerUpKind: this.activePowerUpKind,
        abilityActiveTimer: this.abilityActiveTimer,
        teaRushTimer: this.teaRushTimer,
        turboHeadstartRemaining: this.turboHeadstartRemaining,
      },
      dt
    );
    this.updateSpeedStreaks(dt);

    const steppedShake = stepCameraShake(this.cameraShake, dt, this.haptics.isEnabled());
    this.cameraShake = steppedShake.state;
    const shakeX = steppedShake.offset.offsetX;
    const shakeY = steppedShake.offset.offsetY;
    const windSwayX = computeCrosswindSway(this.weather, this.runAnimTime);

    const baseChaseFov = this.getResponsiveFov(58, 80);
    const targetFov = Math.min(
      90,
      baseChaseFov +
        (this.teaRushTimer > 0 ? 6 : 0) +
        (this.isTurboDashActive() || isTurboHeadstart ? 11 : 0) +
        speedRatio * 4
    );
    const chaseY = this.getGameplayChaseY();
    const chaseZ = this.getGameplayChaseZ();
    const sinY = Math.sin(this.turnVisualYaw);
    const cosY = Math.cos(this.turnVisualYaw);
    _vec3A.set(
      this.playerX * 0.62 + sinY * chaseZ * 0.68 + shakeX + windSwayX,
      chaseY + this.playerY * 0.32 + shakeY,
      cosY * chaseZ
    );
    _vec3B.set(
      this.playerX * 0.35 - sinY * 12.5,
      1.55 + this.playerY * 0.25,
      -11.5 * cosY
    );
    this.dampCamera(_vec3A, _vec3B, targetFov, dt, 10);
    if (Math.abs(steppedShake.offset.rollZ) > 0.0005) {
      this.camera.rotation.z += steppedShake.offset.rollZ;
    }
  }

  private handleZoneHazardHit(
    calloutLabel: string,
    obstacleKind: ObstacleKind,
    isInvincible: boolean,
    hoverActive: boolean
  ): void {
    if (hoverActive && !isInvincible) {
      this.abilityActiveTimer = 0;
      this.activePowerUpKind = null;
      this.invulnerableTimer = 1.25;
      this.triggerImpactShake('shield_break');
      this.audio.playShieldShatter();
      this.haptics.shieldOrNearMiss();
      this.spawnBurst(this.playerX, 1.15, 0, 0x34d399, 20);
      this.showCallout('CHAI-BOARD SAVED YOU!', '#34d399');
      return;
    }

    const hadSpillShield = this.spillShieldAvailable;
    const resolution = resolveStreetHit({
      leg: this.leg,
      isInvincible,
      shields: this.shields,
      teaHitsRemaining: this.teaHitsRemaining,
      stumbleWarning: this.stumbleWarningTimer > 0,
      secondWindAvailable: this.secondWindAvailable,
      spillShieldAvailable: this.spillShieldAvailable,
      customersPacified: this.customersPacified,
      obstacleKind,
    });

    this.shields = resolution.remainingShields;
    this.teaHitsRemaining = resolution.remainingTeaHits;
    this.secondWindAvailable = resolution.remainingSecondWind;
    this.spillShieldAvailable = resolution.remainingSpillShield;
    this.customerProximity = Math.max(
      0.15,
      Math.min(1, this.customerProximity + resolution.customerProximityDelta)
    );

    if (resolution.outcome === 'smashed') {
      this.invulnerableTimer = 0.8;
      this.triggerImpactShake('micro');
      this.showCallout('TURBO BLASTED THROUGH!', '#fb923c');
      return;
    }
    if (resolution.outcome === 'shield_absorbed') {
      this.invulnerableTimer = 1.25;
      this.triggerImpactShake('shield_break');
      this.audio.playShieldShatter();
      this.haptics.shieldOrNearMiss();
      this.spawnBurst(this.playerX, 1.15, 0, 0x34d399, 18);
      this.showCallout('SHIELD ABSORBED HAZARD!', '#34d399');
      return;
    }
    if (resolution.outcome === 'second_wind') {
      this.invulnerableTimer = 2.2;
      this.stumbleWarningTimer = 0;
      this.triggerImpactShake('shield_break');
      this.audio.playAbility();
      this.haptics.shieldOrNearMiss();
      this.spawnBurst(this.playerX, 1.2, 0, 0x38bdf8, 24);
      const savedTray = hadSpillShield && !this.spillShieldAvailable;
      this.showBanner(
        savedTray ? 'SPILL-PROOF SHIELD SAVED CHAI!' : 'SECOND WIND KADAK!',
        savedTray ? 'Zero tea spilled — keep sprinting!' : 'Escaped danger — keep sprinting!'
      );
      return;
    }
    if (resolution.outcome === 'tea_spill_uturn') {
      this.triggerImpactShake('heavy_crash');
      this.haptics.crashOrSpill();
      this.triggerDramaticFunnyUTurn();
      return;
    }
    if (resolution.outcome === 'tea_spill_hit' || resolution.outcome === 'stumble') {
      this.stumbleWarningTimer = this.customersPacified ? 0 : 4.8;
      this.runnerStumbleAnimTimer = 0.72;
      this.invulnerableTimer = 1.1;
      this.triggerImpactShake(
        resolution.outcome === 'tea_spill_hit' ? 'tea_spill' : 'minor_stumble'
      );
      this.audio.playTeaSpillHit();
      if (resolution.outcome === 'tea_spill_hit') this.haptics.crashOrSpill();
      else this.haptics.shieldOrNearMiss();
      this.showCallout(calloutLabel, '#ef4444');
      return;
    }

    this.triggerImpactShake('heavy_crash');
    this.haptics.crashOrSpill();
    this.enterCaughtForcedToWork();
  }

  private collectLanePowerUp(kind: PowerUpKind): void {
    this.audio.playPowerUpPickup();
    this.score += Math.round(150 * this.speedMultiplier);

    this.storedPowerUp = kind;
    if (kind === 'chai_board') {
      this.spawnBurst(this.playerX, this.playerY + 1.2, 0, 0x34d399, 16);
      this.showPowerUpToast('1-HIT CHAI-BOARD STORED! TAP TO USE', '#34d399');
    } else if (kind === 'coin_magnet') {
      this.spawnBurst(this.playerX, this.playerY + 1.2, 0, 0xf5c851, 16);
      this.showPowerUpToast('COIN MAGNET STORED! TAP TO USE', '#f5c851');
    } else {
      this.spawnBurst(this.playerX, this.playerY + 1.2, 0, 0xfb923c, 16);
      this.showPowerUpToast('KADAK BOOST STORED! TAP TO USE', '#fb923c');
    }
    this.emitHud();
  }

  private handleObstacleImpact(
    obs: ActiveObstacle,
    isInvincible: boolean,
    hoverActive: boolean
  ): void {
    // Active Chai-Board Hoverboard absorbs strictly 1 hit, shatters immediately, and grants 1.2s i-frames!
    if (hoverActive && !isInvincible) {
      obs.mesh.visible = false;
      this.abilityActiveTimer = 0;
      this.activePowerUpKind = null;
      this.invulnerableTimer = 1.2;
      this.triggerImpactShake('shield_break');
      this.audio.playShieldShatter();
      this.haptics.shieldOrNearMiss();
      this.spawnBurst(this.playerX, 1.15, 0, 0x34d399, 20);
      this.showCallout('CHAI-BOARD SHATTERED! 1.2s SAFE', '#34d399');
      return;
    }

    const hadSpillShield = this.spillShieldAvailable;
    const resolution = resolveStreetHit({
      leg: this.leg,
      isInvincible,
      shields: this.shields,
      teaHitsRemaining: this.teaHitsRemaining,
      stumbleWarning: this.stumbleWarningTimer > 0,
      secondWindAvailable: this.secondWindAvailable,
      spillShieldAvailable: this.spillShieldAvailable,
      customersPacified: this.customersPacified,
      obstacleKind: obs.kind,
    });

    this.shields = resolution.remainingShields;
    this.teaHitsRemaining = resolution.remainingTeaHits;
    this.secondWindAvailable = resolution.remainingSecondWind;
    this.spillShieldAvailable = resolution.remainingSpillShield;
    this.customerProximity = Math.max(
      0.15,
      Math.min(1, this.customerProximity + resolution.customerProximityDelta)
    );

    if (resolution.outcome === 'smashed') {
      obs.mesh.visible = false;
      this.triggerImpactShake('micro');
      this.score += 75 * this.speedMultiplier;
      this.audio.playShieldShatter();
      this.haptics.nearMissOrTurn();
      this.spawnBurst(LANE_X[obs.lane], 1.1, 0, 0xfb923c, 16);
      this.showCallout('TURBO SMASH! +75', '#fb923c');
      return;
    }

    if (resolution.outcome === 'shield_absorbed') {
      obs.mesh.visible = false;
      this.invulnerableTimer = 1.2;
      this.triggerImpactShake('shield_break');
      this.audio.playShieldShatter();
      this.haptics.shieldOrNearMiss();
      this.spawnBurst(this.playerX, 1.15, 0, 0x34d399, 20);
      this.showCallout('SHIELD SHATTERED! (1 HIT)', '#34d399');
      return;
    }

    if (resolution.outcome === 'second_wind') {
      obs.mesh.visible = false;
      this.invulnerableTimer = 2.2;
      this.stumbleWarningTimer = 0;
      this.triggerImpactShake('shield_break');
      this.audio.playAbility();
      this.haptics.shieldOrNearMiss();
      this.spawnBurst(this.playerX, 1.2, 0, 0x38bdf8, 24);
      const savedTray = hadSpillShield && !this.spillShieldAvailable;
      this.showBanner(
        savedTray ? 'SPILL-PROOF SHIELD SAVED CHAI!' : 'SECOND WIND KADAK!',
        savedTray ? 'Zero tea spilled — keep sprinting!' : 'Customers blasted back — keep running!'
      );
      return;
    }

    if (resolution.outcome === 'tea_spill_uturn') {
      obs.mesh.visible = false;
      this.triggerImpactShake('heavy_crash');
      this.haptics.crashOrSpill();
      this.triggerDramaticFunnyUTurn();
      return;
    }

    if (resolution.outcome === 'tea_spill_hit') {
      obs.mesh.visible = false;
      this.stumbleWarningTimer = this.customersPacified ? 0 : 4.5;
      this.runnerStumbleAnimTimer = 0.72;
      this.invulnerableTimer = 1.05;
      this.triggerImpactShake('tea_spill');
      this.audio.playTeaSpillHit();
      this.haptics.crashOrSpill();
      this.triggerObstacleComedy(obs.kind, true);
      this.spawnBurst(this.playerX, 1.25, 0, 0xf59e0b, 14);
      return;
    }

    if (resolution.outcome === 'stumble') {
      obs.mesh.visible = false;
      this.stumbleWarningTimer = 5.5;
      this.runnerStumbleAnimTimer = 0.72;
      this.invulnerableTimer = 0.95;
      this.triggerImpactShake('minor_stumble');
      this.audio.playTeaSpillHit();
      this.haptics.shieldOrNearMiss();
      this.triggerObstacleComedy(obs.kind, true);
      return;
    }

    this.triggerImpactShake('heavy_crash');
    this.haptics.crashOrSpill();
    this.enterCaughtForcedToWork();
  }

  /** 0 on desktop/landscape (aspect >= 1), smoothly scaling up to 1 on narrow portrait phones */
  private getPortraitFactor(): number {
    const aspect = this.camera?.aspect ?? 1;
    if (aspect >= 1) return 0;
    return THREE.MathUtils.clamp((1 - aspect) / 0.55, 0, 1);
  }

  /** Responsive horizontal-FOV compensation so narrow phones frame the full street & storefront */
  private getResponsiveFov(baseFov: number, maxPortraitFov = 80): number {
    const p = this.getPortraitFactor();
    if (p <= 0) return baseFov;
    const widened = Math.min(maxPortraitFov, baseFov + 24);
    return THREE.MathUtils.lerp(baseFov, widened, p);
  }

  /** Pulls gameplay chase camera back slightly so chasing customers remain clearly visible behind the runner */
  private getGameplayChaseZ(): number {
    return 8.35 * (1 + this.getPortraitFactor() * 0.34);
  }

  private getGameplayChaseY(): number {
    return 4.32 * (1 + this.getPortraitFactor() * 0.24);
  }

  /**
   * Computes Title Screen camera so the full golden-lit PC Solution storefront (including ASUS/EPSON/pc solution
   * & stacked Canon boxes on both sides) sits cleanly BELOW the top HTML title crest and both 3D characters
   * stand visibly ABOVE the bottom dark UI card on desktop and portrait phones.
   */
  private computeTitleCameraTarget(sway: number): {
    pos: THREE.Vector3;
    look: THREE.Vector3;
    fov: number;
  } {
    const aspect = this.camera?.aspect ?? 1;
    const p = this.getPortraitFactor();
    const fov = this.getResponsiveFov(56, 80);

    // Wide cinematic diorama framing: golden-hour sky visible above EPSON/ASUS/PC Solution,
    // zero overlap with top HTML crest, and full-body characters + contact shadows cleanly above bottom card!
    let titleZ = 14.0;
    let titleY = 3.1;
    let lookY = 3.45;

    if (aspect < 1) {
      const halfTanV = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
      const neededDist = 6.35 / Math.max(0.18, halfTanV * aspect);
      const minPullbackZ = 11.2 * (1 + p * 0.24);
      titleZ = Math.max(minPullbackZ, Math.min(15.2, -2.62 + neededDist));
      titleY = 3.25 + p * 0.65;
      lookY = 3.85 + p * 0.7;
    }

    _vec3A.set(sway * (1 - p * 0.55), titleY, titleZ);
    _vec3B.set(0.05 * (1 - p * 0.6), lookY, -2.5);
    return { pos: _vec3A, look: _vec3B, fov };
  }

  private dampCamera(
    targetPos: THREE.Vector3,
    targetLook: THREE.Vector3,
    targetFov: number,
    dt: number,
    lambda: number
  ): void {
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, targetPos.x, lambda, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, targetPos.y, lambda, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, targetPos.z, lambda, dt);
    this.camLook.x = THREE.MathUtils.damp(this.camLook.x, targetLook.x, lambda, dt);
    this.camLook.y = THREE.MathUtils.damp(this.camLook.y, targetLook.y, lambda, dt);
    this.camLook.z = THREE.MathUtils.damp(this.camLook.z, targetLook.z, lambda, dt);
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 7, dt);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHud(): void {
    const diffCfg = getDifficultyConfig(this.difficulty);
    const weatherCfg = getWeatherConfig(this.weather);
    const taste = resolveTeaTasteTier(this.teaCupsCollected);
    const activeTarget = this.customLegTarget ?? diffCfg.legDistance;
    const activeCurrencyCount =
      this.leg === 'to_teashop' ? this.leg1Rupees : this.leg2TechCoins;
    this.callbacks.onStatsChange({
      score: Math.floor(this.score),
      distance: Math.floor(this.totalDistance),
      difficulty: this.difficulty,
      difficultyLabel: diffCfg.label,
      sceneryName: diffCfg.sceneryName,
      weatherId: weatherCfg.id,
      weatherLabel: weatherCfg.label,
      weatherToastText: this.weatherToastText,
      weatherAccentHex: weatherCfg.accentHex,
      streetPhase: this.streetPhase,
      streetName: diffCfg.sceneryName,
      leg: this.leg,
      legDistance: Math.floor(this.legDistance),
      legTargetDistance: activeTarget,
      legProgress: Math.min(1, Math.max(0, this.legDistance / activeTarget)),
      leg1Rupees: this.leg1Rupees,
      leg2TechCoins: this.leg2TechCoins,
      coinsCollected: activeCurrencyCount,
      totalCoinsAvailable: this.leg2TechCoins + this.save.coins,
      chaiPrice: CHAI_TIER_PRICES.boss_only,
      tierPrices: getChaiTierPrices(),
      chaiMoneyReady: this.leg1Rupees >= CHAI_TIER_PRICES.boss_only,
      chaiTier: this.chaiTier,
      customersPacified: this.customersPacified,
      inCoinDashLoop: this.inCoinDashLoop,
      teaCupsCollected: this.teaCupsCollected,
      teaTasteStars: taste.stars,
      teaTasteLabel: taste.label,
      teaTasteColor: taste.colorHex,
      teaHitsRemaining: this.teaHitsRemaining,
      maxTeaHits: MAX_TEA_HITS,
      refillCount: this.refillCount,
      elapsedSec: this.elapsedSec,
      parTimeSec: diffCfg.parTimeSec,
      speed: this.speed,
      speedMultiplier: this.speedMultiplier,
      teaRushTimer: this.teaRushTimer,
      teaRushMax: this.teaRushMax,
      shields: this.shields,
      maxShields: this.maxShields,
      customerProximity: this.customerProximity,
      stumbleWarning: this.stumbleWarningTimer > 0 && !this.customersPacified,
      abilityCooldown: this.abilityCooldown,
      abilityMaxCooldown: this.abilityMaxCooldown,
      abilityActiveTimer: this.abilityActiveTimer,
      abilityActiveMax: this.abilityActiveMax,
      secondWindAvailable: this.secondWindAvailable,
      spillShieldAvailable: this.spillShieldAvailable,
      rupeeSurgeTimer: this.rupeeSurgeTimer,
      turboHeadstartRemaining: Math.ceil(this.turboHeadstartRemaining),
      secondWindWindowTimer: this.secondWindWindowTimer,
      secondWindWindowMax: SECOND_WIND_WINDOW_SEC,
      secondWindCost: SECOND_WIND_COST,
      activeZoneKind: this.activeZoneKind,
      turnPromptDir: this.turnPromptDir,
      turnAvailability: this.turnAvailability,
      turnRoadblockKind: this.turnRoadblockKind,
      turnPromptUrgent: this.turnPromptUrgent,
      storedPowerUp: this.storedPowerUp,
      activePowerUpKind: this.activePowerUpKind,
      lastPowerUpLabel: this.lastPowerUpLabel,
      lastPowerUpAccent: this.lastPowerUpAccent,
      speedBlurIntensity: this.speedBlur.intensity,
      speedBlurKind: this.speedBlur.kind,
      isNewBest: this.isNewBest,
      bossVerdict: this.bossVerdict,
      playerMood: this.playerMood,
      chaiConditionLabel: this.chaiConditionLabel,
      bossQuote: this.bossQuote,
      stageBonusCoins: this.stageBonusCoins,
      paidWithUdhaar: this.paidWithUdhaar,
      udhaarPenaltySec: this.udhaarPenaltySec,
      walkedBackEmptyHanded: this.walkedBackEmptyHanded,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      calloutText: this.calloutText,
      calloutAccent: this.calloutAccent,
    });
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    if (this.waitingForMidRunCutscene) return;
    if (this.phase === 'playing') {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        this.moveLane(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        this.moveLane(1);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        this.jump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.slideOrFastDrop();
      } else if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        e.preventDefault();
        this.triggerAbility();
      } else if (e.code === 'KeyQ') {
        e.preventDefault();
        this.activateStartPerk(getLegStartPerk(this.leg));
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        this.togglePause();
      }
    } else if (this.phase === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) {
      e.preventDefault();
      this.togglePause();
    } else if (this.phase === 'teashop' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      const prices = getChaiTierPrices();
      if (this.leg1Rupees >= prices.vip_tray) {
        this.selectChaiTierAndReturn('vip_tray');
      } else if (this.leg1Rupees >= prices.boss_and_me) {
        this.selectChaiTierAndReturn('boss_and_me');
      } else if (this.leg1Rupees >= prices.boss_only) {
        this.selectChaiTierAndReturn('boss_only');
      } else {
        this.selectChaiTierAndReturn('udhaar');
      }
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    this.pointerStart = { x: e.clientX, y: e.clientY, time: performance.now() };
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointerStart || this.phase !== 'playing') return;
    const dx = e.clientX - this.pointerStart.x;
    const dy = e.clientY - this.pointerStart.y;
    const threshold = 24;
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      this.moveLane(dx > 0 ? 1 : -1);
    } else if (dy < 0) {
      this.jump();
    } else {
      this.slideOrFastDrop();
    }
    this.pointerStart = null;
  };

  private onPointerUp = (): void => {
    if (this.pointerStart && this.phase === 'playing') {
      const now = performance.now();
      if (now - this.lastTapTime < 300) {
        this.triggerAbility();
        this.lastTapTime = 0;
      } else {
        this.lastTapTime = now;
      }
    }
    this.pointerStart = null;
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    if (this.phase === 'title' || this.phase === 'stageclear' || this.phase === 'caught') {
      const titleCam = this.computeTitleCameraTarget(0);
      this.camPos.copy(titleCam.pos);
      this.camLook.copy(titleCam.look);
      this.currentFov = titleCam.fov;
      this.camera.fov = titleCam.fov;
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    } else if (this.phase === 'playing') {
      this.currentFov = this.getResponsiveFov(58, 80);
      this.camera.fov = this.currentFov;
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private onContextRestored = (): void => {
    if (this.disposed) return;
    this.contextLost = false;
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  };

  private attachEventListeners(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onResize);
    window.visualViewport?.addEventListener('resize', this.onResize);
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('webglcontextlost', this.onContextLost);
    el.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private initSpeedStreaks(): void {
    const streakGeo = new THREE.BoxGeometry(0.032, 0.032, 3.6);
    const palette = [0xfff7ed, 0xfde047, 0xfb923c];
    this.speedStreakGroup.visible = false;

    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const laneBand = Math.floor(i / 2);
      // Place strictly along the outer corridor edges & upper rim so runner and lanes stay unobstructed
      const isUpper = laneBand >= 6;
      const baseX = isUpper
        ? side * (1.2 + (laneBand - 6) * 0.95)
        : side * (2.65 + (laneBand % 3) * 0.65);
      const baseY = isUpper ? 3.55 + (i % 3) * 0.42 : 0.95 + (laneBand % 4) * 0.72;
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(streakGeo, mat);
      mesh.position.set(baseX, baseY, -((i / 18) * 34) - 2);
      this.speedStreakGroup.add(mesh);
      this.speedStreaks.push({
        mesh,
        mat,
        baseX,
        baseY,
        speedScale: 0.85 + (i % 4) * 0.16,
      });
    }
  }

  private updateSpeedStreaks(dt: number): void {
    const intensity = this.speedBlur.intensity;
    if (intensity <= 0.015) {
      this.speedStreakGroup.visible = false;
      return;
    }

    this.speedStreakGroup.visible = true;
    const travelSpeed = Math.max(32, this.speed * 2.55);
    const stretchZ = 0.8 + intensity * 1.45;
    for (let i = 0; i < this.speedStreaks.length; i++) {
      const s = this.speedStreaks[i];
      s.mesh.position.z += travelSpeed * s.speedScale * dt;
      if (s.mesh.position.z > 8.5) {
        s.mesh.position.z = -28 - (i % 5) * 2.6;
      }
      s.mesh.position.x = this.playerX * 0.45 + s.baseX;
      s.mesh.scale.set(1, 1, stretchZ);
      s.mat.opacity = Math.min(0.75, intensity * (0.42 + (i % 3) * 0.14));
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onResize);
    window.visualViewport?.removeEventListener('resize', this.onResize);
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('webglcontextlost', this.onContextLost);
    el.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.audio.dispose();
    this.envRT?.dispose();
    this.renderer.dispose();
    if (el.parentElement) el.parentElement.removeChild(el);
  }
}
