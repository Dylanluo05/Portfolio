# Portfolio

Personal site for Dylan Luo. Plain HTML, CSS and JavaScript, with no build step and no dependencies.

```
index.html   content (experience, projects, about, contact)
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
- Colors and type sizes live in `:root` in `styles.css`.
