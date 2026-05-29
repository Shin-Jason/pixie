import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { useStore } from "../data/store";
import { logEvent } from "../data/metrics";
import Avatar from "../components/Avatar";
import BookmarkIcon from "../components/BookmarkIcon";
import UserPostsView from "../components/UserPostsView";
import type { User } from "../data/types";

type Section = "friends" | "privacy" | "settings";

export default function Profile() {
  const {
    currentUser,
    users,
    posts,
    getUser,
    friendStatus,
    friendIdsOf,
    mutualCountWith,
    incomingFriendRequests,
    outgoingFriendRequests,
    friendSuggestions,
    sendFriendRequest,
    cancelFriendRequest,
    acceptFriendRequest,
    declineFriendRequest,
    removeFriend,
    resetData,
  } = useStore();
  const [section, setSection] = useState<Section | null>(null);
  const [friendQuery, setFriendQuery] = useState("");

  useEffect(() => { logEvent("screen_view", { screen: "profile" }); }, []);

  const myPosts = useMemo(
    () => posts.filter((p) => p.authorId === currentUser.id),
    [posts, currentUser.id]
  );
  const myFriendIds = useMemo(
    () => friendIdsOf(currentUser.id),
    [friendIdsOf, currentUser.id]
  );
  const friendsCount = myFriendIds.length;

  // When the user types in the friend search box, replace the grouped
  // view with a single ranked match list across ALL non-self users.
  const trimmedQuery = friendQuery.trim().toLowerCase();
  const searchResults = useMemo<User[]>(() => {
    if (!trimmedQuery) return [];
    return users
      .filter(
        (u) =>
          u.id !== currentUser.id &&
          (u.name.toLowerCase().includes(trimmedQuery) ||
            u.username.toLowerCase().includes(trimmedQuery))
      )
      .slice(0, 20);
  }, [users, currentUser.id, trimmedQuery]);

  const anyMutualInSuggestions = useMemo(
    () => friendSuggestions.some((u) => mutualCountWith(u.id) > 0),
    [friendSuggestions, mutualCountWith]
  );

  return (
    <div>
      <header className="sticky top-0 z-20 border-b border-cream-300/60 bg-cream-50/95 px-5 pt-5 pb-3 backdrop-blur">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-600">
          Pixie
        </p>
        <h1 className="display text-3xl font-semibold leading-tight text-ink-900">
          Profile
        </h1>
      </header>

      <div className="relative bg-gradient-to-b from-moss-100/60 to-cream-50 px-5 pt-6 pb-5">
        <div className="flex items-start gap-4">
          <div className="rounded-full ring-4 ring-cream-50">
            <Avatar user={currentUser} size={84} />
          </div>
          <div className="flex-1 pt-1">
            <div className="display text-xl font-semibold text-ink-900">
              {currentUser.name}
            </div>
            <div className="text-sm text-ink-500">@{currentUser.username}</div>
            {currentUser.description && (
              <p className="mt-2 text-sm leading-relaxed text-ink-800">
                {currentUser.description}
              </p>
            )}
            <div className="mt-3 flex gap-4 text-xs text-ink-600">
              <span>
                <strong className="display text-base font-semibold text-ink-900">
                  {friendsCount}
                </strong>{" "}
                friends
              </span>
              <span>
                <strong className="display text-base font-semibold text-ink-900">
                  {myPosts.length}
                </strong>{" "}
                spots
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-3 mb-3 overflow-hidden rounded-2xl border border-cream-300/70 bg-white shadow-soft">
        <Link
          to="/boards"
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-cream-50"
        >
          <span className="text-moss-600">
            <BookmarkIcon />
          </span>
          <span className="flex-1 text-sm font-semibold text-ink-900">
            My boards
          </span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-ink-400">
            <path
              d="M9 6l6 6-6 6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Link>
      </div>

      <div className="mx-3 overflow-hidden rounded-2xl border border-cream-300/70 bg-white shadow-soft">
        <Row
          label="Friends"
          icon={<FriendsIcon />}
          onClick={() =>
            setSection((s) => (s === "friends" ? null : "friends"))
          }
          active={section === "friends"}
        />
        {section === "friends" && (
          <div className="space-y-4 border-t border-cream-200 bg-cream-100/60 px-3 py-3">
            <div className="relative">
              <input
                type="search"
                value={friendQuery}
                onChange={(e) => setFriendQuery(e.target.value)}
                placeholder="Find a friend by name or @username"
                className="w-full rounded-full border border-cream-300 bg-white px-4 py-2 pl-9 text-sm placeholder-ink-400 focus:border-moss-500 focus:outline-none focus:ring-2 focus:ring-moss-100"
              />
              <svg
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
              >
                <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
                <path d="M20 20l-3-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>

            {trimmedQuery ? (
              <FriendGroup
                title={`Results · ${searchResults.length}`}
                subtitle={searchResults.length === 0 ? "No matches" : undefined}
              >
                {searchResults.map((u) => {
                  const status = friendStatus(u.id);
                  const mutual = mutualCountWith(u.id);
                  return (
                    <UserRow
                      key={u.id}
                      user={u}
                      subtitle={subtitleFor(u, mutual)}
                      actions={
                        <SearchResultAction
                          status={status}
                          onAdd={() => sendFriendRequest(u.id)}
                          onCancel={() => cancelFriendRequest(u.id)}
                          onAccept={() => acceptFriendRequest(u.id)}
                          onDecline={() => declineFriendRequest(u.id)}
                          onRemove={() => {
                            if (
                              confirm(
                                `Remove ${u.name} as a friend? You can send a new request later.`
                              )
                            ) {
                              removeFriend(u.id);
                            }
                          }}
                        />
                      }
                    />
                  );
                })}
                {searchResults.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-cream-300 bg-white/60 p-6 text-center text-xs text-ink-500">
                    Nobody on Pixie matches "{friendQuery}".
                  </div>
                )}
              </FriendGroup>
            ) : (
              <>
            {incomingFriendRequests.length > 0 && (
              <FriendGroup title={`Requests · ${incomingFriendRequests.length}`}>
                {incomingFriendRequests.map((u) => (
                  <UserRow
                    key={u.id}
                    user={u}
                    subtitle={subtitleFor(u, mutualCountWith(u.id))}
                    actions={
                      <>
                        <button
                          onClick={() => acceptFriendRequest(u.id)}
                          className="rounded-full bg-moss-700 px-3 py-1 text-xs font-semibold text-cream-50 hover:bg-moss-800"
                        >
                          Accept
                        </button>
                        <button
                          onClick={() => declineFriendRequest(u.id)}
                          className="text-[11px] font-medium text-ink-500 hover:text-ink-700"
                          title="They won't be notified"
                        >
                          Decline
                        </button>
                      </>
                    }
                  />
                ))}
              </FriendGroup>
            )}

            {outgoingFriendRequests.length > 0 && (
              <FriendGroup title={`Sent · ${outgoingFriendRequests.length}`}>
                {outgoingFriendRequests.map((u) => (
                  <UserRow
                    key={u.id}
                    user={u}
                    subtitle={`@${u.username}`}
                    actions={
                      <button
                        onClick={() => cancelFriendRequest(u.id)}
                        className="rounded-full bg-cream-100 px-3 py-1 text-xs font-semibold text-ink-700 hover:bg-cream-200"
                      >
                        Cancel
                      </button>
                    }
                  />
                ))}
              </FriendGroup>
            )}

            {myFriendIds.length > 0 && (
              <FriendGroup title={`Friends · ${myFriendIds.length}`}>
                {myFriendIds
                  .map((id) => getUser(id))
                  .filter((u): u is User => !!u)
                  .map((u) => (
                    <UserRow
                      key={u.id}
                      user={u}
                      subtitle={`@${u.username}`}
                      actions={
                        <button
                          onClick={() => {
                            if (
                              confirm(
                                `Remove ${u.name} as a friend? You can send a new request later.`
                              )
                            ) {
                              removeFriend(u.id);
                            }
                          }}
                          className="group rounded-full bg-moss-100 px-3 py-1 text-xs font-semibold text-moss-700 transition hover:bg-clay-50 hover:text-clay-700"
                          title="Tap to remove"
                        >
                          <span className="group-hover:hidden">✓ Friends</span>
                          <span className="hidden group-hover:inline">
                            Remove
                          </span>
                        </button>
                      }
                    />
                  ))}
              </FriendGroup>
            )}

            {friendSuggestions.length > 0 && (
              <FriendGroup
                title="People you may know"
                subtitle={
                  anyMutualInSuggestions
                    ? "Sorted by mutual friends"
                    : undefined
                }
              >
                {friendSuggestions.slice(0, 10).map((u) => {
                  const mutual = mutualCountWith(u.id);
                  return (
                    <UserRow
                      key={u.id}
                      user={u}
                      subtitle={subtitleFor(u, mutual)}
                      actions={
                        <button
                          onClick={() => sendFriendRequest(u.id)}
                          className="rounded-full bg-moss-700 px-3 py-1 text-xs font-semibold text-cream-50 hover:bg-moss-800"
                        >
                          Add
                        </button>
                      }
                    />
                  );
                })}
              </FriendGroup>
            )}

            {incomingFriendRequests.length === 0 &&
              outgoingFriendRequests.length === 0 &&
              myFriendIds.length === 0 &&
              friendSuggestions.length === 0 && (
                <div className="space-y-2 rounded-2xl border border-dashed border-cream-300 bg-white/60 p-6 text-center text-xs text-ink-500">
                  <div className="font-semibold text-ink-700">
                    Nothing here yet.
                  </div>
                  <div>
                    Search above for friends by name or @username to send your
                    first request.
                  </div>
                </div>
              )}
              </>
            )}
          </div>
        )}

        <Row
          label="Privacy"
          icon={<LockIcon />}
          onClick={() =>
            setSection((s) => (s === "privacy" ? null : "privacy"))
          }
          active={section === "privacy"}
        />
        {section === "privacy" && (
          <div className="space-y-3 border-t border-cream-200 bg-cream-100/60 px-4 py-4 text-sm text-ink-700">
            <Toggle label="Show my spots to friends only" defaultOn />
            <Toggle label="Allow tagging by friends" defaultOn />
            <Toggle label="Show exact coordinates on spots" defaultOn />
          </div>
        )}

        <Row
          label="Settings"
          icon={<GearIcon />}
          onClick={() =>
            setSection((s) => (s === "settings" ? null : "settings"))
          }
          active={section === "settings"}
        />
        {section === "settings" && (
          <div className="space-y-3 border-t border-cream-200 bg-cream-100/60 px-4 py-4">
            <button
              onClick={() => {
                if (confirm("Reset all demo data?")) resetData();
              }}
              className="w-full rounded-xl border border-clay-300/50 bg-white px-3 py-2 text-sm font-semibold text-clay-600 hover:bg-clay-50"
            >
              Reset demo data
            </button>
            <button
              onClick={() => signOut(auth)}
              className="w-full rounded-xl border border-cream-300 bg-white px-3 py-2 text-sm font-semibold text-ink-700 hover:bg-cream-50"
            >
              Sign out
            </button>
          </div>
        )}
      </div>

      <div className="mt-3">
        <div className="mb-2 px-5 pt-3 text-xs font-semibold uppercase tracking-[0.18em] text-moss-600">
          My spots
        </div>
        <UserPostsView posts={myPosts} />
      </div>
    </div>
  );
}

