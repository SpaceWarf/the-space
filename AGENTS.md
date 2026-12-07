# The Space

A personal media library app for tracking movies and TV series (React 19 + Firebase + Seerr/Jellyfin). Work arrives as feature tasks: each task is a folder on the `_tasks/` shelf, and the app source is the product it changes.

## Where things live

| Folder | What it holds |
|---|---|
| `src/`, `functions/`, `tests/` | App source — the product. Edit in place; no task restructures it. |
| `_shared/` | Factory: [architecture](_shared/architecture.md), [data-model](_shared/data-model.md), [workflows](_shared/workflows.md) — rules stable across every task |
| `_tasks/` | One folder per feature task; shape and lifecycle in [_tasks/CONTEXT.md](_tasks/CONTEXT.md) |
| `_templates/task/` | Blank task stamp — new tasks are copies, not blank pages |
| `_tools/` | `links.py` checks every link and input path; `index.py` rebuilds `_tasks/_index.md` |
| `_archive/squad/` | Retired Squad multi-agent scaffolding (kept, not deleted) |
| `README.md` | User-facing product docs (setup, features) |

## Route by what just happened

| If | Go to | Then stop at |
|---|---|---|
| starting a new feature task | copy [_templates/task/CONTEXT.md](_templates/task/CONTEXT.md) → `_tasks/NNN-slug/CONTEXT.md` | the task's Check |
| a task is in progress | its `_tasks/NNN-slug/CONTEXT.md` | its check |
| asked for status | [_tasks/_index.md](_tasks/_index.md) (generated) | report what exists |
| changing app rules or data shape | [_shared/architecture.md](_shared/architecture.md) | — |

## The one rule

Nothing ships until the task's check passes: `npm run lint`, `npm test`, and `npm --prefix functions test` when functions changed.
