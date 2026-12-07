---
title: {Task title}
description: {One line: what this task delivers}
status: backlog
---

# {NNN}_{slug} - {the job in five words}

One job: {what this task changes in the app, in one sentence}.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Reference (every run): `../../_shared/data-model.md` (only if the task touches Firestore shapes)
- Working (this task): {exact `src/`, `functions/`, `tests/` paths this task will change}

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder.

## Process

1. {Numbered steps for this task. A step that is code names its command, run from the workspace root, e.g. `npm test` or `npm --prefix functions test`.)
2. {Hard limits worth restating: no `any`, feature isolation, v2 SDK — see architecture.md, do not restate here.}

## Outputs

- App changes land in `src/`, `functions/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

{One concrete act: `npm run lint && npm test` passes / a person clicks {flow} in `npm run dev` and confirms {behavior}. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.}
