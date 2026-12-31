import React, { useId, useRef } from 'react';
import { PlayerColor, TokenId } from '../types/ludo';

/**
 * Authentic 9-Color Palette specified by user for Ludo Tokens:
 * 1. #ffd700 (Gold | rgb(255,215,0))
 * 2. #c0c0c0 (Silver)
 * 3. #b21919 (Crimson Red)
 * 4. #3a72db (Royal Blue)
 * 5. #ff69b4 (Pink / Hot Pink)
 * 6. #e6cc46 (Bright Gold / Lemon Yellow)
 * 7. #78f62f (Green)   <- palette Green (board default --seat-green stays #008000)
 * 8. #af27d7 (Vivid Purple)
 * 9. #00ffff (Cyan - replaced the former Black #3b3c36)
 */
export const LUDO_TOKEN_PALETTE = {
  YELLOW: 'var(--accent-gold)',
  WHITE_SILVER: 'var(--track-cell)',
  RED: 'var(--seat-red)',
  BLUE: 'var(--seat-blue)',
  LAVENDER: 'var(--seat-purple-tint)', // #ff69b4 Pink
  GOLD_ACCENT: 'var(--accent-yellow)',
  GREEN: 'var(--seat-green)',
  VIVID_PURPLE: 'var(--seat-purple)',
  CHARCOAL: '#3b3c36',
  RING_BROWN: 'var(--token-ring-brown, #5c2c16)',
  RING_BROWN_LIGHT: 'var(--token-ring-brown-light, #803d1c)',
} as const;

export interface TokenColorOption {
  id: string;
  name: string;
  hex: string;
  accent: string;
  glow: string;
  bgGrad: string;
  borderColor: string;
  textColor: string;
}

export const NINE_TOKEN_COLORS: TokenColorOption[] = [
  {
    id: 'amber-gold',
    name: 'Gold',
    hex: '#ffd700',
    accent: '#ffe44d',
    glow: 'shadow-[0_0_12px_rgba(255,215,0,0.65)]',
    bgGrad: 'from-[#ffd700]/35 via-[#ffd700]/15 to-[#3b3c36]/60',
    borderColor: 'border-[#ffd700]',
    textColor: 'text-[#ffd700]',
  },
  {
    id: 'platinum-silver',
    name: 'Silver',
    hex: '#c0c0c0',
    accent: '#e0e0e0',
    glow: 'shadow-[0_0_12px_rgba(192,192,192,0.65)]',
    bgGrad: 'from-[#c0c0c0]/35 via-[#c0c0c0]/15 to-[#3b3c36]/60',
    borderColor: 'border-[#c0c0c0]',
    textColor: 'text-[#c0c0c0]',
  },
  {
    id: 'crimson-red',
    name: 'Red',
    hex: '#ff0000',
    accent: '#ff4d4d',
    glow: 'shadow-[0_0_12px_rgba(255,0,0,0.65)]',
    bgGrad: 'from-[#ff0000]/35 via-[#ff0000]/15 to-[#3b3c36]/60',
    borderColor: 'border-[#ff0000]',
    textColor: 'text-[#ff0000]',
  },
  {
    id: 'royal-blue',
    name: 'Blue',
    hex: '#3a72db',
    accent: '#60a5fa',
    glow: 'shadow-[0_0_12px_rgba(58,114,219,0.65)]',
    bgGrad: 'from-[#3a72db]/35 via-[#3a72db]/15 to-[#3b3c36]/60',
    borderColor: 'border-[#3a72db]',
    textColor: 'text-[#3a72db]',
  },
  {
    id: 'pink',
    name: 'Pink',
    hex: '#ff69b4',
    accent: '#ff85c2',
    glow: 'shadow-[0_0_12px_rgba(255,105,180,0.65)]',
    bgGrad: 'from-[#ff69b4]/35 via-[#ff69b4]/15 to-[#3b3c36]/60',
    borderColor: 'border-[#ff69b4]',
    textColor: 'text-[#ff69b4]',
  },
  {
    id: 'lemon-yellow',
    name: 'Yellow',
    hex: '#ffff00',
    accent: '#ffff66',
    glow: 'shadow-[0_0_12px_rgba(255,255,0,0.65)]',
    bgGrad: 'from-[#ffff00]/35 via-[#ffff00]/15 to-[#3b3c36]/60',
    borderColor: 'border-[#ffff00]',
    textColor: 'text-[#ffff00]',
  },
  {
    id: 'lime-green',
    name: 'Green',
    hex: '#78f62f',
    accent: '#a3ff6b',
    glow: 'shadow-[0_0_12px_rgba(120,246,47,0.65)]',
    bgGrad: 'from-[#78f62f]/35 via-[#78f62f]/15 to-[#3b3c36]/60',
    borderColor: 'border-[#78f62f]',
    textColor: 'text-[#78f62f]',
  },
  {
    id: 'vivid-purple',
    name: 'Purple',
    hex: '#af27d7',
    accent: '#c084fc',
    glow: 'shadow-[0_0_12px_rgba(175,39,215,0.65)]',
    bgGrad: 'from-[#af27d7]/35 via-[#af27d7]/15 to-[#3b3c36]/60',
    borderColor: 'border-[#af27d7]',
    textColor: 'text-[#af27d7]',
  },
  {
    id: 'cyan',
    name: 'Cyan',
    hex: '#00ffff',
    accent: '#80ffff',
    glow: 'shadow-[0_0_12px_rgba(0,255,255,0.65)]',
    bgGrad: 'from-[#00ffff]/35 via-[#00ffff]/15 to-[#3b3c36]/60',
    borderColor: 'border-[#00ffff]',
    textColor: 'text-[#00ffff]',
  },
];

