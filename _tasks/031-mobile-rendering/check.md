pass

Mobile rendering audit completed at a 390×844 viewport (device emulation via the browse tool, read-only against the production DB — no data was mutated).

**Audited**: home, library, discover, collections hub, rankings hub, profile (Profile/Integrations/Friends/Sharing/Stats/Admin tabs), collection detail, ranking detail, add-item modal, 404 page.

**Findings**:
- No horizontal overflow on any route (`scrollWidth <= innerWidth` everywhere).
- Grids (library, discover, hubs, detail pages, stats) all use `auto-fill/minmax` with mobile breakpoint overrides — they reflow correctly to 2–3 columns.
- Hover-only interactions (card status actions, poster overlays, ranking reorder controls) already have `@media (hover: none)` fallbacks, so they stay visible on touch.
- Profile tabs use a horizontal scroll tab bar (works, by design).
- The `/notifications` URL 404s by design — notifications are a header dropdown, not a route.

**One real regression found and fixed**: the Library page's browse toolbar (`.library__view-controls`) crammed the saved-filters chips, the Sort dropdown, and the Group dropdown into a single wrapping flex row at narrow widths, so the "SORT"/"GROUP" micro-labels collided with the chips and each other. Fixed in `src/pages/library/library.scss` — under `respond-to-max("sm")` the saved-filters group is forced onto its own row (`flex: 0 0 100%`), so Sort and Group wrap cleanly below with their labels fully visible.

**Verification**: `npm run lint` passes (1 pre-existing warning), `npm test` passes (228 tests, 36 files). Library toolbar re-checked in the browser at 390px — clean three-row layout, no overlap.