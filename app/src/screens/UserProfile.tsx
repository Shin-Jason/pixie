import { useEffect, useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Avatar from "../components/Avatar";
import PublicBoardsRow from "../components/PublicBoardsRow";
import UserPostsView from "../components/UserPostsView";
import { useStore } from "../data/store";
import { logEvent } from "../data/metrics";

export default function UserProfile() {
  const { id } = useParams();
  const nav = useNavigate();
  const {
    getUser,
    posts,
    currentUser,
    friendStatus,
    friendIdsOf,
    mutualCountWith,
    sendFriendRequest,
    cancelFriendRequest,
    acceptFriendRequest,
    declineFriendRequest,
    removeFriend,
  } = useStore();
  const user = id ? getUser(id) : undefined;

  useEffect(() => {
    if (id) logEvent("screen_view", { screen: "user_profile", profile_uid: id });
  }, [id]);

  const userPosts = useMemo(
    () => (user ? posts.filter((p) => p.authorId === user.id) : []),
    [posts, user]
  );

  const status = user ? friendStatus(user.id) : "none";
  const symmetricFriendCount = user ? friendIdsOf(user.id).length : 0;
  const mutual = user && status !== "self" ? mutualCountWith(user.id) : 0;

  if (!user) {
    return (
      <div className="p-8 text-center text-sm text-gray-500">
        User not found.{" "}
        <Link to="/" className="text-brand-600">
          Back to feed
        </Link>
      </div>
    );
  }

  const isSelf = user.id === currentUser.id;

  return (
    <div>
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-cream-300/60 bg-cream-50/95 px-4 py-3 backdrop-blur">
        <button
          onClick={() => nav(-1)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-cream-100 text-ink-700 hover:bg-cream-200"
          aria-label="Back"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path
              d="M15 6l-6 6 6 6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <h1 className="display text-lg font-semibold text-ink-900">
          @{user.username}
        </h1>
      </header>

      <section className="relative bg-gradient-to-b from-moss-100/60 to-cream-50 px-5 pt-6 pb-5">
        <div className="flex items-start gap-4">
          <div className="rounded-full ring-4 ring-cream-50">
            <Avatar user={user} size={84} />
          </div>
          <div className="flex-1 pt-1">
            <div className="display text-xl font-semibold text-ink-900">
              {user.name}
            </div>
            <div className="text-sm text-ink-500">@{user.username}</div>
            {user.description && (
              <p className="mt-2 text-sm leading-relaxed text-ink-800">
                {user.description}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-600">
              <span>
                <strong className="display text-base font-semibold text-ink-900">
                  {symmetricFriendCount}
                </strong>{" "}
                friends
              </span>
              <span>
                <strong className="display text-base font-semibold text-ink-900">
                  {userPosts.length}
                </strong>{" "}
                spots
              </span>
              {!isSelf && mutual > 0 && (
                <span className="text-moss-700">
                  {mutual} mutual {mutual === 1 ? "friend" : "friends"}
                </span>
              )}
            </div>
          </div>
          {!isSelf && (
            <FriendButton
              status={status}
              onAdd={() => sendFriendRequest(user.id)}
              onCancel={() => cancelFriendRequest(user.id)}
              onAccept={() => acceptFriendRequest(user.id)}
              onDecline={() => declineFriendRequest(user.id)}
              onRemove={() => removeFriend(user.id)}
            />
          )}
        </div>
      </section>

      <div className="mb-2 px-5 pt-3 text-xs font-semibold uppercase tracking-[0.18em] text-moss-600">
        Public boards
      </div>
      <PublicBoardsRow userId={user.id} ownView={isSelf} />

      <UserPostsView posts={userPosts} />
    </div>
  );
}

type FriendBtnStatus =
  | "self"
  | "friends"
  | "outgoing_pending"
  | "incoming_pending"
  | "none";

function FriendButton({
  status,
  onAdd,
  onCancel,
  onAccept,
  onDecline,
  onRemove,
}: {
  status: FriendBtnStatus;
  onAdd: () => void;
  onCancel: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onRemove: () => void;
}) {
  if (status === "self") return null;
  if (status === "friends") {
    return (
      <button
        onClick={() => {
          if (confirm("Remove this friend? You can send a new request later.")) {
            onRemove();
          }
        }}
        className="group relative rounded-full bg-moss-100 px-3 py-1.5 text-xs font-semibold text-moss-700 transition hover:bg-clay-50 hover:text-clay-700"
        title="Tap to remove friend"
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
        className="group rounded-full bg-cream-100 px-3 py-1.5 text-xs font-semibold text-ink-600 hover:bg-cream-200"
        title="Tap to cancel"
      >
        <span className="group-hover:hidden">Request sent</span>
        <span className="hidden group-hover:inline">Cancel</span>
      </button>
    );
  }
  if (status === "incoming_pending") {
    return (
      <div className="flex flex-col items-end gap-1">
        <button
          onClick={onAccept}
          className="rounded-full bg-moss-700 px-3 py-1.5 text-xs font-semibold text-cream-50 hover:bg-moss-800"
        >
          Accept request
        </button>
        <button
          onClick={onDecline}
          className="text-[11px] font-medium text-ink-500 hover:text-ink-700"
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
      className="rounded-full bg-moss-700 px-3 py-1.5 text-xs font-semibold text-cream-50 hover:bg-moss-800"
    >
      Add friend
    </button>
  );
}
