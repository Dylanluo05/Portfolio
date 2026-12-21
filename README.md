# Portfolio

Personal site for Dylan Luo. Plain HTML, CSS and JavaScript, with no build step and no dependencies.

```
index.html   content (experience, projects, pitch, about, contact)
assets/      Voyage screen recording and poster
styles.css   design tokens at the top (:root), then the layout
script.js    scroll reveal, grid/index toggle, copy email, clock, tile art
```

## Run locally

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

## Deploy

- **GitHub Pages:** Settings → Pages → deploy from `main`, root folder.
- **Vercel / Netlify:** import the repo; no build command; output directory `/`.

## Editing

- Add a project: copy an `<article class="tile">` in the grid and add a row to the Index list.
- Colors and type sizes live in `:root` in `styles.css` (accent palette: `--blue`, `--violet`, `--orange`, `--green` and their light tints).
- Project artwork is inline SVG inside each `.work__art`; edit it in place.
- The hero is a WebGL fragment shader in `script.js` (search for "滴水穿石"): a stone block worn hollow by a falling drop, engraved with 毅 (yì, perseverance). `STONE` sets its colour; `PERIOD`, `FALL` and `TOP` time the drop.
- `assets/voyage-walkthrough.mp4` is a screen recording of voyagetravel.app (H.264, 1920×1200 from 2× captures, ~49 s); `assets/voyage-poster.jpg` is its first frame. Re-record it after big changes to the Voyage site.
- The Fiber Imaging demo is simulated in the browser: a random 1024 × 256 complex transmission matrix, calibrated with Hadamard patterns in coarse-to-fine order.
