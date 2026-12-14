pass

- `npm run lint`: 0 errors (1 pre-existing warning in `src/features/signup/components/SignupForm.tsx`, untouched by this task)
- `npm test`: 35 files, 214 tests passed (12 new in `tests/csvExport.test.tsx`)
- `npx tsc -b`: clean; `npm run build`: succeeds
- No functions changes, so `npm --prefix functions test` was not required

Browser confirmation (Export CSV on Library / Collection / Ranking in `npm run dev`) is left to the user per the task's Check.