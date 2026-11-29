import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MidRunCutsceneKind, TempleRunEngine } from './game/TempleRunEngine';
import {
  ChaiTier,
  CharacterId,
  DifficultyId,
  GamePhase,
  GearId,
  RunStats,
  SaveData,
  ShopTab,
  SkinId,
} from './game/types';
import {
  CHAI_TIER_PRICES,
  loadSaveData,
  MAX_TEA_HITS,
  persistSaveData,
  purchaseGearUpgrade,
  purchaseOrEquipSkin,
  SECOND_WIND_COST,
  SECOND_WIND_WINDOW_SEC,
  selectCharacterLikeness,
} from './game/progression';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud } from './components/GameHud';
import { TeaShopModal } from './components/TeaShopModal';
import { StatusModal } from './components/StatusModal';
import { ShopModal } from './components/ShopModal';
import { VideoCutsceneOverlay } from './components/VideoCutsceneOverlay';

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
  parTimeSec: 114,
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
  secondWindWindowTimer: 0,
  secondWindWindowMax: SECOND_WIND_WINDOW_SEC,
  secondWindCost: SECOND_WIND_COST,
  activeZoneKind: 'normal',
  turnPromptDir: null,
  turnPromptUrgent: false,
  storedPowerUp: null,
  activePowerUpKind: null,
  lastPowerUpLabel: null,
  lastPowerUpAccent: null,
  isNewBest: false,
  bossVerdict: null,
  playerMood: null,
  chaiConditionLabel: 'Fresh Hot Chai',
  bossQuote: null,
  stageBonusCoins: 0,
  paidWithUdhaar: false,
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
  const [activeCutscene, setActiveCutscene] = useState<ActiveCutscene | null>(null);

  const handleOpenShopAt = useCallback((tab: ShopTab = 'gear') => {
    setShopTab(tab);
    setShopOpen(true);
  }, []);

  const applySaveUpdate = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      persistSaveData(next);
      engineRef.current?.updateSave(next);
      return next;
    });
  }, []);

  useEffect(() => {
    document.body.dataset.state = activeCutscene
      ? 'cutscene'
      : shopOpen
        ? 'shop'
        : phase;
  }, [phase, shopOpen, activeCutscene]);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const initialSave = loadSaveData();
    saveRef.current = initialSave;
    const engine = new TempleRunEngine(mountEl, initialSave, {
      onPhaseChange: (nextPhase) => {
        setPhase(nextPhase);
        if (nextPhase === 'stageclear' || nextPhase === 'caught') {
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
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startRun(initialSave.difficulty, true);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [applySaveUpdate]);

  const handleStartRun = useCallback(() => {
    setShopOpen(false);
    engineRef.current?.prepareAudioUnlock();
    engineRef.current?.setExternalVideoPlaying(true);
    setActiveCutscene({ mode: 'intro_start', src: VIDEO_PATHS.intro });
  }, []);

  const handleReplayIntro = useCallback(() => {
    setShopOpen(false);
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

  const handleActivateSecondWind = useCallback(() => {
    engineRef.current?.activateSecondWindStartBoost();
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

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#1b1410]">
      {/* Isolated WebGL Canvas Container — never re-mounted on React state changes */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {phase === 'title' && !shopOpen && !activeCutscene && (
        <TitleOverlay
          save={save}
          onStart={handleStartRun}
          onReplayIntro={handleReplayIntro}
          onOpenShop={handleOpenShopAt}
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
          onActivateSecondWind={handleActivateSecondWind}
          onDismissHints={handleDismissHints}
        />
      )}

      {phase === 'teashop' && !activeCutscene && (
        <TeaShopModal
          stats={stats}
          onSelectTier={handleSelectChaiTier}
          onCoinDashLoop={handleCoinDashLoop}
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

      <VideoCutsceneOverlay
        src={activeCutscene?.src ?? null}
        muted={save.muted}
        onComplete={handleCutsceneComplete}
      />
    </div>
  );
}
