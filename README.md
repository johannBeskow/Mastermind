# Mastermind, with a solver that beats Knuth

A Mastermind game for the browser, with an optional helper that plays nearly optimally. The helper suggests your next guess, shows how many codes are still possible, projects what any guess would achieve, and rates your guesses chess.com-style, from *Brilliant* to *Blunder*.

**[Play it →](https://mastermind-game.johannnbeskow.workers.dev)** · **[Read the analysis →](docs/ANALYSIS.md)**

![The game with the history, the helper and move ratings open](docs/screenshot.png)

## Results

Played against all 1296 possible secrets of classic Mastermind (4 pegs, 6 colors):

| Strategy | Avg. guesses | Worst case | Total guesses |
|---|---:|---:|---:|
| Knuth's minimax (1976) | 4.476 | 5 | 5801 |
| **This helper** | **4.346** | **5** | **5632** |
| Best possible with worst case 5 (Koyama & Lai, 1993) | 4.341 | 5 | 5626 |

That is 169 fewer guesses than Knuth in total, and only 6 more than the best strategy that is mathematically possible with the same worst case. The helper matches or beats Knuth in all 27 board sizes it supports, both on average and in the worst case.

> **What this is, and what it isn't.** This is **not a globally optimal Mastermind solver.** It is a *constrained* expected-cost optimizer:
>
> - the exact search only considers the 60 most promising guesses at each step;
> - its depth is capped at Knuth's worst case;
> - the opening is chosen by a heuristic rather than solved;
> - the worst-case guarantee from the opening onward is verified empirically, by playing every secret, not proven.
>
> That trade-off is deliberate. It gives near-optimal answers in a couple of seconds in the browser, which is what you want from a helper while you're learning to play. A truly optimal strategy would have to be computed offline and shipped as a lookup table.

## How the solver works

1. **Precompute every response.** All codes are enumerated once, and the response for every (guess, secret) pair is stored in a byte table (1.7 MB for 4×6). After that, filtering candidates and splitting them by response are just array reads.
2. **Large positions: "max parts".** When more than 300 codes are still possible (in practice, the opening), the helper plays the guess that splits them into the most response classes. This is not an arbitrary rule of thumb: it minimizes a provable lower bound on the remaining cost (see [§3.2 of the analysis](docs/ANALYSIS.md#32-why-max-parts)).
3. **Small positions: exact search.** A depth-first branch and bound finds the tree with the fewest total guesses. It prunes with the bound *a class of m codes needs at least 2m − 1 more guesses*, caches results by position, and is depth-limited to Knuth's worst case, so it never trades a better average for a worse worst case.
4. **Off the main thread.** The solver runs in a Web Worker and move rating in a second one, so the UI never freezes.

The [analysis](docs/ANALYSIS.md) covers all of this formally: the model, proofs of the bounds, the depth guarantee, a comparison with Knuth across every board size, cost, and limitations.

## Features

- **Configurable game:** 2–8 colors, 2–6 columns, 4–14 guesses, repeated colors on or off.
- **Helper**, available up to 4×6. It is a collapsible side panel with three sections:
  - **Current:** codes still possible, worst case with best play, expected guesses.
  - **Projection:** fill a row without submitting it to see how much your guess would narrow things down.
  - **Hint:** the suggested guess, with one click to load it into the row.
- **Move rating:** every guess is graded by how many expected guesses it cost compared with the best one. Each game gets an accuracy score.
- **Timer and local leaderboard:** games are ranked by fewest guesses, then by time, and stored in the browser.
- **English and Spanish** (i18next), with typed translation keys.
- Keyboard controls (`1`–`8`, arrows, `Backspace`, `Enter`) and a layout that works on mobile.

## Tech stack

Astro · React · TypeScript (strict) · Tailwind CSS v4 · i18next · Vitest · Web Workers

```
src/
├── lib/mastermind/
│   ├── solver/
│   │   ├── codeSpace.ts       # code enumeration + response table
│   │   ├── strategy.ts        # max parts, exact search, projection, move rating
│   │   ├── solver.worker.ts   # worker entry point
│   │   └── solverClient.ts    # promise-based API used by the UI
│   ├── engine.ts              # scoring, random secrets
│   ├── history.ts             # local leaderboard
│   └── settings.ts
├── hooks/                     # game state, helper, rating, formatting
├── components/                # board, panels, settings
└── i18n/                      # es / en dictionaries
docs/ANALYSIS.md               # math and benchmarks
tests/                         # unit tests + exhaustive simulation
```

## Running it

```bash
npm install
npm run dev      # http://localhost:4321
npm test         # unit tests + full simulation (about 30 s)
npm run build    # type check + static build in dist/
```

The build is a static site, so `dist/` can be deployed anywhere (Cloudflare Pages, Netlify, GitHub Pages).

## Verification

`npm test` reproduces every number in this README except the Koyama & Lai optimum, which comes from their paper. Nothing is sampled: the tests play every possible secret on every supported board size (27 of them) and check that:

- **the response table is correct:** every (guess, secret) pair matches a separately written scoring function that marks pegs off one by one instead of counting colors;
- **every secret gets cracked,** and the "solved" response only ever comes from guessing the secret itself;
- **the totals are exact:** for example 5632 guesses in 4×6, with the maximum matching the claim on every board;
- **the baselines are real:** Knuth's minimax is implemented in the tests and reproduces his published 5801. The helper is never worse than it, on average or in the worst case;
- **every decision follows the documented rules** (3,601 decisions in total). Openings and large positions are checked against a brute-force max parts. In every exact-search decision the guess comes from the documented candidate set, and the reported expected and worst-case guesses match what actually happens when the game is played out. On boards with up to 81 codes, the result is also compared with an unpruned search, to confirm that pruning and caching never lose the optimum.

## Credits

- D. E. Knuth, *The computer as master mind* (1976): the minimax baseline.
- B. Kooi, *Yet another Mastermind strategy* (2005): the max parts heuristic.
- K. Koyama and T. W. Lai, *An optimal Mastermind strategy* (1993): the optimum used as reference.
- Sara Arklint's *mastermind* repository, a Python exploration of Knuth's algorithm on generalized boards. This project started from her implementation and results table.
