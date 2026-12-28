import React, { useState, useEffect, useCallback } from 'react';
import { firstSeatName, seatNameForSave } from '../utils/ownerSeat';
import { Player, PlayerColor, GameRules, SavedGame, TokenId, BoardTheme } from '../types/ludo';
import { soundEngine } from '../utils/soundEngine';
import { TokenPreviewSVG, NINE_TOKEN_COLORS, normalizeTokenHex } from './TokenPreviewSVG';
import { CircleHelp, Dices, Palette, Play, Shield, Swords, Trophy } from 'lucide-react';
import { FOCUS_RING, GlassPanel, SectionHeader, IconButton, Modal, PrimaryButton, SetupShell, withClick } from './SetupUI';

interface PassNPlayTeamUpSetupScreenProps {
  onBack: () => void;
  onStartGame: (players: Player[], rules: GameRules) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  selectedToken?: TokenId;
  boardTheme?: BoardTheme;
  onLoadSavedGame?: (savedGame: SavedGame) => void;
}

export type TeamUpPlayerKey = 'p1' | 'p3' | 'p2' | 'p4';

const STORAGE_KEY_TEAMUP_NAMES = 'ludo_pnp_teamup_names';
const STORAGE_KEY_TEAMUP_COLORS = 'ludo_pnp_teamup_colors';
const STORAGE_KEY_FRIENDLY_KILL = 'ludo_pnp_teamup_friendly_kill';

// Default initial colors matching classic quadrant standards:
// Team A: Blue (P1) & Green (P3)
// Team B: Red (P2) & Yellow (P4)
export const DEFAULT_TEAMUP_COLORS: Record<TeamUpPlayerKey, string> = {
  p1: '#3a72db', // Royal Blue
  p3: '#78f62f', // Green
  p2: '#ff0000', // Red
  p4: '#ffff00', // Yellow
};

/** Earlier Team Up defaults that were not in the palette; saved ones become the matching palette colour. */
const OLD_DEFAULT_COLORS: Record<string, string> = { '#b21919': '#ff0000', '#e6cc46': '#ffff00' };

const TEAMS: { name: string; players: TeamUpPlayerKey[]; chip: string }[] = [
  { name: 'Team A', players: ['p1', 'p3'], chip: 'border-sky-300/40 bg-sky-400/20 text-sky-200' },
  { name: 'Team B', players: ['p2', 'p4'], chip: 'border-rose-300/40 bg-rose-400/20 text-rose-200' },
];

const HELP_ITEMS = [
  { Icon: Swords, title: '2 vs 2', text: 'Team A (P1 + P3) plays Team B (P2 + P4). Turns go P1, P2, P3, P4.' },
  {
    Icon: Shield,
    title: 'Friendly kill',
    text: 'On: landing on a teammate\u2019s token sends it back to base. Off: teammates share the cell safely.',
  },
  { Icon: Trophy, title: 'How to win', text: 'The first team to bring all 8 of its tokens home wins.' },
];

