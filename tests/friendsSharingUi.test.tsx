// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CodeChip, UserRow, UserRowSkeleton } from "../src/components/user-row";
import { FriendsSection } from "../src/features/profile/components/FriendsSection";
import { AddFriendSection } from "../src/features/profile/components/AddFriendSection";
import { ActiveSharesSection } from "../src/features/profile/components/ActiveSharesSection";
import { PendingShareRequestsSection } from "../src/features/profile/components/PendingShareRequestsSection";
import { ProfileTabs } from "../src/features/profile/components/ProfileTabs";
import { DataContext } from "../src/contexts/DataContext";
import type { DataContextProps } from "../src/contexts/DataContext";
import { FirestoreService } from "../src/services/firestore";
import type { FriendRequest } from "../src/state/friend-request";
import type { ShareRequest } from "../src/state/share-request";
import type { User } from "../src/state/user";

vi.mock("../src/services/firestore", (): object => ({
  FirestoreService: {
    removeFriendship: vi.fn(),
    cancelFriendRequest: vi.fn(),
    acceptFriendRequest: vi.fn(),
    denyFriendRequest: vi.fn(),
    denyShareRequest: vi.fn(),
    createFriendRequest: vi.fn(),
    getList: vi.fn(),
  },
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let root: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach((): void => {
  // jsdom does not implement scrollIntoView; the empty-state CTA calls it
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(async (): Promise<void> => {
  if (root) {
    await act(async (): Promise<void> => root?.unmount());
  }
  root = null;
  if (host) {
    host.remove();
    host = null;
  }
  vi.clearAllMocks();
});

async function flush(): Promise<void> {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve();
  }
}

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: "user-1",
    name: "Test User",
    code: "TEST01",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
    ...overrides,
  };
}

function makeFriendRequest(overrides: Partial<FriendRequest> = {}): FriendRequest {
  return {
    id: "fr-1",
    fromUserId: "user-1",
    toUserId: "user-2",
    status: "pending",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
    ...overrides,
  };
}

function makeShareRequest(overrides: Partial<ShareRequest> = {}): ShareRequest {
  return {
    id: "sr-1",
    fromUserId: "user-1",
    toUserId: "user-2",
    status: "pending",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
    ...overrides,
  };
}

function makeContext(overrides: Partial<DataContextProps> = {}): DataContextProps {
  return {
    userData: null,
    allUsers: [],
    items: [],
    itemsLoaded: false,
    lists: [],
    listsLoaded: false,
    rankings: [],
    rankingsLoaded: false,
    seerrMedia: [],
    seerrError: null,
    seerrLoaded: false,
    mediaRefreshVersion: 0,
    sonarrSeasons: {},
    sonarrError: null,
    sonarrLoaded: false,
    friendRequests: [],
    friendRequestsLoaded: false,
    shareRequests: [],
    shareRequestsLoaded: false,
    notifications: [],
    notificationsLoaded: false,
    savedFilters: [],
    savedFiltersLoaded: false,
    loading: false,
    error: null,
    refreshUserData: async (): Promise<void> => undefined,
    refreshItems: async (): Promise<void> => undefined,
    refreshLists: async (): Promise<void> => undefined,
    refreshRankings: async (): Promise<void> => undefined,
    refreshMedia: async () => null,
    refreshAllUsers: async (): Promise<void> => undefined,
    refreshShareRequests: async (): Promise<void> => undefined,
    ...overrides,
  };
}

async function renderWithProviders(
  ui: React.ReactNode,
  context: DataContextProps
): Promise<void> {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root?.render(
      <MemoryRouter>
        <DataContext.Provider value={context}>{ui}</DataContext.Provider>
      </MemoryRouter>
    );
    await flush();
  });
}

// ---------------------------------------------------------------------------
// Shared UserRow component
// ---------------------------------------------------------------------------

