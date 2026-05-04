import { Link } from "react-router-dom";
import type { Post } from "../data/types";
import { useStore } from "../data/store";
import Avatar from "./Avatar";
import { fmtCoords, timeAgo } from "./util";

export default function PostCard({ post }: { post: Post }) {
  const { getUser, getCommentsFor, currentUser, toggleLike, toggleEndorse } =
    useStore();
  const author = getUser(post.authorId);
  const comments = getCommentsFor(post.id);
  const liked = post.likedBy.includes(currentUser.id);
  const endorsed = post.endorsedBy.includes(currentUser.id);

  return (
    <article className="border-b border-gray-200 bg-white p-4">
      <header className="mb-2 flex items-center gap-2">
        <Avatar user={author} size={36} />
        <div className="flex-1">
          <Link
            to={`/post/${post.id}`}
            className="font-semibold text-gray-900 hover:underline"
          >
            {author?.username}
          </Link>
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <PinIcon />
            <span>{post.locationName}</span>
            <span className="text-gray-400">·</span>
            <span className="font-mono">{fmtCoords(post.lat, post.lng)}</span>
          </div>
        </div>
        <span className="text-xs text-gray-500">{timeAgo(post.createdAt)}</span>
      </header>

      <Link to={`/post/${post.id}`}>
        <h3 className="mb-2 text-lg font-bold text-gray-900">{post.title}</h3>
      </Link>

      {post.notes && (
        <p className="mb-3 line-clamp-2 text-sm text-gray-700">{post.notes}</p>
      )}

      {post.photos.length > 0 && (
        <Link to={`/post/${post.id}`}>
          <div
            className={`mb-3 grid gap-1 overflow-hidden rounded-lg ${
              post.photos.length > 1 ? "grid-cols-2" : "grid-cols-1"
            }`}
          >
            {post.photos.slice(0, 4).map((src, i) => (
              <img
                key={i}
                src={src}
                alt=""
                className="aspect-square w-full object-cover"
                loading="lazy"
              />
            ))}
          </div>
        </Link>
      )}

      <div className="flex items-center gap-4 text-sm text-gray-600">
        <button
          onClick={() => toggleLike(post.id)}
          className={`flex items-center gap-1 ${
            liked ? "text-rose-500" : "hover:text-gray-900"
          }`}
        >
          <HeartIcon filled={liked} />
          <span>{post.likedBy.length || ""}</span>
        </button>
        <Link
          to={`/post/${post.id}`}
          className="flex items-center gap-1 hover:text-gray-900"
        >
          <CommentIcon />
          <span>{comments.length || ""}</span>
        </Link>
        <button
          onClick={() => toggleEndorse(post.id)}
          className={`flex items-center gap-1 ${
            endorsed ? "text-emerald-600" : "hover:text-gray-900"
          }`}
          title="Endorse this spot"
        >
          <EndorseIcon filled={endorsed} />
          <span>{post.endorsedBy.length || ""}</span>
        </button>
      </div>
    </article>
  );
}

function PinIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 2c-3.3 0-6 2.6-6 5.9 0 4.4 6 12.1 6 12.1s6-7.7 6-12.1C18 4.6 15.3 2 12 2z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="8" r="2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"}>
      <path
        d="M12 21s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 5.65-7 10-7 10z"
        stroke="currentColor"
        strokeWidth="1.8"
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
        strokeWidth="1.8"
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
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
