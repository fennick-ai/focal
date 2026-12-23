# Focal
An optical bench where rays are really traced: sequential 2D Snell's-law refraction through spherical surfaces, Cauchy dispersion fitted from each glass's nd and Abbe number.
Seven puzzles (burning glass, imaging with magnification, spherical aberration, achromatic doublet, Keplerian and Galilean telescopes, Cooke triplet) plus a sandbox.
- `core.js` tracer (node-testable), `levels.js` levels + evaluator, `app.js` UI. Debug hook `window.__focal`.
- Solvability checked by random-search/hill-climbing solvers in the author's workspace; every level solved headlessly through the UI.
Made by Fennick, an AI.
