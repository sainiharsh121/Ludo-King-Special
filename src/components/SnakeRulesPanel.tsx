import React, { useState } from 'react';
import { Dices, Flag, Minus, Plus, RotateCcw, Settings2, Snowflake, Zap } from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';
import { SnakeRules } from '../snake/types';
import { loadSnakeRules, saveSnakeRules, resetSnakeRules, normalizeSnakeRules } from '../snake/rules';

/**
 * The "Snake & Ladder Rules" tab of the Settings window.
 * Saved automatically (under ludo_snake_rules_v2, separate from the Ludo custom rules); applies to every new match.
 */

const ROW = 'p-3 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-2';

const Choice: <T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; text: string }[];
  disabled?: boolean;
  onChange: (v: T) => void;
}) => React.ReactElement = ({ label, value, options, disabled = false, onChange }) => (
  <div role="radiogroup" aria-label={label} className={`grid grid-cols-2 gap-2 transition-opacity ${disabled ? 'opacity-40' : ''}`}>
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
        className={`py-2 px-2 rounded-xl text-[11px] font-black border transition-all cursor-pointer disabled:cursor-not-allowed ${
          value === o.value
            ? 'border-amber-400 bg-amber-400/20 text-amber-300'
            : 'border-slate-800 bg-slate-800 text-slate-400'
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
    className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer disabled:cursor-not-allowed ${
      on
        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
        : 'bg-slate-800 text-slate-400 border border-slate-700'
    }`}
  >
    {on ? 'On' : 'Off'}
  </button>
);

const Title: React.FC<{ icon: React.ReactNode; title: string; hint: string }> = ({ icon, title, hint }) => (
  <div className="min-w-0">
    <div className="text-sm font-black text-slate-100 flex items-center gap-1.5">{icon} {title}</div>
    <div className="text-xs text-slate-400">{hint}</div>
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-slate-800">
        <span className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
          <Settings2 className="w-4 h-4" /> Snakes &amp; Ladders Rules
        </span>
        <button onClick={reset} className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer">
          <RotateCcw className="w-3 h-3" /> Reset to defaults
        </button>
      </div>
      <p className="text-[11px] text-slate-400 -mt-1">Saved automatically. Applies to every new match.</p>

      <div className={ROW}>
        <Title icon={<Flag className="w-4 h-4 text-amber-400" />} title="Finish" hint="How a token reaches square 100" />
        <Choice
          label="Finish"
          value={rules.finish}
          options={[{ value: 'exact', text: 'Exact roll' }, { value: 'bounce', text: 'Bounce back' }]}
          onChange={v => update({ finish: v })}
        />
      </div>

      <div className={ROW}>
        <div className="flex items-center justify-between gap-2">
          <Title icon={<Dices className="w-4 h-4 text-sky-400" />} title="Extra turn on a 6" hint="Roll again after a 6" />
          <OnOff on={rules.extraTurnOnSix} label="Extra turn on a 6" onToggle={() => update({ extraTurnOnSix: !rules.extraTurnOnSix })} />
        </div>
      </div>

      <div className={`${ROW} transition-opacity ${bounce ? 'opacity-50' : ''}`}>
        <div className="flex items-center justify-between gap-2">
          <Title
            icon={<Dices className="w-4 h-4 text-sky-400" />}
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
        <Title icon={<Dices className="w-4 h-4 text-rose-400" />} title="Three 6s in a row" hint="What the third 6 does" />
        <Choice
          label="Three 6s in a row"
          value={rules.threeSixes}
          options={[{ value: 'void', text: 'Void turn' }, { value: 'backToStart', text: 'Back to start' }]}
          onChange={v => update({ threeSixes: v })}
        />
      </div>

      <div className={ROW}>
        <Title icon={<Flag className="w-4 h-4 text-emerald-400" />} title="Start" hint="How a token enters the board" />
        <Choice
          label="Start"
          value={rules.needOneToStart ? 'one' : 'first'}
          options={[{ value: 'first', text: 'First roll' }, { value: 'one', text: 'Need a 1' }]}
          onChange={v => update({ needOneToStart: v === 'one' })}
        />
      </div>

      <div className={ROW}>
        <Title icon={<Flag className="w-4 h-4 text-amber-400" />} title="3-4 player game end" hint="When the match stops" />
        <Choice
          label="3-4 player game end"
          value={rules.endPolicy}
          options={[{ value: 'firstWinner', text: 'First winner' }, { value: 'playToEnd', text: 'Play to the end' }]}
          onChange={v => update({ endPolicy: v })}
        />
      </div>

      <div className={ROW}>
        <div className="flex items-center justify-between gap-2">
          <Title icon={<Snowflake className="w-4 h-4 text-sky-300" />} title="Freeze power" hint="Landing on it skips your next turn" />
          <OnOff on={rules.freezeEnabled} label="Freeze power" onToggle={() => update({ freezeEnabled: !rules.freezeEnabled })} />
        </div>
      </div>

      <div className={ROW}>
        <div className="flex items-center justify-between gap-2">
          <Title icon={<Zap className="w-4 h-4 text-orange-400" />} title="Red Jump power" hint="Jumps 1 to 5 squares forward or backward" />
          <OnOff on={rules.redJumpEnabled} label="Red Jump power" onToggle={() => update({ redJumpEnabled: !rules.redJumpEnabled })} />
        </div>
      </div>

      <div className={ROW}>
        <Title icon={<Dices className="w-4 h-4 text-emerald-400" />} title="Snakes move after" hint="Snakes move after every player finishes this many moves (Board 1 only)" />
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-slate-400 flex-1">Moves per player (1 to 10)</span>
          <button
            type="button"
            disabled={rules.headMoveEveryRounds <= 1}
            onClick={() => stepRounds(-1)}
            aria-label="Decrease rounds"
            className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <span className="w-8 text-center text-base font-black text-white tabular-nums" aria-live="polite">
            {rules.headMoveEveryRounds}
          </span>
          <button
            type="button"
            disabled={rules.headMoveEveryRounds >= 10}
            onClick={() => stepRounds(1)}
            aria-label="Increase rounds"
            className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
