import { describe, it, expect } from 'vitest';
import { fibonacci } from '../algorithms/fibonacci';
import { josephus } from '../algorithms/josephus';
import { coinChange } from '../algorithms/coinChange';
import { sorting, sortingInput } from '../algorithms/sorting';
import { lcs } from '../algorithms/lcs';
import { tiling } from '../algorithms/tiling';
import { nQueens } from '../algorithms/backtracking';
import { activitySelection } from '../algorithms/activitySelection';
import { benchmarkRows } from '../data/benchmarks';
import { materialize } from '../engine/playback';
import type { AlgorithmResult, Step } from '../engine/types';

function finish(g: Generator<Step, AlgorithmResult, void>) {
  let next = g.next();
  while (!next.done) next = g.next();
  return next.value;
}

describe('exhaustive algorithm correctness and C++ parity', () => {
  it('all 5 Fibonacci methods agree for n = 0..16 including base cases', () => {
    const expected = [0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987];
    for (let n = 0; n <= 16; n++) {
      for (const a of fibonacci) {
        expect(finish(a.run(n)), `${a.id} at n=${n}`).toBe(expected[n]);
        const steps = materialize(() => a.run(n));
        expect(steps[steps.length - 1].values?.length).toBeGreaterThan(0);
      }
    }
  });

  it('generalized Josephus methods agree across all k = 1..15 (including k > n) and O(1) bitwise matches at k = 2', () => {
    const [arr, list, rec, bin] = josephus;
    expect(bin.complexity.time).toBe('O(1)');
    expect(bin.onlyParam).toBe(2);

    for (let k = 1; k <= 15; k++) {
      for (let n = 1; n <= 41; n++) {
        const rArr = finish(arr.run(n, k));
        const rList = finish(list.run(n, k));
        const rRec = finish(rec.run(n, k));
        expect(rList, `list vs rec at n=${n}, k=${k}`).toBe(rRec);
        expect(rArr, `array vs rec at n=${n}, k=${k}`).toBe(rRec);
        if (k === 2) {
          expect(finish(bin.run(n, 2)), `binary O(1) at n=${n}`).toBe(rRec);
        }
      }
    }

    // Historical 67 AD Jotapata verification (n = 41, k = 3):
    // Penultimate two standing are #16 and #31; ultimate survivor is #31
    const arrJotapata = materialize(() => arr.run(41, 3));
    const listJotapata = materialize(() => list.run(41, 3));
    expect([...(arrJotapata[arrJotapata.length - 3].values ?? [])].sort((a, b) => a - b)).toEqual([
      16, 31
    ]);
    expect([...(listJotapata[listJotapata.length - 3].values ?? [])].sort((a, b) => a - b)).toEqual([
      16, 31
    ]);
    expect(finish(rec.run(7, 3))).toBe(4);
    expect(finish(arr.run(41, 3))).toBe(31);
    expect(finish(list.run(41, 3))).toBe(31);
    expect(finish(rec.run(41, 3))).toBe(31);
    expect(finish(bin.run(12, 2))).toBe(9);
    expect(finish(rec.run(5, 1))).toBe(5);
  });

  it('coin change methods agree on optima and match C++ greedy correctness across 3..24', () => {
    const [brute, memo, dp, greedy] = coinChange;
    for (let amount = 3; amount <= 24; amount++) {
      const dpAns = finish(dp.run(amount));
      const memoAns = finish(memo.run(amount));
      expect(memoAns).toBe(dpAns);
      if (amount <= 15) {
        expect(finish(brute.run(amount))).toBe(dpAns);
      }
      const greedyAns = finish(greedy.run(amount));
      const cppGreedy = benchmarkRows('coin-change', ['greedy'], amount)[0];
      expect(greedyAns === dpAns, `greedy parity at amount=${amount}`).toBe(cppGreedy.correct);
    }
    expect(coinChange.map(a => finish(a.run(6)))).toEqual([2, 2, 2, 3]);
  });

  it('all 5 sorting methods (including Heap sort) produce identical, genuinely sorted permutations across 3..40', () => {
    for (let n = 3; n <= 40; n++) {
      const raw = sortingInput(n);
      const expectedSorted = [...raw].sort((x, y) => x - y).join(', ');
      for (const a of sorting) {
        const out = finish(a.run(n)) as string;
        expect(out, `${a.id} at n=${n}`).toBe(expectedSorted);
      }
    }
  });

  it('all 4 LCS methods agree across 3..18', () => {
    const [rec, memo, tbl, sp] = lcs;
    for (let n = 3; n <= 18; n++) {
      const expected = finish(tbl.run(n));
      expect(finish(memo.run(n)), `memo at n=${n}`).toBe(expected);
      expect(finish(sp.run(n)), `space at n=${n}`).toBe(expected);
      if (n <= 13) {
        expect(finish(rec.run(n)), `recursion at n=${n}`).toBe(expected);
      }
    }
  });

  it('L-Tromino Tiling places exact (4^n - 1)/3 tiles and covers every non-defective cell for n = 1..4', () => {
    for (let n = 1; n <= 4; n++) {
      const expectedTiles = (4 ** n - 1) / 3;
      for (const a of tiling) {
        const steps = materialize(() => a.run(n));
        const finalStep = steps[steps.length - 1];
        expect(finalStep.result, `${a.id} at n=${n}`).toBe(expectedTiles);
        expect(finalStep.board).toBeDefined();
        const cells = finalStep.board!.cells;
        expect(cells.filter(c => c === -1)).toHaveLength(1);
        expect(cells.filter(c => c === 0)).toHaveLength(0);
      }
    }
  });

  it('N-Queens Constraint Backtracking, Bitmask, and Brute Force agree across N = 4..8 and emit choose/unchoose/prune', () => {
    const expected: Record<number, number> = { 4: 2, 5: 10, 6: 4, 7: 40, 8: 92 };
    for (let n = 4; n <= 8; n++) {
      for (const a of nQueens) {
        expect(finish(a.run(n)), `${a.id} at N=${n}`).toBe(expected[n]);
      }
    }
    const btSteps = materialize(() => nQueens[0].run(4));
    expect(btSteps.some(s => s.type === 'choose')).toBe(true);
    expect(btSteps.some(s => s.type === 'unchoose')).toBe(true);
    expect(btSteps.some(s => s.type === 'prune')).toBe(true);
  });

  it('Activity Selection Greedy, DP, Divide & Conquer, and Backtracking all agree across n = 3..16', () => {
    for (let n = 3; n <= 16; n++) {
      const answers = activitySelection.map(a => finish(a.run(n)));
      expect(new Set(answers).size, `activity selection parity at n=${n}`).toBe(1);
    }
  });
});
