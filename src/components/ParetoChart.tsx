import { useMemo, useState } from 'react';
import { benchmarkMetadata, benchmarkRows } from '../data/benchmarks';
import { dominatorOf, paretoFront, type MetricKey } from '../engine/pareto';
import type { Approach, SecondaryParam } from '../engine/types';

const METRIC_META: Record<MetricKey, { label: string; unit: string }> = {
  time: { label: 'Runtime (ms)', unit: 'ms' },
  ops: { label: 'Operations', unit: 'ops' },
  memory: { label: 'Peak state (units)', unit: 'units' }
};

function formatTick(val: number, key: MetricKey): string {
  if (key === 'time') {
    if (val === 0) return '0';
    if (val < 0.001) return val.toExponential(1);
    if (val < 0.1) return val.toFixed(4);
    if (val < 10) return val.toFixed(2);
    return val.toFixed(1);
  }
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(1)}k`;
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
  onInputChange: (n: number) => void;
  param?: number;
  secondaryInput?: SecondaryParam;
  onParamChange?: (k: number) => void;
};

export function ParetoChart({
  figureId,
  problemId,
  approaches,
  input,
  inputLabel,
  minInput = 3,
  maxInput,
  onInputChange,
  param,
  secondaryInput,
  onParamChange
}: Props) {
  const [x, setX] = useState<MetricKey>('time');
  const [y, setY] = useState<MetricKey>('memory');
  const [log, setLog] = useState(false);

  const rows = useMemo(
    () => benchmarkRows(problemId, approaches.map(a => a.id), input, param),
    [problemId, approaches, input, param]
  );

  const eligible = rows.filter(r => r.correct !== false);
  const front = paretoFront(eligible, x, y);

  const minX = Math.min(...rows.map(r => r[x]));
  const maxX = Math.max(...rows.map(r => r[x]), Number.EPSILON);
  const minY = Math.min(...rows.map(r => r[y]));
  const maxY = Math.max(...rows.map(r => r[y]), Number.EPSILON);

  const scaleVal = (v: number, min: number, max: number) => {
    if (log) {
      const lo = Math.log10(Math.max(min, 1e-7));
      const hi = Math.log10(Math.max(max, 1e-7));
      if (hi <= lo) return 0.5;
      return (Math.log10(Math.max(v, 1e-7)) - lo) / (hi - lo);
    }
    return max <= 0 ? 0 : v / max;
  };

  const plotLeft = 86;
  const plotRight = 660;
  const plotWidth = plotRight - plotLeft;
  const plotTop = 36;
  const plotBottom = 342;
  const plotHeight = plotBottom - plotTop;

  const positioned = useMemo(() => {
    const items = rows.map((r, i) => {
      const approach = approaches[i];
      const cx = plotLeft + scaleVal(r[x], minX, maxX) * plotWidth;
      const cy = plotBottom - scaleVal(r[y], minY, maxY) * plotHeight;
      const flipLeft = cx > 525;
      return {
        row: r,
        approach,
        cx,
        cy,
        lx: flipLeft ? cx - 13 : cx + 13,
        ly: cy - 6,
        anchor: (flipLeft ? 'end' : 'start') as 'start' | 'end'
      };
    });

    const sorted = [...items];
    for (let pass = 0; pass < 6; pass++) {
      sorted.sort((a, b) => a.ly - b.ly || a.lx - b.lx);
      for (let i = 1; i < sorted.length; i++) {
        for (let j = 0; j < i; j++) {
          const prev = sorted[j];
          const curr = sorted[i];
          const gapY = curr.ly - prev.ly;
          if (Math.abs(curr.lx - prev.lx) < 155 && gapY < 17) {
            const overlap = 17 - gapY;
            if (prev.ly <= plotTop - 6) {
              curr.ly = Math.min(plotBottom - 2, curr.ly + overlap);
            } else if (curr.ly >= plotBottom - 2) {
              prev.ly = Math.max(plotTop - 8, prev.ly - overlap);
            } else {
              prev.ly = Math.max(plotTop - 8, prev.ly - overlap / 2);
              curr.ly = Math.min(plotBottom - 2, curr.ly + overlap / 2);
            }
          }
        }
      }
    }
    return items;
  }, [rows, approaches, x, y, log, minX, maxX, minY, maxY]);

  const frontCoords = positioned
    .filter(p => p.row.correct !== false && front.includes(p.row))
    .sort((a, b) => a.cx - b.cx || a.cy - b.cy);

  const frontierPath = frontCoords.map(p => `${p.cx},${p.cy}`).join(' ');

  const ticks = [0, 0.5, 1];
  const tickValue = (t: number, min: number, max: number) => {
    if (log) {
      const lo = Math.log10(Math.max(min, 1e-7));
      const hi = Math.log10(Math.max(max, 1e-7));
      return 10 ** (lo + t * (hi - lo));
    }
    return t * max;
  };

  const hasSecondary = Boolean(secondaryInput && param !== undefined && onParamChange);

  return (
    <figure>
      <div className="chart-wrap">
        <div className="chart-head">
          <span className="figure-label">FIG. {figureId.toUpperCase()} · EMPIRICAL PARETO FRONTIER</span>
          <div className="chart-tools">
            <label>
              X
              <select value={x} onChange={e => setX(e.target.value as MetricKey)}>
                {(['time', 'ops', 'memory'] as MetricKey[]).map(k => (
                  <option key={k} value={k}>
                    {METRIC_META[k].label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Y
              <select value={y} onChange={e => setY(e.target.value as MetricKey)}>
                {(['memory', 'ops', 'time'] as MetricKey[]).map(k => (
                  <option key={k} value={k}>
                    {METRIC_META[k].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="check">
              <input type="checkbox" checked={log} onChange={e => setLog(e.target.checked)} />
              log scale
            </label>
          </div>
        </div>

        <svg
          viewBox="0 0 720 404"
          className="pareto"
          role="img"
          aria-label={`Fig. ${figureId}: Pareto plot of ${METRIC_META[x].label} against ${METRIC_META[y].label}`}
        >
          {ticks.map(t => {
            const gx = plotLeft + t * plotWidth;
            const gy = plotBottom - t * plotHeight;
            return (
              <g key={t}>
                {t > 0 && <line x1={gx} y1={plotTop} x2={gx} y2={plotBottom} className="grid-stroke" />}
                {t > 0 && <line x1={plotLeft} y1={gy} x2={plotRight} y2={gy} className="grid-stroke" />}
                <text x={gx} y={plotBottom + 18} textAnchor="middle" className="tick-label">
                  {formatTick(tickValue(t, minX, maxX), x)}
                </text>
                <text x={plotLeft - 10} y={gy + 3} textAnchor="end" className="tick-label">
                  {formatTick(tickValue(t, minY, maxY), y)}
                </text>
              </g>
            );
          })}

          <line x1={plotLeft} y1={plotBottom} x2={plotRight} y2={plotBottom} className="axis-stroke" />
          <line x1={plotLeft} y1={plotBottom} x2={plotLeft} y2={plotTop} className="axis-stroke" />

          <text x={(plotLeft + plotRight) / 2} y="392" textAnchor="middle" className="axis-title">
            {METRIC_META[x].label} → lower is better
          </text>
          <text
            x="20"
            y={(plotTop + plotBottom) / 2}
            transform={`rotate(-90 20 ${(plotTop + plotBottom) / 2})`}
            textAnchor="middle"
            className="axis-title"
          >
            {METRIC_META[y].label} → lower is better
          </text>

          {frontCoords.length > 1 && <polyline points={frontierPath} className="frontier-line" />}

          {positioned.map(({ row, approach, cx, cy, lx, ly, anchor }) => {
            const invalid = row.correct === false;
            const restricted =
              approach?.onlyParam !== undefined &&
              param !== undefined &&
              param !== approach.onlyParam;
            const winner = !invalid && front.includes(row);
            const dom = invalid ? undefined : dominatorOf(row, eligible, x, y);
            const domName = dom ? approaches.find(a => a.id === dom.approach)?.name : undefined;
            const status = restricted
              ? `Special case ${secondaryInput?.symbol ?? 'k'} = ${approach.onlyParam} only — excluded at ${secondaryInput?.symbol ?? 'k'} = ${param}`
              : invalid
                ? 'Incorrect result — excluded from Pareto frontier'
                : winner
                  ? 'On the Pareto frontier'
                  : `Dominated by ${domName}`;
            const detail = `${approach?.name}: ${formatTick(row[x], x)} ${METRIC_META[x].unit}, ${formatTick(row[y], y)} ${METRIC_META[y].unit} — ${status}`;
            const showLeader = Math.abs(ly - (cy - 6)) > 7;

            return (
              <g
                key={row.approach}
                className={invalid ? 'point invalid' : winner ? 'point winner' : 'point dominated'}
                tabIndex={0}
                aria-label={detail}
              >
                {showLeader && (
                  <line
                    x1={cx}
                    y1={cy}
                    x2={anchor === 'end' ? lx + 4 : lx - 4}
                    y2={ly - 3}
                    className="leader-line"
                  />
                )}
                {winner && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r="11.5"
                    className="winner-ring"
                    style={{ stroke: approach?.color }}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={winner ? 7.5 : 6}
                  className="main-dot"
                  style={
                    invalid
                      ? { stroke: 'var(--accent)' }
                      : { fill: approach?.color }
                  }
                />
                <text x={lx} y={ly} textAnchor={anchor}>
                  {approach?.name}
                  {invalid ? ' ×' : ''}
                </text>
                <title>{detail}</title>
              </g>
            );
          })}
        </svg>

        <div className={hasSecondary ? 'pareto-controls-bar dual' : 'pareto-controls-bar'}>
          <label className="size-slider">
            <span>Synchronized {inputLabel}</span>
            <strong className="mono">{input}</strong>
            <input
              type="range"
              min={minInput}
              max={maxInput}
              value={input}
              onChange={e => onInputChange(+e.target.value)}
            />
          </label>
          {hasSecondary && secondaryInput && onParamChange && (
            <label className="size-slider">
              <span>Synchronized {secondaryInput.label}</span>
              <strong className="mono">{param}</strong>
              <input
                type="range"
                min={secondaryInput.min}
                max={secondaryInput.max}
                value={param}
                onChange={e => onParamChange(+e.target.value)}
              />
            </label>
          )}
        </div>
      </div>
      <figcaption>
        <strong>Fig. {figureId}</strong> — Pareto frontier at {inputLabel} = {input}
        {secondaryInput && param !== undefined ? `, ${secondaryInput.symbol} = ${param}` : ''} (
        {benchmarkMetadata.trials}-trial median from {benchmarkMetadata.source}). Non-dominated
        methods are linked along the frontier; inapplicable or incorrect methods are marked × and
        excluded.
      </figcaption>
    </figure>
  );
}
