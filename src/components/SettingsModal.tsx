import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  RotateCcw,
  Settings,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SaveData } from '../game/types';
import { ACHIEVEMENTS } from '../game/achievements';

interface SettingsModalProps {
  open: boolean;
  save: SaveData;
  onClose: () => void;
  onToggleMute: () => void;
  onToggleHaptics: () => void;
  onReplayTutorial: () => void;
  onConfirmResetProgress: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  save,
  onClose,
  onToggleMute,
  onToggleHaptics,
  onReplayTutorial,
  onConfirmResetProgress,
}) => {
  const [confirmingReset, setConfirmingReset] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmingReset(false);
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      data-modal="settings"
    >
      <div className="w-full max-w-md max-h-[88vh] flex flex-col rounded-2xl bg-[#160f0a] border border-amber-400/45 shadow-2xl overflow-hidden text-amber-50">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 sm:px-5 sm:py-3.5 bg-[#22160e] border-b border-amber-400/25 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-300">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-extrabold text-base sm:text-lg text-amber-300 leading-tight">
                Settings
              </h2>
              <p className="text-[11px] text-amber-100/70 leading-tight">
                Audio, controls guide &amp; saved progress
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-amber-100/80 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4 space-y-3">
          {/* Audio Toggle */}
          <button
            type="button"
            onClick={onToggleMute}
            className="w-full flex items-center justify-between rounded-xl bg-[#21150e] hover:bg-[#2b1c13] border border-amber-400/25 px-3.5 py-3 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              {save.muted ? (
                <VolumeX className="w-4 h-4 text-rose-300" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-300" />
              )}
              <div className="text-left">
                <div className="font-bold text-xs sm:text-sm text-amber-50">
                  Sound &amp; Street Ambience
                </div>
                <div className="text-[11px] text-amber-100/65">
                  SFX, weather rain/wind &amp; bazaar traffic audio
                </div>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                save.muted
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
              }`}
            >
              {save.muted ? 'OFF' : 'ON'}
            </span>
          </button>

          {/* Haptics & Shake Toggle */}
          <button
            type="button"
            onClick={onToggleHaptics}
            className="w-full flex items-center justify-between rounded-xl bg-[#21150e] hover:bg-[#2b1c13] border border-amber-400/25 px-3.5 py-3 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Smartphone
                className={`w-4 h-4 ${save.hapticsEnabled ? 'text-emerald-300' : 'text-amber-100/45'}`}
              />
              <div className="text-left">
                <div className="font-bold text-xs sm:text-sm text-amber-50">
                  Haptics &amp; Impact Shake
                </div>
                <div className="text-[11px] text-amber-100/65">
                  Phone rumble &amp; crash camera shake
                </div>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                save.hapticsEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                  : 'bg-white/10 text-amber-100/60 border border-white/15'
              }`}
            >
              {save.hapticsEnabled ? 'ON' : 'OFF'}
            </span>
          </button>

          {/* Replay Tutorial */}
          <button
            type="button"
            data-replay-tutorial="true"
            onClick={onReplayTutorial}
            className="w-full flex items-center justify-between rounded-xl bg-[#21150e] hover:bg-[#2b1c13] border border-sky-400/35 px-3.5 py-3 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-4 h-4 text-sky-300" />
              <div className="text-left">
                <div className="font-bold text-xs sm:text-sm text-sky-200">
                  Replay Tutorial
                </div>
                <div className="text-[11px] text-amber-100/65">
                  View How to Play controls &amp; Chai guide anytime
                </div>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-500/20 text-sky-200 border border-sky-400/40">
              View
            </span>
          </button>

          {/* Saved Progress Snapshot */}
          <div className="rounded-xl bg-[#1b110b] border border-white/10 px-3.5 py-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200/65 mb-1.5">
              Saved on This Device
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              <div className="flex justify-between text-amber-100/80">
                <span>Saved ₹ Rupees:</span>
                <span className="font-mono-num font-bold text-amber-300">
                  ₹{save.rupeeBalance.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-amber-100/80">
                <span>PC Tech Coins:</span>
                <span className="font-mono-num font-bold text-cyan-300">
                  {save.coins.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-amber-100/80">
                <span>Total Distance:</span>
                <span className="font-mono-num font-bold text-purple-200">
                  {save.totalDistance.toLocaleString()}m
                </span>
              </div>
              <div className="flex justify-between text-amber-100/80">
                <span>Achievements:</span>
                <span className="font-mono-num font-bold text-emerald-300">
                  {save.unlockedAchievements.length}/{ACHIEVEMENTS.length}
                </span>
              </div>
            </div>
          </div>

          {/* Discreet Tester-Only Reset Section */}
          <div className="pt-2 border-t border-white/10">
            {!confirmingReset ? (
              <button
                type="button"
                data-tester-reset="true"
                onClick={() => setConfirmingReset(true)}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-rose-950/55 hover:bg-rose-900/65 border border-rose-500/35 px-3.5 py-2.5 text-rose-200 font-semibold text-xs transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Reset All Progress (Test First-Time)</span>
              </button>
            ) : (
              <div
                className="rounded-xl bg-rose-950/75 border border-rose-400/55 p-3 space-y-2.5"
                data-tester-reset-confirm-box="true"
              >
                <div className="flex items-start gap-2 text-rose-100">
                  <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                  <p className="text-[11px] leading-snug">
                    This clears saved ₹ Rupees, PC Tech Coins, distance, completed endings, achievements, gear/skins, and resets the first-time tutorial. Continue?
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="flex-1 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-amber-100 font-semibold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-tester-reset-confirm="true"
                    onClick={() => {
                      setConfirmingReset(false);
                      onConfirmResetProgress();
                    }}
                    className="flex-1 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-[#22060a] font-extrabold text-xs cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
