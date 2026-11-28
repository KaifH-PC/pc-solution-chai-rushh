import React from 'react';
import { PlayerMood, PortraitProfile } from '../game/types';

export function SteamingTeaCupIcon({
  className = 'w-5 h-5',
  dimmed = false,
}: {
  className?: string;
  dimmed?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={className}
      aria-hidden="true"
      style={{ opacity: dimmed ? 0.28 : 1 }}
    >
      <path
        d="M10 8.5C9.5 6.8 11 5.6 10.4 4"
        stroke="#fef3c7"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M14.2 8.2C13.7 6.3 15.2 5.2 14.6 3.5"
        stroke="#fde68a"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M19.5 13h2.2a2.6 2.6 0 0 1 0 5.2h-2.5"
        stroke="#f59e0b"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M6.5 11.5h13.5l-1.5 8.5a3.2 3.2 0 0 1-3.15 2.65h-4.2A3.2 3.2 0 0 1 8 20l-1.5-8.5Z"
        fill="#d96b27"
        stroke="#fde047"
        strokeWidth="1.4"
      />
      <ellipse cx="13.25" cy="11.5" rx="6.5" ry="1.65" fill="#f5b95b" />
      <path
        d="M5 24.2h16.5"
        stroke="#fef3c7"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Authentic fluted Indian roadside cutting-chai glass with milky amber masala tea & gentle steam */
export function CuttingChaiGlassIcon({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      {/* Gentle curling steam */}
      <path
        d="M20 12.5c-.8-2.2 1.4-3.6.5-6"
        stroke="#fef3c7"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />
      <path
        d="M26.5 11.8c-.8-2.2 1.4-3.8.5-6.2"
        stroke="#fde68a"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
      {/* Glass outer body */}
      <path
        d="M14.5 15.5h19l-2.8 23.2a3.2 3.2 0 0 1-3.18 2.8h-7.04a3.2 3.2 0 0 1-3.18-2.8L14.5 15.5Z"
        fill="#cbd5e1"
        fillOpacity="0.22"
        stroke="#e2e8f0"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      {/* Milky amber masala chai fill */}
      <path
        d="M15.8 20.4h16.4l-2.05 16.5a2 2 0 0 1-1.98 1.75h-8.34a2 2 0 0 1-1.98-1.75L15.8 20.4Z"
        fill="#c97936"
      />
      {/* Creamy foam / top meniscus */}
      <ellipse cx="24" cy="20.4" rx="8.1" ry="1.85" fill="#e9ad62" />
      {/* Thick heavy glass base */}
      <path
        d="M18.2 37.8h11.6l-.35 2.4a1.4 1.4 0 0 1-1.39 1.2h-8.12a1.4 1.4 0 0 1-1.39-1.2l-.35-2.4Z"
        fill="#e2e8f0"
        fillOpacity="0.62"
      />
      {/* Iconic vertical cutting-chai glass fluting ribs */}
      <path
        d="M18.5 19.5l1.3 18M22.1 19.8l.5 18M25.9 19.8l-.5 18M29.5 19.5l-1.3 18"
        stroke="#ffffff"
        strokeOpacity="0.48"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      {/* Crisp glass rim oval */}
      <ellipse cx="24" cy="15.5" rx="9.5" ry="2.1" stroke="#f8fafc" strokeWidth="1.5" />
    </svg>
  );
}

/** Two fluted Indian roadside cutting-chai glasses side by side with steam (₹20 Boss + Me) */
export function DoubleCuttingChaiIcon({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 48" fill="none" className={className} aria-hidden="true">
      {/* Steam wisps over both glasses */}
      <path
        d="M15.5 13c-.7-2 1.2-3.4.4-5.4M20.5 12.2c-.6-1.9 1.2-3.3.4-5.2"
        stroke="#fef3c7"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />
      <path
        d="M35 13c-.7-2 1.2-3.4.4-5.4M40 12.2c-.6-1.9 1.2-3.3.4-5.2"
        stroke="#fde68a"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />

      {/* Left fluted cutting-chai glass */}
      <g transform="translate(0, 1)">
        <path
          d="M8.5 16h16.5l-2.35 21.4a2.6 2.6 0 0 1-2.58 2.3h-6.64a2.6 2.6 0 0 1-2.58-2.3L8.5 16Z"
          fill="#cbd5e1"
          fillOpacity="0.22"
          stroke="#e2e8f0"
          strokeWidth="1.55"
        />
        <path
          d="M9.7 20.6h14.1l-1.7 15a1.8 1.8 0 0 1-1.78 1.6h-7.14a1.8 1.8 0 0 1-1.78-1.6l-1.7-15Z"
          fill="#c97936"
        />
        <ellipse cx="16.75" cy="20.6" rx="7" ry="1.55" fill="#eab067" />
        <path
          d="M12.2 36.6h9.1l-.25 2.1a1.1 1.1 0 0 1-1.1.95h-6.4a1.1 1.1 0 0 1-1.1-.95l-.25-2.1Z"
          fill="#e2e8f0"
          fillOpacity="0.6"
        />
        <path
          d="M12.5 20l.95 16.2M16.75 20.2v16.2M21 20l-.95 16.2"
          stroke="#ffffff"
          strokeOpacity="0.45"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <ellipse cx="16.75" cy="16" rx="8.25" ry="1.85" stroke="#f8fafc" strokeWidth="1.35" />
      </g>

      {/* Right fluted cutting-chai glass */}
      <g transform="translate(22.5, 1)">
        <path
          d="M8.5 16h16.5l-2.35 21.4a2.6 2.6 0 0 1-2.58 2.3h-6.64a2.6 2.6 0 0 1-2.58-2.3L8.5 16Z"
          fill="#cbd5e1"
          fillOpacity="0.22"
          stroke="#e2e8f0"
          strokeWidth="1.55"
        />
        <path
          d="M9.7 20.6h14.1l-1.7 15a1.8 1.8 0 0 1-1.78 1.6h-7.14a1.8 1.8 0 0 1-1.78-1.6l-1.7-15Z"
          fill="#d18038"
        />
        <ellipse cx="16.75" cy="20.6" rx="7" ry="1.55" fill="#f2ba70" />
        <path
          d="M12.2 36.6h9.1l-.25 2.1a1.1 1.1 0 0 1-1.1.95h-6.4a1.1 1.1 0 0 1-1.1-.95l-.25-2.1Z"
          fill="#e2e8f0"
          fillOpacity="0.6"
        />
        <path
          d="M12.5 20l.95 16.2M16.75 20.2v16.2M21 20l-.95 16.2"
          stroke="#ffffff"
          strokeOpacity="0.45"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <ellipse cx="16.75" cy="16" rx="8.25" ry="1.85" stroke="#f8fafc" strokeWidth="1.35" />
      </g>
    </svg>
  );
}

/** Classic brushed-aluminum Indian roadside Chai Kettle (Ketli) with rising steam (₹50 Everyone) */
export function ChaiKettleIcon({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 48" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ketliBodyGrad" x1="12" y1="20" x2="39" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f1f5f9" />
          <stop offset="38%" stopColor="#cbd5e1" />
          <stop offset="72%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>
      </defs>

      {/* Rising aromatic steam from spout & lid */}
      <path
        d="M45.5 16.5c-.6-2.1 1.5-3.2.7-5.5"
        stroke="#fef08a"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
      <path
        d="M49.5 14.5c-.5-1.8 1.3-2.9.6-4.8"
        stroke="#fef9c3"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
      <path
        d="M25.5 10.5c-.6-1.8 1.2-3 .5-4.8"
        stroke="#fef3c7"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />

      {/* Tall arched metal wire kettle handle + dark bakelite top grip */}
      <path
        d="M15.5 23.5C15.5 13.8 20.2 9.5 26 9.5c5.8 0 10.5 4.3 10.5 14"
        stroke="#cbd5e1"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <rect x="20.5" y="7.5" width="11" height="4" rx="2" fill="#334155" stroke="#94a3b8" strokeWidth="1" />

      {/* Classic angled aluminum pouring spout */}
      <path
        d="M35.5 31.5l8.8-9.8c.7-.8 1.9-.6 2.1.4l.2 1.1-8.5 13.2-2.6-4.9Z"
        fill="url(#ketliBodyGrad)"
        stroke="#e2e8f0"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />

      {/* Tapered brushed-aluminum Ketli body */}
      <path
        d="M15.5 21.5h21l2.8 15.8a4.2 4.2 0 0 1-4.14 4.9H16.84a4.2 4.2 0 0 1-4.14-4.9l2.8-15.8Z"
        fill="url(#ketliBodyGrad)"
        stroke="#f8fafc"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
      {/* Brushed metal horizontal highlight ridges & vertical gleam */}
      <path
        d="M14.3 29.2h23.4"
        stroke="#ffffff"
        strokeOpacity="0.55"
        strokeWidth="1.3"
      />
      <path
        d="M13.5 35.8h25"
        stroke="#475569"
        strokeOpacity="0.45"
        strokeWidth="1.3"
      />
      <path
        d="M19.8 23.2l-1.5 16.5"
        stroke="#ffffff"
        strokeOpacity="0.65"
        strokeWidth="2.1"
        strokeLinecap="round"
      />

      {/* Domed Ketli lid & knob */}
      <path
        d="M16.2 21.5c1.5-3.4 4.8-5 9.8-5s8.3 1.6 9.8 5H16.2Z"
        fill="#e2e8f0"
        stroke="#f8fafc"
        strokeWidth="1.3"
      />
      <circle cx="26" cy="15.2" r="2.1" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.1" />
    </svg>
  );
}

export function RupeeCoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      {/* Silver-steel outer ring (bimetallic ₹10/₹5 look) */}
      <circle cx="14" cy="14" r="12" fill="#d9e0e8" stroke="#64748b" strokeWidth="1.6" />
      {/* Gold brass inner disc */}
      <circle cx="14" cy="14" r="8.8" fill="#f5c542" stroke="#925c0b" strokeWidth="1.2" />
      <circle cx="14" cy="14" r="7.2" stroke="#fef08a" strokeWidth="0.9" strokeOpacity="0.85" />
      <text
        x="14"
        y="18.1"
        textAnchor="middle"
        fill="#6b3b04"
        fontSize="12"
        fontWeight="900"
        fontFamily="sans-serif"
      >
        ₹
      </text>
    </svg>
  );
}