test("UserRow renders name, initials, and a deterministic avatar color", async (): Promise<void> => {
  const alice = makeUser({ id: "user-alice", name: "Alice Anderson", code: "ALICE1" });
  const aliceRenamed = makeUser({ id: "user-alice", name: "Alicia A.", code: "ALICE1" });

  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root?.render(
      <div>
        <UserRow user={alice} />
        <UserRow user={aliceRenamed} />
        <UserRow user={null} />
      </div>
    );
    await flush();
  });

  const rows = document.body.querySelectorAll(".user-row");
  expect(rows.length).toBe(3);

  const names = document.body.querySelectorAll(".user-row__name");
  expect(names[0]?.textContent).toBe("Alice Anderson");
  expect(names[2]?.textContent).toBe("Unknown User");

  // Initials come from getUserInitials: first + last word
  const avatars = document.body.querySelectorAll(".user-row__avatar");
  expect(avatars[0]?.textContent).toBe("AA");
  expect(avatars[2]?.textContent).toBe("U");

  // Avatar color is derived from the user id, so the same id always maps to
  // the same color even when the display name changes
  const aliceColor = (avatars[0] as HTMLElement).style.backgroundColor;
  const renamedColor = (avatars[1] as HTMLElement).style.backgroundColor;
  expect(aliceColor).not.toBe("");
  expect(renamedColor).toBe(aliceColor);
});

test("UserRowSkeleton mimics the row anatomy while loading", async (): Promise<void> => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root?.render(<UserRowSkeleton lines={2} />);
    await flush();
  });

  expect(document.body.querySelectorAll(".user-row-skeleton").length).toBe(1);
});

test("CodeChip copies the friend code to the clipboard on click", async (): Promise<void> => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });

  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root?.render(<CodeChip code="ALICE1" />);
    await flush();
  });

  const chip = document.body.querySelector(".code-chip") as HTMLButtonElement;
  expect(chip).not.toBeNull();
  expect(chip.querySelector(".code-chip__value")?.textContent).toBe("ALICE1");

  await act(async (): Promise<void> => {
    chip.click();
    await flush();
  });

  expect(writeText).toHaveBeenCalledWith("ALICE1");
});

// ---------------------------------------------------------------------------
// FriendsSection
// ---------------------------------------------------------------------------

test("FriendsSection shows skeleton rows while friend requests are loading", async (): Promise<void> => {
  await renderWithProviders(
    <FriendsSection />,
    makeContext({ friendRequestsLoaded: false })
  );

  expect(document.body.querySelectorAll(".user-row").length).toBe(0);
  expect(document.body.querySelectorAll(".user-row-skeleton").length).toBeGreaterThan(0);
});

test("FriendsSection renders friends and pending requests with status pills and counts", async (): Promise<void> => {
  const me = makeUser({ id: "user-me", name: "Gabriel", code: "GAB001" });
  const alice = makeUser({ id: "user-alice", name: "Alice", code: "ALICE1" });
  const bob = makeUser({ id: "user-bob", name: "Bob", code: "BOB001" });
  const carol = makeUser({ id: "user-carol", name: "Carol", code: "CAROL1" });

  await renderWithProviders(
    <FriendsSection />,
    makeContext({
      userData: me,
      allUsers: [me, alice, bob, carol],
      friendRequestsLoaded: true,
      friendRequests: [
        makeFriendRequest({
          id: "fr-friend",
          fromUserId: "user-me",
          toUserId: "user-alice",
          status: "accepted",
        }),
        makeFriendRequest({
          id: "fr-sent",
          fromUserId: "user-me",
          toUserId: "user-bob",
          status: "pending",
        }),
        makeFriendRequest({
          id: "fr-received",
          fromUserId: "user-carol",
          toUserId: "user-me",
          status: "pending",
        }),
      ],
    })
  );

  // Both list sections render through the shared UserRow
  const rows = document.body.querySelectorAll(".user-row");
  expect(rows.length).toBe(3);

  // Pending rows carry a Sent/Received status pill instead of a red tint
  const sentPills = document.body.querySelectorAll(".friends-section__pill--sent");
  const receivedPills = document.body.querySelectorAll(".friends-section__pill--received");
  expect(sentPills.length).toBe(1);
  expect(sentPills[0]?.textContent).toBe("Sent");
  expect(receivedPills.length).toBe(1);
  expect(receivedPills[0]?.textContent).toBe("Received");

  // Section headers show counts
  const title = document.body.querySelector(".friends-section__title");
  expect(title?.textContent).toContain("Friends");
  expect(title?.querySelector(".count-pill")?.textContent).toBe("1");
  const subtitle = document.body.querySelector(".friends-section__subtitle");
  expect(subtitle?.textContent).toContain("Pending requests");
  expect(subtitle?.querySelector(".count-pill")?.textContent).toBe("2");
});

