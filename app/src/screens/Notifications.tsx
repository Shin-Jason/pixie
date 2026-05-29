import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../components/Avatar";
import { timeAgo } from "../components/util";
import { useStore } from "../data/store";
import type { NotificationItem } from "../data/types";
import { logEvent } from "../data/analytics";

export default function Notifications() {
  const {
    notifications,
    notificationsLastReadAt,
    markNotificationsRead,
    getUser,
    posts,
  } = useStore();

  // Snapshot the "last read" value once when entering the screen so the
  // unread dots don't disappear the moment we mark-read on mount.
  const [lastReadSnapshot] = useState(notificationsLastReadAt);

  useEffect(() => { logEvent("screen_view", { screen: "notifications" }); }, []);

  useEffect(() => {
    markNotificationsRead();
  }, [markNotificationsRead]);

  return (
    <div>
      <header className="sticky top-0 z-20 border-b border-cream-300/60 bg-cream-50/95 px-5 pt-5 pb-3 backdrop-blur">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-600">
          Trail
        </p>
        <h1 className="display text-3xl font-semibold leading-tight text-ink-900">
          Activity
        </h1>
        <p className="mt-0.5 text-xs text-ink-500">
          Recent activity from your network
        </p>
      </header>

      {notifications.length === 0 ? (
        <div className="mx-3 mt-4 rounded-2xl border border-dashed border-cream-300 bg-white/60 p-8 text-center text-sm text-ink-500">
          Nothing to catch up on yet.
        </div>
      ) : (
        <ul className="divide-y divide-cream-200">
          {notifications.map((n) => {
            const fromUser = getUser(n.fromUserId);
            const post = n.postId ? posts.find((p) => p.id === n.postId) : null;
            const unread = n.createdAt > lastReadSnapshot;
            return (
              <li key={n.id}>
                <NotificationRow
                  n={n}
                  fromUserName={fromUser?.name ?? fromUser?.username ?? ""}
                  fromUsername={fromUser?.username ?? ""}
                  fromUserAvatar={
                    fromUser ? (
                      <Avatar user={fromUser} size={40} />
                    ) : (
                      <span />
                    )
                  }
                  fromUserHref={
                    fromUser ? `/user/${fromUser.id}` : undefined
                  }
                  postTitle={post?.title}
                  postPhoto={post?.photos[0]}
                  unread={unread}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function NotificationRow({
  n,
  fromUserName,
  fromUsername,
  fromUserAvatar,
  fromUserHref,
  postTitle,
  postPhoto,
  unread,
}: {
  n: NotificationItem;
  fromUserName: string;
  fromUsername: string;
  fromUserAvatar: React.ReactNode;
  fromUserHref?: string;
  postTitle?: string;
  postPhoto?: string;
  unread: boolean;
}) {
  const verb = (() => {
    switch (n.type) {
      case "comment":
        return "commented on";
      case "recommend":
        return "recommended";
      case "tag":
        return "tagged you in";
      case "save":
        return "saved your post to";
      case "collab":
        return "added you to the board";
    }
  })();

  const targetHref = (() => {
    if (n.type === "collab" || n.type === "save") {
      return n.boardId ? `/board/${n.boardId}` : undefined;
    }
    return n.postId ? `/post/${n.postId}` : undefined;
  })();

  const targetLabel =
    n.type === "collab" || n.type === "save"
      ? `"${n.text ?? "a board"}"`
      : postTitle
      ? `"${postTitle}"`
      : "a post";

  const Inner = (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="relative">
        {fromUserHref ? (
          <Link to={fromUserHref}>{fromUserAvatar}</Link>
        ) : (
          fromUserAvatar
        )}
        {unread && (
          <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-clay-500 ring-2 ring-cream-50" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm leading-snug text-ink-800">
          {fromUserHref ? (
            <Link
              to={fromUserHref}
              className="font-semibold text-ink-900 hover:underline"
            >
              {fromUserName}
            </Link>
          ) : (
            <span className="font-semibold text-ink-900">{fromUserName}</span>
          )}{" "}
          <span className="text-ink-600">{verb}</span>{" "}
          <span className="font-medium text-moss-700">{targetLabel}</span>
        </div>
        {n.text && n.type !== "save" && n.type !== "collab" && (
          <div className="mt-0.5 line-clamp-1 text-xs italic text-ink-600">
            "{n.text}"
          </div>
        )}
        <div className="mt-0.5 text-[10px] uppercase tracking-wider text-ink-400">
          @{fromUsername} · {timeAgo(n.createdAt)}
        </div>
      </div>
      {postPhoto && (
        <img
          src={postPhoto}
          alt=""
          className="h-12 w-12 shrink-0 rounded-lg object-cover"
        />
      )}
    </div>
  );

  return targetHref ? (
    <Link to={targetHref} className="block hover:bg-cream-100/60">
      {Inner}
    </Link>
  ) : (
    Inner
  );
}
