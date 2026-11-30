import React from 'react';
import { Trophy } from 'lucide-react';
import { AchievementDefinition } from '../game/achievements';

interface AchievementToastProps {
  achievement: AchievementDefinition | null;
}

export const AchievementToast: React.FC<AchievementToastProps> = ({ achievement }) => {
  if (!achievement) return null;

  return (
    <div
      className="pointer-events-none fixed top-3 left-1/2 -translate-x-1/2 z-[60] px-3 w-full max-w-sm flex justify-center"
      role="status"
      aria-live="polite"
      data-achievement-toast={achievement.id}
    >
      <div
        className="flex items-center gap-2.5 rounded-xl bg-[#18100a]/95 border px-3.5 py-2.5 shadow-2xl"
        style={{ borderColor: `${achievement.accentHex}99` }}
      >
        <div
          className="flex items-center justify-center w-8 h-8 rounded-lg shrink-0 border"
          style={{
            backgroundColor: `${achievement.accentHex}24`,
            borderColor: `${achievement.accentHex}77`,
            color: achievement.accentHex,
          }}
        >
          <Trophy className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div
            className="text-[10px] font-extrabold uppercase tracking-wider leading-none"
            style={{ color: achievement.accentHex }}
          >
            Achievement Unlocked!
          </div>
          <div className="font-display font-bold text-xs sm:text-sm text-amber-50 leading-tight mt-0.5 truncate">
            {achievement.title}
          </div>
        </div>
      </div>
    </div>
  );
};
