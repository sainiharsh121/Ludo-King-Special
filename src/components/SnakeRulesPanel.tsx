import React, { useState } from 'react';
import { Dices, Flag, Minus, Plus, RotateCcw, Snowflake, Zap } from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';
import { SnakeRules } from '../snake/types';
import { loadSnakeRules, saveSnakeRules, resetSnakeRules, normalizeSnakeRules } from '../snake/rules';

/**
 * The "Snake & Ladder Rules" tab of the Settings window.
 * Saved automatically (under ludo_snake_rules_v2, separate from the Ludo custom rules); applies to every new match.
 */

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--set-accent)]';
const CARD = 'rounded-2xl border border-[var(--set-line)] bg-[var(--set-card)] divide-y divide-[var(--set-line)]';
const ROW = 'flex flex-col gap-2.5 px-3 py-3';

const Choice: <T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; text: string }[];
  disabled?: boolean;
  onChange: (v: T) => void;
}) => React.ReactElement = ({ label, value, options, disabled = false, onChange }) => (
  <div role="radiogroup" aria-label={label} className={`flex gap-1 p-1 rounded-xl bg-[var(--set-field)] transition-opacity ${disabled ? 'opacity-40' : ''}`}>
    {options.map(o => (
      <button
        key={o.value}
        type="button"
        role="radio"
        aria-checked={value === o.value}
        disabled={disabled}
        onClick={() => {
          soundEngine.playButtonClick();
          onChange(o.value);
        }}
        className={`flex-1 h-8 px-1 rounded-lg text-[11px] font-extrabold transition duration-150 cursor-pointer disabled:cursor-not-allowed ${FOCUS} ${
          value === o.value
            ? 'bg-[var(--set-card)] text-[var(--set-accent-text)] shadow-[0_1px_4px_rgba(0,0,0,0.18)]'
            : 'text-[var(--set-muted)] hover:text-[var(--set-text)]'
        }`}
      >
        {o.text}
      </button>
    ))}
  </div>
);