/**
 * Colors that were part of earlier palettes. Colors saved on a device (setup screens, saved games) may still hold
 * these values, so they are translated to the current palette entry that replaced them.
 */
const LEGACY_TOKEN_HEX_ALIASES: Record<string, string> = {
  '#e4e4e4': '#c0c0c0', // original silver track colour
  '#777777': '#c0c0c0', // previous Silver
  '#777777ff': '#c0c0c0',
  '#008000': '#78f62f', // previous Green
  '#3b3c36': '#00ffff', // previous Black -> Cyan
  'var(--seat-red)': '#ff0000', // seat colours saved as CSS variables resolve to the palette value
  'var(--seat-purple)': '#af27d7',
};

/** Map a possibly-legacy hex to the current palette value (lower-cased); unknown values are returned lower-cased. */
export const normalizeTokenHex = (hex: string): string => {
  const h = (hex || '').toLowerCase();
  return LEGACY_TOKEN_HEX_ALIASES[h] ?? h;
};

/**
 * Detect if a token color hex/variable/name belongs to one of the 4 canonical Ludo colors (RED, GREEN, YELLOW, BLUE).
 * Used by board and HUDs to prevent duplicate/clashing colors on empty quadrants in 2-player or 3-player matches.
 */
export const getCanonicalFamily = (colorStr?: string): PlayerColor | null => {
  if (!colorStr) return null;
  const s = colorStr.toLowerCase();
  // Check exact match in NINE_TOKEN_COLORS
  const found = NINE_TOKEN_COLORS.find(c => c.hex.toLowerCase() === s);
  if (found) {
    if (found.name === 'Green') return 'GREEN';
    if (found.name === 'Blue') return 'BLUE';
    if (found.name === 'Red') return 'RED';
    if (found.name === 'Yellow' || found.name === 'Gold') return 'YELLOW';
  }
  if (s.includes('green') || s === '#008000' || s === '#45901a' || s === '#7dc929' || s === '#16a34a' || s === '#22c55e') {
    return 'GREEN';
  }
  if (s.includes('blue') || s === '#3a72db' || s === '#2563eb' || s === '#0284c7' || s === '#60a5fa') {
    return 'BLUE';
  }
  if (s.includes('red') || s === '#ff0000' || s === '#b21919' || s === '#ef4444' || s === '#dc2626') {
    return 'RED';
  }
  if (s.includes('yellow') || s.includes('gold') || s === '#ffff00' || s === '#ffd700' || s === '#ecae02' || s === '#e6cc46' || s === '#facc15' || s === '#eab308') {
    return 'YELLOW';
  }
  return null;
};