test("FriendsSection empty-state CTA focuses the friend code input", async (): Promise<void> => {
  const me = makeUser({ id: "user-me", name: "Gabriel", code: "GAB001" });

  await renderWithProviders(
    <div>
      <FriendsSection />
      <AddFriendSection />
    </div>,
    makeContext({
      userData: me,
      allUsers: [me],
      friendRequestsLoaded: true,
      friendRequests: [],
    })
  );

  const emptyState = document.body.querySelector(".friends-section__empty");
  expect(emptyState).not.toBeNull();
  const cta = emptyState?.querySelector("button") as HTMLButtonElement;
  expect(cta).not.toBeNull();

  await act(async (): Promise<void> => {
    cta.click();
    await flush();
  });

  expect(document.activeElement?.id).toBe("friend-code");
});

test("FriendsSection accept and deny actions call the firestore service", async (): Promise<void> => {
  const me = makeUser({ id: "user-me", name: "Gabriel", code: "GAB001" });
  const alice = makeUser({ id: "user-alice", name: "Alice", code: "ALICE1" });
  const bob = makeUser({ id: "user-bob", name: "Bob", code: "BOB001" });

  vi.mocked(FirestoreService.acceptFriendRequest).mockResolvedValue(undefined as never);
  vi.mocked(FirestoreService.denyFriendRequest).mockResolvedValue(undefined as never);

  await renderWithProviders(
    <FriendsSection />,
    makeContext({
      userData: me,
      allUsers: [me, alice, bob],
      friendRequestsLoaded: true,
      friendRequests: [
        makeFriendRequest({
          id: "fr-received",
          fromUserId: "user-alice",
          toUserId: "user-me",
          status: "pending",
        }),
        makeFriendRequest({
          id: "fr-sent",
          fromUserId: "user-me",
          toUserId: "user-bob",
          status: "pending",
        }),
      ],
    })
  );

  const rows = document.body.querySelectorAll(".user-row");
  expect(rows.length).toBe(2);

  // Accept the received request
  const acceptButton = document.body.querySelector(".friends-section__accept") as HTMLButtonElement;
  await act(async (): Promise<void> => {
    acceptButton.click();
    await flush();
  });
  expect(FirestoreService.acceptFriendRequest).toHaveBeenCalledWith(
    "fr-received",
    "user-alice",
    "user-me"
  );

  // Cancel the sent request
  const cancelButton = document.body.querySelector(".friends-section__cancel") as HTMLButtonElement;
  await act(async (): Promise<void> => {
    cancelButton.click();
    await flush();
  });
  expect(FirestoreService.cancelFriendRequest).toHaveBeenCalledWith("fr-sent");
});

// ---------------------------------------------------------------------------
// AddFriendSection
// ---------------------------------------------------------------------------

test("AddFriendSection announces search errors through an aria-live banner", async (): Promise<void> => {
  const me = makeUser({ id: "user-me", name: "Gabriel", code: "GAB001" });
  const alice = makeUser({ id: "user-alice", name: "Alice", code: "ALICE1" });

  await renderWithProviders(
    <AddFriendSection />,
    makeContext({
      userData: me,
      allUsers: [me, alice],
      friendRequestsLoaded: true,
    })
  );

  const input = document.getElementById("friend-code") as HTMLInputElement;
  expect(input).not.toBeNull();

  // Type an unknown code using the native setter so React sees the change
  const setValue = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;
  await act(async (): Promise<void> => {
    setValue?.call(input, "NOPE99");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
  });

  const form = document.querySelector(".add-friend-section__form") as HTMLFormElement;
  await act(async (): Promise<void> => {
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await flush();
  });

  const banner = document.querySelector(".add-friend-section__error");
  expect(banner).not.toBeNull();
  expect(banner?.getAttribute("aria-live")).toBe("polite");
  expect(banner?.textContent).toContain("User not found with that friend code");
});

