import { clampInput } from '../engine/playback';
import type { Approach, Step } from '../engine/types';

const coins = [1, 3, 4];
const infinity = Number.MAX_SAFE_INTEGER;

function* bruteForce(rawTarget: number): Generator<Step, number, void> {
  const target = clampInput(rawTarget, 1, 24, 6);
  const visits = Array(target + 1).fill(0);
  let emitted = 0;
  const limit = 700;
  function* solve(remaining: number, depth: number): Generator<Step, number, void> {
    if (remaining >= 0) visits[remaining]++;
    if (emitted++ < limit && remaining >= 0) {
      yield {
        type: 'call',
        label: `solve(${remaining}) — visit #${visits[remaining]}`,
        callKey: `solve(${remaining})`,
        callLabel: `amt(${remaining})`,
        values: [...visits],
        index: remaining,
        writeIndices: [remaining],
        pointers: { rem: remaining },
        codeLine: 0,
        depth,
        memory: depth + 1,
        note: 'Bar height = recursive visits per remaining amount (0..target)'
      };
    }
    if (remaining === 0) return 0;
    if (remaining < 0) return infinity;
    let best = infinity;
    for (const coin of coins) {
      best = Math.min(best, 1 + (yield* solve(remaining - coin, depth + 1)));
    }
    if (emitted++ < limit) {
      yield {
        type: 'return',
        label: `best(${remaining}) = ${best}`,
        returnValue: best,
        values: [...visits],
        index: remaining,
        pointers: { rem: remaining },
        codeLine: 4,
        depth,
        memory: depth + 1,
        note: 'Returns minimum coins across branches {−1, −3, −4}'
      };
    }
    return best;
  }
  return yield* solve(target, 0);
}

function* memoized(rawTarget: number): Generator<Step, number, void> {
  const target = clampInput(rawTarget, 1, 24, 6);
  const memo = new Map<number, number>();
  const table = Array(target + 1).fill(0);
  function* solve(remaining: number, depth: number): Generator<Step, number, void> {
    if (remaining < 0) return infinity;
    yield {
      type: 'call',
      label: `solve(${remaining})`,
      callKey: `solve(${remaining})`,
      callLabel: `amt(${remaining})`,
      values: [...table],
      index: remaining,
      pointers: { rem: remaining },
      codeLine: 0,
      depth,
      memory: memo.size + depth + 1,
      note: 'Cached optimal coin count per remaining amount (0..target)'
    };
    if (remaining === 0) return 0;
    if (memo.has(remaining)) {
      const value = memo.get(remaining)!;
      yield {
        type: 'cache-hit',
        label: `memo[${remaining}] → ${value}`,
        returnValue: value,
        values: [...table],
        index: remaining,
        readIndices: [remaining],
        pointers: { rem: remaining },
        codeLine: 2,
        depth,
        memory: memo.size + depth + 1,
        note: 'Cache hit reuses optimal count for sub-amount'
      };
      return value;
    }
    let best = infinity;
    for (const coin of coins) {
      best = Math.min(best, 1 + (yield* solve(remaining - coin, depth + 1)));
    }
    memo.set(remaining, best);
    table[remaining] = best;
    yield {
      type: 'return',
      label: `store memo[${remaining}] = ${best}`,
      returnValue: best,
      values: [...table],
      index: remaining,
      writeIndices: [remaining],
      pointers: { rem: remaining },
      codeLine: 4,
      depth,
      memory: memo.size + depth + 1,
      note: 'Cached optimal coin count per remaining amount (0..target)'
    };
    return best;
  }
  return yield* solve(target, 0);
}