export const COLOR_CONFIG_PALETTE: Record<PlayerColor, {
  name: string;
  fill: string;
  stroke: string;
  highlight: string;
  accent: string;
  glow: string;
  textColor: string;
  borderColor: string;
  bgGrad: string;
}> = {
  RED: {
    name: 'RED',
    fill: LUDO_TOKEN_PALETTE.RED, // #b21919
    stroke: LUDO_TOKEN_PALETTE.CHARCOAL, // #2e2730
    highlight: LUDO_TOKEN_PALETTE.WHITE_SILVER, // #e4e4e4
    accent: LUDO_TOKEN_PALETTE.LAVENDER, // #c36ede
    glow: 'shadow-[0_0_15px_rgba(178,25,25,0.65)]',
    textColor: 'text-[#ef4444]',
    borderColor: 'border-[#b21919]',
    bgGrad: 'from-[#b21919]/40 via-[#b21919]/25 to-[#2e2730]/60',
  },
  GREEN: {
    name: 'GREEN',
    fill: LUDO_TOKEN_PALETTE.GREEN, // #7dc929
    stroke: LUDO_TOKEN_PALETTE.CHARCOAL, // #2e2730
    highlight: LUDO_TOKEN_PALETTE.WHITE_SILVER, // #e4e4e4
    accent: LUDO_TOKEN_PALETTE.GOLD_ACCENT, // #e6cc46
    glow: 'shadow-[0_0_15px_rgba(125,201,41,0.65)]',
    textColor: 'text-[#7dc929]',
    borderColor: 'border-[#7dc929]',
    bgGrad: 'from-[#7dc929]/40 via-[#7dc929]/25 to-[#2e2730]/60',
  },
  YELLOW: {
    name: 'YELLOW',
    fill: LUDO_TOKEN_PALETTE.YELLOW, // #ffd700
    stroke: LUDO_TOKEN_PALETTE.CHARCOAL, // #2e2730
    highlight: LUDO_TOKEN_PALETTE.WHITE_SILVER, // #e4e4e4
    accent: LUDO_TOKEN_PALETTE.GOLD_ACCENT, // #e6cc46
    glow: 'shadow-[0_0_15px_rgba(255,215,0,0.65)]',
    textColor: 'text-[#ffd700]',
    borderColor: 'border-[#ffd700]',
    bgGrad: 'from-[#ffd700]/40 via-[#ffd700]/25 to-[#2e2730]/60',
  },
  BLUE: {
    name: 'BLUE',
    fill: LUDO_TOKEN_PALETTE.BLUE, // #3a72db
    stroke: LUDO_TOKEN_PALETTE.CHARCOAL, // #2e2730
    highlight: LUDO_TOKEN_PALETTE.WHITE_SILVER, // #e4e4e4
    accent: LUDO_TOKEN_PALETTE.LAVENDER, // #c36ede
    glow: 'shadow-[0_0_15px_rgba(58,114,219,0.65)]',
    textColor: 'text-[#3a72db]',
    borderColor: 'border-[#3a72db]',
    bgGrad: 'from-[#3a72db]/40 via-[#3a72db]/25 to-[#2e2730]/60',
  },
};

/**
 * The hammer has no pedestal ring, so its handle ends lower than the pin's ring does and would hang below the board cell
 * (or the yard socket). On the board it is lifted by these many px so its base sits inside the box (it may rise slightly above).
 */
export const getTokenBoardLiftPx = (_tokenId: TokenId | undefined, _where: 'track' | 'yard'): number => {
  // Every non-pin token now stands on its own ground ring, centred in the box, so no extra lift is needed.
  return 0;
};

/** Non-pin tokens are drawn at this scale so they sit neatly on their ground ring inside the box. */
const SMALL_TOKEN_SCALE = 0.82;

/** Duration (ms) of one full turn of the pin token's pedestal ring while it is the owner's turn. */
export const PIN_RING_SPIN_MS = 2400;

interface TokenPreviewSVGProps {
  color?: PlayerColor;
  customHex?: string;
  tokenType?: TokenId;
  className?: string;
  /** Pin token only: rotate the pedestal ring under the pin (used while it is this token owner's turn). */
  spinRing?: boolean;
}

