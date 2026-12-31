import React, { useState, useEffect } from 'react';
import { firstSeatName, seatNameForSave } from '../utils/ownerSeat';
import { Player, PlayerColor, GameRules, TokenId, BoardTheme } from '../types/ludo';
import { soundEngine } from '../utils/soundEngine';
import {
  TokenPreviewSVG,
  NINE_TOKEN_COLORS,
  normalizeTokenHex,
} from './TokenPreviewSVG';
import { Check, Bot, Dices, Play, ArrowRightLeft, AlertCircle } from 'lucide-react';
import { CLOCKWISE_FROM_YELLOW, getBotMatchSeats, getBotName } from '../utils/botSeating';
import { FOCUS_RING, GlassPanel, SectionHeader, IconButton, Segmented, PrimaryButton, SetupShell } from './SetupUI';

interface PassNPlayClassicSetupScreenProps {
  onBack: () => void;
  onStartGame: (players: Player[], rules: GameRules) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  selectedToken?: TokenId;
  boardTheme?: BoardTheme;
  /** Vs Computer: at least this many seats are always computer-controlled (0 = normal Pass & Play) */
  minBots?: number;
  /** False in Pass & Play Classic: that match against the computer is the Vs Computer mode. */
  allowBots?: boolean;
}

// Storage keys for persisting user choices across reloads
const STORAGE_KEY_CLASSIC_COUNT = 'ludo_pnp_classic_playercount';
const STORAGE_KEY_CLASSIC_HEXES = 'ludo_pnp_classic_selected_hexes';
const STORAGE_KEY_CLASSIC_NAMES = 'ludo_pnp_classic_names';
const STORAGE_KEY_CLASSIC_BOTS = 'ludo_pnp_classic_bot_count';
const STORAGE_KEY_CLASSIC_ACTIVE_SLOT = 'ludo_pnp_classic_active_slot';