const OnOff: React.FC<{ on: boolean; label: string; disabled?: boolean; onToggle: () => void }> = ({ on, label, disabled = false, onToggle }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    disabled={disabled}
    onClick={() => {
      soundEngine.playButtonClick();
      onToggle();
    }}
    className={`relative inline-flex items-center w-11 h-6 shrink-0 rounded-full transition-colors duration-200 cursor-pointer disabled:cursor-not-allowed ${FOCUS} ${
      on ? 'bg-[var(--set-on)]' : 'bg-[var(--set-field)] ring-1 ring-inset ring-[var(--set-line)]'
    }`}
  >
    <span
      className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition-transform duration-200 ${on ? 'translate-x-5' : ''}`}
      aria-hidden="true"
    />
  </button>
);

const Title: React.FC<{ icon: React.ReactNode; title: string; hint: string }> = ({ icon, title, hint }) => (
  <div className="flex items-center gap-3 min-w-0 flex-1">
    <span className="flex items-center justify-center w-8 h-8 shrink-0 rounded-lg bg-[var(--set-accent-soft)] text-[var(--set-accent-text)]" aria-hidden="true">
      {icon}
    </span>
    <div className="min-w-0">
      <div className="text-[13px] font-extrabold leading-tight">{title}</div>
      <div className="text-[11px] leading-snug text-[var(--set-muted)]">{hint}</div>
    </div>
  </div>
);

const Heading: React.FC<{ children: React.ReactNode; action?: React.ReactNode }> = ({ children, action }) => (
  <div className="flex items-center justify-between px-1 mb-1.5">
    <h3 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[var(--set-muted)]">{children}</h3>
    {action}
  </div>
);

export const SnakeRulesPanel: React.FC = () => {
  const [rules, setRules] = useState<SnakeRules>(() => loadSnakeRules());

  const update = (patch: Partial<SnakeRules>) => {
    setRules(prev => {
      const next = normalizeSnakeRules({ ...prev, ...patch });
      saveSnakeRules(next);
      return next;
    });
  };

  const reset = () => {
    soundEngine.playButtonClick();
    setRules(resetSnakeRules());
  };

  const bounce = rules.finish === 'bounce';
  const stepRounds = (delta: number) => {
    soundEngine.playButtonClick();
    update({ headMoveEveryRounds: rules.headMoveEveryRounds + delta });
  };

  const stepBtn = `w-8 h-8 rounded-lg bg-[var(--set-field)] flex items-center justify-center disabled:opacity-35 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer ${FOCUS}`;

  return (
    <div className="flex flex-col gap-4">
      <section>
        <Heading
          action={
            <button onClick={reset} className={`flex items-center gap-1 text-[11px] font-bold text-[var(--set-muted)] hover:text-[var(--set-text)] cursor-pointer ${FOCUS}`}>
              <RotateCcw className="w-3 h-3" /> Reset to defaults
            </button>
          }
        >
          Turns
        </Heading>
        <div className={CARD}>
          <div className={ROW}>
            <Title icon={<Flag className="w-4 h-4" />} title="Finish" hint="How a token reaches square 100" />
            <Choice
              label="Finish"
              value={rules.finish}
              options={[{ value: 'exact', text: 'Exact roll' }, { value: 'bounce', text: 'Bounce back' }]}
              onChange={v => update({ finish: v })}
            />
          </div>
          <div className={ROW}>
            <Title icon={<Flag className="w-4 h-4" />} title="Start" hint="How a token enters the board" />
            <Choice
              label="Start"
              value={rules.needOneToStart ? 'one' : 'first'}
              options={[{ value: 'first', text: 'First roll' }, { value: 'one', text: 'Need a 1' }]}
              onChange={v => update({ needOneToStart: v === 'one' })}
            />
          </div>
          <div className={ROW}>
            <div className="flex items-center gap-2">
              <Title icon={<Dices className="w-4 h-4" />} title="Extra turn on a 6" hint="Roll again after a 6" />
              <OnOff on={rules.extraTurnOnSix} label="Extra turn on a 6" onToggle={() => update({ extraTurnOnSix: !rules.extraTurnOnSix })} />
            </div>
          </div>
          <div className={`${ROW} transition-opacity ${bounce ? 'opacity-50' : ''}`}>
            <div className="flex items-center gap-2">
              <Title
                icon={<Dices className="w-4 h-4" />}
                title="Extra turn on an overshoot 6"
                hint={bounce ? 'Exact finish only' : 'A 6 that cannot move still gives a roll'}
              />
              <OnOff
                on={rules.extraTurnOnOvershootSix}
                label="Extra turn on an overshoot 6"
                disabled={bounce}
                onToggle={() => update({ extraTurnOnOvershootSix: !rules.extraTurnOnOvershootSix })}
              />
            </div>
          </div>
          <div className={ROW}>
            <Title icon={<Dices className="w-4 h-4" />} title="Three 6s in a row" hint="What the third 6 does" />
            <Choice
              label="Three 6s in a row"
              value={rules.threeSixes}
              options={[{ value: 'void', text: 'Void turn' }, { value: 'backToStart', text: 'Back to start' }]}
              onChange={v => update({ threeSixes: v })}
            />
          </div>
          <div className={ROW}>
            <Title icon={<Flag className="w-4 h-4" />} title="3-4 player game end" hint="When the match stops" />
            <Choice
              label="3-4 player game end"
              value={rules.endPolicy}
              options={[{ value: 'firstWinner', text: 'First winner' }, { value: 'playToEnd', text: 'Play to the end' }]}
              onChange={v => update({ endPolicy: v })}
            />
          </div>
        </div>
      </section>

      <section>
        <Heading>Powers &amp; Snakes</Heading>
        <div className={CARD}>
          <div className={ROW}>
            <div className="flex items-center gap-2">
              <Title icon={<Snowflake className="w-4 h-4" />} title="Freeze power" hint="Landing on it skips your next turn" />
              <OnOff on={rules.freezeEnabled} label="Freeze power" onToggle={() => update({ freezeEnabled: !rules.freezeEnabled })} />
            </div>
          </div>
          <div className={ROW}>
            <div className="flex items-center gap-2">
              <Title icon={<Zap className="w-4 h-4" />} title="Red Jump power" hint="Jumps 1 to 5 squares forward or backward" />
              <OnOff on={rules.redJumpEnabled} label="Red Jump power" onToggle={() => update({ redJumpEnabled: !rules.redJumpEnabled })} />
            </div>
          </div>
          <div className={ROW}>
            <Title icon={<Dices className="w-4 h-4" />} title="Snakes move after" hint="Snakes move after every player finishes this many moves (Board 1 only)" />
            <div className="flex items-center gap-2 pl-11">
              <span className="text-[11px] font-bold text-[var(--set-muted)] flex-1">Moves per player (1 to 10)</span>
              <button type="button" disabled={rules.headMoveEveryRounds <= 1} onClick={() => stepRounds(-1)} aria-label="Decrease rounds" className={stepBtn}>
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-7 text-center text-sm font-black tabular-nums" aria-live="polite">
                {rules.headMoveEveryRounds}
              </span>
              <button type="button" disabled={rules.headMoveEveryRounds >= 10} onClick={() => stepRounds(1)} aria-label="Increase rounds" className={stepBtn}>
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
