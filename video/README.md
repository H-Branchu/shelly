# Demo video

The film for the "Video" issue: a 1920×1080, 30 fps motion graphic that shows what
Shelly does, built from the app's own pieces (the astronaut, the 3D stage, the
festival map, Wrapped) and rendered frame by frame.

It is not part of the app build: `tsconfig.json` and the tests don't look in here.

## How it works

- `src/main.tsx` is a page that draws the whole film at a time `t`. Every scene in
  `src/scenes/` is a pure function of `t`, so any frame can be drawn on its own.
- `src/timeline.ts` lists the scenes and how long each one lasts.
- `src/World.tsx` draws the real festival map with a camera; `src/People.tsx` the
  simple festival-goers; `src/Phone.tsx` the phone and the app screens in it.
- `wrapped.html` plays the app's real `WrappedPage` inside the phone of the last scene.
- `vo/script.json` is the voiceover, one line per scene.

## Watching it

```
bunx vite --port 5199 --strictPort
```

Then open `http://localhost:5199/video/?play`. Use `?t=42` to look at one moment.

## Rendering it

Needs Python with Playwright (`pip install playwright`, `playwright install chromium`),
numpy, and ffmpeg (`cd video/.tools && npm install ffmpeg-static`).

```
powershell -NoProfile -ExecutionPolicy Bypass -File video/vo/make.ps1   # the voice (Windows voices)
cd video
python music.py 172            # the backing track, computed from scratch
python render.py               # every frame, then out/shelly-demo.mp4
python render.py --stills 5,60 # just a few frames, to check a change
```

The renderer replaces the page's clock, so the result is the same on every run.

## What is real and what is not

The app screens are redrawn for the film at phone size, using the app's own
astronaut, stage, map, sponsor logos and wording. The wristband data, sponsor
offers and people are made up, as they are in the demo build of the app.