export const PassNPlayClassicSetupScreen: React.FC<PassNPlayClassicSetupScreenProps> = ({
  onBack,
  onStartGame,
  soundEnabled,
  onToggleSound,
  selectedToken = 'pin',
  boardTheme = 'classic',
  minBots = 0,
  allowBots = true,
}) => {
  // Player Count: Maximum 4 players (only 2P, 3P, 4P supported; 5P & 6P strictly removed)
  const [playerCount, setPlayerCount] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CLASSIC_COUNT);
      if (saved && ['2', '3', '4'].includes(saved)) {
        return parseInt(saved, 10);
      }
    } catch { }
    return 2;
  });

  // Selected Token Color Hexes from the 9-Color Palette
  // For 2P: exactly 2 colors needed to play. For 3P: 3 colors. For 4P: 4 colors.
  const [selectedHexes, setSelectedHexes] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CLASSIC_HEXES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length >= 1 && parsed.length <= 4) {
          return parsed.map((h: string) => normalizeTokenHex(h)) as string[];
        }
      }
    } catch { }
    // Default 2P: Red & Purple seats
    return [normalizeTokenHex('var(--seat-red)'), normalizeTokenHex('var(--seat-purple)')];
  });

  // Active Player Slot being focused for color customization (0..playerCount-1)
  const [activePlayerSlot, setActivePlayerSlot] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CLASSIC_ACTIVE_SLOT);
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (parsed >= 0 && parsed <= 3) return parsed;
      }
    } catch { }
    return 0;
  });

  // Player Nicknames
  const [playerNames, setPlayerNames] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CLASSIC_NAMES);
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...parsed, p1: firstSeatName(parsed?.p1) };
      }
    } catch { }
    return {
      p1: firstSeatName(undefined),
      p2: 'Player 2',
      p3: 'Player 3',
      p4: 'Player 4',
    };
  });

  // AI Computer Bots Count (0 up to playerCount - 1), remembered for the modes that have computer players
  const [savedBotCount, setBotCount] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CLASSIC_BOTS);
      if (saved) return parseInt(saved, 10);
    } catch { }
    return 0;
  });

  const botCount = allowBots ? savedBotCount : 0;

  // Vs Computer always has at least `minBots` computer players
  useEffect(() => {
    if (minBots > 0 && savedBotCount < minBots) setBotCount(minBots);
  }, [minBots, savedBotCount]);

  const [rollingDiceIndex, setRollingDiceIndex] = useState<number | null>(null);

  // Synchronize choices to localStorage so reload keeps exact state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CLASSIC_COUNT, playerCount.toString());
      localStorage.setItem(STORAGE_KEY_CLASSIC_HEXES, JSON.stringify(selectedHexes));
      localStorage.setItem(STORAGE_KEY_CLASSIC_NAMES, JSON.stringify({ ...playerNames, p1: seatNameForSave(playerNames.p1 ?? '') }));
      localStorage.setItem(STORAGE_KEY_CLASSIC_BOTS, savedBotCount.toString());
      localStorage.setItem(STORAGE_KEY_CLASSIC_ACTIVE_SLOT, activePlayerSlot.toString());
    } catch { }
  }, [playerCount, selectedHexes, playerNames, savedBotCount, activePlayerSlot]);

  // Adjust selected colors when player count changes
  const handleSelectPlayerCount = (count: number) => {
    soundEngine.playButtonClick();
    setPlayerCount(count);

    if (savedBotCount >= count) {
      setBotCount(count - 1);
    }
    if (activePlayerSlot >= count) {
      setActivePlayerSlot(count - 1);
    }

    // Automatically adjust selected hexes to match count if needed
    setSelectedHexes(prev => {
      if (prev.length === count) return prev;
      if (prev.length > count) {
        return prev.slice(0, count);
      } else {
        const next = [...prev];
        for (const item of NINE_TOKEN_COLORS) {
          if (!next.includes(item.hex)) {
            next.push(item.hex);
            if (next.length === count) break;
          }
        }
        return next;
      }
    });
  };

  /**
   * Handle Click on any of the 9 Color Token Boxes:
   * 1. If color is ALREADY selected:
   *    - Clicking it deselects it!
   *    - If count drops below playerCount, Play buttons are disabled.
   * 2. If color is NOT selected:
   *    - If selectedHexes.length < playerCount: adds it (enabling Play once exact quota is reached).
   *    - If selectedHexes.length === playerCount: replaces the active slot color with this one!
   */
  const handleColorBoxClick = (hex: string) => {
    soundEngine.playButtonClick();
    const existingIndex = selectedHexes.indexOf(hex);

    if (existingIndex !== -1) {
      // Toggle off / Deselect
      setSelectedHexes(prev => prev.filter(h => h !== hex));
      // Focus on the deselected slot
      if (existingIndex < playerCount) {
        setActivePlayerSlot(existingIndex);
      }
      return;
    }

    // Color is not selected:
    if (selectedHexes.length < playerCount) {
      // Add to open slot
      setSelectedHexes(prev => [...prev, hex]);
      setActivePlayerSlot(selectedHexes.length);
    } else {
      // Quota is full: replace active slot's color
      setSelectedHexes(prev => {
        const next = [...prev];
        const targetSlot = Math.min(activePlayerSlot, playerCount - 1);
        next[targetSlot] = hex;
        return next;
      });
      // Advance focus to next slot
      setActivePlayerSlot(prev => (prev + 1) % playerCount);
    }
  };

  // Swap colors between Player 1 & Player 2
  const handleSwapPlayerColors = () => {
    soundEngine.playButtonClick();
    setSelectedHexes(prev => {
      if (prev.length < 2) return prev;
      const next = [...prev];
      const temp = next[0];
      next[0] = next[1];
      next[1] = temp;
      return next;
    });
  };

  const handleNameChange = (key: string, value: string) => {
    setPlayerNames(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleDiceRollPreview = (idx: number) => {
    soundEngine.playDiceRollSound();
    setRollingDiceIndex(idx);

    // Randomize distinct colors for all active players from the 9-Color Palette
    const shuffled = [...NINE_TOKEN_COLORS].sort(() => Math.random() - 0.5);
    const newHexes = shuffled.slice(0, playerCount).map(c => c.hex);
    setSelectedHexes(newHexes);

    setTimeout(() => {
      setRollingDiceIndex(null);
    }, 700);
  };

  const handleSelectBots = (count: number) => {
    soundEngine.playButtonClick();
    setBotCount(Math.max(minBots, count));
  };

  // Exact Quota Rule:
  // For 2P: exactly 2 colors must be selected.
  // For 3P: exactly 3 colors.
  // For 4P: exactly 4 colors.
  // If not selected, the Play button will NOT work!
  const isExactQuotaMet = selectedHexes.length === playerCount;

  // Build active players array for game engine
  const buildPlayers = (oneTokenOut: boolean): Player[] => {
    const avatarList = ['🦁', '🐯', '🦅', '🐉'];
    const quadrantColors: PlayerColor[] =
      playerCount === 2 ? ['RED', 'YELLOW'] : ['RED', 'GREEN', 'YELLOW', 'BLUE'];

    const createInitialPawns = (color: PlayerColor) => [
      { id: 0, color, step: oneTokenOut ? 0 : -1, isHome: false },
      { id: 1, color, step: -1, isHome: false },
      { id: 2, color, step: -1, isHome: false },
      { id: 3, color, step: -1, isHome: false },
    ];

    // With any computer player (Vs Computer, or bots added in Pass & Play) the seats are fixed:
    // the first human is always bottom-right, humans take opposite corners and so do the bots (see botSeating).
    // Players are then listed in clockwise seat order from YELLOW, so turns go around the board.
    // Without bots the seats stay as before. Token colours stay as chosen.
    const humanCount = playerCount - botCount;
    const botSeats = botCount > 0 ? getBotMatchSeats(playerCount, botCount) : null;

    const list = Array.from({ length: playerCount }).map((_, idx) => {
      const isBot = idx >= humanCount;
      const key = `p${idx + 1}`;
      const chosenHex = selectedHexes[idx] || NINE_TOKEN_COLORS[idx].hex;
      const name = isBot ? getBotName(idx - humanCount, botCount) : (playerNames[key]?.trim() || (idx === 0 ? firstSeatName(undefined) : `Player ${idx + 1}`));
      const quadrantColor = botSeats
        ? (isBot ? botSeats.bots[idx - humanCount] : botSeats.humans[idx])
        : quadrantColors[idx % quadrantColors.length];

      return {
        id: `p-${idx + 1}-${quadrantColor.toLowerCase()}`,
        name,
        color: quadrantColor,
        tokenColorHex: chosenHex,
        tokenId: selectedToken,
        avatar: avatarList[idx % avatarList.length],
        pawns: createInitialPawns(quadrantColor),
        hasCaptured: false,
        consecutiveSixes: 0,
        rank: null,
        isActive: true,
        isAi: isBot,
      };
    });

    return botSeats
      ? [...list].sort((a, b) => CLOCKWISE_FROM_YELLOW.indexOf(a.color) - CLOCKWISE_FROM_YELLOW.indexOf(b.color))
      : list;
  };

  const handleStartClassicGame = (oneTokenOut: boolean) => {
    if (!isExactQuotaMet) return; // Strict guard: Play button does not work if quota not met
    soundEngine.playGameStartSound();
    const finalPlayers = buildPlayers(oneTokenOut);
    const rules: GameRules = {
      openOnSixOnly: true,
      mustCaptureToEnterHome: false,
      threeSixesForfeit: true,
      bonusOnCapture: true,
      bonusOnHomeReach: true,
      safeZoneMode: 'standard',
      pawnSpeedMs: 250,
      autoMoveSingleLegal: true,
      oneTokenOut,
    };
    onStartGame(finalPlayers, rules);
  };

  const colorOf = (hex?: string) =>
    hex ? NINE_TOKEN_COLORS.find(c => c.hex.toLowerCase() === normalizeTokenHex(hex)) : undefined;

  const missing = playerCount - selectedHexes.length;
  /** "Player 2", or the bot's automatic name ("Bot", "Bot 1", ...) for a computer seat */
  const slotLabel = (idx: number) =>
    idx >= playerCount - botCount ? getBotName(idx - (playerCount - botCount), botCount) : `Player ${idx + 1}`;
  const botOptions = Array.from({ length: playerCount }, (_, i) => i).filter(n => n >= minBots);

  return (
    <SetupShell
      title={minBots > 0 ? 'Vs Computer' : 'Players'}
      onBack={onBack}
      backLabel="Back"
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      footer={
        <div className="flex justify-center">
          <PrimaryButton
            onClick={() => handleStartClassicGame(false)}
            disabled={!isExactQuotaMet}
            className="!h-10 px-8 !text-xs"
          >
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            Play
          </PrimaryButton>
        </div>
      }
    >
      {/* ---- Match: number of players + computer seats (where allowed) ---- */}
      <GlassPanel className="p-3 flex flex-col gap-3">
        <div>
          <SectionHeader id="count-heading" title="Players" hint="How many are playing?" />
          <Segmented
            label="Number of players"
            options={[2, 3, 4]}
            value={playerCount}
            onChange={handleSelectPlayerCount}
            render={n => `${n}P`}
          />
        </div>

        {allowBots && <div>
          <SectionHeader
            id="bots-heading"
            title="Computer players"
            hint={minBots > 0 ? 'At least one seat is the computer' : 'Seats played by the computer'}
            action={<Bot className="w-4 h-4 text-gold" aria-hidden="true" />}
          />
          <Segmented
            label="Number of computer players"
            options={botOptions}
            value={Math.max(botCount, minBots)}
            onChange={n => { soundEngine.playButtonClick(); handleSelectBots(n); }}
          />
        </div>}
      </GlassPanel>

      {/* ---- Token colours ---- */}
      <GlassPanel className="p-3">
        <SectionHeader
          id="colors-heading"
          title="Token colours"
          hint={`Choose ${playerCount} - editing ${slotLabel(activePlayerSlot)}`}
          action={
            <div className="flex items-center gap-1.5">
              {playerCount === 2 && selectedHexes.length === 2 && (
                <IconButton label="Swap Player 1 and Player 2 colours" onClick={handleSwapPlayerColors} className="!w-8 !h-8">
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                </IconButton>
              )}
              <IconButton label="Shuffle colours" onClick={() => handleDiceRollPreview(activePlayerSlot)} className="!w-8 !h-8">
                <Dices className={`w-4 h-4 ${rollingDiceIndex !== null ? 'animate-spin' : ''}`} />
              </IconButton>
            </div>
          }
        />

        <div className="grid grid-cols-3 gap-1.5" role="group" aria-labelledby="colors-heading">
          {NINE_TOKEN_COLORS.map(opt => {
            const assignedIndex = selectedHexes.indexOf(opt.hex);
            const isSelected = assignedIndex !== -1;
            const isTargetSlot = isSelected && assignedIndex === activePlayerSlot;
            const isBotSlot = assignedIndex >= playerCount - botCount;
            const seatLabel = isBotSlot ? (botCount > 1 ? `B${assignedIndex - (playerCount - botCount) + 1}` : 'BOT') : `P${assignedIndex + 1}`;

            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleColorBoxClick(opt.hex)}
                aria-pressed={isSelected}
                aria-label={`${opt.name}${isSelected ? `, ${slotLabel(assignedIndex)}` : ''}`}
                className={`relative flex flex-col items-center justify-center gap-1 h-[5.25rem] rounded-xl border transition duration-150 cursor-pointer active:scale-95 ${FOCUS_RING} ${
                  isSelected ? 'bg-ink/15' : 'border-ink/15 bg-ink/5 hover:bg-ink/10 hover:border-ink/30'
                } ${isTargetSlot ? 'ring-2 ring-gold' : ''}`}
                style={isSelected ? { borderColor: opt.hex } : undefined}
              >
                <TokenPreviewSVG
                  customHex={opt.hex}
                  tokenType={selectedToken}
                  className={`w-9 h-11 transition-opacity ${isSelected ? '' : 'opacity-80'}`}
                />
                <span className={`text-[11px] font-bold leading-none ${isSelected ? 'text-ink' : 'text-ink/70'}`}>
                  {opt.name}
                </span>
                {isSelected && (
                  <span
                    className="absolute -top-1.5 -right-1.5 flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-[var(--ui-arcade-g2)] text-[9px] font-black leading-none text-[var(--text-dark)]"
                    aria-hidden="true"
                  >
                    {seatLabel}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p
          role="status"
          className={`mt-2.5 flex items-center gap-1.5 text-[11px] font-bold ${
            isExactQuotaMet ? 'text-emerald-300 light:text-emerald-800' : 'text-gold'
          }`}
        >
          {isExactQuotaMet ? (
            <><Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" /> All {playerCount} colours chosen</>
          ) : (
            <><AlertCircle className="w-3.5 h-3.5" aria-hidden="true" /> Pick {missing} more {missing === 1 ? 'colour' : 'colours'} to play</>
          )}
        </p>
      </GlassPanel>

      {/* ---- Player names ---- */}
      <GlassPanel className="p-3">
        <SectionHeader id="names-heading" title="Names" />
        <div className="flex flex-col gap-1.5">
          {Array.from({ length: playerCount }).map((_, idx) => {
            const assignedHex = selectedHexes[idx];
            const colorOption = colorOf(assignedHex);
            const key = `p${idx + 1}`;
            const isTargetSlot = activePlayerSlot === idx;
            const isBot = idx >= (playerCount - botCount);

            return (
              <div
                key={idx}
                onClick={() => setActivePlayerSlot(idx)}
                className={`flex items-center gap-2 p-1.5 rounded-xl border transition duration-150 cursor-pointer ${
                  isTargetSlot ? 'border-[var(--ui-arcade-g2)] bg-ink/10' : 'border-ink/10 bg-ink/5 hover:bg-ink/10'
                }`}
              >
                <span
                  className="flex items-center justify-center w-12 h-12 shrink-0 rounded-lg border bg-ui-950/50"
                  style={{ borderColor: colorOption ? colorOption.hex : undefined }}
                  title={colorOption ? `${colorOption.name} token` : 'No colour chosen'}
                >
                  {assignedHex ? (
                    <TokenPreviewSVG customHex={assignedHex} tokenType={selectedToken} className="w-8 h-10" />
                  ) : (
                    <span className="text-xs font-black text-ink/50 light:text-ink/65" aria-hidden="true">+</span>
                  )}
                </span>

                <div className="relative flex-1 min-w-0">
                  <input
                    type="text"
                    value={isBot ? slotLabel(idx) : (playerNames[key] ?? `Player ${idx + 1}`)}
                    onChange={e => handleNameChange(key, e.target.value)}
                    onFocus={() => setActivePlayerSlot(idx)}
                    readOnly={isBot}
                    maxLength={14}
                    autoComplete="off"
                    aria-label={isBot ? `${slotLabel(idx)}, computer player, name is automatic` : `Player ${idx + 1} name`}
                    placeholder={`Player ${idx + 1}`}
                    className={`w-full h-11 px-2.5 ${isBot ? 'pr-11 cursor-default text-ink/75' : ''} rounded-lg border border-ink/15 bg-ui-950/50 text-[13px] font-bold text-ink placeholder:text-ink/40 focus:border-[var(--ui-arcade-g2)] ${FOCUS_RING}`}
                  />
                  {isBot && (
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-sky-400/20 text-[9px] font-black tracking-wide text-sky-200 light:text-sky-800 pointer-events-none">
                      BOT
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </GlassPanel>
    </SetupShell>
  );
};