function* bottomUp(rawTarget: number): Generator<Step, number, void> {
  const target = clampInput(rawTarget, 1, 24, 6);
  const dp = Array(target + 1).fill(infinity);
  dp[0] = 0;
  for (let amount = 1; amount <= target; amount++) {
    const reads: number[] = [];
    for (const coin of coins) {
      if (coin <= amount) {
        reads.push(amount - coin);
        dp[amount] = Math.min(dp[amount], dp[amount - coin] + 1);
      }
    }
    yield {
      type: 'cell-fill',
      label: `dp[${amount}] = ${dp[amount]} coin${dp[amount] === 1 ? '' : 's'}`,
      values: dp.map(v => (v === infinity ? 0 : v)),
      index: amount,
      readIndices: reads,
      writeIndices: [amount],
      pointers: { amt: amount },
      codeLine: 3,
      memory: dp.length,
      note: 'Reads dp[amt − c] for c ∈ {1, 3, 4}, writes dp[amt]'
    };
  }
  return dp[target];
}

function* greedy(rawTarget: number): Generator<Step, number, void> {
  let remaining = clampInput(rawTarget, 1, 24, 6);
  let count = 0;
  const selected: number[] = [];
  for (const coin of [...coins].reverse()) {
    while (coin <= remaining) {
      remaining -= coin;
      count++;
      selected.push(coin);
      yield {
        type: 'select',
        label: `Take coin ${coin}; ${remaining} remains`,
        values: [...selected],
        labels: selected.map((_, idx) => `#${idx + 1}`),
        index: selected.length - 1,
        writeIndices: [selected.length - 1],
        pointers: { pick: selected.length - 1 },
        codeLine: 2,
        memory: 1,
        note: 'Greedy picks largest fitting coin from {4, 3, 1} (suboptimal at 6: 4+1+1 vs 3+3)'
      };
    }
  }
  return count;
}

const colors = ['#d94e28', '#2b7a5b', '#c4841d', '#3b6ea5'];

export const coinChange: Approach[] = [
  {
    id: 'brute',
    name: 'Brute-force recursion',
    short: 'Exhaustive tree',
    paradigm: 'Recursion and Backtracking',
    complexity: { time: 'O(cⁿ)', space: 'O(n)', recurrence: 'T(a) = ∑ T(a − c) + O(1)' },
    description: 'Branches across every denomination at each step without remembering solved sub-amounts.',
    color: colors[0],
    pseudocode: [
      'function solve(rem):',
      '  if rem == 0: return 0; if rem < 0: return ∞',
      '  best = ∞',
      '  for c in {1, 3, 4}: best = min(best, 1 + solve(rem - c))',
      '  return best'
    ],
    run: bruteForce
  },
  {
    id: 'memo',
    name: 'Memoized recursion',
    short: 'Top-down cache',
    paradigm: 'Dynamic Programming',
    complexity: { time: 'O(nc)', space: 'O(n)' },
    description: 'Caches the fewest coins needed for each remaining amount so subtrees are solved once.',
    color: colors[1],
    pseudocode: [
      'function solveMemo(rem):',
      '  if rem <= 0: return 0 if rem == 0 else ∞',
      '  if rem in memo: return memo[rem]',
      '  memo[rem] = min_{c in {1,3,4}}(1 + solveMemo(rem - c))',
      '  return memo[rem]'
    ],
    run: memoized
  },
  {
    id: 'dp',
    name: 'Bottom-up DP',
    short: 'DP table',
    paradigm: 'Dynamic Programming',
    complexity: { time: 'O(nc)', space: 'O(n)' },
    description: 'Tabulates exact optimal counts iteratively from amount 1 up to the target.',
    color: colors[2],
    pseudocode: [
      'dp[0] = 0; dp[1..target] = ∞',
      'for amt = 1 to target:',
      '  for c in {1, 3, 4} where c <= amt:',
      '    dp[amt] = min(dp[amt], dp[amt - c] + 1)',
      'return dp[target]'
    ],
    run: bottomUp
  },
  {
    id: 'greedy',
    name: 'Greedy',
    short: 'Largest coin first',
    paradigm: 'Greedy',
    complexity: { time: 'O(c)', space: 'O(1)' },
    description: 'Repeatedly takes the largest fitting coin — fastest in time, yet wrong on non-canonical sets like {1, 3, 4}.',
    color: colors[3],
    pseudocode: [
      'count = 0',
      'for c in [4, 3, 1]:',
      '  while rem >= c: rem -= c; count++',
      'return count'
    ],
    run: greedy
  }
];
