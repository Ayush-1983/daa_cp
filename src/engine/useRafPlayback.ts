import { useCallback, useEffect, useRef, useState } from 'react';

type Options = {
  total: number;
  resetDeps: unknown[];
};

export function useRafPlayback({ total, resetDeps }: Options) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const accMsRef = useRef(0);
  const speedRef = useRef(speed);
  const totalRef = useRef(total);

  speedRef.current = speed;
  totalRef.current = total;

  const cancelFrame = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTickRef.current = null;
    accMsRef.current = 0;
  }, []);

  // Reset cleanly whenever algorithm/input/problem changes (NOT when view changes!)
  useEffect(() => {
    cancelFrame();
    setPlaying(false);
    setIndex(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, resetDeps);

  useEffect(() => {
    if (!playing) {
      cancelFrame();
      return;
    }

    let active = true;
    const loop = (now: number) => {
      if (!active) return;
      if (lastTickRef.current === null) {
        lastTickRef.current = now;
      }
      const delta = Math.min(250, Math.max(0, now - lastTickRef.current));
      lastTickRef.current = now;
      accMsRef.current += delta;

      const intervalMs = Math.max(24, 500 / speedRef.current);
      if (accMsRef.current >= intervalMs) {
        const advance = Math.max(1, Math.floor(accMsRef.current / intervalMs));
        accMsRef.current %= intervalMs;
        setIndex(prev => {
          const maxIdx = Math.max(0, totalRef.current - 1);
          if (prev >= maxIdx) {
            active = false;
            setPlaying(false);
            return maxIdx;
          }
          const nextIdx = Math.min(maxIdx, prev + advance);
          if (nextIdx >= maxIdx) {
            active = false;
            setPlaying(false);
          }
          return nextIdx;
        });
      }

      if (active) {
        rafRef.current = requestAnimationFrame(loop);
      }
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      active = false;
      cancelFrame();
    };
  }, [playing, cancelFrame]);

  useEffect(() => cancelFrame, [cancelFrame]);

  const togglePlay = useCallback(() => {
    setIndex(curr => {
      const maxIdx = Math.max(0, totalRef.current - 1);
      if (!playing && curr >= maxIdx) {
        return 0;
      }
      return curr;
    });
    setPlaying(p => !p);
  }, [playing]);

  const stepBy = useCallback(
    (delta: number) => {
      cancelFrame();
      setPlaying(false);
      setIndex(i => Math.max(0, Math.min(Math.max(0, totalRef.current - 1), i + delta)));
    },
    [cancelFrame]
  );

  const seek = useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(Math.max(0, totalRef.current - 1), Math.round(target)));
      setIndex(clamped);
    },
    []
  );

  const reset = useCallback(() => {
    cancelFrame();
    setPlaying(false);
    setIndex(0);
  }, [cancelFrame]);

  const safeIndex = Math.max(0, Math.min(Math.max(0, total - 1), index));

  return {
    index: safeIndex,
    playing,
    speed,
    setSpeed,
    togglePlay,
    stepBy,
    seek,
    reset
  };
}
