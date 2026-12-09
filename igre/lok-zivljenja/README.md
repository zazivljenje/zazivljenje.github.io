# Lok življenja

A 4×4 merge puzzle. Two tiles of the same stage slide together and become the next stage of life, up to Dedek / babica. The row of nine squares under the board lights up as each stage is reached.

## Edit the words

Stage names, the sentence shown when a stage is reached for the first time, tile colours, and the related-article link live in `static/igre/shared/zivljenjske-faze.mjs`. Keep folder names free of a leading underscore: GitHub Pages drops those paths.

The stage icons are small line drawings in `ikone.mjs`, one per stage, on a 24×24 grid.

## Tune the difficulty

In the same shared file:

- `cellSpawn` — chance a new tile is Celica (default 0.9). The rest are Zarodek.
- `pointsFor` — merging into stage n scores `2^(n+1)`.

The board starts with two tiles. Stage 8 does not merge further. The best score is stored on this device under `zz.igre.lok.best`.

## Controls

Arrow keys or WASD, a swipe of about 25px on the board, or the arrow buttons under it. P pauses. Each tile merges at most once per move. A new tile appears after every move that changes the board.
