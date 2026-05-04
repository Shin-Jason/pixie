import { Link, useNavigate } from "react-router-dom";
import type { Post } from "../data/types";
import { useStore } from "../data/store";
import Avatar from "./Avatar";
import SaveButton from "./SaveButton";
import TagPill from "./TagPill";
import { fmtCoords, timeAgo } from "./util";

export default function PostCard({ post }: { post: Post }) {
  const {
    getUser,
    getCommentsFor,
    currentUser,
    toggleLike,
    toggleEndorse,
    selectedTags,
    toggleSelectedTag,
  } = useStore();
  const author = getUser(post.authorId);
  const comments = getCommentsFor(post.id);
  const liked = post.likedBy.includes(currentUser.id);
  const endorsed = post.endorsedBy.includes(currentUser.id);
  const nav = useNavigate();

  const networkSet = new Set([currentUser.id, ...currentUser.friends]);
  const inNetworkEndorsers = post.endorsedBy
    .map((id) => getUser(id))
    .filter((u): u is NonNullable<typeof u> => Boolean(u))
    .filter((u) => networkSet.has(u.id));
  const shownEndorsers = inNetworkEndorsers.slice(0, 3);
  const hiddenCount = post.endorsedBy.length - shownEndorsers.length;

  return (
    <article className="mx-3 mb-4 overflow-hidden rounded-2xl border border-cream-300/70 bg-white shadow-soft">
      <header className="flex items-center gap-3 px-4 pt-4 pb-3">
        <Link to={`/user/${post.authorId}`}>
          <Avatar user={author} size={40} />
        </Link>
        <div className="flex-1 min-w-0">
          <Link
            to={`/user/${post.authorId}`}
            className="block truncate font-semibold text-ink-900 hover:underline"
          >
            {author?.name}
          </Link>
          <div className="text-xs text-ink-500">
            @{author?.username} · {timeAgo(post.createdAt)}
          </div>
        </div>
      </header>

      {post.photos.length > 0 && (
        <Link to={`/post/${post.id}`}>
          <div
            className={`grid gap-0.5 overflow-hidden ${
              post.photos.length > 1 ? "grid-cols-2" : "grid-cols-1"
            }`}
          >
            {post.photos.slice(0, 4).map((src, i) => (
              <img
                key={i}
                src={src}
                alt=""
                className={`w-full object-cover ${
                  post.photos.length === 1
                    ? "aspect-[4/3]"
                    : "aspect-square"
                }`}
                loading="lazy"
              />
            ))}
          </div>
        </Link>
      )}

      <div className="px-4 pt-3">
        <Link
          to={`/map?post=${post.id}`}
          className="mb-2 flex items-center gap-1.5 text-xs uppercase tracking-wider text-moss-600 hover:text-clay-600"
          title="View on map"
        >
          <PinIcon />
          <span className="font-semibold">{post.locationName}</span>
          <span className="text-ink-400 font-mono normal-case tracking-normal">
            {fmtCoords(post.lat, post.lng)}
          </span>
        </Link>

        <Link to={`/post/${post.id}`} className="group">
          <h3 className="display text-2xl font-semibold leading-tight text-ink-900 group-hover:text-moss-700">
            {post.title}
          </h3>
        </Link>

        {post.notes && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-700">
            {post.notes}
          </p>
        )}

        {post.tags && post.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {post.tags.map((t) => (
              <TagPill
                key={t}
                tag={t}
                size="xs"
                active={selectedTags.includes(t)}
                onClick={() => {
                  toggleSelectedTag(t);
                  nav("/");
                }}
              />
            ))}
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center gap-5 border-t border-cream-200 px-4 py-3 text-sm text-ink-700">
        <button
          onClick={() => toggleLike(post.id)}
          className={`flex items-center gap-1.5 transition-colors ${
            liked ? "text-clay-600" : "hover:text-ink-900"
          }`}
        >
          <HeartIcon filled={liked} />
          <span className="font-medium">{post.likedBy.length || ""}</span>
        </button>
        <Link
          to={`/post/${post.id}`}
          className="flex items-center gap-1.5 hover:text-ink-900"
        >
          <CommentIcon />
          <span className="font-medium">{comments.length || ""}</span>
        </Link>
        <SaveButton postId={post.id} size={20} />
        <div className="ml-auto flex items-center gap-2.5">
          <button
            onClick={() => toggleEndorse(post.id)}
            className={`flex items-center gap-1 transition-colors ${
              endorsed ? "text-moss-600" : "hover:text-ink-900"
            }`}
            title="Endorse this spot"
          >
            <EndorseIcon filled={endorsed} />
          </button>
          {post.endorsedBy.length > 0 ? (
            <Link
              to={`/post/${post.id}`}
              className="flex items-center gap-1.5 text-xs text-ink-500 hover:text-moss-600"
              title="See who endorsed"
            >
              {shownEndorsers.length > 0 && (
                <span className="flex -space-x-1.5">
                  {shownEndorsers.map((u) => (
                    <span
                      key={u.id}
                      className="rounded-full ring-2 ring-white"
                    >
                      <Avatar user={u} size={20} />
                    </span>
                  ))}
                </span>
              )}
              <span className="font-medium">
                {hiddenCount > 0 && shownEndorsers.length > 0
                  ? `+${hiddenCount}`
                  : `${post.endorsedBy.length} endorsed`}
              </span>
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function PinIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 2c-3.3 0-6 2.6-6 5.9 0 4.4 6 12.1 6 12.1s6-7.7 6-12.1C18 4.6 15.3 2 12 2z"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle cx="12" cy="8" r="2" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"}>
      <path
        d="M12 21s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 5.65-7 10-7 10z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function CommentIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path
        d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.5A8 8 0 1 1 21 12z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function EndorseIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"}>
      <path
        d="M9 12l2 2 4-4M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
