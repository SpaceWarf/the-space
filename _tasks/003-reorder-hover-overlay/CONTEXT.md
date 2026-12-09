---
title: Ranking reorder hover overlay
description: Move the rank up/down controls off the card footer into an on-hover overlay at mid height, matching the status-actions pattern.
status: done
---

# 003_reorder-hover-overlay - rank controls become overlay

One job: the ranking page's rank up/down buttons move from the card footer to an on-hover overlay, one button on each side of the poster at mid height, consistent with the watch-status action buttons.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task): `src/features/rankings/components/RankingItem.tsx`, `src/features/rankings/styles/ranking-item.scss`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. Move the reorder controls out of the MediaTile `footer` prop into the `posterOverlay` slot in `RankingItem.tsx`, keeping aria labels, titles, disabled states, and click stopPropagation.
2. Restyle `.ranking-item__reorder` in `ranking-item.scss` as a hover-revealed overlay following the `.poster__actions-secondary` pattern in `src/components/poster/poster.scss`: hidden until `.media-tile:hover`, always visible on `(hover: none)` touch devices, revealed on keyboard focus via `:focus-within`.
3. Position the two buttons on opposite sides of the poster at mid height (left = move up, right = move down).
4. `npm run lint && npm test` from the workspace root.

## Outputs

- App changes land in `src/`, `functions/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.