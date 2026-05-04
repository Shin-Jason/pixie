import { useState } from "react";
import { useStore } from "../data/store";
import Avatar from "../components/Avatar";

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

  const myPosts = posts.filter((p) => p.authorId === currentUser.id);
  const spotsLogged = myPosts.length;
  const friendsCount = currentUser.friends.length;

  return (
    <div>
      <header className="sticky top-0 z-10 border-b border-gray-200 bg-white px-4 py-3">
        <h1 className="text-xl font-bold text-gray-900">Profile</h1>
      </header>

      <div className="flex flex-col items-center gap-3 bg-white px-4 py-6">
        <Avatar user={currentUser} size={88} />
        <div className="text-center">
          <div className="text-xl font-bold text-gray-900">
            @{currentUser.username}
          </div>
          <div className="mt-1 flex justify-center gap-4 text-sm text-gray-600">
            <span>
              <strong className="text-gray-900">{friendsCount}</strong> friends
            </span>
            <span>
              <strong className="text-gray-900">{spotsLogged}</strong> spots
              logged
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white">
        <Row
          label="Friends"
          icon={<FriendsIcon />}
          onClick={() =>
            setSection((s) => (s === "friends" ? null : "friends"))
          }
          active={section === "friends"}
        />
        {section === "friends" && (
          <div className="space-y-2 border-t border-gray-100 bg-gray-50 px-4 py-3">
            {users
              .filter((u) => u.id !== currentUser.id)
              .map((u) => {
                const isFriend = currentUser.friends.includes(u.id);
                return (
                  <div
                    key={u.id}
                    className="flex items-center gap-3 rounded-lg bg-white p-2 shadow-sm"
                  >
                    <Avatar user={u} size={36} />
                    <div className="flex-1 text-sm font-medium text-gray-900">
                      @{u.username}
                    </div>
                    <button
                      onClick={() => toggleFriend(u.id)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        isFriend
                          ? "bg-gray-100 text-gray-700"
                          : "bg-brand-600 text-white"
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
          <div className="space-y-3 border-t border-gray-100 bg-gray-50 px-4 py-3 text-sm text-gray-700">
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
          <div className="space-y-3 border-t border-gray-100 bg-gray-50 px-4 py-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">
                View as (demo only)
              </label>
              <select
                value={currentUser.id}
                onChange={(e) => setCurrentUserId(e.target.value)}
                className="w-full rounded border border-gray-300 bg-white p-2 text-sm"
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
              className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
            >
              Reset demo data
            </button>
          </div>
        )}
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
      className="flex w-full items-center gap-3 border-t border-gray-100 px-4 py-3 text-left hover:bg-gray-50"
    >
      <span className="text-gray-600">{icon}</span>
      <span className="flex-1 text-sm font-medium text-gray-900">{label}</span>
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        className={`text-gray-400 transition-transform ${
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
          on ? "bg-brand-600" : "bg-gray-300"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
            on ? "left-[18px]" : "left-0.5"
          }`}
        />
      </span>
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
