# Algorithm Atlas

An animated, editorial exploration of algorithm trade-offs through reversible execution traces, native C++ measurements, and Pareto-front analysis.

## Run

### Start the website

```bash
npm ci
npm run dev
```

Open the local URL printed in the terminal. Leave this terminal running while using the website. The charts use the benchmark data included in the repository.

### Refresh the C++ measurements

To generate fresh measurements, install CMake and a C++17 compiler, then run this command from the project root in a second terminal:

```bash
npm run benchmark:cpp
```

`npm run benchmark:cpp` configures and compiles the C++17 engine with CMake, performs three warm-up runs and nine measured trials, and writes median measurements to `src/data/cpp-benchmarks.generated.json`. Use `npm run build:all` to regenerate native measurements before making a production build.

The generated rows contain native wall-clock time from `std::chrono::steady_clock`, counted algorithm operations, algorithmic-state memory units, and a correctness result checked against a trusted implementation. The UI excludes incorrect methods—such as greedy coin change for amount 6—from the Pareto frontier.

### Run checks

```bash
npm test
npm run build
```

## Architecture

- `cpp/src`: the 32 C++ algorithm implementations across 8 problems and native benchmark runner.
- `src/algorithms`: real TypeScript step generators used for reversible browser playback.
- `src/engine`: event, playback, metric, and Pareto logic.
- `src/components`: shared visualizers, charts, and controls.
- `src/data/cpp-benchmarks.generated.json`: generated C++ measurements consumed by the charts.

Generators emit typed semantic events. The playback layer materializes those events into an indexed timeline, giving every visualizer play, pause, forward, backward, seek, reset, and speed controls without algorithm-specific transport logic.

## Add a problem

1. Implement each approach as `function* (input)` returning the final answer and yielding `Step` events.
2. Export a `Problem` entry from `src/algorithms/problems.ts` with copy, bounds, complexities, and a verdict.
3. Add the equivalent native implementation to `cpp/src/benchmark.cpp` and register it in the `approaches` table.
4. Add correctness tests ensuring equivalent approaches return the same result. Keep intentionally approximate methods, such as greedy coin change, in explicit known-failure tests.

## Methodological limits

Runtime depends on hardware, compiler, optimization level, input distribution, and background load. Memory values describe retained algorithmic state rather than operating-system process memory. Browser traces are TypeScript mirrors used for visualization; authoritative benchmark rows come from the C++ executable. Pareto membership is therefore meaningful only for the selected input, axes, and measurement environment.
