import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useStore } from "../data/store";
import Avatar from "../components/Avatar";
import { fmtCoords, timeAgo } from "../components/util";

export default function PostDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const {
    posts,
    getUser,
    getCommentsFor,
    addComment,
    currentUser,
    toggleLike,
    toggleEndorse,
  } = useStore();
  const post = posts.find((p) => p.id === id);
  const [draft, setDraft] = useState("");

  if (!post) {
    return (
      <div className="p-8 text-center text-sm text-gray-500">
        Post not found.{" "}
        <Link to="/" className="text-brand-600">
          Back to feed
        </Link>
      </div>
    );
  }

  const author = getUser(post.authorId);
  const comments = getCommentsFor(post.id);
  const liked = post.likedBy.includes(currentUser.id);
  const endorsed = post.endorsedBy.includes(currentUser.id);
  const tagged = post.taggedUserIds.map(getUser).filter(Boolean);

  const submit = () => {
    if (!draft.trim()) return;
    addComment(post.id, draft.trim());
    setDraft("");
  };

  return (
    <div>
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-3">
        <button
          onClick={() => nav(-1)}
          className="text-gray-600 hover:text-gray-900"
          aria-label="Back"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M15 6l-6 6 6 6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <h1 className="text-base font-bold text-gray-900">Post</h1>
      </header>

      <article className="bg-white p-4">
        <div className="mb-3 flex items-center gap-2">
          <Avatar user={author} size={40} />
          <div className="flex-1">
            <div className="font-semibold text-gray-900">
              @{author?.username}
            </div>
            <div className="flex items-center gap-1 text-xs text-gray-500">
              <span>{post.locationName}</span>
              <span className="text-gray-400">·</span>
              <span className="font-mono">{fmtCoords(post.lat, post.lng)}</span>
            </div>
          </div>
          <span className="text-xs text-gray-500">
            {timeAgo(post.createdAt)}
          </span>
        </div>

        <h2 className="mb-2 text-xl font-bold text-gray-900">{post.title}</h2>

        {post.photos.length > 0 && (
          <div
            className={`mb-3 grid gap-1 overflow-hidden rounded-lg ${
              post.photos.length > 1 ? "grid-cols-2" : "grid-cols-1"
            }`}
          >
            {post.photos.map((src, i) => (
              <img
                key={i}
                src={src}
                alt=""
                className="aspect-square w-full object-cover"
              />
            ))}
          </div>
        )}

        {post.notes && (
          <p className="mb-3 whitespace-pre-wrap text-sm text-gray-800">
            {post.notes}
          </p>
        )}

        {tagged.length > 0 && (
          <div className="mb-3 text-xs text-gray-500">
            with{" "}
            {tagged.map((u, i) => (
              <span key={u!.id}>
                <span className="text-brand-600">@{u!.username}</span>
                {i < tagged.length - 1 ? ", " : ""}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center gap-5 border-t border-gray-100 pt-3 text-sm text-gray-600">
          <button
            onClick={() => toggleLike(post.id)}
            className={`flex items-center gap-1.5 ${
              liked ? "text-rose-500" : "hover:text-gray-900"
            }`}
          >
            <HeartIcon filled={liked} />
            <span>Like</span>
            <span className="text-gray-400">{post.likedBy.length}</span>
          </button>
          <div className="flex items-center gap-1.5">
            <CommentIcon />
            <span>Comment</span>
            <span className="text-gray-400">{comments.length}</span>
          </div>
          <button
            onClick={() => toggleEndorse(post.id)}
            className={`flex items-center gap-1.5 ${
              endorsed ? "text-emerald-600" : "hover:text-gray-900"
            }`}
          >
            <EndorseIcon filled={endorsed} />
            <span>Endorse</span>
            <span className="text-gray-400">{post.endorsedBy.length}</span>
          </button>
        </div>
      </article>

      <section className="bg-gray-50 p-4">
        <h3 className="mb-3 text-sm font-semibold text-gray-700">Comments</h3>
        <div className="space-y-3">
          {comments.length === 0 && (
            <p className="text-xs text-gray-500">No comments yet.</p>
          )}
          {comments.map((c) => {
            const u = getUser(c.authorId);
            return (
              <div key={c.id} className="flex gap-2">
                <Avatar user={u} size={28} />
                <div className="flex-1">
                  <div className="rounded-2xl bg-white px-3 py-2 shadow-sm">
                    <div className="text-xs font-semibold text-gray-900">
                      @{u?.username}
                    </div>
                    <div className="text-sm text-gray-800">{c.text}</div>
                  </div>
                  <div className="mt-1 text-[10px] text-gray-400">
                    {timeAgo(c.createdAt)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex gap-2">
          <Avatar user={currentUser} size={32} />
          <div className="flex flex-1 items-center gap-2 rounded-full border border-gray-300 bg-white px-3 py-1">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="Add a comment..."
              className="flex-1 bg-transparent text-sm placeholder-gray-400 focus:outline-none"
            />
            <button
              onClick={submit}
              disabled={!draft.trim()}
              className="text-sm font-semibold text-brand-600 disabled:opacity-40"
            >
              Send
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"}>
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
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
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
    <svg width="18" height="18" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"}>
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
