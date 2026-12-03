import type { Step, StepType } from './types';

const DEFAULT_LINE_BY_TYPE: Record<StepType, number> = {
  call: 0,
  divide: 1,
  explore: 1,
  choose: 2,
  'place-tile': 2,
  compare: 2,
  'cache-hit': 1,
  'cell-fill': 3,
  swap: 3,
  select: 3,
  eliminate: 3,
  prune: 4,
  unchoose: 4,
  return: 5,
  complete: 5
};

export function clampInput(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function materialize(
  factory: () => Generator<Step, number | string, void>,
  codeLinesCount = 6
): Step[] {
  const gen = factory();
  const steps: Step[] = [];
  let next = gen.next();
  while (!next.done) {
    const s = next.value;
    const inferredLine =
      s.codeLine !== undefined
        ? s.codeLine
        : Math.min(Math.max(0, codeLinesCount - 1), DEFAULT_LINE_BY_TYPE[s.type] ?? 0);
    steps.push({
      ...s,
      codeLine: inferredLine
    });
    next = gen.next();
  }
  const last = steps[steps.length - 1];
  const raw = String(next.value);
  const summary = raw.length > 38 ? `${raw.slice(0, 35)}…` : raw;
  steps.push({
    type: 'complete',
    label: `Complete — Result: ${summary}`,
    values: last?.values ?? [0],
    labels: last?.labels,
    index: last?.index,
    pointers: last?.pointers,
    board: last?.board,
    codeLine: Math.max(0, codeLinesCount - 1),
    depth: last?.depth ?? 0,
    memory: last?.memory ?? 1,
    note: last?.note,
    result: next.value
  });
  return steps;
}
