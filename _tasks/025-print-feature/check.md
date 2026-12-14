pass

- `npm run lint`: 0 errors (1 pre-existing warning in `src/features/signup/components/SignupForm.tsx`, untouched by this task)
- `npm test`: 36 files, 224 tests passed (4 new in `tests/printExport.test.tsx`)
- `npx tsc -b`: clean; `npm run build`: succeeds, `print-color-adjust:exact` confirmed in the emitted CSS
- No functions changes, so `npm --prefix functions test` was not required

Browser confirmation (Print on Library / Collection / Ranking in `npm run dev`) is left to the user per the task's Check. First pass over-forced a light theme (`* { background: transparent; color: #1a1a1a }`); corrected to preserve the app's dark theme via inherited `print-color-adjust: exact`.