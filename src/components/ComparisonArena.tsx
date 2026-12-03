import { useMemo, useState } from 'react';
import { clampInput, materialize } from '../engine/playback';
import { useRafPlayback } from '../engine/useRafPlayback';
import type { Approach, Step, ViewMode } from '../engine/types';
import { fibonacci } from '../algorithms/fibonacci';
import { nQueens } from '../algorithms/backtracking';
import { activitySelection } from '../algorithms/activitySelection';
import { coinChange } from '../algorithms/coinChange';
import { PlaybackControls } from './PlaybackControls';
import {
  ArraySimulationView,
  GridBoardView,
  PseudocodePanel,
  RecursionTreeView
} from './VisualizerViews';

// Dedicated Exponentiation generators for crisp DAC vs Normal Recursion comparison
function* powerNormalRecursion(rawExp: number): Generator<Step, number, void> {
  const n = clampInput(rawExp, 2, 20, 11);
  const trail: number[] = [];
  function* solve(k: number, depth: number): Generator<Step, number, void> {
    trail.push(k);
    yield {
      type: 'call',
      label: `pow(2, ${k}) → recurse pow(2, ${k - 1})`,
      callKey: `pow(${k})`,
      callLabel: `pow(${k})`,
      values: [...trail],
      labels: trail.map(e => `e=${e}`),
      index: trail.length - 1,
      pointers: { top: trail.length - 1 },
      codeLine: 0,
      depth,
      memory: depth + 1,
      note: 'Subtracts 1 per call: linear stack depth O(n)'
    };
    if (k === 0) {
      yield {
        type: 'return',
        label: 'base pow(2, 0) = 1',
        returnValue: 1,
        values: [...trail],
        labels: trail.map(e => `e=${e}`),
        index: trail.length - 1,
        codeLine: 1,
        depth,
        memory: depth + 1
      };
      return 1;
    }
    const sub = yield* solve(k - 1, depth + 1);
    const val = 2 * sub;
    yield {
      type: 'return',
      label: `pow(2, ${k}) = 2 × ${sub} = ${val}`,
      returnValue: val,
      values: [...trail],
      labels: trail.map(e => `e=${e}`),
      index: Math.max(0, trail.indexOf(k)),
      codeLine: 2,
      depth,
      memory: depth + 1
    };
    return val;
  }
  return yield* solve(n, 0);
}

function* powerDac(rawExp: number): Generator<Step, number, void> {
  const n = clampInput(rawExp, 2, 20, 11);
  const trail: number[] = [];
  function* solve(k: number, depth: number): Generator<Step, number, void> {
    trail.push(k);
    yield {
      type: 'divide',
      label: `fastPow(2, ${k}) → halve to ⌊${k}/2⌋ = ${Math.floor(k / 2)}`,
      callKey: `fastPow(${k})`,
      callLabel: `pow(${k})`,
      values: [...trail],
      labels: trail.map(e => `e=${e}`),
      index: trail.length - 1,
      pointers: { top: trail.length - 1 },
      codeLine: 0,
      depth,
      memory: depth + 1,
      note: 'Halves exponent per call: logarithmic depth O(log n)'
    };
    if (k === 0) {
      yield {
        type: 'return',
        label: 'base fastPow(2, 0) = 1',
        returnValue: 1,
        values: [...trail],
        labels: trail.map(e => `e=${e}`),
        index: trail.length - 1,
        codeLine: 1,
        depth,
        memory: depth + 1
      };
      return 1;
    }
    const half = yield* solve(Math.floor(k / 2), depth + 1);
    const val = k % 2 === 0 ? half * half : 2 * half * half;
    yield {
      type: 'return',
      label: `fastPow(2, ${k}) = ${k % 2 ? '2×' : ''}${half}² = ${val}`,
      returnValue: val,
      values: [...trail],
      labels: trail.map(e => `e=${e}`),
      index: Math.max(0, trail.indexOf(k)),
      codeLine: 3,
      depth,
      memory: depth + 1
    };
    return val;
  }
  return yield* solve(n, 0);
}

const powDacApproach: Approach = {
  id: 'pow-dac',
  name: 'Divide & Conquer Squaring',
  short: 'Binary exponentiation',
  paradigm: 'Divide and Conquer',
  complexity: { time: 'O(log n)', space: 'O(log n)', recurrence: 'T(n) = T(⌊n/2⌋) + O(1)' },
  description: 'Halves the exponent once and squares the result instead of multiplying n times.',
  color: '#2b7a5b',
  pseudocode: [
    'function fastPow(x, n):',
    '  if n == 0: return 1',
    '  half = fastPow(x, ⌊n / 2⌋)',
    '  return (x * half * half) if n odd else (half * half)'
  ],
  run: powerDac
};

