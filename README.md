# Ian Cojo — portfolio

Static site (plain HTML, CSS and JS). No build step and no server code, so it runs on GitHub Pages as is.

## Pages

- `index.html`: home with **Bobby**, Ian's robot arm in 3D, following the mouse. Click and hold closes the gripper. After 4 seconds without moving the mouse, he looks around on his own.
- `projects.html`: the 16 experiments from the Cojarras channel, with filters, plus the About, Bobby and Contact sections.

## Structure

```
index.html
projects.html
.nojekyll                  # GitHub Pages serves the files as is (no Jekyll)
assets/
  css/home.css
  css/projects.css
  js/three-bundle.js       # three.js r170 + GLTFLoader + RoomEnvironment (bundled, exposes window.BOBBY3)
  js/bobby.js              # Bobby's rig and mouse tracking (J1..J6 + J7_L/J7_R)
  models/bobby.glb         # real model of the arm (converted from the Inventor STEP)
  img/*.webp               # one image per experiment + Ian's photo
  favicon.svg
```

## Running locally

Open it through a local server, not by double-clicking: browsers block loading `bobby.glb` from `file://`.

```bash
python -m http.server 8000
# then open http://localhost:8000
```

## Things to edit

- **Email:** search for `[IAN'S EMAIL]` in `projects.html` (the `mailto:` link and the line under the buttons).
- **Bobby:** constants at the top of `assets/js/bobby.js`: `MODEL_SCALE`, `LIMITS` (rad per joint), `MAX_SPEED` (rad/s), `REAL_COLORS`.
- **Experiments:** each card in `projects.html` is an `<a class="card" data-cat="...">`. `data-cat` must be `Games IRL`, `Inventions` or `Fidgets` for the filters to work. If you add one, update the counts in the filter buttons and in the stats ("16 builds").

## Fonts

Instrument Serif and Geist Mono, both free (SIL Open Font License), loaded from Google Fonts.
