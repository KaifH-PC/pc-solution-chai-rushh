import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FastForward, Volume2 } from 'lucide-react';

interface VideoCutsceneOverlayProps {
  src: string | null;
  muted: boolean;
  onComplete: () => void;
}

/**
 * Full-screen responsive MP4 cutscene player (playsInline, preload="auto", object-fit: contain)
 * with a prominent top-right Skip button and graceful autoplay/error fallback.
 */
export const VideoCutsceneOverlay: React.FC<VideoCutsceneOverlayProps> = ({
  src,
  muted,
  onComplete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const hasStartedPlayingRef = useRef(false);
  const [autoplayMuted, setAutoplayMuted] = useState(false);
  const [isBuffering, setIsBuffering] = useState(true);

  const finish = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    const vid = videoRef.current;
    if (vid) {
      try {
        vid.pause();
      } catch {
        // ignore
      }
    }
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    if (!src) return;
    completedRef.current = false;
    hasStartedPlayingRef.current = false;
    setAutoplayMuted(false);
    setIsBuffering(true);

    const vid = videoRef.current;
    if (!vid) return;

    vid.currentTime = 0;
    vid.muted = muted;

    // 2-second playback watchdog: if the MP4 hasn't started playing within 2s, auto-skip cleanly
    const watchdogTimer = window.setTimeout(() => {
      if (!hasStartedPlayingRef.current && !completedRef.current) {
        finish();
      }
    }, 2000);

    const tryPlay = async () => {
      try {
        await vid.play();
      } catch {
        // If browser blocks unmuted autoplay, gracefully retry muted with a quick tap-for-sound button
        if (!vid.muted) {
          vid.muted = true;
          setAutoplayMuted(true);
          try {
            await vid.play();
            return;
          } catch {
            finish();
            return;
          }
        }
        finish();
      }
    };

    void tryPlay();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(watchdogTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [src, muted, finish]);

  if (!src) return null;

  const handleEnableSound = () => {
    const vid = videoRef.current;
    if (vid) {
      vid.muted = false;
      setAutoplayMuted(false);
    }
  };

  const markPlaying = () => {
    hasStartedPlayingRef.current = true;
    setIsBuffering(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 w-screen h-dvh overflow-hidden flex items-center justify-center bg-[#080504]"
      role="dialog"
      aria-label="Cutscene video"
    >
      <video
        ref={videoRef}
        src={src}
        playsInline
        preload="auto"
        muted={muted || autoplayMuted}
        onPlaying={markPlaying}
        onCanPlayThrough={() => setIsBuffering(false)}
        onTimeUpdate={() => {
          const vid = videoRef.current;
          if (vid && vid.currentTime > 0) {
            markPlaying();
          }
        }}
        onEnded={finish}
        onError={finish}
        className="w-full h-full max-w-full max-h-full object-contain select-none"
      />

      {isBuffering && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center">
          <div className="flex items-center gap-2.5 rounded-xl bg-[#18100b]/92 border border-amber-400/45 px-4 py-2.5 shadow-2xl">
            <span className="inline-block w-4 h-4 rounded-full border-2 border-amber-300 border-t-transparent animate-spin" />
            <span className="font-display font-bold text-xs sm:text-sm text-amber-100">
              Loading scene...
            </span>
          </div>
        </div>
      )}

      {autoplayMuted && !muted && (
        <button
          type="button"
          onClick={handleEnableSound}
          style={{
            bottom: 'max(1.25rem, env(safe-area-inset-bottom))',
          }}
          className="fixed left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-[#18100b]/92 border border-amber-400/55 px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-200 hover:bg-[#2a1c13] cursor-pointer shadow-xl"
        >
          <Volume2 className="w-4 h-4" />
          <span>Tap for Sound</span>
        </button>
      )}

      <button
        type="button"
        onClick={finish}
        aria-label="Skip cutscene"
        style={{
          top: 'max(0.875rem, env(safe-area-inset-top))',
          right: 'max(0.875rem, env(safe-area-inset-right))',
        }}
        className="fixed z-50 flex items-center gap-1.5 rounded-xl bg-[#18100b]/92 hover:bg-[#2b1d14] active:scale-95 border border-amber-400/60 px-4 py-2.5 text-sm font-display font-extrabold text-amber-200 shadow-2xl transition-all cursor-pointer"
      >
        <span>Skip</span>
        <FastForward className="w-4 h-4" />
      </button>
    </div>
  );
};
