import generated from './cpp-benchmarks.generated.json';
import type { Metrics } from '../engine/types';

type GeneratedRow = Metrics & { problem: string; correct: boolean; k?: number };
const rows = generated.rows as GeneratedRow[];
const index = new Map(
  rows.map(row => [
    row.k !== undefined
      ? `${row.problem}:${row.approach}:${row.size}:${row.k}`
      : `${row.problem}:${row.approach}:${row.size}`,
    row
  ])
);

export const benchmarkMetadata = {
  source: generated.source,
  trials: generated.trials,
  timeUnit: generated.time_unit,
  memoryUnit: generated.memory_unit
};

export function benchmarkRows(
  problem: string,
  ids: string[],
  size: number,
  param?: number
): Metrics[] {
  return ids.map(approach => {
    const key =
      problem === 'josephus'
        ? `${problem}:${approach}:${size}:${param ?? 2}`
        : `${problem}:${approach}:${size}`;
    const row = index.get(key);
    if (!row) {
      throw new Error(
        `Missing C++ benchmark row for ${problem}/${approach} at size ${size}${
          param !== undefined ? ` (k=${param})` : ''
        }`
      );
    }
    return {
      approach: row.approach,
      size: row.size,
      k: row.k,
      time: row.time,
      ops: row.ops,
      memory: row.memory,
      correct: row.correct
    };
  });
}
