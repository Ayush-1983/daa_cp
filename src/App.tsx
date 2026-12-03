import { useCallback, useEffect, useState } from 'react';
import Lenis from 'lenis';
import { AnimatePresence, motion } from 'framer-motion';
import { problems } from './algorithms/problems';
import { benchmarkRows } from './data/benchmarks';
import { clampInput } from './engine/playback';
import type { ViewMode } from './engine/types';
import { AlgorithmVisualizer } from './components/AlgorithmVisualizer';
import { ParetoChart } from './components/ParetoChart';
import { TheoryChart } from './components/TheoryChart';
import { HeroPareto } from './components/HeroPareto';
import { MethodDemo } from './components/MethodDemo';
import { ComparisonArena } from './components/ComparisonArena';

const VIEW_STORAGE_KEY = 'atlas-preferred-view';

function readStoredView(): ViewMode {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(VIEW_STORAGE_KEY) : null;
    if (raw === 'array' || raw === 'tree' || raw === 'board') return raw;
  } catch {
    // ignore storage restrictions
  }
  return 'board';
}

function ProblemChapter({
  problem,
  preferredView,
  onViewChange
}: {
  problem: (typeof problems)[number];
  preferredView: ViewMode;
  onViewChange: (v: ViewMode) => void;
}) {
  const minIn = problem.minInput ?? 3;
  const [selected, setSelected] = useState(problem.approaches[0]);
  const [input, setInput] = useState(problem.defaultInput);
  const [param, setParam] = useState<number | undefined>(problem.secondaryInput?.defaultValue);

  const safeInput = clampInput(input, minIn, problem.maxInput, problem.defaultInput);
  const secondary = problem.secondaryInput;
  const safeParam =
    secondary && param !== undefined
      ? clampInput(param, secondary.min, secondary.max, secondary.defaultValue)
      : undefined;

  const measured = benchmarkRows(problem.id, [selected.id], safeInput, safeParam)[0];
  const historical = problem.historicalMoment;
  const isHistoricalActive =
    Boolean(historical) &&
    safeInput === historical!.input &&
    (historical!.param === undefined || safeParam === historical!.param);
  const restricted =
    selected.onlyParam !== undefined &&
    safeParam !== undefined &&
    safeParam !== selected.onlyParam;
  const paramSuffix =
    secondary && safeParam !== undefined ? `, ${secondary.symbol}=${safeParam}` : '';

  return (
    <section className="chapter" id={problem.id}>
      <header className="chapter-head">
        <span className="chapter-no">{problem.number}</span>
        <div>
          <p className="kicker">{problem.eyebrow}</p>
          <h2>{problem.name}</h2>
          <p className="lede">{problem.statement}</p>
        </div>
      </header>

      <div className="approach-index" role="tablist" aria-label={`${problem.name} approaches`}>
        {problem.approaches.map(a => {
          const isRestrictedTab =
            a.onlyParam !== undefined && safeParam !== undefined && safeParam !== a.onlyParam;
          return (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={selected.id === a.id}
              onClick={() => setSelected(a)}
            >
              <span className="approach-name">
                <span className="swatch-dot" style={{ backgroundColor: a.color }} />
                {a.name}
              </span>
              <span className="approach-short">
                {a.short}
                {a.paradigm ? ` · ${a.paradigm}` : ''}
                {isRestrictedTab ? ` · ${secondary?.symbol ?? 'k'} = ${a.onlyParam} only` : ''}
              </span>
              <span className="mono">
                {a.complexity.time} · {a.complexity.space}
              </span>
            </button>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {historical && isHistoricalActive && (
          <motion.div
            key="historical-banner"
            className="historical-banner"
            role="status"
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="kicker">✦ {historical.kicker}</p>
            <h3>{historical.title}</h3>
            <p className="story">{historical.story}</p>
            <div className="historical-facts">
              {historical.facts.map(fact => (
                <span key={fact}>{fact}</span>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="lab-grid">
        <aside>
          <p className="figure-label">SECTION {problem.number}.A · SELECTED METHOD</p>
          <h3>{selected.name}</h3>
          <p>{selected.description}</p>
          <label className="input-control">
            <span>{problem.inputLabel}</span>
            <strong className="mono">{safeInput}</strong>
            <input
              type="range"
              min={minIn}
              max={problem.maxInput}
              value={safeInput}
              onChange={e => setInput(clampInput(+e.target.value, minIn, problem.maxInput, problem.defaultInput))}
            />
          </label>
          {secondary && safeParam !== undefined && (
            <label className="input-control">
              <span>{secondary.label}</span>
              <strong className="mono">{safeParam}</strong>
              <input
                type="range"
                min={secondary.min}
                max={secondary.max}
                value={safeParam}
                onChange={e =>
                  setParam(clampInput(+e.target.value, secondary.min, secondary.max, secondary.defaultValue))
                }
              />
            </label>
          )}
          {historical && (
            <button
              type="button"
              className={
                isHistoricalActive ? 'historical-preset-btn active' : 'historical-preset-btn'
              }
              onClick={() => {
                if (isHistoricalActive) {
                  setInput(problem.defaultInput);
                  if (secondary) setParam(secondary.defaultValue);
                } else {
                  setInput(historical.input);
                  if (historical.param !== undefined) setParam(historical.param);
                }
              }}
            >
              <span>
                ✦{' '}
                {isHistoricalActive
                  ? '67 AD Jotapata Siege active — click to reset'
                  : historical.buttonLabel}
              </span>
              <span>{isHistoricalActive ? '↺' : '→'}</span>
            </button>
          )}
          <dl>
            <div>
              <dt>Time complexity</dt>
              <dd>{selected.complexity.time}</dd>
            </div>
            <div>
              <dt>Space complexity</dt>
              <dd>{selected.complexity.space}</dd>
            </div>
            <div>
              <dt>
                C++ operations ({safeInput}
                {paramSuffix})
              </dt>
              <dd>{measured.ops.toLocaleString()}</dd>
            </div>
            <div>
              <dt>
                C++ state units ({safeInput}
                {paramSuffix})
              </dt>
              <dd>{measured.memory.toLocaleString()}</dd>
            </div>
            <div>
              <dt>
                Correctness ({safeInput}
                {paramSuffix})
              </dt>
              <dd style={{ color: measured.correct === false ? 'var(--accent)' : 'var(--green)' }}>
                {restricted
                  ? `× ${secondary?.symbol ?? 'k'} = ${selected.onlyParam} only`
                  : measured.correct === false
                    ? '× Suboptimal'
                    : '✓ Verified'}
              </dd>
            </div>
          </dl>
        </aside>

        <figure>
          <AlgorithmVisualizer
            figureId={`${problem.number}a`}
            approach={selected}
            input={safeInput}
            param={safeParam}
            secondarySymbol={secondary?.symbol}
            preferredView={preferredView}
            onViewChange={onViewChange}
          />
          <figcaption>
            <strong>Fig. {problem.number}a</strong> — Reversible step-by-step execution trace for{' '}
            {selected.name.toLowerCase()} at {problem.inputLabel} = {safeInput}
            {secondary && safeParam !== undefined ? `, ${secondary.label} = ${safeParam}` : ''}.
            Toggle views above without losing your current step.
          </figcaption>
        </figure>
      </div>

      <div className="analysis-grid">
        <div>
          <p className="kicker">SECTION {problem.number}.B · PARETO FRONTIER</p>
          <h3>Which method earns its cost?</h3>
          <p>
            Switch metric axes or scrub the synchronized input slider. Non-dominated methods sit
            along the frontier; every dimmed point is strictly beaten on at least one objective
            without improving the other.
          </p>
          <p className="verdict">
            <span>Chapter {problem.number} Verdict</span>
            {problem.verdict}
          </p>
        </div>
        <ParetoChart
          figureId={`${problem.number}b`}
          problemId={problem.id}
          approaches={problem.approaches}
          input={safeInput}
          inputLabel={problem.inputLabel}
          minInput={minIn}
          maxInput={problem.maxInput}
          onInputChange={n => setInput(clampInput(n, minIn, problem.maxInput, problem.defaultInput))}
          param={safeParam}
          secondaryInput={secondary}
          onParamChange={
            secondary
              ? k => setParam(clampInput(k, secondary.min, secondary.max, secondary.defaultValue))
              : undefined
          }
        />
      </div>

      <div className="analysis-grid theory-grid">
        <div>
          <p className="kicker">SECTION {problem.number}.C · ASYMPTOTIC SCALING</p>
          <h3>Shape matters more than a stopwatch.</h3>
          <p>
            Native C++17 operation counts and wall-clock medians are plotted across every input
            size from {minIn} to {problem.maxInput}, exposing both asymptotic divergence and
            incorrect shortcuts.
          </p>
        </div>
        <TheoryChart
          figureId={`${problem.number}c`}
          problemId={problem.id}
          approaches={problem.approaches}
          input={safeInput}
          inputLabel={problem.inputLabel}
          minInput={minIn}
          maxInput={problem.maxInput}
          param={safeParam}
          secondaryInput={secondary}
        />
      </div>
    </section>
  );
}

export default function App() {
  const [dark, setDark] = useState(false);
  const [preferredView, setPreferredView] = useState<ViewMode>(readStoredView);

  const handleViewChange = useCallback((view: ViewMode) => {
    setPreferredView(view);
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, view);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ duration: 1.05 });
    let id = 0;
    const raf = (t: number) => {
      lenis.raf(t);
      id = requestAnimationFrame(raf);
    };
    id = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(id);
      lenis.destroy();
    };
  }, []);

  return (
    <>
      <header className="site-head">
        <a href="#top" className="wordmark">
          ALGORITHM <i>ATLAS</i>
        </a>
        <nav className="site-nav" aria-label="Atlas chapters">
          <a href="#method">
            <span className="nav-num">01</span>Method
          </a>
          {problems.map(p => (
            <a key={p.id} href={`#${p.id}`}>
              <span className="nav-num">{p.number}</span>
              {p.shortTitle ?? p.name}
            </a>
          ))}
          <a href="#comparisons">
            <span className="nav-num">10</span>Compare
          </a>
          <a href="#summary">
            <span className="nav-num">11</span>Synthesis
          </a>
        </nav>
        <button
          type="button"
          className="theme-toggle"
          onClick={() => setDark(v => !v)}
          aria-label="Toggle color theme"
        >
          {dark ? '☀ Light' : '☾ Dark'}
        </button>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <p className="kicker">00 · PROLOGUE — A FIELD GUIDE TO COMPUTATIONAL TRADE-OFFS</p>
            <motion.h1
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
            >
              Every algorithm
              <br />
              leaves a <em>shape.</em>
            </motion.h1>
            <p className="thesis">
              Eight classic problems. Thirty-two competing approaches across Divide &amp; Conquer,
              Backtracking, Greedy, and Dynamic Programming. One visual inquiry into what “better”
              actually means.
            </p>
            <a className="enter" href="#method">
              Begin the analysis <span>↓</span>
            </a>
          </div>

          <figure className="hero-figure">
            <div className="hero-figure-head">
              <span className="figure-label">FIG. 00 · PARETO FRONTIER</span>
              <span className="step-label">5 non-dominated</span>
            </div>
            <HeroPareto />
            <figcaption>
              <strong>Fig. 00</strong> — A Pareto frontier assembling from competing cost
              measurements toward the origin.
            </figcaption>
          </figure>

          <span className="margin-note">DIVIDE &amp; CONQUER · BACKTRACKING · GREEDY · DP</span>
        </section>

        <section className="method" id="method">
          <header className="chapter-head">
            <span className="chapter-no">01</span>
            <div>
              <p className="kicker">CHAPTER 01 · MULTI-OBJECTIVE METHODOLOGY &amp; PARADIGMS</p>
              <h2>
                Optimal is always
                <br />
                <em>conditional.</em>
              </h2>
              <p className="lede">
                An approach is Pareto-optimal when no rival improves one measured cost without
                worsening another. Across all four core design paradigms, the frontier preserves
                honest trade-offs instead of collapsing them into a single score.
              </p>
            </div>
          </header>

          <div className="method-grid">
            <div className="definitions">
              <div>
                <span className="roman">I · Dominance</span>
                <h3>Strict superiority</h3>
                <p>
                  Method A dominates B when A is no worse on every selected metric and strictly
                  better on at least one.
                </p>
              </div>
              <div>
                <span className="roman">II · The frontier</span>
                <h3>Defensible choices</h3>
                <p>
                  Remove every dominated or incorrect candidate. What remains is the exact set of
                  defensible engineering trade-offs.
                </p>
              </div>
              <div>
                <span className="roman">III · Four paradigms</span>
                <h3>Complete coverage</h3>
                <p>
                  Divide &amp; Conquer (#05, #07), Recursion &amp; Backtracking (#08), Greedy (#04,
                  #09), and Dynamic Programming (#02, #04, #06, #09).
                </p>
              </div>
            </div>
            <MethodDemo />
          </div>
        </section>

        {problems.map(p => (
          <ProblemChapter
            key={p.id}
            problem={p}
            preferredView={preferredView}
            onViewChange={handleViewChange}
          />
        ))}

        <section className="chapter" id="comparisons">
          <header className="chapter-head">
            <span className="chapter-no">10</span>
            <div>
              <p className="kicker">CHAPTER 10 · SYNCHRONIZED PARADIGM SHOWDOWNS</p>
              <h2>
                Side-by-side
                <br />
                <em>races.</em>
              </h2>
              <p className="lede">
                Run competing paradigms on the exact same input simultaneously—comparing Divide
                &amp; Conquer against Normal Recursion, Backtracking against Brute Force, and
                Divide &amp; Conquer vs. DP vs. Greedy.
              </p>
            </div>
          </header>

          <figure className="arena-figure">
            <ComparisonArena preferredView={preferredView} onViewChange={handleViewChange} />
            <figcaption>
              <strong>Fig. 10</strong> — Synchronized multi-paradigm execution arena with shared
              transport controls, live call/depth counters, and recurrence verdicts.
            </figcaption>
          </figure>
        </section>

        <section className="summary" id="summary">
          <header className="chapter-head">
            <span className="chapter-no">11</span>
            <div>
              <p className="kicker">CHAPTER 11 · SYNTHESIS &amp; VERDICTS</p>
              <h2>
                No single champion.
                <br />
                <em>Only contexts.</em>
              </h2>
              <p className="lede">
                Across recurrences, simulations, tiling, backtracking, scheduling, sorting, and
                alignment, changing the constraint changes the frontier.
              </p>
            </div>
          </header>

          <div className="summary-body">
            <div className="summary-table">
              {problems.map(p => (
                <a key={p.id} href={`#${p.id}`} className="summary-row">
                  <span className="summary-num">{p.number}</span>
                  <span className="summary-name">{p.name}</span>
                  <span className="summary-verdict">{p.verdict}</span>
                </a>
              ))}
            </div>
            <p className="limitations">
              Methodological note: Wall-clock runtime depends on CPU microarchitecture, compiler
              flags (-O3), input distribution, and background load. Peak state units measure
              retained algorithmic structures rather than OS resident memory. These frontiers
              reveal structural trade-offs; profile in target production environments before
              committing to low-level optimizations.
            </p>
          </div>
        </section>
      </main>

      <footer>
        <div className="wordmark">
          ALGORITHM <i>ATLAS</i>
        </div>
        <div>
          <b>Course Study</b>
          <br />
          Design &amp; Analysis of Algorithms
          <br />
          Empirical &amp; Visual Complexity Monograph
        </div>
        <div>
          <b>References</b>
          <br />
          Cormen, Leiserson, Rivest &amp; Stein
          <br />
          Kleinberg &amp; Tardos · Dasgupta, Papadimitriou &amp; Vazirani
        </div>
        <a href="#top">Return to index ↑</a>
      </footer>
    </>
  );
}
