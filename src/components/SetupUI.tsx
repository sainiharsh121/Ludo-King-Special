import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../utils/soundEngine';
import { useBackHandler } from '../utils/nativeNavigation';
import { ArrowLeft, Volume2, VolumeX, X } from 'lucide-react';

/**
 * Shared building blocks for the Pass N Play setup pages (mode/token page and player page).
 * One glass surface, one focus ring, one header, one modal: pages only supply their content.
 */

export const GLASS_BG = 'var(--ui-glass)';

export const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold';

/** Plays the button click, then runs the action. */
export const withClick = (action: () => void) => () => {
  soundEngine.playButtonClick();
  action();
};

export const GlassPanel: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = '', children }) => (
  <section
    className={`rounded-2xl border border-ink/15 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.28)] ${className}`}
    style={{ backgroundColor: GLASS_BG }}
  >
    {children}
  </section>
);

export const SectionHeader: React.FC<{ id: string; title: string; hint?: string; action?: React.ReactNode }> = ({
  id,
  title,
  hint,
  action,
}) => (
  <div className="flex items-center justify-between gap-2 mb-2.5">
    <div className="min-w-0">
      <h2 id={id} className="text-[13px] font-black uppercase tracking-wider text-gold">
        {title}
      </h2>
      {hint && <p className="text-[11px] leading-tight text-ink/60 truncate">{hint}</p>}
    </div>
    {action}
  </div>
);

/** Round icon button used for back / sound / help / arrows. */
export const IconButton: React.FC<{
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}> = ({ label, onClick, children, className = '' }) => (
  <button
    type="button"
    onClick={onClick}
    title={label}
    aria-label={label}
    className={`flex items-center justify-center w-9 h-9 shrink-0 rounded-full border border-ink/20 text-gold hover:text-ink hover:bg-ink/10 active:scale-95 transition duration-150 cursor-pointer ${FOCUS_RING} ${className}`}
    style={{ backgroundColor: 'var(--ui-glass-strong)' }}
  >
    {children}
  </button>
);

/** Equal-width choice buttons (radio semantics): e.g. 2P / 3P / 4P. */
export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
  render,
}: {
  label: string;
  options: T[];
  value: T;
  onChange: (v: T) => void;
  render?: (v: T) => React.ReactNode;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1.5">
      {options.map(o => {
        const active = o === value;
        return (
          <button
            key={String(o)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o)}
            className={`flex-1 h-9 rounded-lg border text-[13px] font-black tracking-wide transition duration-150 cursor-pointer active:scale-95 ${FOCUS_RING} ${
              active
                ? 'border-[var(--ui-arcade-g2)] bg-[var(--ui-arcade-g2)] text-[var(--text-dark)] shadow-[0_0_12px_rgba(245,158,11,0.4)]'
                : 'border-ink/15 bg-ink/5 text-ink/80 hover:bg-ink/10 hover:border-ink/30'
            }`}
          >
            {render ? render(o) : o}
          </button>
        );
      })}
    </div>
  );
}

/** Primary (gold) call-to-action button. */
export const PrimaryButton: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({ onClick, disabled, children, className = '' }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`flex items-center justify-center gap-1.5 h-11 rounded-full border-2 text-sm font-black uppercase tracking-wider transition duration-150 ${FOCUS_RING} ${
      disabled
        ? 'border-ink/10 bg-ink/10 text-ink/40 cursor-not-allowed'
        : 'border-[var(--ui-arcade-g1)] text-[var(--text-dark)] shadow-[0_4px_14px_rgba(245,158,11,0.45)] hover:brightness-110 active:scale-95 cursor-pointer'
    } ${className}`}
    style={
      disabled
        ? undefined
        : { backgroundImage: 'linear-gradient(180deg, var(--ui-arcade-g1), var(--ui-arcade-g2) 60%, var(--ui-arcade-g3))' }
    }
  >
    {children}
  </button>
);

/** Page frame: lobby background, header (back / title / sound), scrollable content, footer. */
export const SetupShell: React.FC<{
  title: string;
  onBack: () => void;
  backLabel: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  footer: React.ReactNode;
  overlays?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, onBack, backLabel, soundEnabled, onToggleSound, footer, overlays, children }) => (
  <div
    className="relative w-full h-full select-none overflow-hidden flex flex-col font-['Nunito',sans-serif] bg-[var(--ui-page)] text-ink"
    style={{ paddingTop: 'env(safe-area-inset-top)' }}
  >
    {/* Background (same Ludo-board pattern as the lobby) */}
    <img
      src="/app_bg.jpg"
      alt=""
      draggable={false}
      className="ui-photo absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
    />
    <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-shade/70 to-transparent pointer-events-none" />
    <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-shade/80 to-transparent pointer-events-none" />

    <header className="relative z-20 flex items-center gap-2 px-3 pt-3 pb-1">
      <IconButton label={backLabel} onClick={withClick(onBack)}>
        <ArrowLeft className="w-4.5 h-4.5" />
      </IconButton>

      <h1 className="flex-1 text-center text-base font-black tracking-wide uppercase drop-shadow-[0_1px_2px_var(--ui-text-shade)]">
        {title}
      </h1>

      <IconButton label={soundEnabled ? 'Mute sound' : 'Unmute sound'} onClick={withClick(onToggleSound)}>
        {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-rose-400 light:text-rose-600" />}
      </IconButton>
    </header>

    <main className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-2 flex flex-col">
      <div className="mx-auto my-auto w-full max-w-sm flex flex-col gap-3">{children}</div>
    </main>

    <footer className="relative z-20 px-3 pt-2 pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))]">
      <div className="mx-auto w-full max-w-sm">{footer}</div>
    </footer>

    {overlays}
  </div>
);

/** Accessible dialog: Escape / backdrop closes, close button gets focus. */
export const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({
  title,
  onClose,
  children,
}) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  useBackHandler(true, onClose);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-scrim/70 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={e => e.stopPropagation()}
        className="relative w-full max-w-sm rounded-2xl border border-ink/20 p-4 text-ink shadow-2xl backdrop-blur-xl animate-in zoom-in-95 duration-150"
        style={{ backgroundColor: 'var(--ui-panel-solid)' }}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-black uppercase tracking-wider text-gold">{title}</h3>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`p-1.5 rounded-full text-ink/70 hover:text-ink hover:bg-ink/10 transition cursor-pointer ${FOCUS_RING}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};
