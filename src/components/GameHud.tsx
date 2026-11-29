import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  Coffee,
  Flame,
  Magnet,
  Pause,
  Shield,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  CHARACTERS,
  GamePhase,
  PowerUpKind,
  RoadblockKind,
  RunStats,
  SaveData,
  StartPerkId,
} from '../game/types';
import { getLegStartPerk, START_PERK_COSTS } from '../game/progression';
import {
  PortraitAvatar,
  RupeeCoinIcon,
  ShieldWardIcon,
  SteamingTeaCupIcon,
  TechCoinIcon,
} from './GameIcons';
import { SpeedLinesOverlay } from './SpeedLinesOverlay';

interface GameHudProps {
  phase: GamePhase;
  stats: RunStats;
  save: SaveData;
  onPause: () => void;
  onToggleMute: () => void;
  onTriggerAbility: () => void;
  onActivateStartPerk: (perk: StartPerkId) => void;
  onDismissHints: () => void;
}

const ROADBLOCK_LABELS: Record<RoadblockKind, string> = {
  train_crossing: 'TRAIN CROSSING AHEAD',
  road_accident: 'ROAD ACCIDENT AHEAD',
  elephant: 'ASSAM ELEPHANT AHEAD',
  rhino: 'KAZIRANGA RHINO AHEAD',
  cows: 'STUBBORN COWS AHEAD',
};

const POWERUP_META: Record<
  PowerUpKind,
  { name: string; accent: string; bgClass: string; borderClass: string }
> = {
  chai_board: {
    name: 'Chai-Board',
    accent: '#34d399',
    bgClass: 'bg-emerald-500 text-[#062114]',
    borderClass: 'border-emerald-200',
  },
  coin_magnet: {
    name: 'Magnet',
    accent: '#f5c851',
    bgClass: 'bg-amber-400 text-[#221506]',
    borderClass: 'border-amber-100',
  },
  kadak_boost: {
    name: 'Kadak Boost',
    accent: '#fb923c',
    bgClass: 'bg-orange-500 text-[#260f04]',
    borderClass: 'border-orange-200',
  },
};

const TIMER_RING_RADIUS = 22;
const TIMER_RING_CIRCUMFERENCE = 2 * Math.PI * TIMER_RING_RADIUS;

