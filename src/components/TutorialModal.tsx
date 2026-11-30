import React from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Coins,
  CupSoda,
  Play,
  Shield,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';

interface TutorialModalProps {
  open: boolean;
  mode: 'first_run' | 'replay';
  onStartOrConfirm: () => void;
  onSkipOrClose: () => void;
}

export const TutorialModal: React.FC<TutorialModalProps> = ({
  open,
  mode,
  onStartOrConfirm,
  onSkipOrClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="How to Play PC Solution The Chai Rush"
      data-modal="tutorial"
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-[#160f0a] border border-amber-400/45 shadow-2xl overflow-hidden text-amber-50">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 sm:px-5 sm:py-3.5 bg-[#22160e] border-b border-amber-400/25 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-300">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-extrabold text-base sm:text-lg text-amber-300 leading-tight">
                How to Play
              </h2>
              <p className="text-[11px] text-amber-100/75 leading-tight">
                Quick guide to the PC Solution Chai Sprint
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSkipOrClose}
            aria-label="Close tutorial"
            className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-amber-100/80 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Visual Cards */}
        <div className="overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4 space-y-2.5">
          {/* Row 1: Movement & Jump/Roll */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-[#21150e] border border-amber-400/25 p-3 flex items-start gap-2.5">
              <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-sky-400/15 border border-sky-300/40 text-sky-300 shrink-0">
                <ArrowLeftRight className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-xs sm:text-sm text-sky-200 leading-snug">
                  Switch Lanes &amp; Turn
                </h3>
                <p className="text-[11px] text-amber-100/80 leading-snug mt-0.5">
                  Swipe Left/Right (or ← / →, A / D) to dodge autos, potholes &amp; take 90° Assam roadblock turns.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#21150e] border border-amber-400/25 p-3 flex items-start gap-2.5">
              <div className="flex flex-col items-center justify-center w-9 h-9 rounded-lg bg-emerald-400/15 border border-emerald-300/40 text-emerald-300 shrink-0">
                <ArrowUp className="w-3.5 h-3.5 -mb-0.5" />
                <ArrowDown className="w-3.5 h-3.5 -mt-0.5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-xs sm:text-sm text-emerald-200 leading-snug">
                  Jump &amp; Roll
                </h3>
                <p className="text-[11px] text-amber-100/80 leading-snug mt-0.5">
                  Swipe Up (↑ / W) to leap over cables &amp; boxes. Swipe Down (↓ / S) to roll under hanging banners.
                </p>
              </div>
            </div>
          </div>

          {/* Row 2: Chai-Board Shield */}
          <div className="rounded-xl bg-[#21150e] border border-emerald-400/30 p-3 flex items-start gap-2.5">
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-300/45 text-emerald-300 shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-xs sm:text-sm text-emerald-200 leading-snug">
                Chai-Board &amp; Power-Up Activation
              </h3>
              <p className="text-[11px] text-amber-100/80 leading-snug mt-0.5">
                Grab glowing street pickups (Chai-Board, Magnet, Kadak Boost) and tap the right-edge power button (or press <span className="font-semibold text-amber-200">Space / E</span>) to trigger 1-hit crash protection!
              </p>
            </div>
          </div>

          {/* Row 3: Dual Currency Split */}
          <div className="rounded-xl bg-[#21150e] border border-cyan-400/30 p-3 flex items-start gap-2.5">
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-amber-400/15 border border-amber-300/45 text-amber-300 shrink-0">
              <Coins className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-xs sm:text-sm text-amber-200 leading-snug">
                ₹ Rupees (Leg 1) vs. PC Tech Coins (Leg 2)
              </h3>
              <p className="text-[11px] text-amber-100/80 leading-snug mt-0.5">
                <span className="font-semibold text-amber-300">Leg 1 (To Tapri):</span> Collect ₹1–₹10 Rupees to pay Sharma Uncle (₹10 Boss Only · ₹20 Boss + Me · ₹50 Full 5-Cup Tray).{' '}
                <span className="font-semibold text-cyan-300">Leg 2 (Return):</span> Collect PC Tech Coins to upgrade Gear &amp; unlock Skins!
              </p>
            </div>
          </div>

          {/* Row 4: PC Solution Endings */}
          <div className="rounded-xl bg-[#21150e] border border-amber-400/30 p-3 flex items-start gap-2.5">
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-orange-400/15 border border-orange-300/45 text-orange-300 shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-xs sm:text-sm text-orange-200 leading-snug">
                Reach PC Solution for 4 Endings
              </h3>
              <p className="text-[11px] text-amber-100/80 leading-snug mt-0.5">
                Carry the hot chai back without spilling! Deliver the ₹50 Tray for <span className="text-emerald-300 font-semibold">All Chai</span>, ₹20 for <span className="text-amber-300 font-semibold">Boss + Me</span>, ₹10 for <span className="text-orange-300 font-semibold">Boss Only</span>—or dodge carefully so angry customers don&apos;t catch you!
              </p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 sm:px-5 sm:py-3.5 bg-[#1e130c] border-t border-amber-400/25 flex items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            data-tutorial-skip="true"
            onClick={onSkipOrClose}
            className="px-3.5 py-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-amber-100/85 font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
          >
            Skip
          </button>

          <button
            type="button"
            data-tutorial-confirm="true"
            onClick={onStartOrConfirm}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-[#072012] font-display font-extrabold text-sm sm:text-base border-2 border-emerald-200/80 shadow-lg transition-all cursor-pointer"
          >
            {mode === 'first_run' ? (
              <>
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>Got It / Start Run</span>
              </>
            ) : (
              <>
                <CupSoda className="w-4 h-4 shrink-0" />
                <span>Got It!</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
