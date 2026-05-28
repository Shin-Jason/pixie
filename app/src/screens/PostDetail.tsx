import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useStore } from "../data/store";
import Avatar from "../components/Avatar";
import SaveButton from "../components/SaveButton";
import TagPill from "../components/TagPill";
import { fmtCoords, timeAgo } from "../components/util";
import { ENDORSEMENT_NOTE_MAX } from "../data/types";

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
    setEndorsementNote,
    selectedTags,
    toggleSelectedTag,
  } = useStore();
  const post = posts.find((p) => p.id === id);
  const [draft, setDraft] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  // Index of the photo open in the full-screen lightbox, or null when closed.
  const [lightbox, setLightbox] = useState<number | null>(null);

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

  const networkSet = new Set([currentUser.id, ...currentUser.friends]);
  const inNetworkEndorsers = post.endorsedBy
    .map((eid) => getUser(eid))
    .filter((u): u is NonNullable<typeof u> => Boolean(u))
    .filter((u) => networkSet.has(u.id));
  const outsideEndorserCount =
    post.endorsedBy.length - inNetworkEndorsers.length;

  const submit = () => {
    if (!draft.trim()) return;
    addComment(post.id, draft.trim());
    setDraft("");
  };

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
        <h1 className="display text-lg font-semibold text-ink-900">Spot</h1>
      </header>

      <article className="bg-cream-50 px-4 pt-4">
        {post.photos.length > 0 && (
          <div
            className={`mb-4 grid gap-0.5 overflow-hidden rounded-2xl shadow-soft ${
              post.photos.length > 1 ? "grid-cols-2" : "grid-cols-1"
            }`}
          >
            {post.photos.map((src, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setLightbox(i)}
                className="block"
                aria-label="View full photo"
              >
                <img
                  src={src}
                  alt=""
                  className={`w-full cursor-zoom-in object-cover ${
                    post.photos.length === 1 ? "aspect-[4/3]" : "aspect-square"
                  }`}
                />
              </button>
            ))}
          </div>
        )}

        <div className="rounded-2xl border border-cream-300/70 bg-white p-5 shadow-soft">
          <Link
            to={`/?post=${post.id}`}
            className="mb-2 flex items-center gap-1.5 text-xs uppercase tracking-wider text-moss-600 hover:text-clay-600"
            title="View on map"
          >
            <PinIcon />
            <span className="font-semibold">{post.locationName}</span>
            <span className="font-mono normal-case tracking-normal text-ink-400">
              {fmtCoords(post.lat, post.lng)}
            </span>
          </Link>

          <h2 className="display mb-3 text-3xl font-semibold leading-tight text-ink-900">
            {post.title}
          </h2>

          <div className="mb-3 flex items-center gap-2.5">
            <Link to={`/user/${post.authorId}`}>
              <Avatar user={author} size={36} />
            </Link>
            <div className="flex-1 min-w-0">
              <Link
                to={`/user/${post.authorId}`}
                className="block truncate text-sm font-semibold text-ink-900 hover:underline"
              >
                {author?.name}
              </Link>
              <div className="text-xs text-ink-500">
                @{author?.username} · {timeAgo(post.createdAt)}
              </div>
            </div>
          </div>

          {post.notes && (
            <p className="mb-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-800">
              {post.notes}
            </p>
          )}

          {post.tags && post.tags.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-1.5">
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

          {tagged.length > 0 && (
            <div className="mb-3 text-xs text-ink-500">
              with{" "}
              {tagged.map((u, i) => (
                <span key={u!.id}>
                  <span className="text-moss-600">@{u!.username}</span>
                  {i < tagged.length - 1 ? ", " : ""}
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center gap-5 border-t border-cream-200 pt-3 text-sm text-ink-700">
            <button
              onClick={() => toggleLike(post.id)}
              className={`flex items-center gap-1.5 transition-colors ${
                liked ? "text-clay-600" : "hover:text-ink-900"
              }`}
            >
              <HeartIcon filled={liked} />
              <span className="font-medium">{post.likedBy.length}</span>
            </button>
            <div className="flex items-center gap-1.5">
              <CommentIcon />
              <span className="font-medium">{comments.length}</span>
            </div>
            <SaveButton postId={post.id} />
          </div>

          <button
            onClick={() => {
              if (!endorsed) setNoteDraft("");
              toggleEndorse(post.id);
            }}
            className={`mt-3 flex w-full items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition ${
              endorsed
                ? "border-moss-700 bg-moss-700 text-cream-50 hover:bg-moss-800"
                : "border-moss-700 bg-white text-moss-700 hover:bg-moss-50"
            }`}
          >
            <RecommendIcon filled={endorsed} />
            <span>{endorsed ? "Recommended" : "Recommend this spot"}</span>
          </button>

          {endorsed && (
            <div className="mt-3 rounded-2xl border border-moss-100 bg-moss-50/60 px-3 py-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-moss-700">
                Add a note (optional)
              </div>
              <div className="mt-1 flex items-center gap-2">
                <input
                  value={
                    noteDraft !== ""
                      ? noteDraft
                      : post.endorsementMeta?.[currentUser.id]?.note ?? ""
                  }
                  onChange={(e) =>
                    setNoteDraft(e.target.value.slice(0, ENDORSEMENT_NOTE_MAX))
                  }
                  onBlur={() => {
                    setEndorsementNote(post.id, noteDraft);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      setEndorsementNote(post.id, noteDraft);
                      (e.target as HTMLInputElement).blur();
                    }
                  }}
                  placeholder='e.g., "best at golden hour"'
                  className="flex-1 rounded-full border border-cream-300 bg-white px-3 py-1 text-sm placeholder-ink-400 focus:border-moss-500 focus:outline-none"
                  maxLength={ENDORSEMENT_NOTE_MAX}
                />
                <span className="text-[10px] text-ink-400">
                  {(
                    noteDraft !== ""
                      ? noteDraft
                      : post.endorsementMeta?.[currentUser.id]?.note ?? ""
                  ).length}
                  /{ENDORSEMENT_NOTE_MAX}
                </span>
              </div>
            </div>
          )}

          {post.endorsedBy.length > 0 && (
            <div className="mt-3 rounded-2xl border border-cream-200 bg-cream-50 px-3 py-2.5">
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className="font-semibold uppercase tracking-wider text-moss-700">
                  Recommended by {post.endorsedBy.length}
                </span>
              </div>
              <ul className="space-y-2">
                {inNetworkEndorsers.map((u) => {
                  const meta = post.endorsementMeta?.[u.id];
                  return (
                    <li key={u.id} className="flex items-start gap-2">
                      <Link to={`/user/${u.id}`} className="shrink-0">
                        <Avatar user={u} size={28} />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/user/${u.id}`}
                          className="text-xs font-semibold text-ink-900 hover:underline"
                        >
                          @{u.username}
                        </Link>
                        {u.id === currentUser.id && (
                          <span className="ml-1.5 text-[10px] font-medium uppercase tracking-wider text-moss-700">
                            you
                          </span>
                        )}
                        {meta?.note && (
                          <div className="text-sm italic text-ink-700">
                            "{meta.note}"
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
                {outsideEndorserCount > 0 && (
                  <li className="text-xs italic text-ink-500">
                    + {outsideEndorserCount}{" "}
                    {outsideEndorserCount === 1 ? "person" : "people"} outside
                    your network
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      </article>

      <section className="mt-3 px-4 pb-6">
        <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-700">
          Comments {comments.length || ""}
        </h3>
        <div className="space-y-3">
          {comments.length === 0 && (
            <p className="text-xs text-ink-500">No comments yet.</p>
          )}
          {comments.map((c) => {
            const u = getUser(c.authorId);
            return (
              <div key={c.id} className="flex gap-2.5">
                <Link to={`/user/${c.authorId}`}>
                  <Avatar user={u} size={32} />
                </Link>
                <div className="flex-1">
                  <div className="rounded-2xl rounded-tl-sm border border-cream-200 bg-white px-3.5 py-2 shadow-soft">
                    <Link
                      to={`/user/${c.authorId}`}
                      className="text-xs font-semibold text-ink-900 hover:underline"
                    >
                      @{u?.username}
                    </Link>
                    <div className="text-sm text-ink-800">{c.text}</div>
                  </div>
                  <div className="mt-1 pl-1 text-[10px] uppercase tracking-wider text-ink-400">
                    {timeAgo(c.createdAt)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <Avatar user={currentUser} size={32} />
          <div className="flex flex-1 items-center gap-2 rounded-full border border-cream-300 bg-white px-4 py-1.5 shadow-soft focus-within:border-moss-400">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="Add a comment..."
              className="flex-1 bg-transparent text-sm placeholder-ink-400 focus:outline-none"
            />
            <button
              onClick={submit}
              disabled={!draft.trim()}
              className="text-sm font-semibold text-moss-600 disabled:opacity-40"
            >
              Send
            </button>
          </div>
        </div>
      </section>

      {lightbox !== null && (
        <Lightbox
          photos={post.photos}
          index={lightbox}
          onClose={() => setLightbox(null)}
          onIndex={setLightbox}
        />
      )}
    </div>
  );
}

function Lightbox({
  photos,
  index,
  onClose,
  onIndex,
}: {
  photos: string[];
  index: number;
  onClose: () => void;
  onIndex: (i: number) => void;
}) {
  const hasMultiple = photos.length > 1;
  const go = (delta: number) =>
    onIndex((index + delta + photos.length) % photos.length);

  // Close on Escape; arrow keys to navigate. Lock body scroll while open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (hasMultiple && e.key === "ArrowRight") go(1);
      if (hasMultiple && e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, hasMultiple]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/90 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <button
        onClick={onClose}
        className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-2xl text-cream-50 hover:bg-white/25"
        aria-label="Close"
      >
        ×
      </button>

      <img
        src={photos[index]}
        alt=""
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] max-w-[92vw] object-contain"
      />

      {hasMultiple && (
        <>
          <button
            onClick={(e) => {
              e.stopPropagation();
              go(-1);
            }}
            className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-cream-50 hover:bg-white/25"
            aria-label="Previous photo"
          >
            ‹
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              go(1);
            }}
            className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-cream-50 hover:bg-white/25"
            aria-label="Next photo"
          >
            ›
          </button>
          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-cream-50">
            {index + 1} / {photos.length}
          </div>
        </>
      )}
    </div>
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

function RecommendIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
    >
      <path
        d="M12 2l2.6 6.5 6.9.5-5.3 4.5 1.7 6.7L12 16.6 6.1 20.2l1.7-6.7L2.5 9l6.9-.5z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
