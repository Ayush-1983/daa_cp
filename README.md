# Algorithm Atlas

An animated, editorial exploration of algorithm trade-offs through reversible execution traces, native C++17 measurements, and Pareto-front analysis.

## Prerequisites

- **Node.js** (with `npm`) for the Vite + React + TypeScript frontend and Vitest suite
- **CMake (≥ 3.16)** and a **C++17 compiler** (`clang++`, `g++`, or MSVC) to rebuild native benchmarks

## Run

```bash
npm install
npm run benchmark:cpp
npm run dev
npm test
npm run build
```

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the local Vite development server |
| `npm run benchmark:cpp` | Configure and build `cpp/` with CMake (`Release`), run warm-ups + 9 trials, and regenerate `src/data/cpp-benchmarks.generated.json` |
| `npm test` | Run the Vitest suite (`vitest run`) across algorithm correctness, Pareto math, benchmark invariants, and UI consistency |
| `npm run build` | Type-check (`tsc -b`) and build the production bundle with Vite |
| `npm run build:all` | Re-run `npm run benchmark:cpp` and produce a fresh production build |

`npm run benchmark:cpp` compiles the C++17 engine with CMake, performs three warm-up runs and nine measured trials per configuration, and writes median measurements across **2,055 rows (32 approaches across 8 problems)** to `src/data/cpp-benchmarks.generated.json`.

The generated rows contain native wall-clock time from `std::chrono::steady_clock`, counted algorithm operations, algorithmic-state memory units, and a correctness result checked against a trusted reference implementation. The UI excludes incorrect methods—such as greedy coin change when `amount % 4 === 2` or the `k = 2` bitwise Josephus formula when `k ≠ 2`—from the Pareto frontier.

## Problems & Approaches

| Ch. | Problem | Paradigm | Input Range | Approaches |
| :--- | :--- | :--- | :--- | :--- |
| **02** | **Fibonacci** | Dynamic Programming | `n = 3..16` | Naive recursion `O(2ⁿ)`, Memoized recursion `O(n)`, Bottom-up DP `O(n)`, Space-optimized `O(n)` / `O(1)`, Fast doubling `O(log n)` |
| **03** | **Josephus problem** | Dynamic Programming | `n = 3..41`, `k = 1..10` | Array simulation `O(n²)`, Linked list `O(nk)`, Recurrence relation `O(n)` / `O(1)`, Bitwise closed form `O(1)` (`k = 2` only); includes `n = 41, k = 3` historical preset |
| **04** | **Coin change** (`{1, 3, 4}`) | Dynamic Programming | `amount = 3..24` | Brute-force recursion `O(cⁿ)`, Memoized recursion `O(nc)`, Bottom-up DP `O(nc)`, Greedy `O(c)` / `O(1)` *(fails optimality for `amount % 4 === 2`, e.g. `6`)* |
| **05** | **Sorting** | Divide and Conquer | `n = 3..40` | Insertion sort `O(n²)`, Merge sort `O(n log n)`, Heap sort `O(n log n)` / `O(1)`, Quick sort `O(n log n)*`, Randomized quick `O(n log n)` |
| **06** | **Longest common subsequence** | Dynamic Programming | `n = 3..18` | Recursion `O(2ⁿ)`, Memoization `O(mn)`, DP table `O(mn)`, Space-optimized DP `O(mn)` / `O(n)` |
| **07** | **L-Tromino tiling** (`2ⁿ × 2ⁿ`) | Divide and Conquer | `n = 1..4` | Quadrant Divide & Conquer `O(4ⁿ)`, Work-Stack D&C `O(4ⁿ)`, Exact-Cover Backtracking `O(4^(4ⁿ/3))` |
| **08** | **N-Queens backtracking** | Recursion & Backtracking | `N = 4..8` | Constraint Backtracking `O(n!)`, Bitmask Backtracking `O(n!)`, Brute-Force Enumeration `O(nⁿ · n²)` |
| **09** | **Activity selection** | Greedy | `n = 3..16` | Earliest-Finish Greedy `O(n log n)` / `O(1)`, Dynamic Programming `O(n²)`, Divide & Conquer Split `O(2ⁿ)`, Backtracking Search `O(2ⁿ)` |

## Interactive Features

- **Reversible Execution Traces**: Generators yield typed `Step` events materialized into an indexed timeline (`array`, `tree`, and `board` views) with play/pause, forward/backward stepping, timeline scrubbing, reset, speed control, and synchronized pseudocode highlighting.
- **Interactive Dominance Sandbox (`Ch. 01`)**: Drag points in `MethodDemo` to see Pareto dominance update live.
- **Pareto Frontier & Scaling Charts**: Switch axes (`time`, `ops`, `memory`), toggle linear/log scales, inspect dominators, and compare empirical asymptotic curves (`n = 3..maxInput`).
- **Synchronized Paradigm Showdowns (`Ch. 10`)**: Run competing paradigms side by side on the exact same input (`ComparisonArena`) with shared transport controls and live call/depth counters.

## Architecture & Project Structure

```text
├── benchmarks/
│   └── benchmark.py                 # Offline Python reference benchmark (tracemalloc)
├── cpp/
│   ├── CMakeLists.txt               # C++17 Release build configuration
│   └── src/benchmark.cpp            # 32 native C++17 implementations & 9-trial benchmark runner
├── src/
│   ├── algorithms/                  # TypeScript step generators + problems.ts registry
│   ├── components/                  # Visualizers (array/tree/board), ParetoChart, TheoryChart, ComparisonArena
│   ├── data/
│   │   ├── benchmarks.ts            # Indexed lookup over generated C++ rows
│   │   └── cpp-benchmarks.generated.json
│   ├── engine/                      # Types, timeline materializer, recursion tree builder, Pareto math, RAF playback
│   └── tests/                       # Vitest suite (correctness, Pareto, 2,055 C++ rows, SSR consistency)
└── tools/
    └── run-cpp-benchmark.mjs        # CMake build + benchmark runner invoked by npm run benchmark:cpp
```

Generators emit typed semantic events. The playback layer materializes those events into an indexed timeline, giving every visualizer play, pause, forward, backward, seek, reset, and speed controls without algorithm-specific transport logic.

## Add a problem

1. Implement each approach as `function* (input)` returning the final answer and yielding `Step` events.
2. Export a `Problem` entry from `src/algorithms/problems.ts` with copy, bounds, complexities, and a verdict.
3. Add the equivalent native implementation to `cpp/src/benchmark.cpp` and register it in the `approaches` table.
4. Add correctness tests ensuring equivalent approaches return the same result. Keep intentionally approximate methods, such as greedy coin change, in explicit known-failure tests.

## Methodological limits

Runtime depends on hardware, compiler, optimization level, input distribution, and background load. Memory values describe retained algorithmic state rather than operating-system process memory. Browser traces are TypeScript mirrors used for visualization; authoritative benchmark rows come from the C++ executable. Pareto membership is therefore meaningful only for the selected input, axes, and measurement environment.