export const TokenPreviewSVG: React.FC<TokenPreviewSVGProps> = ({
  color = 'BLUE',
  customHex,
  tokenType = 'pin',
  className = 'w-7 h-7',
  spinRing = false,
}) => {
  // Start the spin at the shared global phase so every ring turns in sync and a re-mounted token
  // (e.g. the hopping clone) continues smoothly instead of restarting from 0 degrees.
  const spinDelayRef = useRef<number>(-(Date.now() % PIN_RING_SPIN_MS));
  // Gradient ids must be unique per token: many tokens are on the page at once.
  const gradId = `tok${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const p = COLOR_CONFIG_PALETTE[color];
  const P = LUDO_TOKEN_PALETTE;

  const activeFill = customHex || p.fill;
  const matchedOption = customHex
    ? NINE_TOKEN_COLORS.find(c => c.hex.toLowerCase() === normalizeTokenHex(customHex))
    : null;
  const activeAccent = matchedOption ? matchedOption.accent : p.accent;

  /**
   * Faint ground ring drawn under the non-pin tokens. Its centre sits where the board puts the box centre,
   * so the token visually snaps (like a magnet) to the middle of the box it stands in.
   */
  const groundRing = (cx: number, cy: number, r: number, width: number) => (
    <g pointerEvents="none">
      <circle cx={cx} cy={cy} r={r} fill={activeFill} fillOpacity="0.16" stroke={P.CHARCOAL} strokeOpacity="0.35" strokeWidth={width + 1.2} />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={activeFill} strokeOpacity="0.75" strokeWidth={width} />
    </g>
  );

  switch (tokenType) {
    case 'thermometer':
      // Same artwork as src/assets/token_thermometer.svg (256 x 320), standing on the ground ring.
      return (
        <svg viewBox="0 0 32 40" overflow="visible" className={`${className} filter drop-shadow`}>
          {groundRing(16, 23.2, 6.6, 2.2)}
          <g transform="translate(16 27) scale(0.092) translate(-128 -312)">
            <defs>
              <linearGradient id={`${gradId}-thGlass`} gradientUnits="userSpaceOnUse" x1="60" x2="196" y1="0" y2="0"><stop offset="0" stopColor="#fff"/><stop offset=".6" stopColor="#f1f6fb"/><stop offset="1" stopColor="#c3d0de"/></linearGradient>
              <linearGradient id={`${gradId}-thTube`} x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity=".35"/><stop offset=".45" stopColor="#fff" stopOpacity="0"/><stop offset="1" stopColor="#000" stopOpacity=".25"/></linearGradient>
              <radialGradient id={`${gradId}-thBulb`} cx=".36" cy=".3" r=".78"><stop offset="0" stopColor="#fff" stopOpacity=".45"/><stop offset=".4" stopColor="#fff" stopOpacity="0"/><stop offset="1" stopColor="#000" stopOpacity=".34"/></radialGradient>
            </defs>
            <g fill={P.CHARCOAL}><rect x="76" y="8" width="104" height="250" rx="52"/><circle cx="128" cy="234" r="78"/></g>
            <g fill={`url(#${gradId}-thGlass)`}><circle cx="128" cy="234" r="68"/><rect x="86" y="18" width="84" height="200" rx="42"/></g>
            <rect x="104" y="36" width="48" height="180" rx="24" fill="#cdd8e4"/>
            <rect x="104" y="74" width="48" height="140" rx="10" fill={activeFill}/>
            <rect x="104" y="74" width="48" height="140" rx="10" fill={`url(#${gradId}-thTube)`}/>
            <circle cx="128" cy="234" r="55" fill={activeFill}/>
            <circle cx="128" cy="234" r="55" fill={`url(#${gradId}-thBulb)`}/>
            <ellipse cx="128" cy="76" rx="24" ry="7" fill={activeFill}/><ellipse cx="128" cy="76" rx="24" ry="7" fill="#fff" opacity=".45"/>
            <g stroke={P.CHARCOAL} strokeWidth="7" strokeLinecap="round"><path d="M148 62h18M154 88h12M148 114h18M154 140h12M148 166h18"/></g>
            <path d="M95 62v92" stroke="#fff" strokeWidth="8" strokeLinecap="round"/>
            <ellipse cx="106" cy="211" rx="17" ry="11" transform="rotate(-38 106 211)" fill="#fff" opacity=".85"/>
          </g>
        </svg>
      );

    case 'trophy':
      // Same artwork as src/assets/token_trophy.svg (256 x 320), standing on the ground ring.
      return (
        <svg viewBox="0 0 32 40" overflow="visible" className={`${className} filter drop-shadow`}>
          {groundRing(16, 23.2, 6.6, 2.2)}
          <g transform="translate(16 27) scale(0.092) translate(-128 -315)">
            <defs>
              <linearGradient id={`${gradId}-trGold`} x1="0" x2="1"><stop offset="0" stopColor="#e09a12"/><stop offset=".3" stopColor="#fff0a0"/><stop offset=".55" stopColor="#ffcf33"/><stop offset="1" stopColor="#b86f08"/></linearGradient>
              <linearGradient id={`${gradId}-trShade`} x1="0" x2="1"><stop offset="0" stopColor="#000" stopOpacity=".18"/><stop offset=".25" stopColor="#fff" stopOpacity=".38"/><stop offset=".5" stopColor="#fff" stopOpacity="0"/><stop offset="1" stopColor="#000" stopOpacity=".36"/></linearGradient>
            </defs>
            <g fill="none" strokeLinecap="round"><path d="M62 66H28C18 122 44 158 88 160M194 66H228C238 122 212 158 168 160" stroke={P.CHARCOAL} strokeWidth="32"/><path d="M62 66H28C18 122 44 158 88 160M194 66H228C238 122 212 158 168 160" stroke="#ffc928" strokeWidth="15"/></g>
            <g stroke={P.CHARCOAL} strokeWidth="9" strokeLinejoin="round">
              <path d="M110 190H146C146 220 152 234 168 248H88C104 234 110 220 110 190Z" fill={`url(#${gradId}-trGold)`}/>
              <rect x="98" y="198" width="60" height="18" rx="9" fill={`url(#${gradId}-trGold)`}/>
              <rect x="60" y="264" width="136" height="46" rx="9" fill={activeFill}/>
              <rect x="60" y="264" width="136" height="46" rx="9" fill={`url(#${gradId}-trShade)`}/>
              <rect x="76" y="244" width="104" height="22" rx="7" fill={`url(#${gradId}-trGold)`}/>
              <path d="M52 40H204C204 126 184 196 128 202C72 196 52 126 52 40Z" fill={activeFill}/>
              <path d="M52 40H204C204 126 184 196 128 202C72 196 52 126 52 40Z" fill={`url(#${gradId}-trShade)`}/>
              <rect x="40" y="18" width="176" height="32" rx="16" fill={`url(#${gradId}-trGold)`}/>
            </g>
            <path d="M128 66 142 97 176 101 151 124 158 158 128 141 98 158 105 124 80 101 114 97Z" fill="#fff" stroke={P.CHARCOAL} strokeWidth="7" strokeLinejoin="round"/>
            <path d="M69 68C71 100 78 126 90 146" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity=".7"/>
            <rect x="100" y="280" width="56" height="14" rx="7" fill="#fff" opacity=".9"/>
          </g>
        </svg>
      );

    case 'disc':
      return (
        <svg viewBox="0 0 34 34" overflow="visible" className={`${className} filter drop-shadow`}>
          {groundRing(17, 20.2, 14.6, 1.6)}
          <g transform={`translate(17 20.2) scale(${SMALL_TOKEN_SCALE}) translate(-17 -17)`}>
          {/* Outer charcoal border */}
          <circle cx="17" cy="17" r="16" fill={P.CHARCOAL} />
          {/* Outer color ring */}
          <circle cx="17" cy="17" r="14.5" fill={activeFill} stroke={P.CHARCOAL} strokeWidth="1" />
          {/* Bottom specular highlight arc */}
          <path
            d="M 6.5 20.5 A 11.5 11.5 0 0 0 27.5 20.5"
            fill="none"
            stroke={activeAccent}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Top specular arc */}
          <path
            d="M 10 10.5 A 11.5 11.5 0 0 1 24 10.5"
            fill="none"
            stroke={P.WHITE_SILVER}
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.9"
          />
          {/* Concentric white ring */}
          <circle cx="17" cy="17" r="9.5" fill="none" stroke={P.WHITE_SILVER} strokeWidth="1.5" />
          {/* Inner face */}
          <circle cx="17" cy="17" r="8.2" fill={P.CHARCOAL} opacity="0.15" />
          {/* Center 5-point star */}
          <polygon
            points="
              17,11.5
              18.5,14.8
              22.2,15.2
              19.4,17.7
              20.1,21.3
              17,19.5
              13.9,21.3
              14.6,17.7
              11.8,15.2
              15.5,14.8
            "
            fill={P.WHITE_SILVER}
            stroke={P.CHARCOAL}
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          </g>
        </svg>
      );

    case 'hammer':
      return (
        <svg viewBox="0 0 32 40" overflow="visible" className={`${className} filter drop-shadow`}>
          {groundRing(16, 23.2, 6.6, 2.2)}
          <g transform={`translate(16 27) scale(${SMALL_TOKEN_SCALE}) translate(-16 -38)`}>
          {/* Hammerhead in player color with charcoal outline */}
          <rect
            x="4"
            y="5"
            width="24"
            height="17"
            rx="3.5"
            fill={activeFill}
            stroke={P.CHARCOAL}
            strokeWidth="1.8"
          />
          {/* Top highlight bar */}
          <line x1="7" y1="7" x2="25" y2="7" stroke={P.WHITE_SILVER} strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
          {/* White lightning bolt */}
          <path
            d="M17 7.5 L12 13.5 L16 13.5 L14 18.5 L20 12 L16 12 Z"
            fill={P.WHITE_SILVER}
            stroke={P.CHARCOAL}
            strokeWidth="0.6"
            filter="drop-shadow(0 0 2px rgba(255,255,255,0.8))"
          />
          {/* Handle / shaft in silver white with charcoal ridges */}
          <rect
            x="13.5"
            y="22"
            width="5"
            height="13"
            rx="1.5"
            fill={P.WHITE_SILVER}
            stroke={P.CHARCOAL}
            strokeWidth="1.2"
          />
          <line x1="13.5" y1="26" x2="18.5" y2="26" stroke={P.CHARCOAL} strokeWidth="1" />
          <line x1="13.5" y1="29" x2="18.5" y2="29" stroke={P.CHARCOAL} strokeWidth="1" />
          {/* Arrow pommel in vivid purple / accent */}
          <rect
            x="12"
            y="35"
            width="8"
            height="3"
            rx="1.5"
            fill={P.VIVID_PURPLE}
            stroke={P.CHARCOAL}
            strokeWidth="1"
          />
          </g>
        </svg>
      );

    case 'top':
      return (
        <svg viewBox="0 0 32 40" overflow="visible" className={`${className} filter drop-shadow`}>
          {groundRing(16, 23.2, 6.6, 2.2)}
          <g transform={`translate(16 27) scale(${SMALL_TOKEN_SCALE}) translate(-16 -37)`}>
          {/* Top handle peg in bright gold */}
          <rect x="14.5" y="3" width="3" height="4" rx="1" fill={P.GOLD_ACCENT} stroke={P.CHARCOAL} strokeWidth="0.8" />
          {/* Canopy saucer rim in player color */}
          <path
            d="M4 11 C4 7, 28 7, 28 11 L25 14 L7 14 Z"
            fill={activeFill}
            stroke={P.CHARCOAL}
            strokeWidth="1.2"
          />
          {/* Canopy ribs in silver white */}
          <line x1="16" y1="7.5" x2="16" y2="13.5" stroke={P.WHITE_SILVER} strokeWidth="1" />
          <line x1="10" y1="9.5" x2="9" y2="13.5" stroke={activeAccent} strokeWidth="0.8" />
          <line x1="22" y1="9.5" x2="23" y2="13.5" stroke={activeAccent} strokeWidth="0.8" />
          {/* Charcoal eye-mask visor band */}
          <rect x="10.5" y="13.5" width="11" height="3" rx="1" fill={P.CHARCOAL} />
          <circle cx="13.5" cy="15" r="0.8" fill={P.WHITE_SILVER} />
          <circle cx="18.5" cy="15" r="0.8" fill={P.WHITE_SILVER} />
          {/* Conical body in player color */}
          <path
            d="M8 16.5 L24 16.5 L16 33 Z"
            fill={activeFill}
            stroke={P.CHARCOAL}
            strokeWidth="1.2"
          />
          {/* Silver swirl stripes */}
          <path d="M9 20 Q16 23 23 20" stroke={P.WHITE_SILVER} strokeWidth="1.2" fill="none" />
          <path d="M11 24 Q16 27 21 24" stroke={P.WHITE_SILVER} strokeWidth="1" fill="none" opacity="0.9" />
          <path d="M13 28 Q16 30 19 28" stroke={P.WHITE_SILVER} strokeWidth="0.8" fill="none" opacity="0.85" />
          {/* Sharp metallic needle tip in vivid purple */}
          <polygon points="14.5,33 17.5,33 16,37" fill={P.VIVID_PURPLE} stroke={P.CHARCOAL} strokeWidth="0.8" />
          </g>
        </svg>
      );

    case 'ninja':
      return (
        <svg viewBox="0 0 32 40" overflow="visible" className={`${className} filter drop-shadow`}>
          {groundRing(16, 23.2, 6.6, 2.2)}
          <g transform={`translate(16 27) scale(${SMALL_TOKEN_SCALE}) translate(-16 -33)`}>
          {/* Ninja head in charcoal */}
          <circle cx="16" cy="16" r="13" fill={P.CHARCOAL} stroke={P.CHARCOAL} strokeWidth="1" />
          {/* Ninja colored headband */}
          <rect x="4" y="10" width="24" height="6.5" rx="2" fill={activeFill} stroke={P.CHARCOAL} strokeWidth="0.8" />
          {/* Visor sunglasses in onyx charcoal */}
          <rect x="7" y="14" width="18" height="5.5" rx="2.5" fill={P.CHARCOAL} stroke={P.CHARCOAL} strokeWidth="0.5" />
          {/* Angular glare reflections in silver white */}
          <ellipse cx="12" cy="16.5" rx="2.5" ry="1.2" fill={P.WHITE_SILVER} />
          <ellipse cx="20" cy="16.5" rx="2.5" ry="1.2" fill={P.WHITE_SILVER} />
          {/* Ninja collar in accent */}
          <path d="M10 27 L16 33 L22 27 Z" fill={activeAccent} stroke={P.CHARCOAL} strokeWidth="1" />
          </g>
        </svg>
      );

    case 'pin':
    default:
      return (
        <svg viewBox="0 0 28 32" className={`${className} filter drop-shadow`}>
          {/* Pedestal ring: 8 brown segments separated by small gaps (so the rotation is visible).
              The whole group turns around the ring centre (14, 20) while it is the owner's turn. */}
          {/* Ring is drawn at 85% size around its own centre (14, 20) */}
          <g transform="translate(14 20) scale(0.85) translate(-14 -20)">
          <g
            className={spinRing ? 'pin-ring-spin' : undefined}
            style={
              spinRing
                ? { transformOrigin: '14px 20px', animationDuration: `${PIN_RING_SPIN_MS}ms`, animationDelay: `${spinDelayRef.current}ms` }
                : undefined
            }
          >
            {/* Charcoal outline (slightly longer/wider dashes so the brown segments keep a dark border) */}
            <circle
              cx="14"
              cy="20"
              r="7.8"
              fill="none"
              stroke={P.CHARCOAL}
              strokeWidth="4"
              strokeDasharray="4.6 1.525"
              strokeDashoffset="0.3"
            />
            {/* Brown ring segments */}
            <circle
              cx="14"
              cy="20"
              r="7.8"
              fill="none"
              stroke={P.RING_BROWN}
              strokeWidth="2.8"
              strokeDasharray="4 2.125"
            />
            {/* 3D highlight on the first part of each segment */}
            <circle
              cx="14"
              cy="20"
              r="7.8"
              fill="none"
              stroke={P.RING_BROWN_LIGHT}
              strokeWidth="0.9"
              strokeDasharray="2.4 3.725"
              strokeDashoffset="-0.8"
              opacity="0.85"
            />
          </g>
          </g>

          {/* Upright Teardrop pin body in silver white with charcoal outline */}
          <path
            d="M 14 2 C 9.58 2 6 5.58 6 10 C 6 15.8 14 23.5 14 23.5 S 22 15.8 22 10 C 22 5.58 18.42 2 14 2 Z"
            fill={P.WHITE_SILVER}
            stroke={P.CHARCOAL}
            strokeWidth="1.6"
          />
          {/* Center color dot in active color (enlarged for vivid color clarity) */}
          <circle
            cx="14"
            cy="10"
            r="5.8"
            fill={activeFill}
            stroke={P.CHARCOAL}
            strokeWidth="0.8"
          />
          {/* Highlight specular dot */}
          <circle cx="12" cy="8" r="1.5" fill={P.WHITE_SILVER} opacity="0.9" />
        </svg>
      );
  }
};
