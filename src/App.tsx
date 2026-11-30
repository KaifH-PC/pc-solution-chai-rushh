import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MidRunCutsceneKind, TempleRunEngine } from './game/TempleRunEngine';
import {
  ChaiTier,
  CharacterId,
  DifficultyId,
  EndingSfxKind,
  GamePhase,
  GearId,
  RunStats,
  SaveData,
  ShopTab,
  SkinId,
  StartPerkId,
  WeatherId,
} from './game/types';
import { computeAmbientAudioProfile } from './game/ambientAudio';
import {
  CHAI_TIER_PRICES,
  loadSaveData,
  MAX_TEA_HITS,
  persistSaveData,
  purchaseGearUpgrade,
  purchaseOrEquipSkin,
  resetAllSavedProgress,
  SECOND_WIND_COST,
  SECOND_WIND_WINDOW_SEC,
  selectCharacterLikeness,
} from './game/progression';
import {
  AchievementDefinition,
  evaluateAchievements,
  hasSeenTutorialFlag,
  setHasSeenTutorialFlag,
} from './game/achievements';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud } from './components/GameHud';
import { TeaShopModal } from './components/TeaShopModal';
import { StatusModal } from './components/StatusModal';
import { ShopModal } from './components/ShopModal';
import { VideoCutsceneOverlay } from './components/VideoCutsceneOverlay';
import { TutorialModal } from './components/TutorialModal';
import { AchievementsModal } from './components/AchievementsModal';
import { AchievementToast } from './components/AchievementToast';
import { SettingsModal } from './components/SettingsModal';

const VIDEO_PATHS = {
  intro: '/assets/aistudio/intro.mp4',
  teaArrive: '/assets/aistudio/tea-shop-arrive.mp4',
  teaLeave: '/assets/aistudio/tea-shop-leave.mp4',
  teaSpillUTurn: '/assets/aistudio/tea-spill-uturn.mp4',
  allChai: '/assets/aistudio/ending-all-chai.mp4',
  bossAndMe: '/assets/aistudio/ending-boss-and-me.mp4',
  bossOnly: '/assets/aistudio/ending-boss-only.mp4',
  caught: '/assets/aistudio/ending-caught.mp4',
} as const;

type CutsceneMode =
  | 'intro_start'
  | 'intro_preview'
  | 'tea_arrive'
  | 'tea_leave'
  | 'tea_spill_uturn'
  | 'ending';

interface ActiveCutscene {
  mode: CutsceneMode;
  src: string;
}

function resolveEndingVideoSrc(phase: GamePhase, latestStats: RunStats): string {
  if (phase === 'caught') {
    return VIDEO_PATHS.caught;
  }
  if (latestStats.chaiTier === 'vip_tray' || latestStats.bossVerdict === 'vip_party') {
    return VIDEO_PATHS.allChai;
  }
  if (latestStats.chaiTier === 'boss_and_me' || latestStats.bossVerdict === 'double_win') {
    return VIDEO_PATHS.bossAndMe;
  }
  return VIDEO_PATHS.bossOnly;
}

function resolveMidRunVideoSrc(kind: MidRunCutsceneKind): string {
  if (kind === 'tea_arrive') return VIDEO_PATHS.teaArrive;
  if (kind === 'tea_leave') return VIDEO_PATHS.teaLeave;
  return VIDEO_PATHS.teaSpillUTurn;
}