test("AddFriendSection search by code renders the result through UserRow", async (): Promise<void> => {
  const me = makeUser({ id: "user-me", name: "Gabriel", code: "GAB001" });
  const alice = makeUser({ id: "user-alice", name: "Alice", code: "ALICE1" });

  await renderWithProviders(
    <AddFriendSection />,
    makeContext({
      userData: me,
      allUsers: [me, alice],
      friendRequestsLoaded: true,
    })
  );

  const input = document.getElementById("friend-code") as HTMLInputElement;
  const setValue = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;
  await act(async (): Promise<void> => {
    setValue?.call(input, "alice1");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
  });

  const form = document.querySelector(".add-friend-section__form") as HTMLFormElement;
  await act(async (): Promise<void> => {
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await flush();
  });

  // Case-insensitive code search finds Alice and renders her via UserRow
  const result = document.querySelector(".add-friend-section__result");
  expect(result).not.toBeNull();
  expect(result?.querySelector(".user-row__name")?.textContent).toBe("Alice");
  expect(result?.querySelector(".code-chip__value")?.textContent).toBe("ALICE1");
});

// ---------------------------------------------------------------------------
// Sharing sections
// ---------------------------------------------------------------------------

test("ActiveSharesSection lists accepted shares with counts and removes via the service", async (): Promise<void> => {
  const me = makeUser({ id: "user-me", name: "Gabriel", code: "GAB001" });
  const alice = makeUser({ id: "user-alice", name: "Alice", code: "ALICE1" });

  vi.mocked(FirestoreService.denyShareRequest).mockResolvedValue(undefined as never);

  await renderWithProviders(
    <ActiveSharesSection />,
    makeContext({
      userData: me,
      allUsers: [me, alice],
      shareRequestsLoaded: true,
      lists: [
        {
          id: "list-1",
          name: "Favorites",
          userId: "user-me",
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
          updatedAt: new Date("2026-01-01T00:00:00.000Z"),
          deleted: false,
        },
      ] as DataContextProps["lists"],
      shareRequests: [
        makeShareRequest({
          id: "sr-active",
          fromUserId: "user-me",
          toUserId: "user-alice",
          status: "accepted",
          listId: "list-1",
        }),
      ],
    })
  );

  const title = document.body.querySelector(".active-shares-section__title");
  expect(title?.textContent).toContain("Active Shares");
  expect(title?.querySelector(".count-pill")?.textContent).toBe("1");

  const rows = document.body.querySelectorAll(".user-row");
  expect(rows.length).toBe(1);
  expect(rows[0]?.querySelector(".user-row__name")?.textContent).toBe("Alice");
  expect(rows[0]?.textContent).toContain("Favorites");

  const removeButton = document.body.querySelector(".active-shares-section__remove") as HTMLButtonElement;
  await act(async (): Promise<void> => {
    removeButton.click();
    await flush();
  });
  expect(FirestoreService.denyShareRequest).toHaveBeenCalledWith("sr-active");
});

test("PendingShareRequestsSection lists pending shares sent by the current user", async (): Promise<void> => {
  const me = makeUser({ id: "user-me", name: "Gabriel", code: "GAB001" });
  const bob = makeUser({ id: "user-bob", name: "Bob", code: "BOB001" });

  await renderWithProviders(
    <PendingShareRequestsSection />,
    makeContext({
      userData: me,
      allUsers: [me, bob],
      shareRequestsLoaded: true,
      shareRequests: [
        makeShareRequest({
          id: "sr-pending",
          fromUserId: "user-me",
          toUserId: "user-bob",
          status: "pending",
        }),
        // Incoming request should NOT appear in this section
        makeShareRequest({
          id: "sr-incoming",
          fromUserId: "user-bob",
          toUserId: "user-me",
          status: "pending",
        }),
      ],
    })
  );

  const title = document.body.querySelector(".pending-share-requests-section__title");
  expect(title?.textContent).toContain("Pending Share Requests");
  expect(title?.querySelector(".count-pill")?.textContent).toBe("1");

  const rows = document.body.querySelectorAll(".user-row");
  expect(rows.length).toBe(1);
  expect(rows[0]?.querySelector(".user-row__name")?.textContent).toBe("Bob");
});

// ---------------------------------------------------------------------------
// ProfileTabs
// ---------------------------------------------------------------------------

