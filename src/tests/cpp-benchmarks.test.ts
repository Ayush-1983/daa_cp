import { describe, it, expect } from 'vitest';
import generated from '../data/cpp-benchmarks.generated.json';
import { benchmarkMetadata, benchmarkRows } from '../data/benchmarks';

describe('generated C++ measurements', () => {
  it('identifies its native source and covers all 2055 configured rows across 32 approaches', () => {
    expect(benchmarkMetadata.source).toContain('C++17');
    expect(generated.rows).toHaveLength(2055);
    expect(benchmarkRows('josephus', ['recurrence'], 41, 3)[0]).toMatchObject({
      ops: 40,
      memory: 1,
      correct: true
    });
    expect(benchmarkRows('tiling', ['quadrant-dac'], 3)[0]).toMatchObject({
      ops: 21,
      correct: true
    });
    expect(benchmarkRows('n-queens', ['bitmask'], 8)[0]).toMatchObject({
      correct: true
    });
    expect(benchmarkRows('activity-selection', ['greedy'], 12)[0]).toMatchObject({
      memory: 1,
      correct: true
    });
  });

  it('records exact correctness across all rows, isolating greedy coin-change and k != 2 bitwise restrictions', () => {
    for (const row of generated.rows as Array<(typeof generated.rows)[number] & { k?: number }>) {
      if (row.problem === 'coin-change' && row.approach === 'greedy') {
        expect(row.correct, `greedy at size=${row.size}`).toBe(row.size % 4 !== 2);
      } else if (row.problem === 'josephus' && row.approach === 'binary') {
        expect(row.correct, `josephus/binary at size=${row.size}, k=${row.k}`).toBe(row.k === 2);
        expect(row.ops).toBe(1);
        expect(row.memory).toBe(1);
      } else {
        expect(row.correct, `${row.problem}/${row.approach} at size=${row.size}`).toBe(true);
      }
    }
  });

  it('verifies structural complexity invariants across k and n', () => {
    for (const row of generated.rows) {
      expect(row.time).toBeGreaterThan(0);
      expect(row.ops).toBeGreaterThan(0);
      expect(row.memory).toBeGreaterThan(0);
    }
    expect(benchmarkRows('josephus', ['list'], 20, 5)[0].ops).toBe(95);
    expect(benchmarkRows('josephus', ['recurrence'], 20, 10)[0].ops).toBe(19);
    expect(benchmarkRows('sorting', ['heap'], 40)[0].memory).toBe(1);
    expect(benchmarkRows('fibonacci', ['space'], 16)[0].memory).toBe(2);
  });
});