export function TechCoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      {/* Outer gold-rimmed tech bezel */}
      <circle cx="14" cy="14" r="12" fill="#0d2336" stroke="#f5c542" strokeWidth="1.8" />
      <circle cx="14" cy="14" r="9.4" stroke="#22d3ee" strokeWidth="1.2" strokeOpacity="0.9" />
      {/* Circuit pins */}
      <path
        d="M11 6.5v2M14 6v2.5M17 6.5v2M11 19.5v2M14 19.5V22M17 19.5v2M6.5 11h2M6 14h2.5M6.5 17h2M19.5 11h2M19.5 14H22M19.5 17h2"
        stroke="#67e8f9"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      {/* Glowing CPU microchip core */}
      <rect
        x="9.2"
        y="9.2"
        width="9.6"
        height="9.6"
        rx="2"
        fill="#0891b2"
        stroke="#fef08a"
        strokeWidth="1.3"
      />
      <rect x="11.8" y="11.8" width="4.4" height="4.4" rx="0.8" fill="#fde047" />
    </svg>
  );
}

export function ShieldWardIcon({
  className = 'w-4 h-4',
  active = true,
}: {
  className?: string;
  active?: boolean;
}) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2.5 4.5 5.6v5.8c0 4.9 3.2 9.1 7.5 10.6 4.3-1.5 7.5-5.7 7.5-10.6V5.6L12 2.5Z"
        fill={active ? '#10b981' : 'rgba(255,255,255,0.14)'}
        stroke={active ? '#a7f3d0' : 'rgba(255,255,255,0.28)'}
        strokeWidth="1.6"
      />
      {active && (
        <path
          d="M9.2 12.1 11.1 14l3.8-4.2"
          stroke="#064e3b"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function PortraitAvatar({
  profile,
  sizeClass = 'w-11 h-11',
  ringClass = 'ring-2 ring-amber-400/80',
  crying = false,
  angry = false,
  mood = null,
}: {
  profile: PortraitProfile;
  sizeClass?: string;
  ringClass?: string;
  crying?: boolean;
  angry?: boolean;
  mood?: PlayerMood | null;
}) {
  const showCrying = crying || mood === 'very_sad_crying';
  const showSweat = mood === 'sad_embarrassed';
  const showHungrySad = mood === 'sad_hungry';
  const showHappyGlow = mood === 'happy' || mood === 'ecstatic';

  const imgFilter = angry
    ? 'contrast(1.12) saturate(1.25)'
    : showHungrySad || showCrying
      ? 'contrast(1.04) saturate(0.75) brightness(0.95)'
      : 'contrast(1.06)';

  return (
    <div
      className={`relative rounded-full overflow-hidden shrink-0 bg-[#2a1d16] ${sizeClass} ${ringClass}`}
    >
      <img
        src={profile.imageUrl}
        alt={profile.name}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
        style={{
          objectPosition: profile.avatarPosition,
          transform: profile.avatarTransform,
          filter: imgFilter,
        }}
      />
      {angry && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(239,68,68,0.08) 45%, rgba(220,38,38,0.55) 100%)',
          }}
        />
      )}
      {showHappyGlow && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(253,224,71,0.05) 55%, rgba(52,211,153,0.38) 100%)',
          }}
        />
      )}
      {showHungrySad && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'linear-gradient(to top, rgba(59,130,246,0.32), transparent 60%)',
          }}
        />
      )}
      {showSweat && (
        <div className="absolute inset-0 pointer-events-none">
          {/* Comic sweat drop on temple for Sad & Embarrassed reactions */}
          <svg
            viewBox="0 0 16 20"
            className="absolute right-[14%] top-[14%] w-3 h-4 drop-shadow"
            aria-hidden="true"
          >
            <path
              d="M8 1C8 1 2 9.2 2 13.4A6 6 0 0 0 14 13.4C14 9.2 8 1 8 1Z"
              fill="#38bdf8"
              stroke="#e0f2fe"
              strokeWidth="1.4"
            />
          </svg>
        </div>
      )}
      {showCrying && (
        <div className="absolute inset-0 pointer-events-none">
          <div className="tear-stream-l absolute left-[31%] top-[44%] w-1.5 h-4 rounded-full bg-sky-300 shadow-[0_0_6px_rgba(56,189,248,0.9)]" />
          <div className="tear-stream-r absolute right-[31%] top-[44%] w-1.5 h-4 rounded-full bg-sky-300 shadow-[0_0_6px_rgba(56,189,248,0.9)]" />
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(to top, rgba(56,189,248,0.38), transparent 55%)',
            }}
          />
        </div>
      )}
    </div>
  );
}
