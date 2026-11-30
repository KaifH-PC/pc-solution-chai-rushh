import React from 'react';
import { CheckCircle2, Coins, Compass, CupSoda, Lock, Trophy, X } from 'lucide-react';
import { AchievementCategory, SaveData } from '../game/types';
import { ACHIEVEMENTS, getAchievementProgress } from '../game/achievements';

interface AchievementsModalProps {
  open: boolean;
  save: SaveData;
  onClose: () => void;
}

const CATEGORY_SECTIONS: ReadonlyArray<{
  key: AchievementCategory;
  title: string;
  subtitle: string;
}> = [
  { key: 'endings', title: 'PC Solution Endings', subtitle: '4 unique delivery & street outcomes' },
  { key: 'rupees', title: '₹ Rupee Milestones', subtitle: 'Leg 1 Sharma Chai Tapri earnings' },
  { key: 'tech_coins', title: 'PC Tech Coin Milestones', subtitle: 'Leg 2 return sprint & Boss bonuses' },
  { key: 'distance', title: 'Distance Milestones', subtitle: 'Total bazaar kilometers sprinted' },
];

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  open,
  save,
  onClose,
}) => {
  if (!open) return null;

  const unlockedCount = ACHIEVEMENTS.filter(
    (def) => getAchievementProgress(def, save).unlocked
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Achievements"
      data-modal="achievements"
    >
      <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl bg-[#160f0a] border border-amber-400/45 shadow-2xl overflow-hidden text-amber-50">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 sm:px-5 sm:py-3.5 bg-[#22160e] border-b border-amber-400/25 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-amber-400/20 border border-amber-300/45 text-amber-300">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-extrabold text-base sm:text-lg text-amber-300 leading-tight">
                Achievements
              </h2>
              <p className="text-[11px] text-amber-100/75 font-semibold">
                {unlockedCount} / {ACHIEVEMENTS.length} Unlocked
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close achievements"
            className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-amber-100/80 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Career Stats Strip */}
        <div className="grid grid-cols-3 gap-2 px-4 py-2.5 sm:px-5 bg-[#1c120c] border-b border-amber-400/20 shrink-0">
          <div className="rounded-lg bg-white/5 border border-amber-400/20 px-2.5 py-1.5 text-center">
            <div className="text-[10px] text-amber-200/70 font-semibold flex items-center justify-center gap-1">
              <Coins className="w-3 h-3 text-amber-300" />
              <span>Total ₹</span>
            </div>
            <div className="font-mono-num text-xs sm:text-sm font-bold text-amber-300">
              ₹{save.totalRupeesCollected.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg bg-white/5 border border-cyan-400/20 px-2.5 py-1.5 text-center">
            <div className="text-[10px] text-cyan-200/70 font-semibold flex items-center justify-center gap-1">
              <CupSoda className="w-3 h-3 text-cyan-300" />
              <span>Total Tech</span>
            </div>
            <div className="font-mono-num text-xs sm:text-sm font-bold text-cyan-200">
              {save.totalTechCoinsCollected.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg bg-white/5 border border-purple-400/20 px-2.5 py-1.5 text-center">
            <div className="text-[10px] text-purple-200/70 font-semibold flex items-center justify-center gap-1">
              <Compass className="w-3 h-3 text-purple-300" />
              <span>Distance</span>
            </div>
            <div className="font-mono-num text-xs sm:text-sm font-bold text-purple-200">
              {save.totalDistance.toLocaleString()}m
            </div>
          </div>
        </div>

        {/* Scrollable Achievement List */}
        <div className="overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4 space-y-4">
          {CATEGORY_SECTIONS.map((sec) => {
            const items = ACHIEVEMENTS.filter((a) => a.category === sec.key);
            return (
              <div key={sec.key} className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <h3 className="font-display font-bold text-xs sm:text-sm text-amber-200 uppercase tracking-wider">
                    {sec.title}
                  </h3>
                  <span className="text-[10px] text-amber-100/60">{sec.subtitle}</span>
                </div>

                <div className="space-y-2">
                  {items.map((def) => {
                    const prog = getAchievementProgress(def, save);
                    const pct = Math.min(100, Math.round((prog.current / def.target) * 100));
                    return (
                      <div
                        key={def.id}
                        data-achievement-id={def.id}
                        data-unlocked={prog.unlocked ? 'true' : 'false'}
                        className={`rounded-xl border p-3 transition-colors ${
                          prog.unlocked
                            ? 'bg-[#261a11] border-amber-300/45'
                            : 'bg-[#1c130d]/90 border-white/10'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div
                              className="flex items-center justify-center w-8 h-8 rounded-lg shrink-0 border"
                              style={{
                                backgroundColor: prog.unlocked
                                  ? `${def.accentHex}26`
                                  : 'rgba(255,255,255,0.04)',
                                borderColor: prog.unlocked
                                  ? `${def.accentHex}88`
                                  : 'rgba(255,255,255,0.12)',
                                color: prog.unlocked ? def.accentHex : 'rgba(255,255,255,0.4)',
                              }}
                            >
                              {prog.unlocked ? (
                                <CheckCircle2 className="w-4 h-4" />
                              ) : (
                                <Lock className="w-3.5 h-3.5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-xs sm:text-sm text-amber-50 leading-snug">
                                {def.title}
                              </div>
                              <p className="text-[11px] text-amber-100/70 leading-snug mt-0.5">
                                {def.description}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            {prog.unlocked ? (
                              <span
                                className="inline-block text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md"
                                style={{
                                  backgroundColor: `${def.accentHex}2a`,
                                  color: def.accentHex,
                                }}
                              >
                                Unlocked
                              </span>
                            ) : (
                              <span className="font-mono-num text-[11px] font-semibold text-amber-100/70">
                                {def.category === 'endings'
                                  ? '0/1'
                                  : def.unitLabel === '₹'
                                    ? `₹${prog.current.toLocaleString()}/₹${prog.target.toLocaleString()}`
                                    : `${prog.current.toLocaleString()}/${prog.target.toLocaleString()}${def.unitLabel === 'm' ? 'm' : ''}`}
                              </span>
                            )}
                          </div>
                        </div>

                        {def.category !== 'endings' && (
                          <div className="mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: prog.unlocked ? def.accentHex : '#fbbf24',
                              }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