const INITIAL_STATS: RunStats = {
  score: 0,
  distance: 0,
  difficulty: 'easy',
  difficultyLabel: 'Easy',
  sceneryName: 'Morning Bazaar',
  weatherId: 'clear',
  weatherLabel: 'Clear Sky',
  weatherToastText: null,
  weatherAccentHex: '#fbbf24',
  streetPhase: 1,
  streetName: 'Morning Bazaar',
  leg: 'to_teashop',
  legDistance: 0,
  legTargetDistance: 1000,
  legProgress: 0,
  leg1Rupees: 0,
  leg2TechCoins: 0,
  coinsCollected: 0,
  totalCoinsAvailable: 0,
  chaiPrice: CHAI_TIER_PRICES.boss_only,
  tierPrices: {
    boss_only: CHAI_TIER_PRICES.boss_only,
    boss_and_me: CHAI_TIER_PRICES.boss_and_me,
    vip_tray: CHAI_TIER_PRICES.vip_tray,
  },
  chaiMoneyReady: false,
  chaiTier: null,
  customersPacified: false,
  inCoinDashLoop: false,
  teaCupsCollected: 0,
  teaTasteStars: 1,
  teaTasteLabel: 'Cutting Plain',
  teaTasteColor: '#d6bfa2',
  teaHitsRemaining: MAX_TEA_HITS,
  maxTeaHits: MAX_TEA_HITS,
  refillCount: 0,
  elapsedSec: 0,
  parTimeSec: 180,
  speed: 18.2,
  speedMultiplier: 1,
  teaRushTimer: 0,
  teaRushMax: 4.5,
  shields: 0,
  maxShields: 0,
  customerProximity: 0.25,
  stumbleWarning: false,
  abilityCooldown: 0,
  abilityMaxCooldown: 18,
  abilityActiveTimer: 0,
  abilityActiveMax: 5.5,
  secondWindAvailable: false,
  spillShieldAvailable: false,
  rupeeSurgeTimer: 0,
  turboHeadstartRemaining: 0,
  secondWindWindowTimer: 0,
  secondWindWindowMax: SECOND_WIND_WINDOW_SEC,
  secondWindCost: SECOND_WIND_COST,
  activeZoneKind: 'normal',
  turnPromptDir: null,
  turnAvailability: null,
  turnRoadblockKind: null,
  turnPromptUrgent: false,
  storedPowerUp: null,
  activePowerUpKind: null,
  lastPowerUpLabel: null,
  lastPowerUpAccent: null,
  speedBlurIntensity: 0,
  speedBlurKind: 'none',
  isNewBest: false,
  bossVerdict: null,
  playerMood: null,
  chaiConditionLabel: 'Fresh Hot Chai',
  bossQuote: null,
  stageBonusCoins: 0,
  paidWithUdhaar: false,
  udhaarPenaltySec: 0,
  walkedBackEmptyHanded: false,
  bannerText: null,
  bannerSubtext: null,
  calloutText: null,
  calloutAccent: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TempleRunEngine | null>(null);
  const latestStatsRef = useRef<RunStats>(INITIAL_STATS);
  const saveRef = useRef<SaveData>(loadSaveData());

  const [save, setSave] = useState<SaveData>(() => saveRef.current);
  const [phase, setPhase] = useState<GamePhase>('title');
  const [stats, setStats] = useState<RunStats>(INITIAL_STATS);
  const [shopOpen, setShopOpen] = useState(false);
  const [shopTab, setShopTab] = useState<ShopTab>('gear');
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tutorialMode, setTutorialMode] = useState<'first_run' | 'replay' | null>(null);
  const [achievementToastQueue, setAchievementToastQueue] = useState<AchievementDefinition[]>([]);
  const [activeCutscene, setActiveCutscene] = useState<ActiveCutscene | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleOpenShopAt = useCallback((tab: ShopTab = 'gear') => {
    setAchievementsOpen(false);
    setSettingsOpen(false);
    setShopTab(tab);
    setShopOpen(true);
  }, []);

  const applySaveUpdate = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const updated = updater(prev);
      const { nextSave, newlyUnlocked } = evaluateAchievements(updated);
      saveRef.current = nextSave;
      persistSaveData(nextSave);
      engineRef.current?.updateSave(nextSave);
      if (newlyUnlocked.length > 0) {
        setAchievementToastQueue((queue) => [...queue, ...newlyUnlocked]);
      }
      return nextSave;
    });
  }, []);

  // Auto-advance queued achievement toast banners every 3.5 seconds
  const activeAchievementToast = achievementToastQueue[0] ?? null;
  useEffect(() => {
    if (!activeAchievementToast) return;
    const timer = window.setTimeout(() => {
      setAchievementToastQueue((queue) => queue.slice(1));
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [activeAchievementToast]);

  // Flush any unpersisted in-run distance/coins immediately when backgrounding or closing on mobile/APK
  useEffect(() => {
    const flushNow = () => {
      engineRef.current?.flushProgressNow();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushNow();
      }
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    document.body.dataset.state = activeCutscene
      ? 'cutscene'
      : tutorialMode
        ? 'tutorial'
        : settingsOpen
          ? 'settings'
          : achievementsOpen
            ? 'achievements'
            : shopOpen
              ? 'shop'
              : phase;
    document.body.dataset.weather = stats.weatherId;
    document.body.dataset.scenery = stats.sceneryName;
    document.body.dataset.zone = stats.activeZoneKind;
    const ambientProfile = computeAmbientAudioProfile({
      phase: activeCutscene ? 'paused' : phase,
      weatherId: stats.weatherId,
      difficulty: stats.difficulty,
      sceneryName: stats.sceneryName,
      activeZoneKind: stats.activeZoneKind,
      leg: stats.leg,
      speedRatio: 0.4,
      customerProximity: stats.customerProximity,
      customersPacified: stats.customersPacified,
      timeSec: 0,
    });
    document.body.dataset.ambientSoundscape = ambientProfile.activeSoundscape;
  }, [
    phase,
    shopOpen,
    achievementsOpen,
    settingsOpen,
    tutorialMode,
    activeCutscene,
    stats.weatherId,
    stats.sceneryName,
    stats.activeZoneKind,
    stats.difficulty,
    stats.leg,
    stats.customerProximity,
    stats.customersPacified,
  ]);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const initialSave = loadSaveData();
    saveRef.current = initialSave;
    let engine: TempleRunEngine;
    try {
      engine = new TempleRunEngine(mountEl, initialSave, {
        onPhaseChange: (nextPhase) => {
          setPhase(nextPhase);
          if (nextPhase === 'stageclear' || nextPhase === 'caught') {
            // If player walked back empty-handed from Udhaar hard-refusal, go straight to the Boss Verdict scolding card
            if (nextPhase === 'stageclear' && latestStatsRef.current.walkedBackEmptyHanded) {
              return;
            }
            engine.setExternalVideoPlaying(true);
            const videoSrc = resolveEndingVideoSrc(nextPhase, latestStatsRef.current);
            setActiveCutscene({ mode: 'ending', src: videoSrc });
          }
        },
        onMidRunCutscene: (kind) => {
          engine.setExternalVideoPlaying(true);
          setActiveCutscene({
            mode: kind,
            src: resolveMidRunVideoSrc(kind),
          });
        },
        onStatsChange: (nextStats) => {
          latestStatsRef.current = nextStats;
          setStats(nextStats);
        },
        onSaveUpdate: (updater) => applySaveUpdate(updater),
      });
      setWebglError(null);
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? err.message
          : '3D graphics context could not be initialized.'
      );
      return;
    }
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    const weatherParam = params.get('weather');
    const validWeather: WeatherId | undefined =
      weatherParam === 'clear' ||
      weatherParam === 'monsoon' ||
      weatherParam === 'summer_loo' ||
      weatherParam === 'winter_fog'
        ? weatherParam
        : undefined;
    if (params.get('teashop') === '1') {
      const rupeeParam = Number(params.get('rupees') ?? '0');
      engine.openTeaShopDirect(Number.isFinite(rupeeParam) ? rupeeParam : 0);
    } else if (params.get('autostart') === '1') {
      engine.startRun(initialSave.difficulty, true, validWeather);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [applySaveUpdate]);

  const launchIntroAndRun = useCallback(() => {
    setShopOpen(false);
    setAchievementsOpen(false);
    setSettingsOpen(false);
    engineRef.current?.prepareAudioUnlock();
    engineRef.current?.setExternalVideoPlaying(true);
    setActiveCutscene({ mode: 'intro_start', src: VIDEO_PATHS.intro });
  }, []);

  const handleStartRun = useCallback(() => {
    if (!hasSeenTutorialFlag()) {
      setShopOpen(false);
      setAchievementsOpen(false);
      setSettingsOpen(false);
      setTutorialMode('first_run');
      return;
    }
    launchIntroAndRun();
  }, [launchIntroAndRun]);

  const handleTutorialConfirm = useCallback(() => {
    const mode = tutorialMode;
    setHasSeenTutorialFlag(true);
    setTutorialMode(null);
    if (mode === 'first_run') {
      launchIntroAndRun();
    }
  }, [tutorialMode, launchIntroAndRun]);

  const handleTutorialSkip = useCallback(() => {
    const mode = tutorialMode;
    setHasSeenTutorialFlag(true);
    setTutorialMode(null);
    if (mode === 'first_run') {
      launchIntroAndRun();
    }
  }, [tutorialMode, launchIntroAndRun]);

  const handleReplayTutorial = useCallback(() => {
    setSettingsOpen(false);
    setTutorialMode('replay');
  }, []);

  const handleResetAllProgress = useCallback(() => {
    const freshSave = resetAllSavedProgress();
    saveRef.current = freshSave;
    setSave(freshSave);
    setAchievementToastQueue([]);
    setSettingsOpen(false);
    setAchievementsOpen(false);
    setShopOpen(false);
    setTutorialMode(null);
    engineRef.current?.applyResetSave(freshSave);
  }, []);

  const handleReplayIntro = useCallback(() => {
    setShopOpen(false);
    setAchievementsOpen(false);
    setSettingsOpen(false);
    engineRef.current?.prepareAudioUnlock();
    engineRef.current?.setExternalVideoPlaying(true);
    setActiveCutscene({ mode: 'intro_preview', src: VIDEO_PATHS.intro });
  }, []);

  const handleCutsceneComplete = useCallback(() => {
    const completed = activeCutscene;
    setActiveCutscene(null);
    engineRef.current?.setExternalVideoPlaying(false);
    if (!completed) return;

    if (completed.mode === 'intro_start') {
      engineRef.current?.startRun(saveRef.current.difficulty ?? 'easy', true);
    } else if (completed.mode === 'tea_arrive') {
      engineRef.current?.completeTeaShopArrivalCutscene();
    } else if (completed.mode === 'tea_leave') {
      engineRef.current?.beginLeg2AfterLeaveCutscene();
    } else if (completed.mode === 'tea_spill_uturn') {
      engineRef.current?.beginUTurnAfterSpillCutscene();
    }
  }, [activeCutscene]);

  const handleSelectDifficulty = useCallback(
    (difficulty: DifficultyId) => {
      applySaveUpdate((prev) => ({ ...prev, difficulty }));
      engineRef.current?.setDifficulty(difficulty);
    },
    [applySaveUpdate]
  );

  const handleSelectChaiTier = useCallback((tier: ChaiTier) => {
    engineRef.current?.selectChaiTierAndReturn(tier);
  }, []);

  const handleCoinDashLoop = useCallback(() => {
    engineRef.current?.startCoinDashLoop();
  }, []);

  const handleNextPhase = useCallback(() => {
    setShopOpen(false);
    engineRef.current?.startNextPhase();
  }, []);

  const handleRetry = useCallback(() => {
    setShopOpen(false);
    engineRef.current?.retryCurrentPhase();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setShopOpen(false);
    setActiveCutscene(null);
    engineRef.current?.setExternalVideoPlaying(false);
    engineRef.current?.returnToTitle();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleTriggerAbility = useCallback(() => {
    engineRef.current?.triggerAbility();
  }, []);

  const handleActivateStartPerk = useCallback((perk: StartPerkId) => {
    engineRef.current?.activateStartPerk(perk);
  }, []);

  const handleSettleUdhaarRupees = useCallback(() => {
    engineRef.current?.settleUdhaarTabWithRupees();
  }, []);

  const handleSettleUdhaarTechCoins = useCallback(() => {
    engineRef.current?.settleUdhaarTabWithTechCoins();
  }, []);

  const handleWalkBackEmptyHanded = useCallback(() => {
    engineRef.current?.walkBackEmptyHanded();
  }, []);

  const handlePlayEndingSfx = useCallback((kind: EndingSfxKind) => {
    engineRef.current?.playEndingCardSfx(kind);
  }, []);

  const handleToggleMute = useCallback(() => {
    applySaveUpdate((prev) => ({ ...prev, muted: !prev.muted }));
  }, [applySaveUpdate]);

  const handleToggleHaptics = useCallback(() => {
    applySaveUpdate((prev) => ({ ...prev, hapticsEnabled: !prev.hapticsEnabled }));
  }, [applySaveUpdate]);

  const handleDismissHints = useCallback(() => {
    applySaveUpdate((prev) =>
      prev.hasSeenControlsHint ? prev : { ...prev, hasSeenControlsHint: true }
    );
  }, [applySaveUpdate]);

  const handleSelectCharacter = useCallback(
    (charId: CharacterId) => {
      applySaveUpdate((prev) => selectCharacterLikeness(prev, charId));
    },
    [applySaveUpdate]
  );

  const handleBuyOrEquipSkin = useCallback(
    (skinId: SkinId) => {
      applySaveUpdate((prev) => purchaseOrEquipSkin(prev, skinId).next);
    },
    [applySaveUpdate]
  );

  const handleUpgradeGear = useCallback(
    (gearId: GearId) => {
      applySaveUpdate((prev) => purchaseGearUpgrade(prev, gearId).next);
    },
    [applySaveUpdate]
  );

  const showHud =
    !activeCutscene && (phase === 'playing' || phase === 'intro' || phase === 'uturn');

  // Silent background preloader for the next expected MP4 cutscene to eliminate black-screen lag
  const nextPreloadSrc =
    phase === 'title'
      ? VIDEO_PATHS.intro
      : phase === 'playing' && stats.leg === 'to_teashop'
        ? VIDEO_PATHS.teaArrive
        : phase === 'teashop'
          ? VIDEO_PATHS.teaLeave
          : phase === 'playing' && stats.leg === 'to_pc_solution'
            ? resolveEndingVideoSrc('stageclear', stats)
            : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#1b1410]">
      {/* Isolated WebGL Canvas Container — never re-mounted on React state changes */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#160f0a] p-5 text-amber-50">
          <div className="w-full max-w-sm rounded-2xl bg-[#22160e] border border-amber-400/45 p-5 text-center shadow-2xl space-y-3">
            <h2 className="font-display font-extrabold text-lg text-amber-300">
              3D Graphics Context Paused
            </h2>
            <p className="text-xs text-amber-100/80 leading-relaxed">
              Your browser temporarily paused WebGL graphics for this tab. Tap below to restore the 3D street scene cleanly.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#072012] font-display font-extrabold text-sm border border-emerald-200/80 cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}

      {/* Silent background preloader for the next expected cutscene */}
      {!activeCutscene && nextPreloadSrc && (
        <video
          key={nextPreloadSrc}
          src={nextPreloadSrc}
          preload="auto"
          muted
          playsInline
          aria-hidden="true"
          data-preloader="true"
          className="hidden"
        />
      )}

      {phase === 'title' &&
        !shopOpen &&
        !achievementsOpen &&
        !settingsOpen &&
        !tutorialMode &&
        !activeCutscene && (
          <TitleOverlay
            save={save}
            onStart={handleStartRun}
            onReplayIntro={handleReplayIntro}
            onOpenShop={handleOpenShopAt}
            onOpenAchievements={() => setAchievementsOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onSelectDifficulty={handleSelectDifficulty}
            onToggleMute={handleToggleMute}
          />
        )}

      {showHud && (
        <GameHud
          phase={phase}
          stats={stats}
          save={save}
          onPause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onTriggerAbility={handleTriggerAbility}
          onActivateStartPerk={handleActivateStartPerk}
          onDismissHints={handleDismissHints}
        />
      )}

      {phase === 'teashop' && !activeCutscene && (
        <TeaShopModal
          stats={stats}
          save={save}
          onSelectTier={handleSelectChaiTier}
          onCoinDashLoop={handleCoinDashLoop}
          onSettleUdhaarRupees={handleSettleUdhaarRupees}
          onSettleUdhaarTechCoins={handleSettleUdhaarTechCoins}
          onWalkBackEmptyHanded={handleWalkBackEmptyHanded}
        />
      )}

      {(phase === 'paused' || phase === 'stageclear' || phase === 'caught') &&
        !shopOpen &&
        !activeCutscene && (
          <StatusModal
            phase={phase}
            stats={stats}
            save={save}
            onResume={handleTogglePause}
            onToggleHaptics={handleToggleHaptics}
            onNextPhase={handleNextPhase}
            onRetry={handleRetry}
            onOpenShop={() => handleOpenShopAt('gear')}
            onReturnTitle={handleReturnTitle}
            onPlayEndingSfx={handlePlayEndingSfx}
          />
        )}

      <ShopModal
        open={shopOpen}
        initialTab={shopTab}
        save={save}
        onClose={() => setShopOpen(false)}
        onSelectCharacter={handleSelectCharacter}
        onBuyOrEquipSkin={handleBuyOrEquipSkin}
        onUpgradeGear={handleUpgradeGear}
      />

      <AchievementsModal
        open={achievementsOpen}
        save={save}
        onClose={() => setAchievementsOpen(false)}
      />

      <SettingsModal
        open={settingsOpen}
        save={save}
        onClose={() => setSettingsOpen(false)}
        onToggleMute={handleToggleMute}
        onToggleHaptics={handleToggleHaptics}
        onReplayTutorial={handleReplayTutorial}
        onConfirmResetProgress={handleResetAllProgress}
      />

      <TutorialModal
        open={tutorialMode !== null}
        mode={tutorialMode ?? 'replay'}
        onStartOrConfirm={handleTutorialConfirm}
        onSkipOrClose={handleTutorialSkip}
      />

      <AchievementToast achievement={activeAchievementToast} />

      <VideoCutsceneOverlay
        src={activeCutscene?.src ?? null}
        muted={save.muted}
        onComplete={handleCutsceneComplete}
      />
    </div>
  );
}
