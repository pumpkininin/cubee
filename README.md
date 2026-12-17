# Cubee: CFOP solver for the 3x3 cube

A web app that solves a 3x3 Rubik's cube with the CFOP method and walks you through it
step by step: **Cross → F2L (4 pairs) → OLL → PLL**.

For every step it shows:

- **The cube as it is now**: an animated 3D cube you can drag to look around, a flat view of
  all six sides, and a small picture of the cube at the start of each step.
- **The solution**: the case name (for example *F2L 23*, *OLL 27*, *T Permutation*), the moves,
  set-up turns marked separately, and other algorithms for the same case. Play a step, or go
  move by move with the buttons or the ← → keys.
- **A finger-trick video**: a YouTube search for that exact case, and a box to paste a video
  link. A pasted video is embedded for every later solve that uses the same case (kept in your
  browser). Videos for all users can be added in `src/data/videos.js`.

You can enter the cube as a scramble (or press **Random**), or paint the colours of a real cube
on a flat net. Painted cubes are checked for impossible stickers, twisted corners, flipped edges
and swapped pieces. Cross colour can be any of the six colours.

## Run it

No build step and no dependencies: it is plain HTML, CSS and JavaScript modules.

```sh
npm start          # or: python3 -m http.server 8080
# open http://localhost:8080
```

Any static host works (GitHub Pages, Netlify…): publish the repository root.

Share a solve with a link: `index.html#scramble=R%20U%20R'%20U'&cross=W`.

## Tests

```sh
npm test
```

The tests check the move engine, the input validator, every algorithm in the data (each F2L
algorithm only touches its own slot, each OLL algorithm keeps F2L) and full solves of random
scrambles, step by step.

## How the solver works

- **Cross**: breadth-first search over the four cross edges, so the cross is optimal (fewest moves).
- **F2L, OLL, PLL**: every known algorithm for the step is tried, with a cube rotation and a
  top-layer turn before it, and the shortest one that really solves the step is kept. The main
  (most popular) algorithm of each case is preferred, since that is what videos teach.
  If a piece is stuck in the wrong slot, a basic insert takes it out first.

## Files

| Path | What it is |
| --- | --- |
| `src/cube.js` | Cube model: stickers, moves (faces, wide, slices, rotations), notation |
| `src/solver.js` | CFOP solver |
| `src/validate.js` | Checks a painted cube is solvable |
| `src/cubeview.js`, `src/net.js` | 3D cube and flat net |
| `src/app.js`, `index.html`, `styles.css` | The page |
| `src/data/algs.js` | 41 F2L (all four slots), 57 OLL and 21 PLL cases |
| `src/data/videos.js` | Built-in video links per case (empty to start) |
| `tools/extract_algs.py` | Regenerates `algs.js` from the algorithm package |

## Credits

Algorithms come from [SpeedCubeDB](https://speedcubedb.com/), as collected in
[@moishy/algsets](https://github.com/moishy-r/moishy-cubing) (MIT License). The source names the
Y permutation "U Permutation"; the app shows it as Y Permutation.