function Row({
  label,
  icon,
  onClick,
  active,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  active: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 border-b border-cream-200 px-4 py-3.5 text-left hover:bg-cream-50 last:border-b-0"
    >
      <span className="text-moss-600">{icon}</span>
      <span className="flex-1 text-sm font-semibold text-ink-900">{label}</span>
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        className={`text-ink-400 transition-transform ${
          active ? "rotate-90" : ""
        }`}
      >
        <path
          d="M9 6l6 6-6 6"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

function Toggle({
  label,
  defaultOn = false,
}: {
  label: string;
  defaultOn?: boolean;
}) {
  const [on, setOn] = useState(defaultOn);
  return (
    <button
      onClick={() => setOn((v) => !v)}
      className="flex w-full items-center justify-between"
    >
      <span>{label}</span>
      <span
        className={`relative h-5 w-9 rounded-full transition-colors ${
          on ? "bg-moss-600" : "bg-cream-300"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-soft transition-all ${
            on ? "left-[18px]" : "left-0.5"
          }`}
        />
      </span>
    </button>
  );
}

function FriendGroup({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between px-1">
        <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-500">
          {title}
        </div>
        {subtitle && (
          <div className="text-[10px] text-ink-400">{subtitle}</div>
        )}
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function UserRow({
  user,
  subtitle,
  actions,
}: {
  user: User;
  subtitle: string;
  actions: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-cream-200 bg-white p-2.5 shadow-soft">
      <Avatar user={user} size={40} />
      <Link to={`/user/${user.id}`} className="min-w-0 flex-1 hover:underline">
        <div className="truncate text-sm font-semibold text-ink-900">
          {user.name}
        </div>
        <div className="truncate text-xs text-ink-500">{subtitle}</div>
      </Link>
      <div className="flex shrink-0 flex-col items-end gap-1">{actions}</div>
    </div>
  );
}

function subtitleFor(user: User, mutual: number): string {
  if (mutual === 0) return `@${user.username}`;
  return `@${user.username} · ${mutual} mutual ${mutual === 1 ? "friend" : "friends"}`;
}

// Compact friend-button variants for the search results list.
function SearchResultAction({
  status,
  onAdd,
  onCancel,
  onAccept,
  onDecline,
  onRemove,
}: {
  status: "self" | "friends" | "outgoing_pending" | "incoming_pending" | "none";
  onAdd: () => void;
  onCancel: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onRemove: () => void;
}) {
  if (status === "self") {
    return <span className="text-[10px] uppercase text-ink-400">you</span>;
  }
  if (status === "friends") {
    return (
      <button
        onClick={onRemove}
        className="group rounded-full bg-moss-100 px-3 py-1 text-xs font-semibold text-moss-700 transition hover:bg-clay-50 hover:text-clay-700"
        title="Tap to remove"
      >
        <span className="group-hover:hidden">✓ Friends</span>
        <span className="hidden group-hover:inline">Remove</span>
      </button>
    );
  }
  if (status === "outgoing_pending") {
    return (
      <button
        onClick={onCancel}
        className="group rounded-full bg-cream-100 px-3 py-1 text-xs font-semibold text-ink-600 hover:bg-cream-200"
        title="Tap to cancel"
      >
        <span className="group-hover:hidden">Sent</span>
        <span className="hidden group-hover:inline">Cancel</span>
      </button>
    );
  }
  if (status === "incoming_pending") {
    return (
      <div className="flex items-center gap-1.5">
        <button
          onClick={onAccept}
          className="rounded-full bg-moss-700 px-3 py-1 text-xs font-semibold text-cream-50 hover:bg-moss-800"
        >
          Accept
        </button>
        <button
          onClick={onDecline}
          className="text-[10px] font-medium text-ink-500 hover:text-ink-700"
          title="They won't be notified"
        >
          Decline
        </button>
      </div>
    );
  }
  return (
    <button
      onClick={onAdd}
      className="rounded-full bg-moss-700 px-3 py-1 text-xs font-semibold text-cream-50 hover:bg-moss-800"
    >
      Add
    </button>
  );
}

function FriendsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <circle cx="9" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="17" cy="9" r="2.5" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M2 20c0-3.3 3.1-6 7-6s7 2.7 7 6M16 14c2.8 0 5 2 5 5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <rect
        x="4"
        y="11"
        width="16"
        height="10"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M8 11V8a4 4 0 0 1 8 0v3"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}