async function renderTabs(context: DataContextProps): Promise<void> {
  await renderWithProviders(
    <ProfileTabs
      profileContent={<div>profile</div>}
      integrationsContent={<div>integrations</div>}
      friendsContent={<div>friends</div>}
      shareRequestsContent={<div>sharing</div>}
      statsContent={<div>stats</div>}
      adminContent={<div>admin</div>}
    />,
    context
  );
}

test("ProfileTabs badges incoming friend and share requests, hidden at zero", async (): Promise<void> => {
  const me = makeUser({ id: "user-me", name: "Gabriel", code: "GAB001" });
  const alice = makeUser({ id: "user-alice", name: "Alice", code: "ALICE1" });
  const bob = makeUser({ id: "user-bob", name: "Bob", code: "BOB001" });

  await renderTabs(
    makeContext({
      userData: me,
      allUsers: [me, alice, bob],
      friendRequests: [
        makeFriendRequest({ id: "fr-1", fromUserId: "user-alice", toUserId: "user-me", status: "pending" }),
        makeFriendRequest({ id: "fr-2", fromUserId: "user-bob", toUserId: "user-me", status: "pending" }),
        // Outgoing should not count
        makeFriendRequest({ id: "fr-3", fromUserId: "user-me", toUserId: "user-alice", status: "pending" }),
      ],
      shareRequests: [
        makeShareRequest({ id: "sr-1", fromUserId: "user-alice", toUserId: "user-me", status: "pending" }),
      ],
    })
  );

  const friendsTab = document.querySelector('[data-tab="friends"]') as HTMLButtonElement;
  const sharingTab = document.querySelector('[data-tab="share-requests"]') as HTMLButtonElement;
  expect(friendsTab).not.toBeNull();
  expect(sharingTab).not.toBeNull();

  expect(friendsTab.querySelector(".count-pill")?.textContent).toBe("2");
  expect(sharingTab.querySelector(".count-pill")?.textContent).toBe("1");
  // Screen readers hear the count, not just the digits
  expect(friendsTab.getAttribute("aria-label")).toBe("Friends, 2 incoming friend requests");
  expect(sharingTab.getAttribute("aria-label")).toBe("Sharing, 1 incoming share requests");
});

test("ProfileTabs hides badges when there are no incoming requests", async (): Promise<void> => {
  const me = makeUser({ id: "user-me", name: "Gabriel", code: "GAB001" });

  await renderTabs(makeContext({ userData: me }));

  const friendsTab = document.querySelector('[data-tab="friends"]');
  const sharingTab = document.querySelector('[data-tab="share-requests"]');
  expect(friendsTab?.querySelector(".count-pill")).toBeNull();
  expect(sharingTab?.querySelector(".count-pill")).toBeNull();
});

test("ProfileTabs arrow keys move between tabs with a roving tabindex", async (): Promise<void> => {
  const me = makeUser({ id: "user-me", name: "Gabriel", code: "GAB001" });

  await renderTabs(makeContext({ userData: me }));

  const profileTab = document.querySelector('[data-tab="profile"]') as HTMLButtonElement;
  const integrationsTab = document.querySelector('[data-tab="integrations"]') as HTMLButtonElement;
  const friendsTab = document.querySelector('[data-tab="friends"]') as HTMLButtonElement;

  expect(profileTab.getAttribute("aria-selected")).toBe("true");
  expect(profileTab.tabIndex).toBe(0);
  expect(integrationsTab.tabIndex).toBe(-1);

  // ArrowRight from Profile moves to Integrations
  await act(async (): Promise<void> => {
    profileTab.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true })
    );
    await flush();
  });

  expect(integrationsTab.getAttribute("aria-selected")).toBe("true");
  expect(integrationsTab.tabIndex).toBe(0);
  expect(profileTab.tabIndex).toBe(-1);
  expect(friendsTab.getAttribute("aria-selected")).toBe("false");

  // ArrowRight again moves to Friends
  await act(async (): Promise<void> => {
    integrationsTab.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true })
    );
    await flush();
  });

  expect(friendsTab.getAttribute("aria-selected")).toBe("true");
  expect(friendsTab.tabIndex).toBe(0);
});