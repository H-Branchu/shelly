"""Render the film frame by frame.

  python render.py --stills 1.5,5,9        a few frames as PNG in out/
  python render.py                         every frame as JPEG in frames/, then encode out/shelly-demo.mp4
  python render.py --start 20 --end 30     only part of it (frames keep their global numbers)
  python render.py --encode-only           encode what is already in frames/

Time is virtual: the page's clock and animation frames are driven from here, so
the result is identical on every run and never drops a frame.
"""
import argparse, json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
FFMPEG = os.path.join(HERE, ".tools", "node_modules", "ffmpeg-static", "ffmpeg.exe")

CLOCK = r"""
(() => {
  let vt = 0, id = 0;
  const queue = new Map();
  const birth = new WeakMap();
  performance.now = () => vt;
  window.requestAnimationFrame = (cb) => { queue.set(++id, cb); return id; };
  window.cancelAnimationFrame = (i) => { queue.delete(i); };
  window.__tick = (ms) => {
    vt = ms;
    const run = [...queue.values()];
    queue.clear();
    for (const cb of run) { try { cb(vt); } catch (e) { console.error(e); } }
    // CSS animations: pin each one to the virtual clock, counted from when it first appeared.
    for (const a of document.getAnimations()) {
      if (!birth.has(a)) birth.set(a, ms);
      try { a.pause(); a.currentTime = ms - birth.get(a); } catch (e) {}
    }
  };
})();
"""

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://localhost:5199/video/?render")
    ap.add_argument("--stills", default="")
    ap.add_argument("--start", type=float, default=0)
    ap.add_argument("--end", type=float, default=-1)
    ap.add_argument("--encode-only", action="store_true")
    ap.add_argument("--no-encode", action="store_true")
    a = ap.parse_args()
    os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
    os.makedirs(os.path.join(HERE, "frames"), exist_ok=True)

    film = None
    if not a.encode_only:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
            page = browser.new_page(viewport={"width": 1920, "height": 1080})
            page.add_init_script(CLOCK)
            page.on("console", lambda m: print("  [page]", m.text) if m.type == "error" else None)
            page.goto(a.url, timeout=120000)
            page.on("pageerror", lambda e: print("  [pageerror]", e))
            # Playwright's own waiters poll with the page clock, which is frozen here, so poll from this side.
            for _ in range(300):
                if page.evaluate("!!(window.__film && window.__setT)"):
                    break
                page.wait_for_timeout(100)
            page.wait_for_load_state("networkidle")
            page.evaluate("document.fonts.ready")
            film = page.evaluate("window.__film")
            fps = film["fps"]

            STEP = """t => {
              window.__setT(t);
              for (const f of [window, ...Array.from(window.frames)]) { try { f.__tick && f.__tick(t * 1000 * (f.__rate || 1)); } catch (e) {} }
              return Array.from(document.querySelectorAll('iframe')).every((f) => { try { return !!f.contentWindow.__ready; } catch (e) { return true; } });
            }"""

            def frame(t):
                # An embedded page (the app's Wrapped) has to finish loading before its frame is taken.
                for _ in range(100):
                    if page.evaluate(STEP, t):
                        return
                    page.wait_for_timeout(100)

            def warm(t0):
                # Walk up to t0 over the 2 seconds before it, so stateful parts (the astronaut, the 3D stage) settle.
                t = max(0.0, t0 - 2.0)
                while t < t0:
                    frame(t)
                    page.wait_for_timeout(15)
                    t += 1 / fps

            if a.stills:
                for s in a.stills.split(","):
                    t0 = float(s)
                    warm(t0)
                    frame(t0)
                    page.wait_for_timeout(120)
                    frame(t0)
                    out = os.path.join(HERE, "out", f"still_{t0:07.2f}.png")
                    page.screenshot(path=out)
                    print("still", out)
                browser.close()
                return

            end = film["total"] if a.end < 0 else min(a.end, film["total"])
            first, last = round(a.start * fps), round(end * fps)
            warm(a.start)
            began = time.time()
            for n in range(first, last):
                frame(n / fps)
                page.screenshot(path=os.path.join(HERE, "frames", f"{n:05d}.jpg"), type="jpeg", quality=95)
                if n % 150 == 0:
                    print(f"frame {n}/{last}  {time.time() - began:.0f}s", flush=True)
            browser.close()
        json.dump(film, open(os.path.join(HERE, "out", "film.json"), "w"))

    if a.no_encode:
        return
    film = film or json.load(open(os.path.join(HERE, "out", "film.json")))
    cmd = [FFMPEG, "-y", "-framerate", str(film["fps"]), "-i", os.path.join(HERE, "frames", "%05d.jpg")]
    voices = [v for v in film["voice"] if os.path.exists(os.path.join(HERE, "vo", v["id"] + ".wav"))]
    for v in voices:
        cmd += ["-i", os.path.join(HERE, "vo", v["id"] + ".wav")]
    music = os.path.join(HERE, "vo", "music.wav")
    if voices:
        parts = "".join(f"[{i + 1}:a]adelay={int(v['at'] * 1000)}:all=1[a{i}];" for i, v in enumerate(voices))
        mix = "".join(f"[a{i}]" for i in range(len(voices))) + f"amix=inputs={len(voices)}:normalize=0,apad[vox]"
        graph = parts + mix
        if os.path.exists(music):
            # The backing track sits under the voice and dips further whenever someone is speaking.
            cmd += ["-i", music]
            graph += (f";[vox]asplit[v1][v2];[{len(voices) + 1}:a]volume=0.3[m];"
                      "[m][v2]sidechaincompress=threshold=0.02:ratio=4:attack=15:release=500[md];"
                      "[md][v1]amix=inputs=2:normalize=0,alimiter=limit=0.9:level=0[aout]")
        else:
            graph += ";[vox]anull[aout]"
        cmd += ["-filter_complex", graph, "-map", "0:v", "-map", "[aout]", "-c:a", "aac", "-b:a", "192k"]
    cmd += ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "19", "-preset", "fast", "-movflags", "+faststart",
            "-t", str(film["total"]), os.path.join(HERE, "out", "shelly-demo.mp4")]
    subprocess.run(cmd, check=True)
    print("wrote", os.path.join(HERE, "out", "shelly-demo.mp4"))

if __name__ == "__main__":
    main()
