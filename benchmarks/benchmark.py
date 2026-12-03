"""Generate stable offline benchmark data for Algorithm Atlas.

Run: python3 benchmarks/benchmark.py
Uses warm-up plus 15 trials; writes median runtime and peak traced memory.
"""
from __future__ import annotations
import json, statistics, time, tracemalloc
from pathlib import Path

TRIALS = 15
OUT = Path(__file__).parents[1] / "public" / "data"

def fib_iter(n: int) -> int:
    a, b = 0, 1
    for _ in range(n): a, b = b, a + b
    return a

def fib_fast(n: int) -> int:
    def pair(k):
        if not k: return 0, 1
        a, b = pair(k // 2); c = a * (2*b-a); d = a*a+b*b
        return (d, c+d) if k % 2 else (c, d)
    return pair(n)[0]

def measure(fn, arg):
    for _ in range(3): fn(arg)
    samples=[]; peaks=[]
    for _ in range(TRIALS):
        tracemalloc.start(); start=time.perf_counter(); fn(arg)
        samples.append((time.perf_counter()-start)*1000)
        _,peak=tracemalloc.get_traced_memory(); peaks.append(peak); tracemalloc.stop()
    return {"time_ms":statistics.median(samples),"peak_bytes":int(statistics.median(peaks))}

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    rows=[]
    for n in (5,10,20,30,50,100,250,500):
        for name,fn in (("space",fib_iter),("double",fib_fast)):
            rows.append({"approach":name,"size":n,**measure(fn,n)})
    (OUT/"fibonacci.json").write_text(json.dumps({"trials":TRIALS,"unit":"milliseconds","rows":rows},indent=2))
    print(f"Wrote {OUT/'fibonacci.json'}")
if __name__ == "__main__": main()
