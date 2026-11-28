import React from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { ChaiTier, RunStats } from '../game/types';
import { UDHAAR_PENALTY_SEC } from '../game/progression';
import {
  ChaiKettleIcon,
  CuttingChaiGlassIcon,
  DoubleCuttingChaiIcon,
  RupeeCoinIcon,
  SteamingTeaCupIcon,
} from './GameIcons';

interface TeaShopModalProps {
  stats: RunStats;
  onSelectTier: (tier: ChaiTier) => void;
  onCoinDashLoop: () => void;
}

/**
 * Mid-run Sharma Chai Tapri Pit-Stop docked cleanly at the bottom so the 3D
 * roadside stall, Tea Uncle, runner, and chasing customers remain visible above.
 * Arranges all 3 chai tiers side-by-side (grid-cols-3) so mobile portrait fits without scrolling.
 */
export const TeaShopModal: React.FC<TeaShopModalProps> = ({
  stats,
  onSelectTier,
  onCoinDashLoop,
}) => {
  const { boss_only, boss_and_me, vip_tray } = stats.tierPrices;
  const rupees = stats.leg1Rupees;
  const canBuyOne = rupees >= boss_only;
  const canBuyTwo = rupees >= boss_and_me;
  const canBuyVip = rupees >= vip_tray;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-end items-center p-2.5 sm:p-5">
      <div className="pointer-events-auto w-full max-w-lg rounded-2xl bg-[#1b120d]/96 border border-amber-400/55 shadow-2xl p-3.5 sm:p-4 text-amber-50">
        {/* Compact Header + Chai Pocket Balance */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-amber-300 truncate">
              Sharma Chai Tapri · Leg 1 Rupees
            </p>
            <h2 className="font-display font-extrabold text-lg sm:text-xl text-white leading-tight">
              {canBuyOne ? 'Order Hot Masala Chai!' : 'Short on Rupees!'}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl bg-[#2a1c14] border border-amber-400/40 px-2.5 py-1.5 shrink-0">
            <RupeeCoinIcon className="w-5 h-5" />
            <div className="leading-none">
              <div className="text-[9px] uppercase tracking-wider text-amber-200/70">Pocket</div>
              <div className="font-mono-num text-sm sm:text-base font-extrabold text-amber-300 mt-0.5">
                ₹{rupees}
              </div>
            </div>
          </div>
        </div>

        {/* Compact Taste & Par Time Info Strip */}
        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-amber-100/80 border-y border-white/10 py-1.5">
          <div className="flex items-center gap-1 min-w-0 truncate">
            <SteamingTeaCupIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              <strong className="font-mono-num text-amber-200">
                {stats.teaTasteStars}★ {stats.teaTasteLabel}
              </strong>
            </span>
          </div>
          <span className="font-mono-num text-amber-200/90 shrink-0">
            {stats.elapsedSec.toFixed(1)}s / {stats.parTimeSec}s
          </span>
        </div>

        {/* 3-Column Side-by-Side Horizontal Row (fits mobile portrait cleanly without scrolling) */}
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {/* Option 1: ₹10 (Boss Only) — 1 Fluted Cutting-Chai Glass */}
          <button
            type="button"
            disabled={!canBuyOne}
            onClick={() => canBuyOne && onSelectTier('boss_only')}
            className={`flex flex-col items-center justify-between rounded-xl border p-2 sm:p-2.5 text-center transition-all ${
              canBuyOne
                ? 'bg-[#2c1d13] hover:bg-[#3a2719] active:scale-[0.97] border-amber-400/75 shadow-md cursor-pointer'
                : 'bg-[#1f1612] border-white/10 opacity-45 cursor-not-allowed'
            }`}
          >
            <CuttingChaiGlassIcon className="w-11 h-11 sm:w-12 sm:h-12 shrink-0" />
            <div className="mt-1 leading-tight">
              <div className="font-display font-extrabold text-xs sm:text-sm text-white">
                Boss Only
              </div>
              <div className="text-[10px] text-amber-100/70 mt-0.5">1 Cup</div>
            </div>
            <div
              className={`mt-2 w-full py-1 rounded-lg font-mono-num font-extrabold text-sm ${
                canBuyOne
                  ? 'bg-amber-400 text-[#1b1109]'
                  : 'bg-white/10 text-amber-100/60'
              }`}
            >
              ₹{boss_only}
            </div>
          </button>

          {/* Option 2: ₹20 (Boss + Me) — 2 Fluted Cutting-Chai Glasses */}
          <button
            type="button"
            disabled={!canBuyTwo}
            onClick={() => canBuyTwo && onSelectTier('boss_and_me')}
            className={`flex flex-col items-center justify-between rounded-xl border p-2 sm:p-2.5 text-center transition-all ${
              canBuyTwo
                ? 'bg-[#173023] hover:bg-[#1f402e] active:scale-[0.97] border-emerald-400/80 shadow-md cursor-pointer'
                : 'bg-[#1f1612] border-white/10 opacity-45 cursor-not-allowed'
            }`}
          >
            <DoubleCuttingChaiIcon className="w-12 h-11 sm:w-14 sm:h-12 shrink-0" />
            <div className="mt-1 leading-tight">
              <div className="font-display font-extrabold text-xs sm:text-sm text-white">
                Boss + Me
              </div>
              <div className="text-[10px] text-emerald-200/80 mt-0.5">2 Cups · Boost</div>
            </div>
            <div
              className={`mt-2 w-full py-1 rounded-lg font-mono-num font-extrabold text-sm ${
                canBuyTwo
                  ? 'bg-emerald-400 text-[#071f13]'
                  : 'bg-white/10 text-amber-100/60'
              }`}
            >
              ₹{boss_and_me}
            </div>
          </button>

          {/* Option 3: ₹50 (Everyone) — Brushed-Aluminum Chai Kettle (Ketli) */}
          <button
            type="button"
            disabled={!canBuyVip}
            onClick={() => canBuyVip && onSelectTier('vip_tray')}
            className={`flex flex-col items-center justify-between rounded-xl border p-2 sm:p-2.5 text-center transition-all ${
              canBuyVip
                ? 'bg-[#33260c] hover:bg-[#443310] active:scale-[0.97] border-yellow-300/85 shadow-md cursor-pointer'
                : 'bg-[#1f1612] border-white/10 opacity-45 cursor-not-allowed'
            }`}
          >
            <ChaiKettleIcon className="w-12 h-11 sm:w-14 sm:h-12 shrink-0" />
            <div className="mt-1 leading-tight">
              <div className="font-display font-extrabold text-xs sm:text-sm text-yellow-200">
                Everyone
              </div>
              <div className="text-[10px] text-amber-100/75 mt-0.5">5 Cups · VIP</div>
            </div>
            <div
              className={`mt-2 w-full py-1 rounded-lg font-mono-num font-extrabold text-sm ${
                canBuyVip
                  ? 'bg-yellow-300 text-[#211503]'
                  : 'bg-white/10 text-amber-100/60'
              }`}
            >
              ₹{vip_tray}
            </div>
          </button>
        </div>

        {/* Udhaar (+12s) Button — neatly underneath ONLY when player has less than ₹10 */}
        {!canBuyOne && (
          <div className="mt-2.5 pt-2.5 border-t border-white/10">
            <p className="text-[11px] text-orange-200/90 text-center mb-2">
              Sharma Uncle: &ldquo;Pehle ₹{boss_only}, phir chai!&rdquo; — Take Khata credit or grab quick coins:
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectTier('udhaar')}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-[#1b1109] font-display font-extrabold text-xs sm:text-sm transition-all cursor-pointer"
              >
                <span>Udhaar (+{UDHAAR_PENALTY_SEC}s)</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
              <button
                type="button"
                onClick={onCoinDashLoop}
                className="flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-display font-bold text-xs sm:text-sm border border-emerald-300/40 transition-all cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>₹ Dash</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
