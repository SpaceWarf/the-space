# _tasks - the feature-task shelf

One job: hold one folder per feature task, each a copy of [_templates/task/CONTEXT.md](../_templates/task/CONTEXT.md), so status is answered by what exists on disk — never by memory or chat.

## The record shape

Every task is `_tasks/NNN-kebab-slug/` holding exactly one `CONTEXT.md` copied from the template. Frontmatter carries `title`, `description`, `status`. The body carries Inputs (exact `src/` paths the task will touch), Process, Outputs, and one Check.

## Lifecycle

`backlog` → `active` → `done` → `archived`. Status lives only in the task's frontmatter; change it in the task file, then regenerate the index. A `done` task's app changes are already in `src/` — the folder is the record of what changed and why, not the code itself.

## Process

1. New task: copy the template to `_tasks/NNN-slug/CONTEXT.md` (NNN = next number; kebab-case slug from the task's own words).
2. Work the task: edit `src/`, `functions/`, `tests/` in place per its Process section.
3. Finish: set `status: done` in the task file, run its Check, write `check.md` beside it if the check is not a person.
4. Regenerate the index: `python -I _tools/index.py _tasks`.

## Check

`python -I _tools/links.py` reports 0 broken links and inputs, and `_tasks/_index.md` lists every task folder with its status. Run both after any structural change here.
