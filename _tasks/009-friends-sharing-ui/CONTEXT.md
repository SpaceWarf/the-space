---
title: Friends & Sharing tabs UI uplift
description: Make the profile Friends and Sharing tabs one coherent, polished system — shared user-row component, section headers with counts, tab badges, semantic status colors, two-column layout, and a11y polish.
status: done
---

# 009_friends-sharing-ui - the social tabs feel finished

One job: make the profile's Friends and Sharing tabs (`FriendsSection`, `AddFriendSection`, `ActiveSharesSection`, `PendingShareRequestsSection`) read as one polished system instead of four hand-rolled copies of the same row — without changing what any action does or any data shape.

## Inputs

- Reference (every run): `../../_shared/architecture.md`
- Working (this task):
  - `src/features/profile/components/FriendsSection.tsx` — section headers, status pills, row swap
  - `src/features/profile/components/AddFriendSection.tsx` — row swap, aria-live banners, code chip
  - `src/features/profile/components/ActiveSharesSection.tsx` — row swap, danger hover
  - `src/features/profile/components/PendingShareRequestsSection.tsx` — row swap, danger hover
  - `src/features/profile/components/ProfileTabs.tsx` — count badges on Friends/Sharing labels, arrow-key tablist navigation
  - `src/features/profile/components/ProfileForm.tsx` — two-column Friends content on wide screens
  - `src/features/profile/styles/friends-section.scss`, `add-friend-section.scss`, `active-shares-section.scss`, `pending-share-requests-section.scss` — remove duplicated row rules as they move into the shared component
  - NEW shared component: `src/components/user-row/` — UserRow.tsx + user-row.scss + index.ts, following the `src/components/empty-state/` convention (component + scss + index.ts)
  - Read-only references: `src/utils/userInitials.ts` (`getUserInitials`), `src/contexts/DataContext.ts` (already exposes `friendRequests`, `shareRequests`, `allUsers` — no context changes needed)
  - `tests/friendsSharingUi.test.tsx` — new Vitest test (pattern: `tests/addItemModal.test.tsx`)

Do NOT load: other tasks' folders, `_archive/`, the whole `_shared/` folder. Do NOT touch `src/components/header/` or `src/components/notifications/` — incoming share requests are actioned there today; this task only surfaces counts, it does not move that flow. No Firestore shape changes.

## Process

1. **Shared `UserRow` component** in `src/components/user-row/`: props for user (name + id for initials/avatar), an optional secondary line slot (code chip, status pill, details text), and an optional actions slot. Deterministic avatar color hashed from the user id (stable per user, replaces the flat `$brand-red` for everyone). Render rows in all four sections through it; delete the four copies of the row SCSS (`__item`, `__item-content`, `__item-avatar`, `__item-info`, `__item-name` blocks) as they move. `FriendsSection` must use `getUserInitials` instead of its inline initials split.
2. **Section structure**: Friends tab gets real section headers using the already-defined-but-unused `__subtitle` style — "Friends" and "Pending requests", each with a count. Sharing tab gets the same treatment ("Active shares", "Pending share requests"). Counts appear in the headers, not just the tabs.
3. **Tab count badges** in `ProfileTabs.tsx`: Friends label shows a badge with the count of incoming pending friend requests (`toUserId === userData.id`, status pending); Sharing label shows incoming pending share requests (`toUserId === userData.id`, status `"pending"`, not deleted) — the same source the Header badge uses. Badge style: small pill reusing theme tokens; hidden at zero; `aria-label` so screen readers read the count, not just the digits.
4. **Semantic colors**: pending friend-request rows lose the red tint (`--pending` modifier) — red means error in this app. Instead, a small status pill per row: "Sent" / "Received" (replacing the italic `__item-status` text). Destructive actions (Remove friend, Deny request, Cancel share request) get a danger hover (red border/text) via a shared class in `user-row.scss` or the button styles; Cancel stays neutral.
5. **Friend codes**: render codes as monospace chips with click-to-copy (copy pattern already exists in `ProfileInfo.tsx`); in `FriendsSection` established-friend rows, keep the chip subtle or omit it — the code matters during add-friend search, not after friendship is accepted.
6. **Layout & empty states**: Friends tab content goes two-column on wide screens (friends list left; Add Friend + pending requests right), mirroring the `profile-form__admin-column` pattern in `ProfileForm.tsx`; single column below. Empty states keep their icon+text but the Friends empty state's "add friends below" becomes a button that focuses the code input in `AddFriendSection`. Loading: replace the per-section spinner cards with the shared `Skeleton` component list so the tab doesn't flash two spinners.
7. **A11y & polish**: WAI-ARIA tabs pattern in `ProfileTabs.tsx` — ArrowLeft/ArrowRight move between tabs with roving tabindex (Home/End optional). `aria-live="polite"` on the error/success banners in `AddFriendSection`. Unify the error banner icon: the text "⚠" glyph becomes the FontAwesome icon used elsewhere. Subtle row hover (border-color shift) on `UserRow`. Gate any new motion by `prefers-reduced-motion`.
8. Hard limits: no `any`, no non-null assertions, strict TypeScript, feature isolation — new component lives in `src/components/user-row/` and is imported by `src/features/profile/` only. No Firestore shape changes.

## Outputs

- App changes land in `src/`, `functions/`, `tests/` (the product lives in the app tree, not here)
- `check.md` beside this file, written by the Check below if it is not a person

## Check

`npm run lint && npm test` passes, and a person clicks through the Friends and Sharing tabs in `npm run dev` and confirms: rows look identical across all four sections; pending requests use a status pill instead of a red tint; destructive buttons show a danger hover; tab labels badge incoming request counts; arrow keys move between tabs; the Friends tab is two-column on desktop and stacks on mobile; the empty-state button focuses the code input; codes copy on click. First line of check.md: `pass` or `fail: <why>`. A fail stops the task here.
