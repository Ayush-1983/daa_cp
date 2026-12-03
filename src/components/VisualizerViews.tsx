import { memo, useMemo } from 'react';
import { buildCallTree } from '../engine/tree';
import type { GridBoard, Step } from '../engine/types';

const TILE_PALETTE = [
  '#d94e28',
  '#2b7a5b',
  '#3b6ea5',
  '#c4841d',
  '#8e4568',
  '#4d8b86',
  '#b5653b',
  '#6a5d9a'
];

export const RecursionTreeView = memo(function RecursionTreeView({
  steps,
  index,
  accentColor
}: {
  steps: Step[];
  index: number;
  accentColor: string;
}) {
  const tree = useMemo(() => buildCallTree(steps, index), [steps, index]);

  return (
    <svg viewBox="0 0 720 300" role="img" aria-label="Recursion tree visualization">
      <text x="24" y="22" className="trace-type" style={{ fill: accentColor }}>
        {tree.isIterative ? 'iteration chain' : 'recursion tree'}
      </text>
      <text x="696" y="22" textAnchor="end" className="trace-note">
        {tree.totalNodes} nodes
        {tree.repeatedCount > 0 ? ` · ⟳ ${tree.repeatedCount} repeated` : ''}
        {tree.prunedCount > 0 ? ` · ✗ ${tree.prunedCount} pruned` : ''}
        {tree.capped ? ` (window: ${tree.nodes.length})` : ''}
      </text>

      {tree.edges.map((e, idx) => (
        <line
          key={idx}
          x1={e.from.x}
          y1={e.from.y + 11}
          x2={e.to.x}
          y2={e.to.y - 11}
          stroke="var(--rule)"
          strokeWidth={e.to.status === 'active' || e.to.status === 'pending' ? 1.6 : 1}
          strokeDasharray={e.to.status === 'pruned' ? '3 3' : undefined}
        />
      ))}

      {tree.nodes.map(node => {
        const isActive = node.status === 'active';
        const isPending = node.status === 'pending';
        const isPruned = node.status === 'pruned';
        const isCached = node.status === 'cached';
        const isBacktracked = node.status === 'backtracked';

        const textStr = node.returnVal !== undefined ? `${node.label}→${node.returnVal}` : node.label;
        const boxW = Math.max(44, Math.min(138, textStr.length * 6.2 + 14));
        const fill = isActive
          ? accentColor
          : isCached
            ? 'var(--green)'
            : isPruned
              ? 'transparent'
              : 'var(--paper-2)';
        const stroke = isActive
          ? accentColor
          : isPruned
            ? 'var(--accent)'
            : isPending
              ? accentColor
              : node.repeated
                ? '#c4841d'
                : 'var(--rule)';

        return (
          <g key={node.id} opacity={isBacktracked ? 0.52 : 1}>
            <rect
              x={node.x - boxW / 2}
              y={node.y - 11}
              width={boxW}
              height={22}
              rx={4}
              fill={fill}
              stroke={stroke}
              strokeWidth={isActive || isPending || node.repeated ? 1.6 : 1}
              strokeDasharray={isPruned ? '3 2' : undefined}
            />
            <text
              x={node.x}
              y={node.y + 3.5}
              textAnchor="middle"
              style={{
                font: '9px var(--mono)',
                fill: isActive || isCached ? '#fff' : isPruned ? 'var(--accent)' : 'var(--ink)'
              }}
            >
              {textStr.length > 20 ? `${textStr.slice(0, 19)}…` : textStr}
            </text>
            {node.repeated && !isActive && (
              <text
                x={node.x + boxW / 2 - 2}
                y={node.y - 13}
                textAnchor="end"
                style={{ font: '8px var(--mono)', fill: '#c4841d' }}
              >
                ⟳ dup
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
});

export const ArraySimulationView = memo(function ArraySimulationView({
  step,
  accentColor,
  input,
  param
}: {
  step: Step;
  accentColor: string;
  input: number;
  param?: number;
}) {
  const vals = step?.values && step.values.length > 0 ? step.values : [0];
  const maxVal = Math.max(...vals.map(v => Math.abs(v)), 1);
  const readSet = new Set(step?.readIndices ?? []);
  const writeSet = new Set(step?.writeIndices ?? (step?.index !== undefined ? [step.index] : []));

  // Group pointer names by index so multiple pointers on the same cell stack cleanly
  const pointerGroups = useMemo(() => {
    const map = new Map<number, string[]>();
    if (step?.pointers) {
      for (const [name, idx] of Object.entries(step.pointers)) {
        if (idx >= 0 && idx < vals.length) {
          const list = map.get(idx) ?? [];
          list.push(name);
          map.set(idx, list);
        }
      }
    }
    return map;
  }, [step?.pointers, vals.length]);

  const plotLeft = 36;
  const plotWidth = 648;
  const slotWidth = plotWidth / vals.length;
  const gap = vals.length > 28 ? 2 : vals.length > 16 ? 3 : 6;
  const barWidth = Math.max(4, Math.min(64, slotWidth - gap));
  const showCellBoxes = vals.length <= 24;
  const labelStride = vals.length > 34 ? 3 : vals.length > 24 ? 2 : 1;

  return (
    <svg viewBox="0 0 720 300" role="img" aria-label="Array and table simulation view">
      <text x="36" y="24" className="trace-type" style={{ fill: accentColor }}>
        {step?.type}
      </text>
      <g transform="translate(684, 24)" textAnchor="end">
        <text className="trace-note">
          {step?.note ?? '■ write/active   ■ read   ↑ index pointers'}
        </text>
      </g>

      <line x1="32" y1="214" x2="688" y2="214" className="baseline" />

      {vals.map((v, i) => {
        const h = v === 0 ? 4 : Math.round(10 + (Math.abs(v) / maxVal) * 142);
        const xCenter = plotLeft + i * slotWidth + slotWidth / 2;
        const xBar = xCenter - barWidth / 2;
        const isWrite = writeSet.has(i) || i === step?.index;
        const isRead = !isWrite && readSet.has(i);
        const slotLabel = step?.labels?.[i] ?? i;
        const isJotapataSurvivor =
          input === 41 && param === 3 && (slotLabel === '#31' || slotLabel === '#16');

        const fill = isWrite
          ? accentColor
          : isRead
            ? '#3b6ea5'
            : isJotapataSurvivor
              ? '#c4841d'
              : 'var(--green)';

        const ptrNames = pointerGroups.get(i);

        return (
          <g key={i} className={isWrite || isRead || isJotapataSurvivor ? 'active-mark' : ''}>
            <rect
              x={xBar}
              y={214 - h}
              width={barWidth}
              height={h}
              className="bar"
              style={{ fill, opacity: isWrite || isRead || isJotapataSurvivor ? 1 : 0.68 }}
            />

            {showCellBoxes && (
              <>
                <rect
                  x={xBar}
                  y={218}
                  width={barWidth}
                  height={24}
                  rx={2}
                  fill={
                    isWrite
                      ? `color-mix(in srgb, ${accentColor} 18%, var(--paper-2))`
                      : isRead
                        ? 'color-mix(in srgb, #3b6ea5 18%, var(--paper-2))'
                        : 'var(--paper-2)'
                  }
                  stroke={isWrite ? accentColor : isRead ? '#3b6ea5' : 'var(--rule)'}
                  strokeWidth={isWrite || isRead ? 1.4 : 0.8}
                />
                <text
                  x={xCenter}
                  y={234}
                  textAnchor="middle"
                  style={{
                    font: '9.5px var(--mono)',
                    fill: 'var(--ink)',
                    fontWeight: isWrite ? 600 : 400
                  }}
                >
                  {v}
                </text>
              </>
            )}

            {(isWrite ||
              isRead ||
              isJotapataSurvivor ||
              (i % labelStride === 0 &&
                (labelStride === 1 || Math.abs(i - (step?.index ?? -99)) >= labelStride))) && (
              <text
                x={xCenter}
                y={showCellBoxes ? 256 : 232}
                textAnchor="middle"
                className="slot-label"
              >
                {slotLabel}
              </text>
            )}

            {ptrNames && (
              <g>
                <text
                  x={xCenter}
                  y={showCellBoxes ? 271 : 250}
                  textAnchor="middle"
                  style={{ font: '600 9px var(--mono)', fill: isWrite ? accentColor : '#3b6ea5' }}
                >
                  ↑
                </text>
                <text
                  x={xCenter}
                  y={showCellBoxes ? 283 : 262}
                  textAnchor="middle"
                  style={{ font: '500 8.5px var(--mono)', fill: isWrite ? accentColor : '#3b6ea5' }}
                >
                  {ptrNames.join(',')}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
});

export const GridBoardView = memo(function GridBoardView({
  board,
  stepType,
  note,
  accentColor
}: {
  board: GridBoard;
  stepType: string;
  note?: string;
  accentColor: string;
}) {
  const { kind, size, cells, quadrant, highlightCells } = board;
  const boardPx = 236;
  const cellPx = boardPx / size;
  const originX = 360 - boardPx / 2;
  const originY = 42;
  const highlightSet = new Set((highlightCells ?? []).map(([r, c]) => `${r}:${c}`));

  return (
    <svg viewBox="0 0 720 300" role="img" aria-label={`2D ${kind} board visualization`}>
      <text x="36" y="24" className="trace-type" style={{ fill: accentColor }}>
        {stepType}
      </text>
      {note && (
        <text x="684" y="24" textAnchor="end" className="trace-note">
          {note}
        </text>
      )}

      {Array.from({ length: size }, (_, r) =>
        Array.from({ length: size }, (_, c) => {
          const val = cells[r * size + c];
          const x = originX + c * cellPx;
          const y = originY + r * cellPx;
          const isHi = highlightSet.has(`${r}:${c}`);

          if (kind === 'queens') {
            const darkSq = (r + c) % 2 === 1;
            const fill =
              val === 2
                ? 'color-mix(in srgb, var(--accent) 26%, var(--paper))'
                : isHi && val === 1
                  ? `color-mix(in srgb, ${accentColor} 28%, var(--paper))`
                  : darkSq
                    ? 'var(--paper-3)'
                    : 'var(--paper-2)';
            return (
              <g key={`${r}-${c}`}>
                <rect
                  x={x}
                  y={y}
                  width={cellPx}
                  height={cellPx}
                  fill={fill}
                  stroke="var(--rule)"
                  strokeWidth={0.7}
                />
                {val === 1 && (
                  <text
                    x={x + cellPx / 2}
                    y={y + cellPx * 0.72}
                    textAnchor="middle"
                    style={{
                      fontSize: `${Math.max(12, cellPx * 0.62)}px`,
                      fill: isHi ? accentColor : 'var(--ink)'
                    }}
                  >
                    ♛
                  </text>
                )}
                {val === 2 && (
                  <text
                    x={x + cellPx / 2}
                    y={y + cellPx * 0.72}
                    textAnchor="middle"
                    style={{
                      font: `600 ${Math.max(11, cellPx * 0.52)}px var(--mono)`,
                      fill: 'var(--accent)'
                    }}
                  >
                    ✗
                  </text>
                )}
              </g>
            );
          }

          // L-Tromino Tiling cell
          const tileFill =
            val === -1
              ? 'var(--ink)'
              : val === 0
                ? 'var(--paper-2)'
                : TILE_PALETTE[(val - 1) % TILE_PALETTE.length];

          return (
            <g key={`${r}-${c}`}>
              <rect
                x={x + 0.6}
                y={y + 0.6}
                width={Math.max(1, cellPx - 1.2)}
                height={Math.max(1, cellPx - 1.2)}
                rx={size <= 8 ? 2 : 0.8}
                fill={tileFill}
                opacity={val === 0 ? 0.9 : isHi ? 1 : 0.82}
                stroke={isHi ? 'var(--ink)' : 'var(--rule)'}
                strokeWidth={isHi ? 1.8 : 0.4}
              />
              {val > 0 && size <= 8 && (
                <text
                  x={x + cellPx / 2}
                  y={y + cellPx * 0.64}
                  textAnchor="middle"
                  style={{ font: '500 9px var(--mono)', fill: '#fff' }}
                >
                  {val}
                </text>
              )}
              {val === -1 && size <= 8 && (
                <text
                  x={x + cellPx / 2}
                  y={y + cellPx * 0.65}
                  textAnchor="middle"
                  style={{ font: '600 10px var(--mono)', fill: 'var(--paper)' }}
                >
                  ■
                </text>
              )}
            </g>
          );
        })
      )}

      {kind === 'tiling' && quadrant && quadrant.size >= 2 && (
        <g pointerEvents="none">
          <rect
            x={originX + quadrant.col * cellPx}
            y={originY + quadrant.row * cellPx}
            width={quadrant.size * cellPx}
            height={quadrant.size * cellPx}
            fill="none"
            stroke={accentColor}
            strokeWidth={2}
          />
          {quadrant.size > 2 && (
            <>
              <line
                x1={originX + (quadrant.col + quadrant.size / 2) * cellPx}
                y1={originY + quadrant.row * cellPx}
                x2={originX + (quadrant.col + quadrant.size / 2) * cellPx}
                y2={originY + (quadrant.row + quadrant.size) * cellPx}
                stroke={accentColor}
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
              <line
                x1={originX + quadrant.col * cellPx}
                y1={originY + (quadrant.row + quadrant.size / 2) * cellPx}
                x2={originX + (quadrant.col + quadrant.size) * cellPx}
                y2={originY + (quadrant.row + quadrant.size / 2) * cellPx}
                stroke={accentColor}
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            </>
          )}
        </g>
      )}
    </svg>
  );
});

export const PseudocodePanel = memo(function PseudocodePanel({
  lines,
  activeLine,
  accentColor
}: {
  lines: string[];
  activeLine?: number;
  accentColor: string;
}) {
  if (!lines || lines.length === 0) return null;
  return (
    <div className="pseudocode-panel" aria-label="Synchronized algorithm pseudocode">
      {lines.map((line, idx) => {
        const active = idx === activeLine;
        return (
          <div
            key={idx}
            className={active ? 'code-line active' : 'code-line'}
            style={
              active
                ? {
                    borderLeftColor: accentColor,
                    background: `color-mix(in srgb, ${accentColor} 12%, var(--paper-2))`
                  }
                : undefined
            }
          >
            <span className="line-no">{String(idx + 1).padStart(2, '0')}</span>
            <code>{line}</code>
          </div>
        );
      })}
    </div>
  );
});
