"""Render the whole film with several browsers at once, one scene per job, then encode it.

  python render_all.py            four workers
  python render_all.py 6          six workers

A scene that finished is not rendered again (frames/.done_<start>), so a run that
was interrupted picks up where it stopped. Delete frames/ to start over.
"""
import os, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 30


def scenes():
    src = open(os.path.join(HERE, "src", "timeline.ts"), encoding="utf-8").read()
    lens = [float(x) for x in re.findall(r"\{ id: \"s\d+\", len: ([\d.]+),", src)]
    out, t = [], 0.0
    for n in lens:
        out.append((round(t, 3), round(t + n, 3)))
        t += n
    return out


def job(span):
    start, end = span
    mark = os.path.join(HERE, "frames", f".done_{start}")
    if os.path.exists(mark):
        return f"{start:>6} skipped"
    for n in range(round(start * FPS), round(end * FPS)):
        try:
            os.remove(os.path.join(HERE, "frames", f"{n:05d}.jpg"))
        except FileNotFoundError:
            pass
    began = time.time()
    r = subprocess.run([sys.executable, os.path.join(HERE, "render.py"), "--start", str(start), "--end", str(end), "--no-encode"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode != 0:
        return f"{start:>6} FAILED\n{r.stdout[-2000:]}\n{r.stderr[-2000:]}"
    open(mark, "w").write("ok")
    notes = [l for l in r.stdout.splitlines() if "[page" in l]
    return f"{start:>6} done in {time.time() - began:.0f}s" + ("\n  " + "\n  ".join(notes[:5]) if notes else "")


def main():
    workers = int(sys.argv[1]) if len(sys.argv) > 1 else 4
    os.makedirs(os.path.join(HERE, "frames"), exist_ok=True)
    spans = scenes()
    print("scenes", spans, flush=True)
    failed = False
    with ThreadPoolExecutor(workers) as pool:
        for line in pool.map(job, spans):
            print(line, flush=True)
            failed = failed or "FAILED" in line
    if failed:
        sys.exit(1)
    subprocess.run([sys.executable, os.path.join(HERE, "render.py"), "--encode-only"], check=True)


if __name__ == "__main__":
    main()
