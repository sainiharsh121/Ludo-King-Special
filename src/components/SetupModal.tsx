import React, { useRef, useState } from 'react';
import { GameRules, SafeZoneMode } from '../types/ludo';
import { useBackHandler } from '../utils/nativeNavigation';
import {
  Settings,
  Settings2,
  Shield,
  Zap,
  Swords,
  RotateCcw,
  X,
  Volume2,
  VolumeX,
  Camera,
  Trash2,
  Snowflake,
  Minus,
  Plus,
  Check,
  User,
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
import { SnakeRulesPanel } from './SnakeRulesPanel';

interface SetupModalProps {
  isOpen: boolean;
  onClose?: () => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
}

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

/** - [ n ] + counter for how many powers sit on the track (0..10). */
const CountStepper: React.FC<{
  value: number;
  disabled?: boolean;
  label: string;
  onChange: (next: number) => void;
}> = ({ value, disabled = false, label, onChange }) => (
  <div className={`flex items-center gap-2 transition-opacity ${disabled ? 'opacity-40' : ''}`}>
    <span className="text-[11px] font-bold text-slate-400 flex-1">Number of {label}</span>
    <button
      type="button"
      disabled={disabled || value <= 0}
      onClick={() => {
        soundEngine.playButtonClick();
        onChange(value - 1);
      }}
      aria-label={`Decrease ${label}`}
      className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer"
    >
      <Minus className="w-4 h-4" />
    </button>
    <span
      className="w-8 text-center text-base font-black text-white tabular-nums"
      aria-live="polite"
      data-testid={`count-${label}`}
    >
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
      className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer"
    >
      <Plus className="w-4 h-4" />
    </button>
  </div>
);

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
    className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
      on
        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
        : 'bg-slate-800 text-slate-400 border border-slate-700'
    }`}
  >
    {on ? 'Enabled' : 'Disabled'}
  </button>
);

export const SetupModal: React.FC<SetupModalProps> = ({
  isOpen,
  onClose,
  soundEnabled = true,
  onToggleSound,
}) => {
  useBackHandler(isOpen, onClose || (() => {}));
  const [activeTab, setActiveTab] = useState<'settings' | 'rules' | 'snake'>('settings');
  const [profile, setProfile] = useState<AdminProfile>(() => loadAdminProfile());
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [rules, setRules] = useState<GameRules>(() => ({
    ...DEFAULT_CUSTOM_RULES,
    ...(loadCustomRules() ?? {}),
  }));
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-slate-900 border-2 border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">

        {/* Header */}
        <div className="bg-gradient-to-r from-amber-600 via-rose-600 to-indigo-600 p-4 sm:p-5 text-center relative shadow-md">
          {onClose && (
            <button
              onClick={() => {
                soundEngine.playButtonClick();
                onClose();
              }}
              aria-label="Close settings"
              className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-black/30 text-white/80 hover:text-white transition hover:bg-black/50 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}

          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-wider drop-shadow-md flex items-center justify-center gap-2">
            <img src="/ludo_logo.svg" alt="Ludo" className="w-9 h-9 rounded-xl shadow" />
            <span>LUDO</span>
          </h2>

          {/* Navigation Tabs */}
          <div className="flex flex-wrap justify-center gap-2 mt-3">
            <button
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-white text-slate-900 shadow-md'
                  : 'bg-black/30 text-white/80 hover:bg-black/40'
              }`}
            >
              <Settings className="w-3.5 h-3.5" /> Settings
            </button>
            <button
              onClick={() => setActiveTab('rules')}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${
                activeTab === 'rules'
                  ? 'bg-amber-400 text-slate-950 shadow-md ring-2 ring-amber-300'
                  : 'bg-black/30 text-white/80 hover:bg-black/40'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" /> Custom Rules
            </button>
            <button
              onClick={() => setActiveTab('snake')}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${
                activeTab === 'snake'
                  ? 'bg-emerald-400 text-slate-950 shadow-md ring-2 ring-emerald-300'
                  : 'bg-black/30 text-white/80 hover:bg-black/40'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" /> Snake & Ladder Rules
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {activeTab === 'settings' ? (
            <>
              {/* Profile picture + update options */}
              <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-amber-400" /> Profile Picture
                </div>

                <div className="flex items-center gap-4">
                  <div
                    className="w-20 h-20 rounded-full bg-slate-950 border-4 border-amber-400/70 shadow-lg flex items-center justify-center text-4xl overflow-hidden flex-shrink-0"
                    data-testid="profile-picture"
                  >
                    {profile.photo ? (
                      <img src={profile.photo} alt="Your profile" className="w-full h-full object-cover" />
                    ) : (
                      <span>{profile.avatar}</span>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 flex-1">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePhotoPicked}
                      data-testid="profile-photo-input"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playButtonClick();
                        fileInputRef.current?.click();
                      }}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-black active:scale-95 transition cursor-pointer"
                    >
                      <Camera className="w-4 h-4" /> Change Photo
                    </button>
                    {profile.photo && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonClick();
                          setPhotoError(null);
                          updateProfile({ photo: null });
                        }}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold active:scale-95 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" /> Remove Photo
                      </button>
                    )}
                  </div>
                </div>

                {photoError && <p className="text-[11px] font-bold text-rose-300">{photoError}</p>}

                <div>
                  <div className="text-[11px] font-bold text-slate-400 mb-1.5">Or pick an avatar</div>
                  <div className="grid grid-cols-5 gap-2">
                    {PROFILE_AVATARS.map(emoji => {
                      const selected = !profile.photo && profile.avatar === emoji;
                      return (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            soundEngine.playButtonClick();
                            updateProfile({ avatar: emoji, photo: null });
                          }}
                          aria-label={`Use ${emoji} avatar`}
                          aria-pressed={selected}
                          className={`h-10 rounded-xl text-xl flex items-center justify-center border-2 transition cursor-pointer active:scale-95 ${
                            selected
                              ? 'border-amber-400 bg-amber-400/20'
                              : 'border-slate-800 bg-slate-800/60 hover:border-slate-700'
                          }`}
                        >
                          {emoji}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Admin name (the player who owns this phone) */}
              <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-800">
                <label
                  htmlFor="admin-name"
                  className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-2"
                >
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
                  className="w-full bg-slate-950 border border-amber-500/60 focus:border-amber-400 px-3 py-2 rounded-xl text-sm font-bold text-white outline-none transition-all"
                  placeholder="Your name"
                />
              </div>

              {/* Sound control */}
              <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-800/40 border border-slate-800">
                <div>
                  <div className="text-sm font-black text-slate-100 flex items-center gap-1.5">
                    {soundEnabled ? (
                      <Volume2 className="w-4 h-4 text-amber-400" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-rose-400" />
                    )}
                    Sound
                  </div>
                  <div className="text-xs text-slate-400">Game sounds and dice effects</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={soundEnabled}
                  aria-label="Sound"
                  onClick={() => {
                    soundEngine.playButtonClick();
                    onToggleSound?.();
                  }}
                  className={`px-4 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    soundEnabled
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {soundEnabled ? 'On' : 'Off'}
                </button>
              </div>
            </>
          ) : activeTab === 'snake' ? (
            /* Snakes & Ladders rules tab */
            <SnakeRulesPanel />
          ) : (
            /* Custom Rules Specification Tab */
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Settings2 className="w-4 h-4" /> Custom Gameplay Specifications
                </span>
                <button
                  onClick={resetRules}
                  className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Reset to Classic
                </button>
              </div>
              <p className="text-[11px] text-slate-400 -mt-1">Saved automatically. Applies to every new match.</p>

              {/* Rule 1: Pawn Unlock */}
              <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-2">
                <div>
                  <div className="text-sm font-black text-slate-100 flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-amber-400" /> Pawn Unlock Condition
                  </div>
                  <div className="text-xs text-slate-400">{unlockHint}</div>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {UNLOCK_OPTIONS.map(option => (
                    <button
                      key={option.rule}
                      type="button"
                      aria-pressed={unlockRule === option.rule}
                      onClick={() => {
                        soundEngine.playButtonClick();
                        updateRules({ pawnUnlock: option.rule });
                      }}
                      className={`py-2 px-1 rounded-xl text-[11px] font-black border transition-all cursor-pointer ${
                        unlockRule === option.rule
                          ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                          : 'border-slate-800 bg-slate-800 text-slate-400'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rule 2: Mandatory Kill to enter home corridor */}
              <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-800/40 border border-slate-800">
                <div>
                  <div className="text-sm font-black text-slate-100 flex items-center gap-1.5">
                    <Swords className="w-4 h-4 text-rose-400" /> Mandatory Kill Requirement
                  </div>
                  <div className="text-xs text-slate-400">
                    Must capture opponent before entering home column (Quick game rule)
                  </div>
                </div>
                <button
                  onClick={() => updateRules({ mustCaptureToEnterHome: !rules.mustCaptureToEnterHome })}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    rules.mustCaptureToEnterHome
                      ? 'bg-rose-500 text-white'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {rules.mustCaptureToEnterHome ? 'Active' : 'Off (Free)'}
                </button>
              </div>

              {/* Rule 3: Three 6s Penalty */}
              <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-800/40 border border-slate-800">
                <div>
                  <div className="text-sm font-black text-slate-100 flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-sky-400" /> Three Consecutive 6s Penalty
                  </div>
                  <div className="text-xs text-slate-400">Third consecutive six cancels turn immediately</div>
                </div>
                <button
                  onClick={() => updateRules({ threeSixesForfeit: !rules.threeSixesForfeit })}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    rules.threeSixesForfeit
                      ? 'bg-sky-500 text-white'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {rules.threeSixesForfeit ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              {/* Rule 4: Safe Star Cells */}
              <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-2">
                <div className="text-sm font-black text-slate-100">Safe Star Zones</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['standard', 'exits_only', 'none'] as SafeZoneMode[]).map(mode => (
                    <button
                      key={mode}
                      onClick={() => updateRules({ safeZoneMode: mode })}
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        rules.safeZoneMode === mode
                          ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                          : 'border-slate-800 bg-slate-800 text-slate-400'
                      }`}
                    >
                      {mode === 'standard' && 'Standard (8)'}
                      {mode === 'exits_only' && 'Exits Only (4)'}
                      {mode === 'none' && 'No Safe Zones'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rule 5: Pawn Hop Speed */}
              <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-2">
                <div>
                  <div className="text-sm font-black text-slate-100">Animation Hop Speed</div>
                  <div className="text-xs text-slate-400">{speedHint}</div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {HOP_SPEED_OPTIONS.map(option => (
                    <button
                      key={option.ms}
                      type="button"
                      aria-pressed={rules.pawnSpeedMs === option.ms}
                      onClick={() => {
                        soundEngine.playButtonClick();
                        updateRules({ pawnSpeedMs: option.ms });
                      }}
                      className={`py-2 px-2 rounded-xl text-[11px] font-black border transition-all cursor-pointer ${
                        rules.pawnSpeedMs === option.ms
                          ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                          : 'border-slate-800 bg-slate-800 text-slate-400'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rule 6: Freeze power */}
              <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-black text-slate-100 flex items-center gap-1.5">
                      <Snowflake className="w-4 h-4 text-sky-300" /> Freeze Power
                    </div>
                    <div className="text-xs text-slate-400">A token that lands on a Freeze Star is frozen</div>
                  </div>
                  <OnOffButton
                    on={freezeOn}
                    label="Freeze Power"
                    onToggle={() => updateRules({ freezeStarsEnabled: !freezeOn })}
                  />
                </div>
                <CountStepper
                  label="Freeze Stars"
                  disabled={!freezeOn}
                  value={rules.freezeStarCount ?? DEFAULT_CUSTOM_RULES.freezeStarCount!}
                  onChange={n => updateRules({ freezeStarCount: n })}
                />
              </div>

              {/* Rule 7: Red jump power */}
              <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-black text-slate-100 flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-orange-400" /> Red Jump Power
                    </div>
                    <div className="text-xs text-slate-400">Jumps 1 to 5 steps forward OR backward</div>
                  </div>
                  <OnOffButton
                    on={redOn}
                    label="Red Jump Power"
                    onToggle={() => updateRules({ redJumpEnabled: !redOn })}
                  />
                </div>
                <CountStepper
                  label="Red Jumps"
                  disabled={!redOn}
                  value={rules.redJumpCount ?? DEFAULT_CUSTOM_RULES.redJumpCount!}
                  onChange={n => updateRules({ redJumpCount: n })}
                />
              </div>

              {/* Rule 8: Yellow jump power */}
              <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-black text-slate-100 flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-yellow-300" /> Yellow Jump Power
                    </div>
                    <div className="text-xs text-slate-400">Jumps 1 to 5 steps forward only</div>
                  </div>
                  <OnOffButton
                    on={yellowOn}
                    label="Yellow Jump Power"
                    onToggle={() => updateRules({ yellowJumpEnabled: !yellowOn })}
                  />
                </div>
                <CountStepper
                  label="Yellow Jumps"
                  disabled={!yellowOn}
                  value={rules.yellowJumpCount ?? DEFAULT_CUSTOM_RULES.yellowJumpCount!}
                  onChange={n => updateRules({ yellowJumpCount: n })}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer: everything above is saved as you change it */}
        <div className="p-4 bg-slate-950/80 border-t border-slate-800">
          <button
            onClick={() => {
              soundEngine.playButtonClick();
              onClose?.();
            }}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-rose-500 to-amber-500 text-slate-950 font-black text-base tracking-wider uppercase flex items-center justify-center gap-2 shadow-xl hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
          >
            <Check className="w-5 h-5" /> Done
          </button>
        </div>

      </div>
    </div>
  );
};