export const GameHud: React.FC<GameHudProps> = ({
  phase,
  stats,
  save,
  onPause,
  onToggleMute,
  onTriggerAbility,
  onActivateStartPerk,
  onDismissHints,
}) => {
  const [hintsVisible, setHintsVisible] = useState(!save.hasSeenControlsHint);

  useEffect(() => {
    if (save.hasSeenControlsHint) {
      setHintsVisible(false);
      return;
    }
    if (phase !== 'playing') return;

    setHintsVisible(true);
    let inputs = 0;

    const dismiss = () => {
      setHintsVisible(false);
      onDismissHints();
    };

    const onInput = (e: Event) => {
      if (e instanceof KeyboardEvent) {
        if (
          ![
            'ArrowLeft',
            'ArrowRight',
            'ArrowUp',
            'ArrowDown',
            'KeyA',
            'KeyD',
            'KeyW',
            'KeyS',
            'Space',
            'KeyE',
          ].includes(e.code)
        ) {
          return;
        }
      }
      inputs += 1;
      if (inputs >= 3) {
        dismiss();
      }
    };

    const timer = window.setTimeout(dismiss, 7500);
    window.addEventListener('keydown', onInput);
    window.addEventListener('pointerdown', onInput, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onInput);
      window.removeEventListener('pointerdown', onInput);
    };
  }, [phase, save.hasSeenControlsHint, onDismissHints]);

  const runnerProfile =
    CHARACTERS.find((c) => c.id === save.selectedCharacter) ?? CHARACTERS[0];

  const isReturnLeg = stats.leg === 'to_pc_solution';
  const chaiMoneyReady = stats.chaiMoneyReady;
  const isOverPar = stats.elapsedSec > stats.parTimeSec || stats.refillCount > 0;

  const leg1NextTarget =
    stats.leg1Rupees < stats.tierPrices.boss_only
      ? stats.tierPrices.boss_only
      : stats.leg1Rupees < stats.tierPrices.boss_and_me
        ? stats.tierPrices.boss_and_me
        : stats.tierPrices.vip_tray;

  const leg1StatusLabel =
    stats.leg1Rupees >= stats.tierPrices.vip_tray
      ? '₹50 Full Tray Ready!'
      : stats.leg1Rupees >= stats.tierPrices.boss_and_me
        ? `Duo Ready! Aim ₹${stats.tierPrices.vip_tray} Tray`
        : stats.leg1Rupees >= stats.tierPrices.boss_only
          ? `Boss Chai Ready! Aim ₹${stats.tierPrices.boss_and_me}/₹${stats.tierPrices.vip_tray}`
          : `Tapri: ₹${stats.tierPrices.boss_only} / ₹${stats.tierPrices.boss_and_me} / ₹${stats.tierPrices.vip_tray}`;

  const storedKind = stats.storedPowerUp;
  const activeKind = stats.activePowerUpKind;
  const abilityActive = stats.abilityActiveTimer > 0 && activeKind !== null;
  const showLanePowerUpButton = phase === 'playing' && (Boolean(storedKind) || abilityActive);

  // Only show shield icon on top-left HUD when a shield is genuinely active
  const hasActiveShield =
    stats.shields > 0 ||
    (activeKind === 'chai_board' && stats.abilityActiveTimer > 0) ||
    stats.spillShieldAvailable;

  // Compact Leg-Specific Quick-Time Start Perk (first 4 seconds of Leg 1 or Leg 2)
  // Completely hidden if unaffordable, expired, or already activated.
  const activeLegPerk: StartPerkId = getLegStartPerk(stats.leg);
  const legPerkCost = START_PERK_COSTS[activeLegPerk];
  const canAffordLegPerk = save.coins >= legPerkCost;
  const legPerkAlreadyActive =
    activeLegPerk === 'rupee_surge'
      ? stats.rupeeSurgeTimer > 0
      : stats.spillShieldAvailable;
  const showQuickTimePerkButton =
    phase === 'playing' &&
    stats.secondWindWindowTimer > 0 &&
    canAffordLegPerk &&
    !legPerkAlreadyActive;

  const startPerkRatio = Math.max(
    0,
    Math.min(1, stats.secondWindWindowTimer / Math.max(0.1, stats.secondWindWindowMax))
  );
  const timerRingOffset = TIMER_RING_CIRCUMFERENCE * (1 - startPerkRatio);
  const activeTurnAvail = stats.turnAvailability;
  const hasTurnPrompt = activeTurnAvail !== null || stats.turnPromptDir !== null;

  const renderPowerIcon = (kind: PowerUpKind | null) => {
    if (kind === 'chai_board') return <Shield className="w-4 h-4 shrink-0" />;
    if (kind === 'coin_magnet') return <Magnet className="w-4 h-4 shrink-0" />;
    if (kind === 'kadak_boost') return <Flame className="w-4 h-4 shrink-0" />;
    return <Zap className="w-4 h-4 shrink-0" />;
  };

  return (
    <>
      {phase === 'playing' && (
        <SpeedLinesOverlay
          intensity={stats.speedBlurIntensity}
          kind={stats.speedBlurKind}
        />
      )}
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
      {/* TOP GROUP: Compact 3-zone HUD + Mobile strip docked together at top */}
      <div className="w-full max-w-6xl mx-auto">
        <div className="flex items-start justify-between gap-2 w-full">
          {/* TOP-LEFT: Runner Portrait, Score + Multiplier & Single-Hit Shields */}
          <div className="flex items-center gap-2.5 rounded-xl bg-[#18100b]/86 border border-amber-300/25 px-2.5 py-2">
            <PortraitAvatar
              profile={runnerProfile}
              sizeClass="w-10 h-10 sm:w-11 sm:h-11"
              ringClass={
                stats.stumbleWarning
                  ? 'ring-2 ring-red-500'
                  : stats.customersPacified
                    ? 'ring-2 ring-emerald-400'
                    : 'ring-2 ring-amber-400/80'
              }
            />
            <div className="flex flex-col leading-tight min-w-[78px]">
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono-num text-base sm:text-xl font-bold text-amber-50">
                  {stats.score.toLocaleString()}
                </span>
                <span className="font-mono-num text-xs font-bold text-amber-300">
                  x{stats.speedMultiplier}
                </span>
              </div>
              <div className="flex items-center gap-1 mt-0.5">
                {hasActiveShield && (
                  <ShieldWardIcon active={true} className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="text-[11px] text-amber-200/85 truncate max-w-[145px]">
                  {stats.difficultyLabel}
                  {stats.weatherId !== 'clear'
                    ? ` · ${stats.weatherLabel}`
                    : ` · ${stats.sceneryName.split(' ')[0]}`}
                </span>
              </div>
            </div>
          </div>

          {/* TOP-CENTER: Mission Leg Progress Strip + Par Timer + 3-Hit Tea Integrity Pips */}
          <div className="hidden md:flex flex-col items-center gap-1 rounded-xl bg-[#18100b]/86 border border-amber-300/25 px-3.5 py-2 min-w-[295px]">
            <div className="w-full flex items-center justify-between text-xs font-semibold">
              <span className={isReturnLeg ? 'text-cyan-300' : 'text-amber-300'}>
                {isReturnLeg
                  ? 'Sharma Tapri → PC Solution'
                  : stats.inCoinDashLoop
                    ? 'Rupee Dash → Sharma Tapri'
                    : 'PC Solution → Sharma Tapri'}
              </span>
              <span
                className={`font-mono-num ${
                  isOverPar ? 'text-rose-400' : 'text-emerald-300'
                }`}
              >
                {stats.elapsedSec.toFixed(1)}s / {stats.parTimeSec}s
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  isReturnLeg ? 'bg-cyan-400' : 'bg-amber-400'
                }`}
                style={{ width: `${Math.round(stats.legProgress * 100)}%` }}
              />
            </div>

            {isReturnLeg ? (
              <div className="w-full flex items-center justify-between text-[11px] pt-0.5">
                <span
                  className={
                    stats.customersPacified
                      ? 'text-emerald-300 font-semibold'
                      : 'text-cyan-200/90 font-medium'
                  }
                >
                  {stats.customersPacified
                    ? 'VIP Tray · Collect PC Tech Coins!'
                    : 'Hot Chai Balance · Grab Tech Coins!'}
                </span>
                <div className="flex items-center gap-1">
                  {Array.from({ length: stats.maxTeaHits }).map((_, i) => (
                    <SteamingTeaCupIcon
                      key={i}
                      className="w-4 h-4"
                      dimmed={i >= stats.teaHitsRemaining}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="w-full flex items-center justify-between text-[11px] text-amber-100/75 pt-0.5 gap-2">
                <span>
                  {stats.teaTasteLabel} ({stats.teaTasteStars}★)
                </span>
                <span className={chaiMoneyReady ? 'text-emerald-300 font-bold' : ''}>
                  {stats.stumbleWarning
                    ? 'CUSTOMERS RIGHT BEHIND YOU!'
                    : leg1StatusLabel}
                </span>
              </div>
            )}
          </div>

          {/* TOP-RIGHT: Dual-Currency Counter (Leg 1 Rupees vs Leg 2 PC Tech Coins) + Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 transition-colors ${
                isReturnLeg
                  ? 'bg-[#091a24]/90 border-cyan-400/65'
                  : chaiMoneyReady
                    ? 'bg-emerald-950/92 border-emerald-400/80'
                    : 'bg-[#18100b]/86 border-amber-300/25'
              }`}
            >
              {isReturnLeg ? (
                <div className="flex items-center gap-1.5">
                  <TechCoinIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="font-mono-num text-sm sm:text-base font-bold text-cyan-200 whitespace-nowrap">
                    {stats.leg2TechCoins}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <RupeeCoinIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span
                    className={`font-mono-num text-sm sm:text-base font-bold whitespace-nowrap ${
                      stats.leg1Rupees >= stats.tierPrices.vip_tray
                        ? 'text-yellow-300'
                        : chaiMoneyReady
                          ? 'text-emerald-300'
                          : 'text-amber-200'
                    }`}
                  >
                    ₹{stats.leg1Rupees}
                    <span className="text-[11px] opacity-75">/{leg1NextTarget}</span>
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={save.muted ? 'Unmute audio' : 'Mute audio'}
              className="pointer-events-auto flex items-center justify-center w-10 h-10 rounded-xl bg-[#18100b]/86 border border-amber-300/25 text-amber-100 hover:bg-[#2a1c13] cursor-pointer"
            >
              {save.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {phase === 'playing' && (
              <button
                type="button"
                onClick={onPause}
                aria-label="Pause run"
                className="pointer-events-auto flex items-center justify-center w-10 h-10 rounded-xl bg-[#18100b]/86 border border-amber-300/25 text-amber-100 hover:bg-[#2a1c13] cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* MOBILE COMPACT MISSION STRIP */}
        <div className="md:hidden w-full max-w-sm mx-auto mt-1.5 rounded-lg bg-[#18100b]/86 border border-amber-300/25 px-3 py-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
            <span className={isReturnLeg ? 'text-cyan-300' : 'text-amber-300'}>
              {isReturnLeg ? '→ PC Solution · Tech Coins' : '→ Sharma Chai Tapri · ₹'}
            </span>
            {isReturnLeg ? (
              <div className="flex items-center gap-1">
                {Array.from({ length: stats.maxTeaHits }).map((_, i) => (
                  <SteamingTeaCupIcon
                    key={i}
                    className="w-3.5 h-3.5"
                    dimmed={i >= stats.teaHitsRemaining}
                  />
                ))}
              </div>
            ) : (
              <span
                className={
                  isOverPar ? 'font-mono-num text-rose-400' : 'font-mono-num text-emerald-300'
                }
              >
                {stats.elapsedSec.toFixed(0)}s / {stats.parTimeSec}s
              </span>
            )}
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className={isReturnLeg ? 'h-full bg-cyan-400' : 'h-full bg-amber-400'}
              style={{ width: `${Math.round(stats.legProgress * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* 90-DEGREE ASSAM ROADBLOCK TURN PROMPT (Left Only / Right Only / Both T-Junction) */}
      {phase === 'playing' && hasTurnPrompt && (
        <div className="fixed top-[24%] left-1/2 -translate-x-1/2 pointer-events-none z-30 px-3 max-w-[94vw]">
          <div
            className={`flex items-center gap-2.5 rounded-2xl border-2 px-4 py-2.5 shadow-2xl ${
              stats.turnPromptUrgent
                ? 'bg-rose-950/95 border-yellow-300 animate-pulse'
                : 'bg-[#19100b]/94 border-amber-400'
            }`}
          >
            {(activeTurnAvail === 'left' ||
              activeTurnAvail === 'both' ||
              stats.turnPromptDir === -1) && (
              <ArrowLeft className="w-6 h-6 text-yellow-300 shrink-0" />
            )}
            <div className="text-center leading-tight">
              <div className="font-display font-extrabold text-base sm:text-xl text-yellow-300 tracking-wide whitespace-nowrap">
                {activeTurnAvail === 'both'
                  ? 'TURN LEFT OR RIGHT!'
                  : activeTurnAvail === 'left' || stats.turnPromptDir === -1
                    ? 'TURN LEFT NOW!'
                    : 'TURN RIGHT NOW!'}
              </div>
              <div className="text-[10px] sm:text-xs font-bold text-amber-100/90 whitespace-nowrap">
                {stats.turnRoadblockKind
                  ? ROADBLOCK_LABELS[stats.turnRoadblockKind]
                  : 'ASSAM ROADBLOCK AHEAD'}{' '}
                ·{' '}
                {activeTurnAvail === 'both'
                  ? 'Swipe Either Side'
                  : activeTurnAvail === 'left' || stats.turnPromptDir === -1
                    ? 'Swipe Left'
                    : 'Swipe Right'}
              </div>
            </div>
            {(activeTurnAvail === 'right' ||
              activeTurnAvail === 'both' ||
              stats.turnPromptDir === 1) && (
              <ArrowRight className="w-6 h-6 text-yellow-300 shrink-0" />
            )}
          </div>
        </div>
      )}

      {/* SPECIAL INDIAN STREET ZONE CHIP (Pothole Lane-Closure / Tight Gali) */}
      {phase === 'playing' &&
        !hasTurnPrompt &&
        (stats.activeZoneKind === 'pothole_lane' || stats.activeZoneKind === 'tight_gali') && (
          <div className="fixed top-[17%] sm:top-[16%] left-1/2 -translate-x-1/2 pointer-events-none z-20 px-3">
            <div
              className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1 shadow-xl ${
                stats.activeZoneKind === 'pothole_lane'
                  ? 'bg-orange-950/92 border-orange-400 text-orange-200'
                  : 'bg-amber-950/92 border-amber-400 text-amber-200'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="font-display font-extrabold text-xs tracking-wide whitespace-nowrap">
                {stats.activeZoneKind === 'pothole_lane'
                  ? 'POTHOLE LANE CLOSED · MERGE!'
                  : 'TIGHT GALI · STAY CLEAR!'}
              </span>
            </div>
          </div>
        )}

      {/* RANDOM INDIAN WEATHER FORECAST TOAST */}
      {stats.weatherToastText && phase === 'playing' && !hasTurnPrompt && (
        <div
          key={stats.weatherToastText}
          className="fixed top-[14%] sm:top-[15%] left-1/2 -translate-x-1/2 pointer-events-none z-20 px-3 max-w-[92vw]"
        >
          <div
            className="rounded-xl bg-[#140d09]/92 border-2 px-3.5 py-1.5 shadow-xl text-center"
            style={{ borderColor: stats.weatherAccentHex }}
          >
            <span
              className="font-display font-extrabold text-xs sm:text-sm tracking-wide whitespace-nowrap"
              style={{ color: stats.weatherAccentHex }}
            >
              {stats.weatherToastText}
            </span>
          </div>
        </div>
      )}

      {/* TRANSIENT BANNER & HINGLISH COMIC SPEECH BUBBLE */}
      {stats.bannerText && !hasTurnPrompt && (
        <div className="fixed top-[22%] left-1/2 -translate-x-1/2 text-center pointer-events-none px-4 max-w-lg">
          <div className="font-display font-extrabold text-xl sm:text-3xl text-amber-300 hud-stroke leading-tight">
            {stats.bannerText}
          </div>
          {stats.bannerSubtext && (
            <div className="text-xs sm:text-sm font-semibold text-white hud-stroke-sm mt-0.5">
              {stats.bannerSubtext}
            </div>
          )}
        </div>
      )}

      {stats.calloutText && !stats.bannerText && !hasTurnPrompt && (
        <div
          key={stats.calloutText}
          className="comic-callout fixed top-[23%] left-1/2 pointer-events-none px-3 max-w-[92vw]"
        >
          <div
            className="rounded-xl bg-[#18100b]/92 border-2 px-3.5 py-1.5 shadow-xl text-center"
            style={{ borderColor: stats.calloutAccent ?? '#fde047' }}
          >
            <span
              className="font-display font-extrabold text-base sm:text-xl leading-snug"
              style={{ color: stats.calloutAccent ?? '#fde047' }}
            >
              {stats.calloutText}
            </span>
          </div>
        </div>
      )}

      {/* COMPACT CIRCULAR LEG-SPECIFIC QUICK-TIME PERK (Right edge above thumb zone, first 4s only when affordable) */}
      {showQuickTimePerkButton && (
        <div className="fixed right-3 sm:right-5 top-[58%] -translate-y-1/2 z-30 pointer-events-auto flex flex-col items-center gap-1">
          <button
            type="button"
            data-perk={activeLegPerk}
            data-quick-perk="true"
            aria-label={
              activeLegPerk === 'rupee_surge'
                ? `Activate 2x Rupee Surge for ${legPerkCost} Tech Coins`
                : `Activate Spill-Proof Shield for ${legPerkCost} Tech Coins`
            }
            onClick={() => onActivateStartPerk(activeLegPerk)}
            className={`relative w-[68px] h-[68px] rounded-full flex items-center justify-center shadow-2xl transition-transform active:scale-92 cursor-pointer border-2 ${
              activeLegPerk === 'rupee_surge'
                ? 'bg-[#2a1804]/95 border-amber-300/90 hover:bg-[#3a2206]'
                : 'bg-[#082233]/95 border-cyan-300/90 hover:bg-[#0d3047]'
            }`}
          >
            <svg
              className="absolute inset-0 w-full h-full -rotate-90"
              viewBox="0 0 52 52"
              aria-hidden="true"
            >
              <circle
                cx="26"
                cy="26"
                r={TIMER_RING_RADIUS}
                fill="none"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="3.5"
              />
              <circle
                cx="26"
                cy="26"
                r={TIMER_RING_RADIUS}
                fill="none"
                stroke={activeLegPerk === 'rupee_surge' ? '#fde047' : '#38bdf8'}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={TIMER_RING_CIRCUMFERENCE}
                strokeDashoffset={timerRingOffset}
              />
            </svg>
            {activeLegPerk === 'rupee_surge' ? (
              <div className="relative flex flex-col items-center leading-none">
                <span className="font-display font-black text-base text-yellow-300">2x ₹</span>
                <span className="text-[9px] font-bold uppercase tracking-wide text-amber-200/90 mt-0.5">
                  15s
                </span>
              </div>
            ) : (
              <div className="relative flex flex-col items-center leading-none">
                <Shield className="w-5 h-5 text-cyan-300" />
                <span className="text-[9px] font-bold uppercase tracking-wide text-cyan-100 mt-0.5">
                  Chai
                </span>
              </div>
            )}
          </button>
          <div className="flex items-center gap-1 rounded-full bg-[#140d09]/92 border border-amber-300/35 px-2 py-0.5 shadow-lg">
            <TechCoinIcon className="w-3 h-3 shrink-0" />
            <span className="font-mono-num text-[10px] font-extrabold text-amber-100">
              {legPerkCost}
            </span>
          </div>
        </div>
      )}

      {/* FIRST-RUN ANIMATED VISUAL CONTROL HINTS (non-intrusive, remembered in localStorage) */}
      {hintsVisible && phase === 'playing' && (
        <div className="hint-float fixed bottom-20 left-1/2 -translate-x-1/2 pointer-events-none z-20 max-w-[94vw]">
          <div className="flex items-center gap-2 sm:gap-3 rounded-xl bg-[#140d09]/88 border border-amber-400/40 px-3 py-2 text-[11px] sm:text-xs font-bold text-amber-100 shadow-xl">
            <span className="flex items-center gap-1 whitespace-nowrap">
              <ArrowLeftRight className="w-3.5 h-3.5 text-amber-300" />
              Dodge / Turn
            </span>
            <span className="text-amber-300/35">·</span>
            <span className="flex items-center gap-1 whitespace-nowrap">
              <ArrowUp className="w-3.5 h-3.5 text-emerald-300" />
              Jump
            </span>
            <span className="text-amber-300/35">·</span>
            <span className="flex items-center gap-1 whitespace-nowrap">
              <ArrowDown className="w-3.5 h-3.5 text-sky-300" />
              Roll
            </span>
          </div>
        </div>
      )}

      {/* BRIEF POWER-UP PICKUP LABEL TOAST */}
      {stats.lastPowerUpLabel && phase === 'playing' && (
        <div
          key={stats.lastPowerUpLabel}
          className="power-toast-pop fixed bottom-20 left-1/2 pointer-events-none z-20 max-w-[90vw]"
        >
          <div
            className="rounded-xl bg-[#140d09]/92 border-2 px-3.5 py-1.5 text-xs sm:text-sm font-display font-extrabold shadow-xl whitespace-nowrap"
            style={{
              borderColor: stats.lastPowerUpAccent ?? '#34d399',
              color: stats.lastPowerUpAccent ?? '#34d399',
            }}
          >
            {stats.lastPowerUpLabel}
          </div>
        </div>
      )}

      {/* BOTTOM ROW: Chaser Proximity Indicator + Active Turbo / Spill-Proof Shield + Stored Lane Power-Up Button */}
      <div className="flex items-end justify-between gap-2 w-full max-w-6xl mx-auto pb-1">
        <div className="flex flex-col gap-1 min-w-0">
          {phase === 'playing' && stats.rupeeSurgeTimer > 0 && (
            <div className="flex items-center gap-1.5 rounded-lg bg-amber-950/95 border border-yellow-400 px-2.5 py-1 text-[11px] font-extrabold text-yellow-200 w-fit">
              <RupeeCoinIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono-num whitespace-nowrap">
                2X RUPEE SURGE · {stats.rupeeSurgeTimer.toFixed(1)}s
              </span>
            </div>
          )}

          {phase === 'playing' && (stats.spillShieldAvailable || stats.secondWindAvailable) && (
            <div className="flex items-center gap-1.5 rounded-lg bg-[#0b2333]/92 border border-cyan-400/70 px-2.5 py-1 text-[11px] font-bold text-cyan-200 w-fit">
              <Coffee className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="whitespace-nowrap">Spill-Proof Shield Armed</span>
            </div>
          )}

          {phase === 'playing' && !stats.customersPacified && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 shadow-lg transition-colors ${
                stats.stumbleWarning || stats.customerProximity > 0.62
                  ? 'bg-rose-950/94 border-rose-400/85 animate-pulse'
                  : stats.customerProximity > 0.34
                    ? 'bg-[#28150c]/90 border-amber-400/70'
                    : 'bg-[#18100b]/84 border-amber-300/30'
              }`}
            >
              <div
                className="flex items-center gap-1 text-sm sm:text-base leading-none"
                aria-hidden="true"
              >
                <span>💻</span>
                <span>🖨️</span>
                <span>💢</span>
              </div>
              <div className="flex flex-col leading-tight min-w-[78px]">
                <span
                  className={`text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wide whitespace-nowrap ${
                    stats.stumbleWarning || stats.customerProximity > 0.62
                      ? 'text-rose-200'
                      : 'text-amber-200'
                  }`}
                >
                  {stats.stumbleWarning || stats.customerProximity > 0.62
                    ? 'RIGHT BEHIND YOU!'
                    : 'Chasers Behind'}
                </span>
                <div className="mt-0.5 w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      stats.stumbleWarning || stats.customerProximity > 0.62
                        ? 'bg-rose-500'
                        : stats.customerProximity > 0.34
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                    }`}
                    style={{
                      width: `${Math.round(Math.min(1, Math.max(0.14, stats.customerProximity)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {stats.teaRushTimer > 0 && phase === 'playing' && (
            <div className="rounded-lg bg-[#241509]/90 border border-orange-400/60 px-3 py-1 text-xs font-bold text-orange-300">
              {stats.teaTasteLabel} Rush · {stats.teaRushTimer.toFixed(1)}s
            </div>
          )}
        </div>

        {showLanePowerUpButton && (
          <button
            type="button"
            onClick={onTriggerAbility}
            disabled={!storedKind}
            className={`pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-xl font-bold text-sm border-2 transition-all shadow-xl shrink-0 ${
              storedKind
                ? `${POWERUP_META[storedKind].bgClass} ${POWERUP_META[storedKind].borderClass} active:scale-95 cursor-pointer`
                : 'bg-emerald-500 text-[#072115] border-emerald-200 cursor-default'
            }`}
          >
            {renderPowerIcon(storedKind ?? activeKind)}
            <div className="text-left leading-tight">
              <div className="whitespace-nowrap">
                {storedKind
                  ? POWERUP_META[storedKind].name
                  : activeKind
                    ? POWERUP_META[activeKind].name
                    : 'Power-Up'}
              </div>
              <div className="font-mono-num text-[10px] opacity-90">
                {storedKind
                  ? 'Tap / [E] · Stored'
                  : `${stats.abilityActiveTimer.toFixed(1)}s`}
              </div>
            </div>
          </button>
        )}
      </div>
    </div>
    </>
  );
};
