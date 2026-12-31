import React, { useRef, useState } from 'react';
import { GameRules, SafeZoneMode } from '../types/ludo';
import {
  Camera,
  Dices,
  Gauge,
  Lock,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Shield,
  ShieldCheck,
  Snowflake,
  Sun,
  Swords,
  Trash2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';
import {
  AdminProfile,
  ADMIN_NAME_MAX_LENGTH,
  DEFAULT_CUSTOM_RULES,
  HOP_SPEED_OPTIONS,
  PROFILE_AVATARS,
  UNLOCK_OPTIONS,
  clearCustomRules,
  loadAdminProfile,
  loadCustomRules,
  normalizeCustomRules,
  saveAdminProfile,
  saveCustomRules,
} from '../utils/customSettings';
import { MAX_HAZARD_COUNT } from '../utils/boardCoordinates';
import { lockedAvatars } from '../utils/avatarShop';
import { loadUiMode, saveUiMode, UiMode } from '../utils/uiMode';
import { SnakeRulesPanel } from './SnakeRulesPanel';
import { BottomSheet } from './BottomSheet';

interface SetupModalProps {
  isOpen: boolean;
  onClose?: () => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
}

type Tab = 'settings' | 'rules' | 'snake';

/** `short` is shown on narrow phones so every tab fits on one line. */
const TABS: { id: Tab; label: string; short: string }[] = [
  { id: 'settings', label: 'General', short: 'General' },
  { id: 'rules', label: 'Pass & Play Rules', short: 'Pass & Play Rules' },
  { id: 'snake', label: 'Snake & Ladder Rules', short: 'Snake & Ladder' },
];

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--set-accent)]';

/** Downscale an uploaded picture to a small square JPEG data URL so it fits comfortably in localStorage. */
const readProfilePhoto = (file: File, size = 160): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the picture'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Not a valid picture'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        const side = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

/* ------------------------------------------------------------------ */
/* Building blocks                                                     */
/* ------------------------------------------------------------------ */

/** A titled group of rows (one card). */
const Section: React.FC<{ title: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, action, children }) => (
  <section className="flex flex-col gap-1.5">
    <div className="flex items-center justify-between px-1">
      <h3 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[var(--set-muted)]">{title}</h3>
      {action}
    </div>
    <div className="rounded-2xl border border-[var(--set-line)] bg-[var(--set-card)] divide-y divide-[var(--set-line)]">{children}</div>
  </section>
);

/** One row: icon tile, title + hint on the left, a control on the right; optional content below. */
const Row: React.FC<{
  icon?: React.ReactNode;
  title: string;
  hint?: string;
  control?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ icon, title, hint, control, children }) => (
  <div className="flex flex-col gap-2.5 px-3 py-3">
    <div className="flex items-center gap-3">
      {icon && (
        <span className="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--set-accent-soft)] text-[var(--set-accent-text)]" aria-hidden="true">
          {icon}
        </span>
      )}
      <div className="flex-1 min-w-0">
        <div className="text-[13px] font-extrabold leading-tight">{title}</div>
        {hint && <div className="text-[11px] leading-snug text-[var(--set-muted)]">{hint}</div>}
      </div>
      {control}
    </div>
    {children}
  </div>
);

const switchTrack = (on: boolean) =>
  `relative inline-flex items-center w-11 h-6 shrink-0 rounded-full transition-colors duration-200 cursor-pointer disabled:cursor-not-allowed ${FOCUS} ${
    on ? 'bg-[var(--set-on)]' : 'bg-[var(--set-field)] ring-1 ring-inset ring-[var(--set-line)]'
  }`;

