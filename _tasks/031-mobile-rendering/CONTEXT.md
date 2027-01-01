---
title: Mobile rendering audit + library toolbar fix
description: Audit mobile rendering across the app; fix the cramped Library browse toolbar at narrow widths
status: done
---

# 031_mobile-rendering - Audit mobile rendering, fix the library toolbar

One job: verify mobile rendering quality across the app after the recent feature run (026–030) and fix the one real layout regression found — the Library page's browse toolbar.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task): `src/pages/library/library.scss`

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. Audited every main page at a 390×844 mobile viewport (emulated via the browse tool's device emulation, against the live dev server, read-only — no data mutated): home, library, discover, collections, rankings, profile (all tabs), collection detail, ranking detail, add-item modal, 404.
2. Checked horizontal overflow (`scrollWidth` vs `innerWidth`) on each route — none.
3. Found one real regression: the Library page's `.library__view-controls` row crams the saved-filters group, the Sort dropdown, and the Group dropdown into one wrapping flex row at narrow widths, so the "SORT"/"GROUP" micro-labels collide with the chips and each other.
4. Fixed it in `src/pages/library/library.scss`: under `respond-to-max("sm")` the saved-filters group is forced onto its own row (`flex: 0 0 100%`), leaving Sort and Group to wrap cleanly below.
5. Verified the fix in the browser and re-ran lint + tests.

## Outputs

- App changes land in `src/` (the product lives in the app tree, not here)
- `check.md` beside this file

## Check

`npm run lint && npm test` passes. Library toolbar verified at 390px: saved-filters chips on one row, Sort and Group each on their own labelled row, no overlap. First line of check.md: `pass`.