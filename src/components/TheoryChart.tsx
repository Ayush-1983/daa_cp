import { useMemo, useState } from 'react';
import { benchmarkMetadata, benchmarkRows } from '../data/benchmarks';
import type { Approach, SecondaryParam } from '../engine/types';

type ScaleMetric = 'ops' | 'time';

function formatYTick(val: number, metric: ScaleMetric): string {
  if (metric === 'time') {
    if (val < 0.001) return `${(val * 1000).toFixed(2)}µs`;
    if (val < 1) return `${val.toFixed(3)}ms`;
    return `${val.toFixed(1)}ms`;
  }
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}k`;
  return String(Math.round(val));
}

type Props = {
  figureId: string;
  problemId: string;
  approaches: Approach[];
  input: number;
  inputLabel: string;
  minInput?: number;
  maxInput: number;
  param?: number;
  secondaryInput?: SecondaryParam;
};

export function TheoryChart({
  figureId,
  problemId,
  approaches,
  input,
  inputLabel,
  minInput = 3,
  maxInput,
  param,
  secondaryInput
}: Props) {
  const [metric, setMetric] = useState<ScaleMetric>('ops');

  const sizes = useMemo(
    () => Array.from({ length: maxInput - minInput + 1 }, (_, idx) => idx + minInput),
    [minInput, maxInput]
  );

  const series = useMemo(
    () =>
      approaches.map(approach => {
        const pts = sizes.map(s => benchmarkRows(problemId, [approach.id], s, param)[0]);
        const hasInvalid = pts.some(p => p.correct === false);
        const restricted =
          approach.onlyParam !== undefined &&
          param !== undefined &&
          param !== approach.onlyParam;
        return { approach, pts, hasInvalid, restricted };
      }),
    [problemId, approaches, sizes, param]
  );

  const allVals = series.flatMap(s => s.pts.map(p => p[metric]));
  const minVal = Math.max(Math.min(...allVals), 1e-7);
  const maxVal = Math.max(...allVals, minVal * 1.5);
  const logMin = Math.log10(minVal);
  const logMax = Math.log10(maxVal);

  const plotLeft = 78;
  const plotRight = 682;
  const plotWidth = plotRight - plotLeft;
  const plotTop = 26;
  const plotBottom = 268;
  const plotHeight = plotBottom - plotTop;

  const toX = (s: number) =>
    plotLeft + ((s - minInput) / Math.max(1, maxInput - minInput)) * plotWidth;
  const toY = (v: number) => {
    const norm = (Math.log10(Math.max(v, 1e-7)) - logMin) / Math.max(1e-6, logMax - logMin);
    return plotBottom - norm * plotHeight;
  };

  const xTicks = Array.from(
    new Set([
      minInput,
      Math.round(minInput + (maxInput - minInput) * 0.33),
      Math.round(minInput + (maxInput - minInput) * 0.66),
      maxInput
    ])
  );
  const yTicks = [0, 0.33, 0.66, 1];
  const currentX = toX(input);

  return (
    <figure>
      <div className="theory">
        <div className="chart-head">
          <span className="figure-label">FIG. {figureId.toUpperCase()} · SCALING &amp; ASYMPTOTIC GROWTH</span>
          <div className="chart-tools">
            <label>
              Metric
              <select value={metric} onChange={e => setMetric(e.target.value as ScaleMetric)}>
                <option value="ops">C++ Operations (log₁₀)</option>
                <option value="time">C++ Median Runtime (log₁₀)</option>
              </select>
            </label>
          </div>
        </div>

        <div className="theory-legend">
          {series.map(({ approach, hasInvalid, restricted }) => (
            <span key={approach.id} className="legend-item">
              <span
                className={hasInvalid ? 'legend-swatch dashed' : 'legend-swatch'}
                style={{ background: approach.color, color: approach.color }}
              />
              <span>{approach.name}</span>
              <span className="legend-comp">· {approach.complexity.time}</span>
              {hasInvalid && (
                <span className="invalid-badge">
                  {restricted
                    ? `(× ${secondaryInput?.symbol ?? 'k'} = ${approach.onlyParam} only)`
                    : '(× fails correctness)'}
                </span>
              )}
            </span>
          ))}
        </div>

        <svg
          viewBox="0 0 720 326"
          role="img"
          aria-label={`Fig. ${figureId}: Native C++ ${metric} scaling across input sizes 3 to ${maxInput}`}
        >
          {yTicks.map(t => {
            const gy = plotBottom - t * plotHeight;
            const rawVal = 10 ** (logMin + t * (logMax - logMin));
            return (
              <g key={t}>
                {t > 0 && <line x1={plotLeft} y1={gy} x2={plotRight} y2={gy} className="grid-stroke" />}
                <text x={plotLeft - 10} y={gy + 3} textAnchor="end" className="tick-label">
                  {formatYTick(rawVal, metric)}
                </text>
              </g>
            );
          })}

          {xTicks.map(s => {
            const gx = toX(s);
            return (
              <g key={s}>
                {s > minInput && (
                  <line x1={gx} y1={plotTop} x2={gx} y2={plotBottom} className="grid-stroke" />
                )}
                <text x={gx} y={plotBottom + 18} textAnchor="middle" className="tick-label">
                  {s}
                </text>
              </g>
            );
          })}

          <line x1={plotLeft} y1={plotBottom} x2={plotRight} y2={plotBottom} className="axis-stroke" />
          <line x1={plotLeft} y1={plotBottom} x2={plotLeft} y2={plotTop} className="axis-stroke" />

          <line x1={currentX} y1={plotTop} x2={currentX} y2={plotBottom} className="current-size-line" />
          <text
            x={currentX > 610 ? currentX - 6 : currentX + 6}
            y={plotTop + 10}
            textAnchor={currentX > 610 ? 'end' : 'start'}
            className="current-size-label"
          >
            {problemId === 'coin-change'
              ? `amt=${input}`
              : param !== undefined && secondaryInput
                ? `n=${input}, ${secondaryInput.symbol}=${param}`
                : `n=${input}`}
          </text>

          <text x={(plotLeft + plotRight) / 2} y="314" textAnchor="middle" className="axis-title">
            Input size ({inputLabel}) → {minInput} to {maxInput}
          </text>
          <text
            x="18"
            y={(plotTop + plotBottom) / 2}
            transform={`rotate(-90 18 ${(plotTop + plotBottom) / 2})`}
            textAnchor="middle"
            className="axis-title"
          >
            {metric === 'ops' ? 'Operations (log₁₀)' : 'Median runtime (log₁₀)'}
          </text>

          {series.map(({ approach, pts, hasInvalid, restricted }) => {
            const polyline = pts.map(p => `${toX(p.size)},${toY(p[metric])}`).join(' ');
            return (
              <g key={approach.id}>
                <polyline
                  points={polyline}
                  fill="none"
                  stroke={approach.color}
                  strokeWidth="2.1"
                  strokeDasharray={hasInvalid ? '5 4' : undefined}
                  opacity={restricted ? 0.5 : 1}
                />
                {!restricted &&
                  pts
                    .filter(p => p.correct === false)
                    .map(p => {
                      const cx = toX(p.size);
                      const cy = toY(p[metric]);
                      return (
                        <text
                          key={p.size}
                          x={cx}
                          y={cy + 3.5}
                          textAnchor="middle"
                          fill={approach.color}
                          style={{ fontSize: '10px', fontWeight: 600 }}
                        >
                          ×
                        </text>
                      );
                    })}
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption>
        <strong>Fig. {figureId}</strong> — Empirical C++17 growth across every integer size from{' '}
        {minInput} to {maxInput}
        {secondaryInput && param !== undefined ? ` at ${secondaryInput.symbol} = ${param}` : ''} (
        {benchmarkMetadata.trials}-trial medians). Dashed trajectories flag special-case or
        suboptimal methods.
      </figcaption>
    </figure>
  );
}
