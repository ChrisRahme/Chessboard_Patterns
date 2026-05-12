# Chessboard Patterns

An interactive web app that visualizes spiral placement of fairy-chess leaper pieces.

**Live demo:** https://chrisrahme.github.io/Chessboard_Patterns/

Inspired by two Numberphile videos by Neil Sloane:

- [Red & Black Knights](https://www.youtube.com/watch?v=UiX4CFIiegM)
- [Amazing Chessboard Patterns](https://www.youtube.com/watch?v=VgmDuBCayPw)

## How it works

The board is a square grid built from an outward spiral. The user provides a logical `size`:

| size | side length | total cells |
| ---- | ----------- | ----------- |
| 1    | 1           | 1           |
| 2    | 3           | 9           |
| 3    | 5           | 25          |
| N    | 2N - 1      | (2N - 1)²   |

Pieces walk through the cells in spiral order. Each piece claims the next cell that is not already claimed by another color _and_ not attacked by another color. Once placed, the piece's attack pattern marks more cells, blocking opposing pieces from claiming them.

A cell is one of:

- **Claimed** — owned by a piece (strong color).
- **Attacked** — light tint of the attacking color, still claimable by the same color.
- **Unclaimable** — attacked by two or more colors (rendered black).
- **Unclaimed** — untouched (white).

## Pieces

Only leapers (fixed-distance jumpers) are supported. The eight reflections `(±a, ±b)` and `(±b, ±a)` are derived automatically.

| Built-in | Offset |
| -------- | ------ |
| Wazir    | (0, 1) |
| Dabbaba  | (0, 2) |
| Ferz     | (1, 1) |
| Knight   | (1, 2) |
| Camel    | (1, 3) |
| Giraffe  | (1, 4) |
| Alfil    | (2, 2) |
| Zebra    | (2, 3) |
| Stag     | (2, 4) |
| Tripper  | (3, 3) |
| Antelope | (3, 4) |
| Commuter | (4, 4) |

Custom `(a, b)` leapers can also be defined in the UI. `(x, y)` is the same leap as `(y, x)`.

## Features

- Interactive playback with play/stop and a draggable progress scrubber.
- Live stats that update as the animation plays (per-piece counts plus _Unclaimable_ and _Unclaimed_).
- Auto-generated `.webm` recording of the animation, ready to download as soon as it finishes in the background.
- High-resolution `.png` export of the final image.
- Persistent settings and custom pieces via `localStorage`.

## Development

Requirements: Node 20+.

```bash
npm install
npm run dev      # local dev server
npm run build    # type-check + production build to dist/
npm run preview  # serve the built output
```

The stack is Vue 3 + TypeScript + Vite + Tailwind v4.

## Deployment

Pushes to `main` are deployed to GitHub Pages via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). The Vite `base` is set to `./` so the built output works regardless of the subpath it is served from.
