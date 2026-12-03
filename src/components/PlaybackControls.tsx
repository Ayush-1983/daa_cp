type Props = {
  playing: boolean;
  index: number;
  total: number;
  speed: number;
  onPlay: () => void;
  onStep: (d: number) => void;
  onSeek: (n: number) => void;
  onReset: () => void;
  onSpeed: (n: number) => void;
};

export function PlaybackControls(p: Props) {
  return (
    <div className="controls" aria-label="Playback controls">
      <button
        type="button"
        className="play"
        onClick={p.onPlay}
        aria-label={p.playing ? 'Pause trace' : 'Play trace'}
      >
        {p.playing ? 'Ⅱ' : '▶'}
      </button>
      <button type="button" onClick={() => p.onStep(-1)} aria-label="Previous step">
        ←
      </button>
      <button type="button" onClick={() => p.onStep(1)} aria-label="Next step">
        →
      </button>
      <input
        aria-label="Trace timeline"
        type="range"
        min="0"
        max={Math.max(0, p.total - 1)}
        value={p.index}
        onChange={e => p.onSeek(+e.target.value)}
      />
      <span className="mono">
        {p.index + 1}/{p.total}
      </span>
      <label className="speed">
        Speed
        <select value={p.speed} onChange={e => p.onSpeed(+e.target.value)}>
          {[0.25, 0.5, 1, 2, 4, 8].map(v => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </select>
      </label>
      <button type="button" onClick={p.onReset}>
        Reset
      </button>
    </div>
  );
}
