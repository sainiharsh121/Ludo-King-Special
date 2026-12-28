import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { soundEngine } from '../utils/soundEngine';
import { useBackHandler } from '../utils/nativeNavigation';
import { placeCard, Spot } from '../utils/powerIntro';

export interface PowerCard {
  id: string;
  label: string;
  /** What the power does. */
  intro: string;
  /** What to remember, or how it differs from normal Ludo. */
  note: string;
  cardSide: 'above' | 'below';
}

interface PowerIntroProps {
  /** The cards to show, one after another. */
  powers: readonly PowerCard[];
  onClose: () => void;
}

/** Dims the home page, lights one power and explains it on a small card in the power's own colour. */
export const PowerIntro: React.FC<PowerIntroProps> = ({ powers, onClose }) => {
  const [step, setStep] = useState(0);
  const [place, setPlace] = useState<{ spot: Spot; card: ReturnType<typeof placeCard> } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const power = powers[step];
  const last = step === powers.length - 1;

  const close = useCallback(() => {
    soundEngine.playButtonClick();
    onClose();
  }, [onClose]);
  const next = () => {
    if (last) {
      close();
      return;
    }
    soundEngine.playButtonClick();
    setStep(step + 1);
  };
  useBackHandler(true, close);

  useLayoutEffect(() => {
    const measure = () => {
      const root = rootRef.current;
      const card = cardRef.current;
      const orb = root?.parentElement?.querySelector(`.home-power-${power.id} .home-orb`);
      if (!root || !card || !orb) return;
      const page = root.getBoundingClientRect();
      const o = orb.getBoundingClientRect();
      const spot = { x: o.left - page.left + o.width / 2, y: o.top - page.top + o.height / 2, r: o.width / 2 + 8 };
      const size = { width: card.offsetWidth, height: card.offsetHeight };
      setPlace({ spot, card: placeCard(spot, size, page, power.cardSide) });
    };
    measure();
    nextRef.current?.focus({ preventScroll: true });
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [power]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  return (
    <div ref={rootRef} className="power-intro animate-in fade-in duration-200" onClick={next}>
      {place && (
        <span
          className="power-intro-spot"
          aria-hidden="true"
          style={{ left: place.spot.x - place.spot.r, top: place.spot.y - place.spot.r, width: place.spot.r * 2, height: place.spot.r * 2 }}
        />
      )}
      <div
        key={power.id}
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="power-intro-title"
        aria-describedby="power-intro-text"
        onClick={e => {
          e.stopPropagation();
          next();
        }}
        className={`power-card power-card-${power.id} animate-in fade-in zoom-in-95 duration-200`}
        data-side={place?.card.side}
        style={place
          ? { left: place.card.left, top: place.card.top, '--arrow': `${place.card.arrow}px` } as React.CSSProperties
          : { visibility: 'hidden' }}
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="power-intro-title" className="text-[15px] leading-tight font-black">{power.label}</h2>
          {powers.length > 1 && <span className="text-xs font-extrabold tabular-nums">{step + 1}/{powers.length}</span>}
        </div>
        <div id="power-intro-text" className="mt-1">
          <p className="text-[13px] leading-snug font-extrabold">{power.intro}</p>
          <p className="mt-0.5 text-xs leading-snug font-bold">{power.note}</p>
        </div>
        <div className="flex items-center justify-between -mx-2 -mb-1.5">
          {last ? <span /> : (
            <button type="button" className="power-card-button" onClick={e => { e.stopPropagation(); close(); }}>
              <span>Skip</span>
            </button>
          )}
          <button ref={nextRef} type="button" className="power-card-button is-main" onClick={e => { e.stopPropagation(); next(); }}>
            <span>{last ? 'Got it' : 'Next'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
