import type { Problem } from '../engine/types';
import { fibonacci } from './fibonacci';
import { josephus } from './josephus';
import { coinChange } from './coinChange';
import { sorting } from './sorting';
import { lcs } from './lcs';
import { tiling } from './tiling';
import { nQueens } from './backtracking';
import { activitySelection } from './activitySelection';

export const problems: Problem[] = [
  {
    id: 'fibonacci',
    number: '02',
    name: 'Fibonacci',
    shortTitle: 'Fibonacci',
    paradigm: 'Dynamic Programming',
    eyebrow: 'CHAPTER 02 · RECURRENCE & DYNAMIC PROGRAMMING',
    statement:
      'Compute the nth Fibonacci number while exposing repeated work, state reuse, and the cost of retaining history.',
    inputLabel: 'n',
    minInput: 3,
    defaultInput: 8,
    maxInput: 16,
    approaches: fibonacci,
    verdict:
      'Fast doubling wins at large n; the rolling pair is the clearest constant-space choice for ordinary inputs.'
  },
  {
    id: 'josephus',
    number: '03',
    name: 'Josephus problem',
    shortTitle: 'Josephus',
    paradigm: 'Dynamic Programming',
    eyebrow: 'CHAPTER 03 · GENERALIZED RECURRENCE VS. K = 2 CLOSED FORM',
    statement:
      'From a circle of n people numbered 1 through n, repeatedly count k steps and eliminate every kth person until one survivor remains.',
    inputLabel: 'people (n)',
    minInput: 3,
    defaultInput: 12,
    maxInput: 41,
    secondaryInput: {
      label: 'step size (k)',
      symbol: 'k',
      min: 1,
      max: 10,
      defaultValue: 2
    },
    historicalMoment: {
      input: 41,
      param: 3,
      buttonLabel: 'Recreate 67 AD Jotapata Siege (n = 41, k = 3)',
      kicker: 'HISTORICAL ARCHIVE · SIEGE OF JOTAPATA (YODFAT), 67 AD',
      title: 'Flavius Josephus & the Forty Comrades',
      story:
        'These exact numbers recreate the historical event that named the problem. Trapped in a cave by Roman forces after the fall of Jotapata in 67 AD, Jewish historian Flavius Josephus and 40 soldiers (41 men in total) stood in a circle and eliminated every third man (k = 3) rather than be captured. By claiming positions #31 (ultimate survivor, J(41, 3) = 31) and #16 (penultimate survivor), Josephus and one companion outlasted the pact and surrendered to Rome—preserving the story for mathematics.',
      facts: [
        '41 trapped men (n = 41)',
        'Every 3rd eliminated (k = 3)',
        'Penultimate survivor: #16',
        'Flavius Josephus: #31'
      ]
    },
    approaches: josephus,
    verdict:
      'For arbitrary k, the O(n) recurrence J(n, k) = (J(n−1, k) + k − 1) mod n + 1 owns the frontier; only in the special case k = 2 does bitwise MSB math collapse time to O(1).'
  },
  {
    id: 'coin-change',
    number: '04',
    name: 'Coin change',
    shortTitle: 'Coins',
    paradigm: 'Dynamic Programming',
    eyebrow: 'CHAPTER 04 · OPTIMIZATION & GREEDY COUNTEREXAMPLE',
    statement:
      'Make a target amount with the fewest coins from {1, 3, 4} — a non-canonical set where greedy chooses quickly and wrongly.',
    inputLabel: 'amount',
    minInput: 3,
    defaultInput: 6,
    maxInput: 24,
    approaches: coinChange,
    verdict:
      'Dynamic programming owns the reliable Pareto frontier; greedy is fastest, but correctness is a non-negotiable metric.'
  },
  {
    id: 'sorting',
    number: '05',
    name: 'Sorting',
    shortTitle: 'Sorting',
    paradigm: 'Divide and Conquer',
    eyebrow: 'CHAPTER 05 · ORDERING, HEAPS & PARTITIONING',
    statement:
      'Order identical pseudo-random sequences while weighing incremental shifts, merge buffers, in-place binary heaps, and randomized pivots.',
    inputLabel: 'items (n)',
    minInput: 3,
    defaultInput: 14,
    maxInput: 40,
    approaches: sorting,
    verdict:
      'Heap sort guarantees O(n log n) time in O(1) space; randomized quicksort leads on typical runtime, while merge sort buys stability with O(n) buffer space.'
  },
  {
    id: 'lcs',
    number: '06',
    name: 'Longest common subsequence',
    shortTitle: 'LCS',
    paradigm: 'Dynamic Programming',
    eyebrow: 'CHAPTER 06 · SEQUENCE ALIGNMENT & MEMORY',
    statement:
      'Find the longest ordered subsequence shared by two prefixes of length n without requiring contiguous characters.',
    inputLabel: 'prefix length (n)',
    minInput: 3,
    defaultInput: 9,
    maxInput: 18,
    approaches: lcs,
    verdict:
      'Two-row DP minimizes memory when computing length; the full 2D table remains essential when reconstructing the subsequence itself.'
  },
  {
    id: 'tiling',
    number: '07',
    name: 'L-Tromino tiling',
    shortTitle: 'Tiling',
    paradigm: 'Divide and Conquer',
    eyebrow: 'CHAPTER 07 · DIVIDE & CONQUER ON 2ⁿ × 2ⁿ DEFECTIVE GRIDS',
    statement:
      'Tile a 2ⁿ × 2ⁿ board missing one cell using L-shaped trominoes — showing how one central tile creates four independent subproblems with zero backtracking.',
    inputLabel: 'exponent n (2ⁿ×2ⁿ)',
    minInput: 1,
    defaultInput: 2,
    maxInput: 4,
    approaches: tiling,
    verdict:
      'Quadrant Divide & Conquer places every tile once in exact O(4ⁿ) = O(cells) time; blind backtracking stalls on isolated-cell dead ends.'
  },
  {
    id: 'n-queens',
    number: '08',
    name: 'N-Queens backtracking',
    shortTitle: 'N-Queens',
    paradigm: 'Recursion and Backtracking',
    eyebrow: 'CHAPTER 08 · RECURSION, PRUNING & BACKTRACKING',
    statement:
      'Count valid placements of N non-attacking queens on an N × N board by contrasting choose / explore / unchoose pruning against unpruned enumeration.',
    inputLabel: 'board size (N)',
    minInput: 4,
    defaultInput: 4,
    maxInput: 8,
    approaches: nQueens,
    verdict:
      'Bitmask backtracking leads on both time and O(1)-word state; constraint pruning cuts O(nⁿ) blind trees down by orders of magnitude.'
  },
  {
    id: 'activity-selection',
    number: '09',
    name: 'Activity selection',
    shortTitle: 'Greedy',
    paradigm: 'Greedy',
    eyebrow: 'CHAPTER 09 · GREEDY CHOICE VS. DP VS. DIVIDE & CONQUER',
    statement:
      'Schedule the maximum number of mutually compatible intervals — a problem where Greedy, DP, Divide & Conquer, and Backtracking all apply directly.',
    inputLabel: 'activities (n)',
    minInput: 3,
    defaultInput: 8,
    maxInput: 16,
    approaches: activitySelection,
    verdict:
      'Earliest-finish Greedy is provably optimal here, collapsing O(2ⁿ) D&C splits and O(n²) DP tables into a single linear scan after sorting.'
  }
];
