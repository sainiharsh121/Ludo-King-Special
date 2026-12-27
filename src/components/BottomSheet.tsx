import React, { useId } from 'react';
import { X } from 'lucide-react';
import { useBackHandler } from '../utils/nativeNavigation';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** Picture shown left of the title (e.g. the game logo). */
  icon?: React.ReactNode;
  /** Extra controls on the right of the title row (before the close button). */
  actions?: React.ReactNode;
  children: React.ReactNode;
  /** Surface colours; defaults to the game's dark blue glass. */
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Card attached to the bottom edge: rounded top, at most 85% of the screen (96% in phone landscape),
 * at most 560px wide and centred on tablets, scrolls inside.
 * Backdrop tap, the close button and the phone's Back button close it.
 */
export const BottomSheet: React.FC<BottomSheetProps> = ({ open, onClose, title, subtitle, icon, actions, children, className, style }) => {
  const titleId = useId();
  useBackHandler(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end animate-in fade-in duration-200" role="presentation">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px] cursor-default"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`@container relative flex flex-col w-full max-w-[560px] mx-auto max-h-[85%] [@media(max-height:520px)]:max-h-[96%] rounded-t-[24px] border-t border-x border-white/15 shadow-[0_-10px_40px_rgba(0,0,0,0.45)] animate-in slide-in-from-bottom duration-200 ${className ?? 'text-white'}`}
        style={{
          backgroundImage: 'linear-gradient(180deg, var(--ui-arcade-stage-2), var(--ui-arcade-stage-3))',
          paddingBottom: 'env(safe-area-inset-bottom)',
          ...style,
        }}
      >
        <span className="mx-auto mt-2 h-1 w-10 rounded-full bg-current opacity-25" aria-hidden="true" />
        <header className="flex items-center gap-2 px-4 pt-2 pb-3">
          {icon}
          <div className="flex-1 min-w-0">
            <h2 id={titleId} className="text-base font-black tracking-wide truncate">{title}</h2>
            {subtitle && <p className="text-[11px] font-semibold opacity-60 truncate">{subtitle}</p>}
          </div>
          {actions}
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="flex items-center justify-center w-9 h-9 rounded-full bg-current/10 hover:bg-current/15 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4">{children}</div>
      </section>
    </div>
  );
};