export const PassNPlayTeamUpSetupScreen: React.FC<PassNPlayTeamUpSetupScreenProps> = ({
  onBack,
  onStartGame,
  soundEnabled,
  onToggleSound,
  selectedToken = 'pin',
  boardTheme = 'classic',
}) => {
  // Player Names: P1 (Team A), P3 (Team A), P2 (Team B), P4 (Team B)
  const [playerNames, setPlayerNames] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TEAMUP_NAMES);
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...parsed, p1: firstSeatName(parsed?.p1) };
      }
    } catch { }
    return {
      p1: firstSeatName(undefined),
      p3: 'Player 3',
      p2: 'Player 2',
      p4: 'Player 4',
    };
  });

  // Player Token Colors from the 9-Color Palette (Strictly 4 distinct colors)
  const [playerColors, setPlayerColors] = useState<Record<TeamUpPlayerKey, string>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TEAMUP_COLORS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.p1 && parsed.p3 && parsed.p2 && parsed.p4) {
          (['p1', 'p3', 'p2', 'p4'] as TeamUpPlayerKey[]).forEach(k => {
            if (typeof parsed[k] === 'string') {
              const hex = normalizeTokenHex(parsed[k]);
              parsed[k] = OLD_DEFAULT_COLORS[hex] ?? hex;
            }
          });
          const values = [parsed.p1, parsed.p3, parsed.p2, parsed.p4];
          if (new Set(values.map((v: string) => v.toLowerCase())).size === 4) {
            return parsed;
          }
        }
      }
    } catch { }
    return DEFAULT_TEAMUP_COLORS;
  });

  // Friendly Kill Checkbox: default true (checked matching screenshot)
  const [friendlyKill, setFriendlyKill] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_FRIENDLY_KILL);
      if (saved !== null) return saved === 'true';
    } catch { }
    return true;
  });

  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);
  const [activePickerPlayer, setActivePickerPlayer] = useState<TeamUpPlayerKey | null>(null);
  const [isShuffling, setIsShuffling] = useState<boolean>(false);

  const closeHelp = useCallback(() => {
    soundEngine.playButtonClick();
    setShowHelpModal(false);
  }, []);
  const closePicker = useCallback(() => {
    soundEngine.playButtonClick();
    setActivePickerPlayer(null);
  }, []);

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TEAMUP_NAMES, JSON.stringify({ ...playerNames, p1: seatNameForSave(playerNames.p1 ?? '') }));
      localStorage.setItem(STORAGE_KEY_TEAMUP_COLORS, JSON.stringify(playerColors));
      localStorage.setItem(STORAGE_KEY_FRIENDLY_KILL, friendlyKill.toString());
    } catch { }
  }, [playerNames, playerColors, friendlyKill]);

  const handleNameChange = (key: string, value: string) => {
    setPlayerNames(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleShuffleColors = () => {
    soundEngine.playDiceRollSound();
    setIsShuffling(true);

    // Randomize 4 distinct colors for all 4 team players from the 9-Color Palette
    const shuffled = [...NINE_TOKEN_COLORS].sort(() => Math.random() - 0.5);
    setPlayerColors({
      p1: shuffled[0].hex,
      p2: shuffled[1].hex,
      p3: shuffled[2].hex,
      p4: shuffled[3].hex,
    });

    setTimeout(() => {
      setIsShuffling(false);
    }, 700);
  };

  const handleToggleFriendlyKill = () => {
    soundEngine.playButtonClick();
    setFriendlyKill(prev => !prev);
  };

  /** The player currently using a palette colour, if any. */
  const ownerOf = (hex: string) =>
    (Object.keys(playerColors) as TeamUpPlayerKey[]).find(k => normalizeTokenHex(playerColors[k]) === normalizeTokenHex(hex));

  const getPlayerMeta = (playerKey: TeamUpPlayerKey) => {
    const isTeamA = playerKey === 'p1' || playerKey === 'p3';
    const defaultName =
      playerKey === 'p1' ? 'Player 1' : playerKey === 'p3' ? 'Player 3' : playerKey === 'p2' ? 'Player 2' : 'Player 4';
    const name = playerNames[playerKey] || defaultName;
    const currentColor = playerColors[playerKey];
    const colorOption = NINE_TOKEN_COLORS.find(c => c.hex.toLowerCase() === normalizeTokenHex(currentColor));
    return {
      name,
      teamLabel: isTeamA ? 'Team A' : 'Team B',
      currentColor,
      colorName: colorOption?.name || 'Custom',
    };
  };

  const handleOpenColorPicker = (key: TeamUpPlayerKey) => {
    soundEngine.playButtonClick();
    setActivePickerPlayer(key);
  };

  /** Gives the colour to the player being edited; a colour already in use is swapped, so all 4 stay distinct. */
  const handleSelectColor = (newHex: string) => {
    if (!activePickerPlayer) return;
    soundEngine.playButtonClick();
    const owner = ownerOf(newHex);
    setPlayerColors(prev => ({
      ...prev,
      ...(owner ? { [owner]: prev[activePickerPlayer] } : {}),
      [activePickerPlayer]: newHex,
    }));
    setActivePickerPlayer(null);
  };

  // Build Team Up Players (2v2) with selected token colors
  // Team A: P1 & P3
  // Team B: P2 & P4
  const buildTeamUpPlayers = (oneTokenOut: boolean): Player[] => {
    const createInitialPawns = (color: PlayerColor) => [
      { id: 0, color, step: oneTokenOut ? 0 : -1, isHome: false },
      { id: 1, color, step: -1, isHome: false },
      { id: 2, color, step: -1, isHome: false },
      { id: 3, color, step: -1, isHome: false },
    ];

    return [
      {
        id: 'p-blue',
        name: playerNames.p1 || 'Player 1',
        color: 'BLUE',
        tokenColorHex: playerColors.p1,
        tokenId: selectedToken,
        avatar: '🐉',
        team: 'TEAM_A',
        pawns: createInitialPawns('BLUE'),
        hasCaptured: false,
        consecutiveSixes: 0,
        rank: null,
        isActive: true,
      },
      {
        id: 'p-red',
        name: playerNames.p2 || 'Player 2',
        color: 'RED',
        tokenColorHex: playerColors.p2,
        tokenId: selectedToken,
        avatar: '🦁',
        team: 'TEAM_B',
        pawns: createInitialPawns('RED'),
        hasCaptured: false,
        consecutiveSixes: 0,
        rank: null,
        isActive: true,
      },
      {
        id: 'p-green',
        name: playerNames.p3 || 'Player 3',
        color: 'GREEN',
        tokenColorHex: playerColors.p3,
        tokenId: selectedToken,
        avatar: '🐯',
        team: 'TEAM_A',
        pawns: createInitialPawns('GREEN'),
        hasCaptured: false,
        consecutiveSixes: 0,
        rank: null,
        isActive: true,
      },
      {
        id: 'p-yellow',
        name: playerNames.p4 || 'Player 4',
        color: 'YELLOW',
        tokenColorHex: playerColors.p4,
        tokenId: selectedToken,
        avatar: '🦅',
        team: 'TEAM_B',
        pawns: createInitialPawns('YELLOW'),
        hasCaptured: false,
        consecutiveSixes: 0,
        rank: null,
        isActive: true,
      },
    ];
  };

  const handleStartTeamUpGame = (oneTokenOut: boolean) => {
    soundEngine.playGameStartSound();
    const finalPlayers = buildTeamUpPlayers(oneTokenOut);
    const rules: GameRules = {
      openOnSixOnly: true,
      mustCaptureToEnterHome: false,
      threeSixesForfeit: true,
      bonusOnCapture: true,
      bonusOnHomeReach: true,
      safeZoneMode: 'standard',
      pawnSpeedMs: 250,
      autoMoveSingleLegal: true,
      friendlyKill,
      oneTokenOut,
    };
    onStartGame(finalPlayers, rules);
  };

  const pickerMeta = activePickerPlayer ? getPlayerMeta(activePickerPlayer) : null;

  const renderPlayerRow = (key: TeamUpPlayerKey) => {
    const meta = getPlayerMeta(key);
    const seat = `Player ${key.slice(1)}`;
    return (
      <div key={key} className="flex items-center gap-2 p-1.5 rounded-xl border border-white/10 bg-white/5">
        <button
          type="button"
          onClick={() => handleOpenColorPicker(key)}
          aria-label={`Change ${seat} token colour, now ${meta.colorName}`}
          title="Change token colour"
          className={`relative flex items-center justify-center w-12 h-12 shrink-0 rounded-lg border bg-slate-950/50 hover:bg-white/10 active:scale-95 transition duration-150 cursor-pointer ${FOCUS_RING}`}
          style={{ borderColor: meta.currentColor }}
        >
          <TokenPreviewSVG customHex={meta.currentColor} tokenType={selectedToken} className="w-8 h-10" />
          <span
            className="absolute -top-1.5 -right-1.5 flex items-center justify-center w-4 h-4 rounded-full bg-[var(--ui-arcade-g2)] text-[var(--text-dark)]"
            aria-hidden="true"
          >
            <Palette className="w-2.5 h-2.5 stroke-[2.5]" />
          </span>
        </button>

        <input
          type="text"
          value={playerNames[key] ?? seat}
          onChange={e => handleNameChange(key, e.target.value)}
          maxLength={14}
          autoComplete="off"
          aria-label={`${seat} name`}
          placeholder={seat}
          className={`flex-1 min-w-0 h-11 px-2.5 rounded-lg border border-white/15 bg-slate-950/50 text-[13px] font-bold text-white placeholder:text-white/40 focus:border-[var(--ui-arcade-g2)] ${FOCUS_RING}`}
        />
      </div>
    );
  };

  const renderTeam = (team: (typeof TEAMS)[number]) => (
    <div role="group" aria-label={team.name} className="flex flex-col gap-1.5">
      <span className={`self-start px-2 py-0.5 rounded-full border text-[11px] font-black uppercase tracking-wider ${team.chip}`}>
        {team.name}
      </span>
      {team.players.map(renderPlayerRow)}
    </div>
  );

  return (
    <SetupShell
      title="Team Up"
      onBack={onBack}
      backLabel="Back"
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      footer={
        <div className="flex justify-center">
          <PrimaryButton onClick={() => handleStartTeamUpGame(false)} className="!h-10 px-8 !text-xs">
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            Play
          </PrimaryButton>
        </div>
      }
      overlays={
        <>
          {showHelpModal && (
            <Modal title="Team Up rules" onClose={closeHelp}>
              <ul className="flex flex-col gap-2">
                {HELP_ITEMS.map(({ Icon, title, text }) => (
                  <li key={title} className="flex gap-2.5 p-2.5 rounded-xl border border-white/10 bg-white/5">
                    <Icon className="w-4 h-4 mt-0.5 shrink-0 text-[var(--ui-arcade-g1)]" aria-hidden="true" />
                    <div className="min-w-0">
                      <h4 className="text-[13px] font-extrabold text-white">{title}</h4>
                      <p className="text-xs leading-relaxed text-white/75">{text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Modal>
          )}

          {activePickerPlayer && pickerMeta && (
            <Modal title="Token colour" onClose={closePicker}>
              <p className="mb-3 text-xs leading-relaxed text-white/75">
                Choosing for <b className="text-white">{pickerMeta.name}</b> ({pickerMeta.teamLabel}). Pick a taken
                colour to swap with that player.
              </p>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Token colours">
                {NINE_TOKEN_COLORS.map(opt => {
                  const owner = ownerOf(opt.hex);
                  const isCurrent = owner === activePickerPlayer;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectColor(opt.hex)}
                      aria-pressed={isCurrent}
                      aria-label={`${opt.name}${isCurrent ? ', current colour' : owner ? `, swap with ${getPlayerMeta(owner).name}` : ''}`}
                      className={`relative flex flex-col items-center justify-center gap-1 h-[5.25rem] rounded-xl border transition duration-150 cursor-pointer active:scale-95 ${FOCUS_RING} ${
                        owner ? 'bg-white/15' : 'border-white/15 bg-white/5 hover:bg-white/10 hover:border-white/30'
                      } ${isCurrent ? 'ring-2 ring-[var(--ui-arcade-g1)]' : ''}`}
                      style={owner ? { borderColor: opt.hex } : undefined}
                    >
                      <TokenPreviewSVG customHex={opt.hex} tokenType={selectedToken} className="w-9 h-11" />
                      <span className={`text-[11px] font-bold leading-none ${owner ? 'text-white' : 'text-white/70'}`}>
                        {opt.name}
                      </span>
                      {owner && (
                        <span
                          className="absolute -top-1.5 -right-1.5 flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-[var(--ui-arcade-g2)] text-[9px] font-black leading-none text-[var(--text-dark)]"
                          aria-hidden="true"
                        >
                          {owner.toUpperCase()}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </Modal>
          )}
        </>
      }
    >
      {/* ---- Teams: names + token colours ---- */}
      <GlassPanel className="p-3">
        <SectionHeader
          id="teams-heading"
          title="Teams"
          hint="Tap a token to change its colour"
          action={
            <div className="flex items-center gap-1.5">
              <IconButton label="Shuffle colours" onClick={handleShuffleColors} className="!w-8 !h-8">
                <Dices className={`w-4 h-4 ${isShuffling ? 'animate-spin' : ''}`} />
              </IconButton>
              <IconButton label="Team Up rules" onClick={withClick(() => setShowHelpModal(true))} className="!w-8 !h-8">
                <CircleHelp className="w-4 h-4" />
              </IconButton>
            </div>
          }
        />

        {renderTeam(TEAMS[0])}
        <div className="flex items-center gap-2 my-2.5" aria-hidden="true">
          <span className="flex-1 h-px bg-white/15" />
          <span className="text-[11px] font-black tracking-wider text-[var(--ui-arcade-g1)]">VS</span>
          <span className="flex-1 h-px bg-white/15" />
        </div>
        {renderTeam(TEAMS[1])}
      </GlassPanel>

      {/* ---- Friendly kill ---- */}
      <GlassPanel>
        <button
          type="button"
          role="switch"
          aria-checked={friendlyKill}
          onClick={handleToggleFriendlyKill}
          className={`flex items-center justify-between gap-3 w-full p-3 rounded-2xl text-left cursor-pointer ${FOCUS_RING}`}
        >
          <span className="min-w-0">
            <span className="block text-[13px] font-black uppercase tracking-wider text-[var(--ui-arcade-g1)]">
              Friendly kill
            </span>
            <span className="block text-[11px] leading-tight text-white/60">
              {friendlyKill ? 'Teammates can capture each other' : 'Teammates share a cell safely'}
            </span>
          </span>
          <span
            className={`relative w-11 h-6 shrink-0 rounded-full border transition duration-150 ${
              friendlyKill ? 'border-[var(--ui-arcade-g2)] bg-[var(--ui-arcade-g2)]' : 'border-white/20 bg-white/10'
            }`}
            aria-hidden="true"
          >
            <span
              className={`absolute top-0.5 left-0.5 w-[1.125rem] h-[1.125rem] rounded-full bg-white shadow transition-transform duration-150 ${
                friendlyKill ? 'translate-x-5' : ''
              }`}
            />
          </span>
        </button>
      </GlassPanel>
    </SetupShell>
  );
};
