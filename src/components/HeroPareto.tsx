export function HeroPareto() {
  const front = [
    [22, 18],
    [31, 35],
    [44, 48],
    [61, 57],
    [82, 63]
  ] as const;
  const dominated = [
    [48, 22],
    [66, 31],
    [56, 39],
    [80, 44]
  ] as const;
  const pathD = front.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]} ${p[1]}`).join(' ');

  return (
    <svg
      className="hero-plot"
      viewBox="0 0 100 80"
      role="img"
      aria-label="Fig. 00: An animated Pareto frontier separating non-dominated choices from dominated ones"
    >
      <line x1="14" y1="30" x2="92" y2="30" className="grid-dash" />
      <line x1="14" y1="50" x2="92" y2="50" className="grid-dash" />
      <line x1="40" y1="10" x2="40" y2="70" className="grid-dash" />
      <line x1="66" y1="10" x2="66" y2="70" className="grid-dash" />
      <line x1="14" y1="70" x2="94" y2="70" className="axis-line" />
      <line x1="14" y1="70" x2="14" y2="10" className="axis-line" />
      <text x="54" y="77.5" textAnchor="middle" className="axis-label">
        time → lower is better
      </text>
      <text
        x="5.5"
        y="40"
        transform="rotate(-90 5.5 40)"
        textAnchor="middle"
        className="axis-label"
      >
        memory → lower is better
      </text>
      <path d={pathD} className="frontier-path" />
      {front.map((p, i) => (
        <g key={`f-${i}`}>
          <circle
            cx={p[0]}
            cy={p[1]}
            r="3.2"
            style={{ animationDelay: `${i * 0.11}s` }}
            className="front-halo"
          />
          <circle
            cx={p[0]}
            cy={p[1]}
            r="1.75"
            style={{ animationDelay: `${i * 0.11}s` }}
            className="front-dot"
          />
        </g>
      ))}
      {dominated.map((p, i) => (
        <circle
          key={`d-${i}`}
          cx={p[0]}
          cy={p[1]}
          r="1.55"
          style={{ animationDelay: `${0.55 + i * 0.1}s` }}
          className="dom-dot"
        />
      ))}
    </svg>
  );
}
