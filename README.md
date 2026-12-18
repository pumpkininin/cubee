# Cubee: CFOP solver and timer for the 3x3 cube

A web app that solves a 3x3 Rubik's cube with the CFOP method and walks you through it
step by step: **Cross → F2L (4 pairs) → OLL → PLL**.

For every step it shows:

- **The cube as it is now**: an animated 3D cube you can drag to look around, a flat view of
  all six sides, and a small picture of the cube at the start of each step.
- **The solution**: the case name (for example *F2L 23*, *OLL 27*, *T Permutation*), the moves,
  set-up turns marked separately, and other algorithms for the same case. Play a step, or go
  move by move with the buttons or the ← → keys.
- **A finger-trick video**: the video chosen for that case, embedded on the page. Cases without
  a video show a YouTube search for that exact case.

## Algorithms

`algorithms.html` lists every algorithm by step: **F2L** (41 cases, for each of the four slots),
**OLL** (57), **PLL** (21) and a **Beginner 2-look** set (3 edge cases, the 7 corner cases, then T, Y,
Ua, Ub, H and Z). Filter by shape, search by name or moves, and tick cases as *learned* (saved in
the browser). Opening a case plays it on a 3D cube from the case to solved, lets you switch between
its alternative algorithms, and shows its finger-trick video. Each solver step links to its case.

## Practice

`practice.html` drills the cases you choose. Tap cases (or a whole group, the cases you marked as
learned, or everything in a step) and press **Start practice**. Each case comes with **setup
moves**: from a solved cube held with yellow on top and green in front, they make that case. The
setup uses face turns only, with a random top-layer turn before and after, and is built from one of
the case's algorithms picked at random, so it doesn't always spell out the answer. Solve it, then
press **A** to see the case name and algorithm (with the top-layer turn to do first, if any) and
**Space** for the next case. The cases come in a shuffled order and each one appears once a round.
The 3D cube shows what the setup should give you; hide it to practise recognising the case. F2L
cases are set up in the front-right slot.

## Timer

`timer.html` is a speedcubing timer. It shows a random 20-move scramble and a picture of the
scrambled cube. Hold **Space** (or press and hold on the timer on a phone) until the time turns
green, then let go to start. Any key, click or tap stops it. While the clock runs, only the time
is shown.

Every solve is saved in the browser with its scramble. You get best single and the current and
best ao5, ao12, ao50 and ao100 (WCA rules: drop the best and worst; two DNFs in an ao5 make it a
DNF), +2 and DNF penalties, delete, CSV export, and a link that opens any scramble in the solver.
Press **N** for a new scramble.

All pages have a light and a dark theme (the moon/sun button; the default follows your system).

## Admin page: choosing the videos

`admin.html` lists all 120 cases (cross, 41 F2L, 57 OLL, 21 PLL), each with a picture and its
algorithm. Paste a YouTube link into each case and the video previews next to the list. A time
in the link (`t=95`, `t=1m35s`) becomes the video's start time, so one long tutorial can cover
many cases. **Set times from one video** fills many cases at once: paste one video link and its
chapter list (`1:23 OLL 27`, `12:40 T Perm`…) and each case gets its own start and end time, so
it plays only its part of the video. Your edits stay as a draft in the browser until you **Publish**, which commits
`src/data/videos.json` to GitHub (or download the file and commit it yourself). See
[DEPLOY.md](DEPLOY.md).

You can enter the cube as a scramble (or press **Random**), or paint the colours of a real cube
on a flat net. Painted cubes are checked for impossible stickers, twisted corners, flipped edges
and swapped pieces. Cross colour can be any of the six colours.

## Run it

No build step and no dependencies: it is plain HTML, CSS and JavaScript modules.

```sh
npm start          # or: python3 -m http.server 8080
# open http://localhost:8080
```

`npm run build` runs the tests and puts the deployable site in `dist/`. Pushes to `main` deploy
it to GitHub Pages automatically (`.github/workflows/deploy.yml`). Setup steps:
[DEPLOY.md](DEPLOY.md).

Share a solve with a link: `index.html#scramble=R%20U%20R'%20U'&cross=W`.

## Tests

```sh
npm test
```

The tests check the move engine, timer averages, YouTube link reading, the GitHub publish call, the input validator, every algorithm in the data (each F2L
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
| `src/app.js`, `index.html`, `styles.css` | The solver page |
| `src/admin.js`, `admin.html`, `admin.css` | The admin page for video links |
| `src/algorithms.js`, `algorithms.html`, `algorithms.css` | The algorithm list |
| `src/practice.js`, `practice.html`, `practice.css` | The practice page |
| `src/practice-core.js` | Setup moves for a case, face-turn rewriting, which U turn an answer needs |
| `src/timer.js`, `timer.html`, `timer.css` | The timer page |
| `src/stats.js` | Timer averages (ao5, ao12…) and time formatting |
| `src/theme.js` | Light/dark theme switch |
| `src/cases.js` | The list of all cases and their pictures |
| `src/video.js` | Loads video links, reads YouTube URLs |
| `src/data/algs.js` | 41 F2L (all four slots), 57 OLL and 21 PLL cases |
| `src/data/videos.json` | Video link per case id (edited by the admin page) |
| `tools/build.mjs` | Copies the site into `dist/` for deployment |
| `tools/extract_algs.py` | Regenerates `algs.js` from the algorithm package |

## Credits

Algorithms come from [SpeedCubeDB](https://speedcubedb.com/), as collected in
[@moishy/algsets](https://github.com/moishy-r/moishy-cubing) (MIT License). The source names the
Y permutation "U Permutation"; the app shows it as Y Permutation.
