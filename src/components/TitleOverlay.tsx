import React from 'react';
import { Film, Play, Settings, Shirt, Trophy, Volume2, VolumeX, Wrench } from 'lucide-react';
import {
  CHARACTERS,
  DIFFICULTY_LIST,
  DifficultyId,
  SaveData,
  ShopTab,
  SKINS,
} from '../game/types';
import { getShopRecommendations } from '../game/progression';
import { ACHIEVEMENTS } from '../game/achievements';
import { PortraitAvatar, TechCoinIcon } from './GameIcons';

interface TitleOverlayProps {
  save: SaveData;
  onStart: () => void;
  onReplayIntro: () => void;
  onOpenShop: (tab: ShopTab) => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
  onSelectDifficulty: (diff: DifficultyId) => void;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  save,
  onStart,
  onReplayIntro,
  onOpenShop,
  onOpenAchievements,
  onOpenSettings,
  onSelectDifficulty,
  onToggleMute,
}) => {
  const recs = getShopRecommendations(save);
  const activeRunner =
    CHARACTERS.find((c) => c.id === save.selectedCharacter) ?? CHARACTERS[0];
  const equippedSkin = SKINS.find((s) => s.id === save.equippedSkin) ?? SKINS[0];
  const unlockedCount = save.unlockedAchievements?.length ?? 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Bar + Compact Non-Overlapping Title Crest */}
      <div className="flex flex-col items-center gap-1">
        <div className="w-full max-w-5xl flex items-center justify-between">
          <div
            className="pointer-events-auto flex items-center gap-2 rounded-lg bg-[#160f0a]/92 border border-cyan-400/40 px-3 py-1.5 shadow-lg"
            title="PC Tech Coins (earned on Leg 2 return sprints for Shop & Gear)"
          >
            <TechCoinIcon className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="font-mono-num text-sm font-bold text-cyan-200">
              {save.coins.toLocaleString()}
            </span>
            <span className="text-[10px] sm:text-xs font-semibold text-cyan-300/80">
              Tech
            </span>
            {save.bestScore > 0 && (
              <span className="hidden sm:inline text-xs text-amber-100/75 ml-0.5">
                · Best {save.bestScore.toLocaleString()}
              </span>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenAchievements}
              data-open-achievements="true"
              aria-label={`Achievements: ${unlockedCount} of ${ACHIEVEMENTS.length} unlocked`}
              title="Achievements"
              className="flex items-center justify-center gap-1.5 h-9 sm:h-10 px-2.5 rounded-lg bg-[#160f0a]/92 border border-amber-400/40 text-amber-200 hover:bg-[#2a1c13] transition-colors cursor-pointer shadow-lg"
            >
              <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
              <span className="font-mono-num text-[11px] sm:text-xs font-bold text-amber-100">
                {unlockedCount}/{ACHIEVEMENTS.length}
              </span>
            </button>
            <button
              type="button"
              onClick={onReplayIntro}
              aria-label="Watch intro cutscene"
              title="Watch Intro"
              className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#160f0a]/92 border border-amber-400/35 text-amber-200 hover:bg-[#2a1c13] transition-colors cursor-pointer shadow-lg"
            >
              <Film className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={save.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#160f0a]/92 border border-amber-400/35 text-amber-100 hover:bg-[#2a1c13] transition-colors cursor-pointer shadow-lg"
            >
              {save.muted ? (
                <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" />
              ) : (
                <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Compact Hero Title Crest tucked cleanly above the 3D PC Solution storefront */}
        <div className="text-center max-w-xl px-2 -mt-0.5">
          <h1
            className="font-display font-extrabold text-2xl sm:text-4xl text-amber-300 leading-tight hud-stroke tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            PC Solution - The Chai Rush!
          </h1>
          <p className="text-[11px] sm:text-xs font-semibold tracking-wider text-emerald-300 hud-stroke-sm">
            Computer Sales, Service &amp; Emergency Masala Chai
          </p>
        </div>
      </div>

      {/* Bottom U-Shaped Dock cleanly below the 3D Runner & Boss */}
      <div className="w-full max-w-lg mx-auto flex flex-col items-center gap-1.5 pb-0.5 sm:pb-1">
        <div className="pointer-events-auto w-full flex flex-col items-center gap-2">
          {/* Compact 3-Mode Difficulty & Live Scenery Switcher */}
          <div
            className="grid grid-cols-3 gap-1.5 w-full max-w-md rounded-xl bg-[#140d09]/92 border border-amber-400/25 p-1.5 shadow-xl"
            role="radiogroup"
            aria-label="Difficulty and scenery"
          >
            {DIFFICULTY_LIST.map((diff) => {
              const active = (save.difficulty ?? 'easy') === diff.id;
              const activeClasses =
                diff.id === 'easy'
                  ? 'bg-sky-400/95 text-[#082032] border-sky-200/80'
                  : diff.id === 'medium'
                    ? 'bg-amber-400/95 text-[#221305] border-amber-200/80'
                    : 'bg-orange-500/95 text-[#240b03] border-orange-200/80';
              return (
                <button
                  key={diff.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectDifficulty(diff.id)}
                  className={`flex flex-col items-center justify-center px-1.5 py-1 rounded-lg border transition-all cursor-pointer leading-tight ${
                    active
                      ? `${activeClasses} font-extrabold shadow-sm`
                      : 'bg-white/5 text-amber-100/80 hover:bg-white/10 border-white/10 font-semibold'
                  }`}
                >
                  <span className="text-[11px] sm:text-xs">{diff.label}</span>
                  <span
                    className={`text-[9px] truncate max-w-full ${
                      active ? 'opacity-90 font-bold' : 'text-amber-200/65'
                    }`}
                  >
                    {diff.sceneryName}
                  </span>
                </button>
              );
            })}
          </div>

          {/* U-SHAPED ACTION DOCK: Left Wing (Gear Upgrades) + Center (Run For Chai!) + Right Wing (Runners) + Bottom Bridge (Skins) */}
          <div className="w-full rounded-2xl bg-[#140d09]/92 border border-amber-400/35 p-2 sm:p-2.5 shadow-2xl">
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)_minmax(0,1fr)] grid-rows-[auto_auto] gap-1.5 sm:gap-2 items-stretch">
              {/* LEFT FLANK OF U: Gear Upgrades */}
              <button
                type="button"
                onClick={() => onOpenShop('gear')}
                data-shop-tab="gear"
                className="relative row-span-2 flex flex-col items-center justify-center gap-1 px-2 py-2.5 rounded-xl rounded-bl-2xl bg-[#23160f] hover:bg-[#332116] active:scale-[0.98] text-amber-100 border border-amber-400/40 transition-all cursor-pointer"
              >
                {recs.canUpgradeGear && (
                  <span
                    data-rec-badge="gear"
                    className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-amber-400 text-[#1b1109] font-extrabold text-[9px] sm:text-[10px] tracking-tight whitespace-nowrap shadow-md border border-amber-100 animate-pulse"
                  >
                    Upgrade Gear!
                  </span>
                )}
                <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300">
                  <Wrench className="w-4 h-4" />
                </div>
                <span className="font-bold text-[11px] sm:text-xs text-center leading-tight">
                  Gear Upgrades
                </span>
              </button>

              {/* DOMINANT CENTER PLAY BUTTON (Nested inside the U) */}
              <button
                type="button"
                data-start="true"
                onClick={onStart}
                className="flex items-center justify-center gap-2 px-3 sm:px-5 py-3 sm:py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-[#082013] font-display font-extrabold text-sm sm:text-lg shadow-lg border-2 border-emerald-200/85 transition-all cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current shrink-0" />
                <span>Run For Chai!</span>
              </button>

              {/* RIGHT FLANK OF U: Runners */}
              <button
                type="button"
                onClick={() => onOpenShop('runners')}
                data-shop-tab="runners"
                className="relative row-span-2 flex flex-col items-center justify-center gap-1 px-2 py-2.5 rounded-xl rounded-br-2xl bg-[#23160f] hover:bg-[#332116] active:scale-[0.98] text-amber-100 border border-amber-400/40 transition-all cursor-pointer"
              >
                <PortraitAvatar
                  profile={activeRunner}
                  sizeClass="w-8 h-8 shrink-0"
                  ringClass="ring-2 ring-amber-400/80"
                />
                <span className="font-bold text-[11px] sm:text-xs text-center leading-tight">
                  Runners
                </span>
                <span className="text-[9px] text-amber-200/70 truncate max-w-full">
                  {activeRunner.name.split(' ')[0]}
                </span>
              </button>

              {/* BOTTOM BRIDGE OF U: Skins */}
              <button
                type="button"
                onClick={() => onOpenShop('skins')}
                data-shop-tab="skins"
                className="relative flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#23160f] hover:bg-[#332116] active:scale-[0.98] text-amber-100 border border-amber-400/40 transition-all cursor-pointer"
              >
                <Shirt className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                <span className="font-bold text-[11px] sm:text-xs whitespace-nowrap">Skins</span>
                {recs.canBuySkin ? (
                  <span
                    data-rec-badge="skins"
                    className="px-1.5 py-0.5 rounded-md bg-cyan-400 text-[#06202b] font-extrabold text-[9px] sm:text-[10px] tracking-tight whitespace-nowrap shadow-sm border border-cyan-100 animate-pulse"
                  >
                    New Skin!
                  </span>
                ) : (
                  <div className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
                    {equippedSkin.swatchCss.slice(0, 2).map((hex, i) => (
                      <span
                        key={i}
                        className="w-2.5 h-2.5 rounded-full border border-white/40"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Compact footer row neatly below the U-shaped dock: small Settings icon + subtle control hint */}
        <div className="pointer-events-auto flex items-center justify-center gap-2 max-w-full px-2 mt-0.5">
          <button
            type="button"
            onClick={onOpenSettings}
            data-open-settings="true"
            aria-label="Settings"
            title="Settings"
            className="flex items-center justify-center w-7 h-7 rounded-lg bg-[#160f0a]/90 hover:bg-[#2a1c13] border border-amber-400/35 text-amber-200/90 hover:text-amber-100 transition-colors cursor-pointer shadow-md shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <p className="text-[10px] sm:text-[11px] text-amber-100/80 hud-stroke-sm text-center whitespace-nowrap overflow-hidden text-ellipsis">
            Swipe / Arrows · Up Jump · Down Roll · Turn at Roadblocks
          </p>
        </div>
      </div>
    </div>
  );
};