const powLinearApproach: Approach = {
  id: 'pow-linear',
  name: 'Normal Linear Recursion',
  short: 'Step-by-1 recursion',
  paradigm: 'Recursion and Backtracking',
  complexity: { time: 'O(n)', space: 'O(n)', recurrence: 'T(n) = T(n − 1) + O(1)' },
  description: 'Reduces n by 1 on every call, building a linear chain of n stack frames.',
  color: '#d94e28',
  pseudocode: [
    'function linearPow(x, n):',
    '  if n == 0: return 1',
    '  return x * linearPow(x, n - 1)'
  ],
  run: powerNormalRecursion
};

type MatchupConfig = {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  inputLabel: string;
  min: number;
  max: number;
  defaultInput: number;
  contenders: Approach[];
  expectedAnswer: (n: number) => number | string;
  whySummary: string;
};

const MATCHUPS: MatchupConfig[] = [
  {
    id: 'dac-vs-rec-pow',
    category: 'DAC vs. Normal Recursion (2ⁿ)',
    title: 'Binary Exponentiation (D&C) vs. Linear Recursion',
    subtitle:
      'Same input exponent n: halving the problem (n → ⌊n/2⌋) collapses O(n) frames down to O(log n).',
    inputLabel: 'exponent (n)',
    min: 3,
    max: 18,
    defaultInput: 12,
    contenders: [powDacApproach, powLinearApproach],
    expectedAnswer: n => 2 ** n,
    whySummary:
      'Divide & Conquer solves ONE half-sized subproblem T(⌊n/2⌋) and squares it in O(1), yielding O(log n) calls instead of Normal Recursion’s T(n − 1) + O(1) = O(n) linear chain.'
  },
  {
    id: 'dac-vs-rec-fib',
    category: 'DAC vs. Normal Recursion (Fibonacci)',
    title: 'Fast Doubling (D&C) vs. Naive Binary Recursion',
    subtitle:
      'Halving via matrix identities T(n) = T(⌊n/2⌋) + O(1) vs. unmemoized branching T(n) = T(n−1) + T(n−2) + O(1).',
    inputLabel: 'n',
    min: 4,
    max: 12,
    defaultInput: 8,
    contenders: [fibonacci[4], fibonacci[0]],
    expectedAnswer: n => {
      let a = 0;
      let b = 1;
      for (let i = 0; i < n; i++) [a, b] = [b, a + b];
      return a;
    },
    whySummary:
      'Fast Doubling D&C eliminates overlapping subtrees altogether by jumping directly to ⌊n/2⌋ in O(log n) steps, whereas Naive Recursion branches twice per call in O(2ⁿ).'
  },
  {
    id: 'backtrack-vs-brute',
    category: 'Backtracking vs. Brute Force',
    title: 'Constraint Backtracking vs. Brute-Force Enumeration (N-Queens)',
    subtitle:
      'Watch choose / explore / unchoose prune entire dead subtrees immediately vs. blind nⁿ enumeration.',
    inputLabel: 'board size (N)',
    min: 4,
    max: 6,
    defaultInput: 4,
    contenders: [nQueens[0], nQueens[2]],
    expectedAnswer: n => ({ 4: 2, 5: 10, 6: 4 }[n] ?? 2),
    whySummary:
      'Backtracking checks column and diagonal attacks BEFORE recursing, amputating invalid branches at row 1 instead of expanding all nⁿ leaf configurations.'
  },
  {
    id: 'dac-dp-greedy-activity',
    category: 'D&C vs. DP vs. Greedy (Optimal Greedy)',
    title: 'Activity Selection: Divide & Conquer vs. DP vs. Greedy',
    subtitle:
      'All three paradigms solve the exact same interval set — demonstrating when the greedy-choice property wins cleanly.',
    inputLabel: 'activities (n)',
    min: 4,
    max: 11,
    defaultInput: 7,
    contenders: [activitySelection[2], activitySelection[1], activitySelection[0]],
    expectedAnswer: n => {
      const g = activitySelection[1].run(n);
      let r = g.next();
      while (!r.done) r = g.next();
      return r.value;
    },
    whySummary:
      'Because earliest-finish selection satisfies the greedy-choice theorem, Greedy reaches the exact global optimum in a single O(n) pass after sorting, avoiding DP’s O(n²) pairs and unmemoized D&C’s O(2ⁿ) splits.'
  },
  {
    id: 'dac-dp-greedy-coins',
    category: 'Recursion vs. DP vs. Greedy (Counterexample)',
    title: 'Coin Change {1, 3, 4}: Recursion vs. Bottom-Up DP vs. Greedy',
    subtitle:
      'Try amount = 6: Greedy finishes in 3 steps with the WRONG coin count (4+1+1 = 3), while DP finds the true optimum (3+3 = 2).',
    inputLabel: 'amount',
    min: 4,
    max: 12,
    defaultInput: 6,
    contenders: [coinChange[0], coinChange[2], coinChange[3]],
    expectedAnswer: n => {
      const g = coinChange[2].run(n);
      let r = g.next();
      while (!r.done) r = g.next();
      return r.value;
    },
    whySummary:
      'Greedy finishes in fewest steps O(c), yet {1, 3, 4} violates matroid/canonical structure at amount = 6 — proving Dynamic Programming O(nc) is the fastest CORRECT paradigm.'
  }
];

