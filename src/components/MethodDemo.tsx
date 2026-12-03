import { useState } from 'react';
import { paretoFront } from '../engine/pareto';
import type { Metrics } from '../engine/types';

const INITIAL_POINTS: Metrics[] = [
  { approach: 'A', size: 1, time: 18, ops: 1, memory: 78 },
  { approach: 'B', size: 1, time: 42, ops: 1, memory: 44 },
  { approach: 'C', size: 1, time: 74, ops: 1, memory: 18 },
  { approach: 'D', size: 1, time: 64, ops: 1, memory: 68 }
];

const LEFT = 15;
const WIDTH = 78;
const TOP = 8;
const BOTTOM = 78;
const HEIGHT = BOTTOM - TOP;

const toX = (time: number) => LEFT + (time / 100) * WIDTH;
const toY = (memory: number) => BOTTOM - (memory / 100) * HEIGHT;

export function MethodDemo() {
  const [points, setPoints] = useState<Metrics[]>(INITIAL_POINTS);
  const [dragging, setDragging] = useState<number | null>(null);

  const front = paretoFront(points, 'time', 'memory');
  const sortedFront = [...front].sort((a, b) => a.time - b.time || b.memory - a.memory);
  const frontierPolyline = sortedFront.map(p => `${toX(p.time)},${toY(p.memory)}`).join(' ');

  return (
    <figure>
      <div className="method-demo">
        <div className="method-demo-head">
          <span className="figure-label">FIG. 01 · INTERACTIVE DOMINANCE SANDBOX</span>
          <span className="step-label">
            {front.length} / {points.length} Pareto-optimal
          </span>
        </div>
        <svg
          viewBox="0 0 100 90"
          role="img"
          aria-label="Fig. 01: Interactive Pareto frontier sandbox"
          onPointerMove={e => {
            if (dragging === null || e.buttons !== 1) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const svgX = ((e.clientX - rect.left) / rect.width) * 100;
            const svgY = ((e.clientY - rect.top) / rect.height) * 90;
            const nextTime = Math.round(Math.max(5, Math.min(95, ((svgX - LEFT) / WIDTH) * 100)));
            const nextMem = Math.round(Math.max(5, Math.min(95, ((BOTTOM - svgY) / HEIGHT) * 100)));
            setPoints(prev =>
              prev.map((p, idx) =>
                idx === dragging ? { ...p, time: nextTime, memory: nextMem } : p
              )
            );
          }}
          onPointerUp={() => setDragging(null)}
          onPointerCancel={() => setDragging(null)}
        >
          <line x1={LEFT} y1={TOP + HEIGHT * 0.33} x2={LEFT + WIDTH} y2={TOP + HEIGHT * 0.33} className="grid-line" />
          <line x1={LEFT} y1={TOP + HEIGHT * 0.66} x2={LEFT + WIDTH} y2={TOP + HEIGHT * 0.66} className="grid-line" />
          <line x1={LEFT + WIDTH * 0.33} y1={TOP} x2={LEFT + WIDTH * 0.33} y2={BOTTOM} className="grid-line" />
          <line x1={LEFT + WIDTH * 0.66} y1={TOP} x2={LEFT + WIDTH * 0.66} y2={BOTTOM} className="grid-line" />

          <line x1={LEFT} y1={BOTTOM} x2={LEFT + WIDTH} y2={BOTTOM} className="axis-line" />
          <line x1={LEFT} y1={BOTTOM} x2={LEFT} y2={TOP} className="axis-line" />

          <text x={LEFT + WIDTH / 2} y="86.5" textAnchor="middle" className="axis-text">
            time → lower is better
          </text>
          <text
            x="5.5"
            y={TOP + HEIGHT / 2}
            transform={`rotate(-90 5.5 ${TOP + HEIGHT / 2})`}
            textAnchor="middle"
            className="axis-text"
          >
            memory → lower is better
          </text>

          {sortedFront.length > 1 && (
            <polyline points={frontierPolyline} className="frontier-line" />
          )}

          {points.map((p, i) => {
            const cx = toX(p.time);
            const cy = toY(p.memory);
            const isFront = front.includes(p);
            const flipLeft = cx > 76;
            return (
              <g
                key={p.approach}
                className={isFront ? 'demo-point front' : 'demo-point'}
                onPointerDown={e => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDragging(i);
                }}
              >
                <circle cx={cx} cy={cy} r="4.6" className="halo" />
                <circle cx={cx} cy={cy} r="2.7" className="dot" />
                <text
                  x={flipLeft ? cx - 4.5 : cx + 4.5}
                  y={cy - 1.2}
                  textAnchor={flipLeft ? 'end' : 'start'}
                  className="pt-name"
                >
                  {p.approach}
                </text>
                <text
                  x={flipLeft ? cx - 4.5 : cx + 4.5}
                  y={cy + 2.6}
                  textAnchor={flipLeft ? 'end' : 'start'}
                  className="pt-coords"
                >
                  ({p.time}, {p.memory})
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption>
        <strong>Fig. 01</strong> — Drag any candidate (A–D). Moving toward the bottom-left origin
        reduces cost; a point joins the frontier only when no rival beats it on both axes.
      </figcaption>
    </figure>
  );
}