const SwitchKnob: React.FC<{ on: boolean }> = ({ on }) => (
  <span
    className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition-transform duration-200 ${on ? 'translate-x-5' : ''}`}
    aria-hidden="true"
  />
);

/** On / off switch for a power. */
const OnOffButton: React.FC<{ on: boolean; onToggle: () => void; label: string }> = ({ on, onToggle, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    onClick={() => {
      soundEngine.playButtonClick();
      onToggle();
    }}
    className={switchTrack(on)}
  >
    <SwitchKnob on={on} />
  </button>
);

/** Equal-width choice buttons (one selected). */
function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 p-1 rounded-xl bg-[var(--set-field)]">
      {options.map(o => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            aria-pressed={active}
            onClick={() => {
              soundEngine.playButtonClick();
              onChange(o.value);
            }}
            className={`flex-1 min-w-0 h-8 px-1 rounded-lg text-[11px] font-extrabold truncate transition duration-150 cursor-pointer ${FOCUS} ${
              active ? 'bg-[var(--set-card)] text-[var(--set-accent-text)] shadow-[0_1px_4px_rgba(0,0,0,0.18)]' : 'text-[var(--set-muted)] hover:text-[var(--set-text)]'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** - [ n ] + counter for how many powers sit on the track (0..6). */
const CountStepper: React.FC<{
  value: number;
  disabled?: boolean;
  label: string;
  onChange: (next: number) => void;
}> = ({ value, disabled = false, label, onChange }) => {
  const step = `w-8 h-8 rounded-lg bg-[var(--set-field)] flex items-center justify-center disabled:opacity-35 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer ${FOCUS}`;
  return (
    <div className={`flex items-center gap-2 pl-11 transition-opacity ${disabled ? 'opacity-40' : ''}`}>
      <span className="text-[11px] font-bold text-[var(--set-muted)] flex-1">Number of {label}</span>
      <button
        type="button"
        disabled={disabled || value <= 0}
        onClick={() => {
          soundEngine.playButtonClick();
          onChange(value - 1);
        }}
        aria-label={`Decrease ${label}`}
        className={step}
      >
        <Minus className="w-4 h-4" />
      </button>
      <span className="w-7 text-center text-sm font-black tabular-nums" aria-live="polite" data-testid={`count-${label}`}>
        {value}
      </span>
      <button
        type="button"
        disabled={disabled || value >= MAX_HAZARD_COUNT}
        onClick={() => {
          soundEngine.playButtonClick();
          onChange(value + 1);
        }}
        aria-label={`Increase ${label}`}
        className={step}
      >
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Settings sheet                                                      */
/* ------------------------------------------------------------------ */

export const SetupModal: React.FC<SetupModalProps> = ({ isOpen, onClose, soundEnabled = true, onToggleSound }) => {
  const [activeTab, setActiveTab] = useState<Tab>('settings');
  const [mode, setMode] = useState<UiMode>(() => loadUiMode());
  const [profile, setProfile] = useState<AdminProfile>(() => loadAdminProfile());
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [rules, setRules] = useState<GameRules>(() => ({
    ...DEFAULT_CUSTOM_RULES,
    ...(loadCustomRules() ?? {}),
  }));
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [avatarHint, setAvatarHint] = useState(false);
  const locked = lockedAvatars();

  const close = () => {
    setAvatarHint(false);
    onClose?.();
  };

  const updateProfile = (patch: Partial<AdminProfile>) => {
    setProfile(prev => {
      const next = { ...prev, ...patch };
      saveAdminProfile(next);
      return next;
    });
  };

  const updateRules = (patch: Partial<GameRules>) => {
    setRules(prev => {
      const next = { ...prev, ...normalizeCustomRules({ ...prev, ...patch }) } as GameRules;
      saveCustomRules(next);
      return next;
    });
  };

  const changeMode = (next: UiMode) => {
    setMode(next);
    saveUiMode(next);
  };

  const handlePhotoPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readProfilePhoto(file);
      setPhotoError(null);
      updateProfile({ photo: dataUrl });
      soundEngine.playButtonClick();
    } catch {
      setPhotoError('Could not use that picture. Please pick another image.');
    }
  };

  const resetRules = () => {
    soundEngine.playButtonClick();
    clearCustomRules();
    setRules({ ...DEFAULT_CUSTOM_RULES });
  };

  const unlockRule = rules.pawnUnlock ?? (rules.openOnSixOnly ? 'SIX' : 'ONE_OR_SIX');
  const unlockHint = UNLOCK_OPTIONS.find(o => o.rule === unlockRule)?.hint ?? '';
  const speedHint = HOP_SPEED_OPTIONS.find(o => o.ms === rules.pawnSpeedMs)?.hint ?? 'Custom speed';

  const freezeOn = rules.freezeStarsEnabled !== false;
  const redOn = rules.redJumpEnabled !== false;
  const yellowOn = rules.yellowJumpEnabled !== false;

  const ghostButton = `flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-bold bg-[var(--set-field)] hover:opacity-90 active:scale-95 transition cursor-pointer ${FOCUS}`;

  return (
    <BottomSheet
      open={isOpen}
      onClose={close}
      title="Settings"
      subtitle="Saved automatically"
      icon={<img src="/ludo_logo.svg" alt="Ludo" className="w-9 h-9 shrink-0 rounded-xl shadow" />}
      className={`settings-${mode}`}
      style={{ backgroundImage: 'var(--set-surface)' }}
    >
      {/* Tabs */}
      <div role="tablist" aria-label="Settings sections" className="pb-3 pt-0.5">
        <div className="flex gap-1 p-1 rounded-xl bg-[var(--set-field)]">
          {TABS.map(t => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={t.label}
                onClick={() => {
                  soundEngine.playButtonClick();
                  setActiveTab(t.id);
                }}
                className={`flex-auto min-w-0 h-9 px-1.5 rounded-lg text-[11px] font-extrabold whitespace-nowrap truncate transition duration-150 cursor-pointer ${FOCUS} ${
                  active ? 'bg-[var(--set-card)] text-[var(--set-accent-text)] shadow-[0_1px_4px_rgba(0,0,0,0.18)]' : 'text-[var(--set-muted)] hover:text-[var(--set-text)]'
                }`}
              >
                <span className="@md:hidden">{t.short}</span>
                <span className="hidden @md:inline">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {activeTab === 'settings' ? (
          <>
            <Section title="Profile">
              <div className="flex items-center gap-3 px-3 py-3">
                <div
                  className="w-16 h-16 shrink-0 rounded-full p-[2px] shadow-[0_2px_8px_rgba(0,0,0,0.3)]"
                  style={{ backgroundImage: 'linear-gradient(145deg, var(--ui-arcade-g1), var(--ui-arcade-g2) 55%, var(--ui-arcade-g4))' }}
                  data-testid="profile-picture"
                >
                  <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center text-3xl bg-[var(--set-avatar-bg)]">
                    {profile.photo ? <img src={profile.photo} alt="Your profile" className="w-full h-full object-cover" /> : <span>{profile.avatar}</span>}
                  </div>
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <label htmlFor="admin-name" className="text-[11px] font-bold text-[var(--set-muted)]">
                    Player Name
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    value={profile.name}
                    maxLength={ADMIN_NAME_MAX_LENGTH}
                    onChange={e => updateProfile({ name: e.target.value })}
                    onBlur={() => {
                      if (!profile.name.trim()) updateProfile({ name: 'Admin' });
                    }}
                    className="w-full h-9 px-3 rounded-lg bg-[var(--set-field)] border border-[var(--set-line)] focus:border-[var(--set-accent)] text-sm font-bold text-[var(--set-text)] outline-none transition"
                    placeholder="Your name"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2 px-3 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[var(--set-muted)]">Profile Picture</span>
                  <div className="flex gap-1.5">
                    <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoPicked} data-testid="profile-photo-input" />
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playButtonClick();
                        fileInputRef.current?.click();
                      }}
                      className={ghostButton}
                    >
                      <Camera className="w-3.5 h-3.5" /> Change Photo
                    </button>
                    {profile.photo && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonClick();
                          setPhotoError(null);
                          updateProfile({ photo: null });
                        }}
                        className={ghostButton}
                        aria-label="Remove Photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {photoError && <p className="text-[11px] font-bold text-[var(--seat-red)]">{photoError}</p>}
                {avatarHint && <p className="text-[11px] font-bold text-[var(--set-muted)]" role="status">Win this avatar on the Daily Spin.</p>}
                <div className="grid grid-cols-5 gap-1.5">
                  {PROFILE_AVATARS.map(emoji => {
                    const selected = !profile.photo && profile.avatar === emoji;
                    const isLocked = locked.includes(emoji);
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonClick();
                          setAvatarHint(isLocked);
                          if (!isLocked) updateProfile({ avatar: emoji, photo: null });
                        }}
                        aria-label={isLocked ? `${emoji} avatar, locked` : `Use ${emoji} avatar`}
                        aria-pressed={selected}
                        className={`relative h-10 rounded-lg text-xl flex items-center justify-center border transition cursor-pointer active:scale-95 ${FOCUS} ${
                          selected ? 'border-[var(--set-accent)] bg-[var(--set-accent-soft)]' : 'border-transparent bg-[var(--set-field)]'
                        }`}
                      >
                        <span className={isLocked ? 'opacity-40' : ''}>{emoji}</span>
                        {isLocked && <Lock className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </Section>

            <Section title="Sound & Display">
              <Row
                icon={soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                title="Sound"
                hint="Game sounds and dice effects"
                control={
                  <button
                    type="button"
                    role="switch"
                    aria-checked={soundEnabled}
                    aria-label="Sound"
                    onClick={() => {
                      soundEngine.playButtonClick();
                      onToggleSound?.();
                    }}
                    className={switchTrack(soundEnabled)}
                  >
                    <SwitchKnob on={soundEnabled} />
                  </button>
                }
              />
              <Row icon={mode === 'light' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />} title="Appearance" hint="Look of the whole game">
                <Segmented<UiMode>
                  label="Appearance"
                  value={mode}
                  onChange={changeMode}
                  options={[
                    { value: 'blue', label: 'Blue' },
                    { value: 'dark', label: 'Dark' },
                    { value: 'light', label: 'Light' },
                  ]}
                />
              </Row>
            </Section>
          </>
        ) : activeTab === 'snake' ? (
          <SnakeRulesPanel />
        ) : (
          <>
            <Section
              title="Moves"
              action={
                <button type="button" onClick={resetRules} className={`flex items-center gap-1 text-[11px] font-bold text-[var(--set-muted)] hover:text-[var(--set-text)] cursor-pointer ${FOCUS}`}>
                  <RotateCcw className="w-3 h-3" /> Reset to Classic
                </button>
              }
            >
              <Row icon={<Dices className="w-4 h-4" />} title="Pawn Unlock" hint={unlockHint}>
                <Segmented
                  label="Pawn unlock"
                  value={unlockRule}
                  onChange={rule => updateRules({ pawnUnlock: rule })}
                  options={UNLOCK_OPTIONS.map(option => ({ value: option.rule, label: option.label }))}
                />
              </Row>
              <Row icon={<Gauge className="w-4 h-4" />} title="Hop Speed" hint={speedHint}>
                <Segmented
                  label="Hop speed"
                  value={rules.pawnSpeedMs ?? HOP_SPEED_OPTIONS[0].ms}
                  onChange={ms => updateRules({ pawnSpeedMs: ms })}
                  options={HOP_SPEED_OPTIONS.map(option => ({ value: option.ms, label: option.label }))}
                />
              </Row>
              <Row icon={<ShieldCheck className="w-4 h-4" />} title="Safe Star Zones" hint="Where tokens cannot be captured">
                <Segmented<SafeZoneMode>
                  label="Safe star zones"
                  value={rules.safeZoneMode ?? 'standard'}
                  onChange={safeZoneMode => updateRules({ safeZoneMode })}
                  options={[
                    { value: 'standard', label: 'Standard (8)' },
                    { value: 'exits_only', label: 'Exits (4)' },
                    { value: 'none', label: 'None' },
                  ]}
                />
              </Row>
            </Section>

            <Section title="Rules">
              <Row
                icon={<Swords className="w-4 h-4" />}
                title="Mandatory Kill"
                hint="Capture an opponent before entering the home column"
                control={
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!!rules.mustCaptureToEnterHome}
                    aria-label="Mandatory Kill"
                    onClick={() => {
                      soundEngine.playButtonClick();
                      updateRules({ mustCaptureToEnterHome: !rules.mustCaptureToEnterHome });
                    }}
                    className={switchTrack(!!rules.mustCaptureToEnterHome)}
                  >
                    <SwitchKnob on={!!rules.mustCaptureToEnterHome} />
                  </button>
                }
              />
              <Row
                icon={<Shield className="w-4 h-4" />}
                title="Three 6s Penalty"
                hint="A third six in a row ends the turn"
                control={
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!!rules.threeSixesForfeit}
                    aria-label="Three 6s Penalty"
                    onClick={() => {
                      soundEngine.playButtonClick();
                      updateRules({ threeSixesForfeit: !rules.threeSixesForfeit });
                    }}
                    className={switchTrack(!!rules.threeSixesForfeit)}
                  >
                    <SwitchKnob on={!!rules.threeSixesForfeit} />
                  </button>
                }
              />
            </Section>

            <Section title="Powers">
              <Row
                icon={<Snowflake className="w-4 h-4" />}
                title="Freeze Power"
                hint="A token that lands on a Freeze Star is frozen"
                control={<OnOffButton on={freezeOn} label="Freeze Power" onToggle={() => updateRules({ freezeStarsEnabled: !freezeOn })} />}
              >
                <CountStepper
                  label="Freeze Stars"
                  disabled={!freezeOn}
                  value={rules.freezeStarCount ?? DEFAULT_CUSTOM_RULES.freezeStarCount!}
                  onChange={n => updateRules({ freezeStarCount: n })}
                />
              </Row>
              <Row
                icon={<Zap className="w-4 h-4" />}
                title="Red Jump Power"
                hint="Jumps 1 to 5 steps forward or backward"
                control={<OnOffButton on={redOn} label="Red Jump Power" onToggle={() => updateRules({ redJumpEnabled: !redOn })} />}
              >
                <CountStepper
                  label="Red Jumps"
                  disabled={!redOn}
                  value={rules.redJumpCount ?? DEFAULT_CUSTOM_RULES.redJumpCount!}
                  onChange={n => updateRules({ redJumpCount: n })}
                />
              </Row>
              <Row
                icon={<Zap className="w-4 h-4" />}
                title="Yellow Jump Power"
                hint="Jumps 1 to 5 steps forward only"
                control={<OnOffButton on={yellowOn} label="Yellow Jump Power" onToggle={() => updateRules({ yellowJumpEnabled: !yellowOn })} />}
              >
                <CountStepper
                  label="Yellow Jumps"
                  disabled={!yellowOn}
                  value={rules.yellowJumpCount ?? DEFAULT_CUSTOM_RULES.yellowJumpCount!}
                  onChange={n => updateRules({ yellowJumpCount: n })}
                />
              </Row>
            </Section>
          </>
        )}
      </div>
    </BottomSheet>
  );
};