function countStats(steps: Step[], upTo: number) {
  let calls = 0;
  let peakDepth = 0;
  let pruned = 0;
  const end = Math.min(steps.length - 1, upTo);
  for (let i = 0; i <= end; i++) {
    const t = steps[i].type;
    if (t === 'call' || t === 'divide' || t === 'choose' || t === 'explore') calls++;
    if (t === 'prune') pruned++;
    if ((steps[i].depth ?? 0) > peakDepth) peakDepth = steps[i].depth!;
  }
  return { calls, peakDepth, pruned };
}

export function ComparisonArena({
  preferredView,
  onViewChange
}: {
  preferredView: ViewMode;
  onViewChange: (v: ViewMode) => void;
}) {
  const [matchupIdx, setMatchupIdx] = useState(0);
  const matchup = MATCHUPS[matchupIdx];
  const [input, setInput] = useState(matchup.defaultInput);
  const [showCode, setShowCode] = useState(true);

  const selectMatchup = (idx: number) => {
    setMatchupIdx(idx);
    setInput(MATCHUPS[idx].defaultInput);
  };

  const safeInput = clampInput(input, matchup.min, matchup.max, matchup.defaultInput);
  const expected = useMemo(() => matchup.expectedAnswer(safeInput), [matchup, safeInput]);

  const lanes = useMemo(
    () =>
      matchup.contenders.map(approach => {
        const steps = materialize(
          () => approach.run(safeInput),
          approach.pseudocode?.length ?? 6
        );
        const totalStats = countStats(steps, steps.length - 1);
        const finalResult = steps[steps.length - 1]?.result;
        return {
          approach,
          steps,
          totalStats,
          finalResult,
          isCorrect: finalResult === expected
        };
      }),
    [matchup, safeInput, expected]
  );

  const maxTimeline = Math.max(...lanes.map(l => l.steps.length));
  const hasBoard = lanes.some(l => Boolean(l.steps[0]?.board));
  const activeView: ViewMode = preferredView === 'board' && !hasBoard ? 'tree' : preferredView;

  const { index, playing, speed, setSpeed, togglePlay, stepBy, seek, reset } = useRafPlayback({
    total: maxTimeline,
    resetDeps: [matchupIdx, safeInput]
  });

  const correctLanes = lanes.filter(l => l.isCorrect);
  const winnerLane = [...(correctLanes.length > 0 ? correctLanes : lanes)].sort(
    (a, b) => a.steps.length - b.steps.length
  )[0];
  const slowestLane = [...lanes].sort((a, b) => b.steps.length - a.steps.length)[0];
  const stepRatio =
    winnerLane && slowestLane
      ? Math.max(1, Math.round((slowestLane.steps.length / Math.max(1, winnerLane.steps.length)) * 10) / 10)
      : 1;

  return (
    <div className="comparison-arena">
      <div className="matchup-tabs" role="tablist" aria-label="Paradigm comparison modes">
        {MATCHUPS.map((m, idx) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={idx === matchupIdx}
            className={idx === matchupIdx ? 'matchup-tab active' : 'matchup-tab'}
            onClick={() => selectMatchup(idx)}
          >
            {m.category}
          </button>
        ))}
      </div>

      <div className="arena-header">
        <div>
          <h3>{matchup.title}</h3>
          <p className="arena-sub">{matchup.subtitle}</p>
        </div>
        <div className="arena-controls-top">
          <label className="arena-slider">
            <span>
              {matchup.inputLabel}: <strong className="mono">{safeInput}</strong>
            </span>
            <input
              type="range"
              min={matchup.min}
              max={matchup.max}
              value={safeInput}
              onChange={e => setInput(+e.target.value)}
            />
          </label>
          <div className="view-switcher" role="tablist" aria-label="Comparison view switcher">
            {hasBoard && (
              <button
                type="button"
                className={activeView === 'board' ? 'view-tab active' : 'view-tab'}
                onClick={() => onViewChange('board')}
              >
                2D Board
              </button>
            )}
            <button
              type="button"
              className={activeView === 'tree' ? 'view-tab active' : 'view-tab'}
              onClick={() => onViewChange('tree')}
            >
              Recursion Tree
            </button>
            <button
              type="button"
              className={activeView === 'array' ? 'view-tab active' : 'view-tab'}
              onClick={() => onViewChange('array')}
            >
              Array / Table
            </button>
            <button
              type="button"
              className={showCode ? 'view-tab active' : 'view-tab'}
              onClick={() => setShowCode(v => !v)}
            >
              Code
            </button>
          </div>
        </div>
      </div>

      <div className={`arena-lanes cols-${lanes.length}`}>
        {lanes.map(lane => {
          const laneIdx = Math.min(index, lane.steps.length - 1);
          const step = lane.steps[laneIdx];
          const finishedEarly = index >= lane.steps.length - 1;
          const live = countStats(lane.steps, laneIdx);

          return (
            <div key={lane.approach.id} className="arena-lane">
              <div className="lane-head" style={{ borderTopColor: lane.approach.color }}>
                <div>
                  <span className="lane-paradigm">{lane.approach.paradigm}</span>
                  <h4>{lane.approach.name}</h4>
                </div>
                <span className="mono lane-comp">
                  {lane.approach.complexity.time} · {lane.approach.complexity.space}
                </span>
              </div>

              <div className="viz-subbar">
                <span className="step-label">
                  {finishedEarly
                    ? `${lane.isCorrect ? '✓' : '×'} Done in ${lane.steps.length} steps (Result: ${lane.finalResult})`
                    : step?.label}
                </span>
              </div>

              <div className="lane-stage">
                {activeView === 'board' && step?.board ? (
                  <GridBoardView
                    board={step.board}
                    stepType={step.type}
                    note={step.note}
                    accentColor={lane.approach.color}
                  />
                ) : activeView === 'tree' ? (
                  <RecursionTreeView
                    steps={lane.steps}
                    index={laneIdx}
                    accentColor={lane.approach.color}
                  />
                ) : (
                  <ArraySimulationView
                    step={step}
                    accentColor={lane.approach.color}
                    input={safeInput}
                  />
                )}
              </div>

              {showCode && lane.approach.pseudocode && (
                <PseudocodePanel
                  lines={lane.approach.pseudocode}
                  activeLine={step?.codeLine}
                  accentColor={lane.approach.color}
                />
              )}

              <div className="lane-counters">
                <div>
                  <span>Steps</span>
                  <strong>
                    {laneIdx + 1}/{lane.steps.length}
                  </strong>
                </div>
                <div>
                  <span>Calls / Branches</span>
                  <strong>{live.calls}</strong>
                </div>
                <div>
                  <span>Peak depth</span>
                  <strong>{live.peakDepth}</strong>
                </div>
                <div>
                  <span>Result</span>
                  <strong style={{ color: lane.isCorrect ? 'var(--green)' : 'var(--accent)' }}>
                    {lane.finalResult} {lane.isCorrect ? '✓' : '×'}
                  </strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <PlaybackControls
        playing={playing}
        index={index}
        total={maxTimeline}
        speed={speed}
        onPlay={togglePlay}
        onStep={stepBy}
        onSeek={seek}
        onReset={reset}
        onSpeed={setSpeed}
      />

      <div className="arena-summary">
        <div className="summary-head">
          <span className="kicker">HEAD-TO-HEAD SUMMARY · N = {safeInput}</span>
          <strong>
            Winner: {winnerLane.approach.name} ({winnerLane.steps.length} trace steps — {stepRatio}×
            fewer than {slowestLane.approach.name}’s {slowestLane.steps.length} steps)
          </strong>
        </div>
        <p>{matchup.whySummary}</p>
        <div className="recurrence-row">
          {lanes.map(l => (
            <div key={l.approach.id} className="recurrence-chip">
              <strong style={{ color: l.approach.color }}>{l.approach.name}</strong>
              <span className="mono">
                {l.approach.complexity.recurrence ?? `${l.approach.complexity.time} time`} →{' '}
                {l.approach.complexity.time} time, {l.approach.complexity.space} space ·{' '}
                {l.totalStats.calls} calls · {l.steps.length} steps · ans={l.finalResult}{' '}
                {l.isCorrect ? '✓' : '× wrong'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
