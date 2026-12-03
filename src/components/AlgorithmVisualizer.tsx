import { useMemo, useState } from 'react';
import type { Approach, ViewMode } from '../engine/types';
import { materialize } from '../engine/playback';
import { useRafPlayback } from '../engine/useRafPlayback';
import { PlaybackControls } from './PlaybackControls';
import {
  ArraySimulationView,
  GridBoardView,
  PseudocodePanel,
  RecursionTreeView
} from './VisualizerViews';

type Props = {
  figureId: string;
  approach: Approach;
  input: number;
  param?: number;
  secondarySymbol?: string;
  preferredView?: ViewMode;
  onViewChange?: (view: ViewMode) => void;
};

export function AlgorithmVisualizer({
  figureId,
  approach,
  input,
  param,
  secondarySymbol,
  preferredView = 'array',
  onViewChange
}: Props) {
  const codeCount = approach.pseudocode?.length ?? 6;
  const steps = useMemo(
    () => materialize(() => approach.run(input, param), codeCount),
    [approach, input, param, codeCount]
  );

  const { index, playing, speed, setSpeed, togglePlay, stepBy, seek, reset } = useRafPlayback({
    total: steps.length,
    resetDeps: [approach, input, param]
  });

  const [showCode, setShowCode] = useState(true);
  const hasBoard = Boolean(steps[0]?.board || approach.defaultView === 'board');

  const activeView: ViewMode =
    preferredView === 'board' && !hasBoard ? 'array' : preferredView;

  const step = steps[index] ?? steps[0];
  const depth = useMemo(() => {
    let maxD = 0;
    for (let i = 0; i <= index && i < steps.length; i++) {
      if ((steps[i].depth ?? 0) > maxD) maxD = steps[i].depth!;
    }
    return maxD;
  }, [steps, index]);

  const finalStep = steps[steps.length - 1];
  const rawResult = step?.type === 'complete' ? step.result : finalStep?.result;
  const restricted =
    approach.onlyParam !== undefined && param !== undefined && param !== approach.onlyParam;
  const resultText = restricted
    ? `${secondarySymbol ?? 'k'} = ${approach.onlyParam} only`
    : step?.type !== 'complete'
      ? 'in progress'
      : typeof rawResult === 'string' && rawResult.length > 14
        ? 'ordered ✓'
        : String(rawResult ?? '—');

  const setView = (mode: ViewMode) => {
    onViewChange?.(mode);
  };

  return (
    <div className="visualizer">
      <div className="viz-top">
        <span className="figure-label">FIG. {figureId.toUpperCase()} · LIVE EXECUTION TRACE</span>
        <div className="view-switcher" role="tablist" aria-label="Visualization view mode">
          {hasBoard && (
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'board'}
              className={activeView === 'board' ? 'view-tab active' : 'view-tab'}
              onClick={() => setView('board')}
            >
              2D Board
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'array'}
            className={activeView === 'array' ? 'view-tab active' : 'view-tab'}
            onClick={() => setView('array')}
          >
            Array / Table
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'tree'}
            className={activeView === 'tree' ? 'view-tab active' : 'view-tab'}
            onClick={() => setView('tree')}
          >
            Recursion Tree
          </button>
          {approach.pseudocode && (
            <button
              type="button"
              className={showCode ? 'view-tab active' : 'view-tab'}
              onClick={() => setShowCode(v => !v)}
              aria-pressed={showCode}
            >
              Code
            </button>
          )}
        </div>
      </div>

      <div className="viz-subbar">
        <span className="step-label">{step?.label}</span>
        {approach.complexity.recurrence && (
          <span className="recurrence-tag mono">{approach.complexity.recurrence}</span>
        )}
      </div>

      <div className="viz-stage" aria-live="polite">
        {activeView === 'board' && step?.board ? (
          <GridBoardView
            board={step.board}
            stepType={step.type}
            note={step.note}
            accentColor={approach.color}
          />
        ) : activeView === 'tree' ? (
          <RecursionTreeView steps={steps} index={index} accentColor={approach.color} />
        ) : (
          <ArraySimulationView
            step={step}
            accentColor={approach.color}
            input={input}
            param={param}
          />
        )}
      </div>

      {showCode && approach.pseudocode && (
        <PseudocodePanel
          lines={approach.pseudocode}
          activeLine={step?.codeLine}
          accentColor={approach.color}
        />
      )}

      <div className="counters">
        <div>
          <span>Trace step</span>
          <strong>
            {index + 1} / {steps.length}
          </strong>
        </div>
        <div>
          <span>Peak call depth</span>
          <strong>{depth}</strong>
        </div>
        <div>
          <span>State units</span>
          <strong>{step?.memory ?? Math.max(1, depth)}</strong>
        </div>
        <div title={rawResult !== undefined ? String(rawResult) : undefined}>
          <span>Trace status</span>
          <strong style={restricted ? { color: 'var(--accent)' } : undefined}>{resultText}</strong>
        </div>
      </div>

      <PlaybackControls
        playing={playing}
        index={index}
        total={steps.length}
        speed={speed}
        onPlay={togglePlay}
        onStep={stepBy}
        onSeek={seek}
        onReset={reset}
        onSpeed={setSpeed}
      />
    </div>
  );
}
