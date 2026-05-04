import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../data/store";
import Avatar from "../components/Avatar";
import PublicBoardsRow from "../components/PublicBoardsRow";
import UserPostsView from "../components/UserPostsView";

type Section = "friends" | "privacy" | "settings";

export default function Profile() {
  const {
    currentUser,
    users,
    posts,
    setCurrentUserId,
    toggleFriend,
    resetData,
  } = useStore();
  const [section, setSection] = useState<Section | null>(null);

  const myPosts = useMemo(
    () => posts.filter((p) => p.authorId === currentUser.id),
    [posts, currentUser.id]
  );
  const friendsCount = currentUser.friends.length;

  return (
    <div>
      <header className="sticky top-0 z-20 border-b border-cream-300/60 bg-cream-50/95 px-5 pt-5 pb-3 backdrop-blur">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-600">
          Trail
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

      <div className="mb-2 px-5 text-xs font-semibold uppercase tracking-[0.18em] text-moss-600">
        Public boards
      </div>
      <PublicBoardsRow userId={currentUser.id} ownView />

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
          <div className="space-y-2 border-t border-cream-200 bg-cream-100/60 px-3 py-3">
            {users
              .filter((u) => u.id !== currentUser.id)
              .map((u) => {
                const isFriend = currentUser.friends.includes(u.id);
                return (
                  <div
                    key={u.id}
                    className="flex items-center gap-3 rounded-2xl border border-cream-200 bg-white p-2.5 shadow-soft"
                  >
                    <Avatar user={u} size={40} />
                    <Link
                      to={`/user/${u.id}`}
                      className="flex-1 hover:underline"
                    >
                      <div className="text-sm font-semibold text-ink-900">
                        {u.name}
                      </div>
                      <div className="text-xs text-ink-500">
                        @{u.username}
                      </div>
                    </Link>
                    <button
                      onClick={() => toggleFriend(u.id)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        isFriend
                          ? "bg-cream-100 text-ink-700"
                          : "bg-moss-700 text-cream-50 hover:bg-moss-800"
                      }`}
                    >
                      {isFriend ? "Friends" : "Add"}
                    </button>
                  </div>
                );
              })}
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
            <Toggle label="Show my posts to friends only" defaultOn />
            <Toggle label="Allow tagging by friends" defaultOn />
            <Toggle label="Show exact coordinates on posts" defaultOn />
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
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500">
                View as (demo only)
              </label>
              <select
                value={currentUser.id}
                onChange={(e) => setCurrentUserId(e.target.value)}
                className="w-full rounded-xl border border-cream-300 bg-white p-2.5 text-sm font-medium text-ink-800"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    @{u.username}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => {
                if (confirm("Reset all demo data?")) resetData();
              }}
              className="w-full rounded-xl border border-clay-300/50 bg-white px-3 py-2 text-sm font-semibold text-clay-600 hover:bg-clay-50"
            >
              Reset demo data
            </button>
          </div>
        )}
      </div>

      <div className="mt-3">
        <div className="mb-2 px-5 pt-3 text-xs font-semibold uppercase tracking-[0.18em] text-moss-600">
          My posts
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

function BookmarkIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path
        d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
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
