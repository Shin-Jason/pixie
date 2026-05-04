import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Avatar from "../components/Avatar";
import PostCard from "../components/PostCard";
import { useStore } from "../data/store";
import type { BoardVisibility } from "../data/types";

export default function BoardDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const {
    getBoard,
    posts,
    getUser,
    currentUser,
    updateBoard,
    deleteBoard,
    toggleBoardCollaborator,
    users,
  } = useStore();
  const board = id ? getBoard(id) : undefined;

  const isOwner = board?.ownerId === currentUser.id;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(board?.name ?? "");
  const [description, setDescription] = useState(board?.description ?? "");
  const [visibility, setVisibility] = useState<BoardVisibility>(
    board?.visibility ?? "private"
  );
  const [showCollab, setShowCollab] = useState(false);

  const boardPosts = useMemo(() => {
    if (!board) return [];
    return board.postIds
      .map((pid) => posts.find((p) => p.id === pid))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .sort(
        (a, b) =>
          (board.postAddedAt[b.id] ?? 0) - (board.postAddedAt[a.id] ?? 0)
      );
  }, [board, posts]);

  if (!board) {
    return (
      <div>
        <SimpleHeader nav={nav} />
        <div className="p-8 text-center text-sm text-ink-500">
          Board not found.{" "}
          <Link to="/boards" className="text-clay-600">
            Back to boards
          </Link>
        </div>
      </div>
    );
  }

  const owner = getUser(board.ownerId);
  const collaborators = board.collaboratorIds
    .map(getUser)
    .filter((u): u is NonNullable<typeof u> => Boolean(u));

  const saveEdit = () => {
    updateBoard(board.id, { name, description, visibility });
    setEditing(false);
  };

  const handleDelete = () => {
    if (board.isDefault) return;
    if (!confirm(`Delete "${board.name}"?`)) return;
    deleteBoard(board.id);
    nav("/boards", { replace: true });
  };

  return (
    <div>
      <SimpleHeader nav={nav} />

      <section className="bg-gradient-to-b from-moss-100/60 to-cream-50 px-5 pt-5 pb-5">
        <div className="flex items-start gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-600">
            Board
          </p>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${
              board.visibility === "public"
                ? "bg-clay-100 text-clay-700"
                : board.visibility === "shared"
                ? "bg-moss-50 text-moss-700"
                : "bg-cream-200 text-ink-700"
            }`}
          >
            {board.visibility}
          </span>
        </div>

        {editing ? (
          <>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="display mt-1 w-full border-b border-cream-300 bg-transparent pb-1 text-3xl font-semibold leading-tight text-ink-900 focus:border-moss-600 focus:outline-none"
            />
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description (optional)"
              className="mt-2 w-full border-b border-cream-300 bg-transparent pb-1 text-sm placeholder-ink-400 focus:border-moss-600 focus:outline-none"
            />
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {(["private", "shared", "public"] as BoardVisibility[]).map(
                (v) => (
                  <button
                    key={v}
                    onClick={() => setVisibility(v)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${
                      visibility === v
                        ? "bg-ink-900 text-cream-50"
                        : "bg-cream-100 text-ink-700 hover:bg-cream-200"
                    }`}
                  >
                    {v}
                  </button>
                )
              )}
              <div className="ml-auto flex gap-2">
                <button
                  onClick={() => setEditing(false)}
                  className="text-xs font-medium text-ink-500"
                >
                  Cancel
                </button>
                <button
                  onClick={saveEdit}
                  className="rounded-full bg-moss-700 px-3 py-1 text-xs font-semibold text-cream-50"
                >
                  Save
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <h1 className="display mt-1 text-3xl font-semibold leading-tight text-ink-900">
              {board.name}
            </h1>
            {board.description && (
              <p className="mt-1.5 text-sm leading-relaxed text-ink-700">
                {board.description}
              </p>
            )}
            <div className="mt-2 text-xs text-ink-500">
              {board.postIds.length}{" "}
              {board.postIds.length === 1 ? "post" : "posts"}
              {!isOwner && owner && (
                <>
                  {" "}
                  ·{" "}
                  <Link
                    to={`/user/${owner.id}`}
                    className="font-semibold text-moss-700 hover:underline"
                  >
                    @{owner.username}
                  </Link>
                </>
              )}
            </div>

            {collaborators.length > 0 && (
              <div className="mt-3 flex items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                  Collab
                </span>
                <div className="flex -space-x-2">
                  {collaborators.map((u) => (
                    <Link
                      key={u.id}
                      to={`/user/${u.id}`}
                      className="rounded-full ring-2 ring-cream-50"
                      title={`@${u.username}`}
                    >
                      <Avatar user={u} size={26} />
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {isOwner && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => setEditing(true)}
                  className="rounded-full bg-cream-100 px-3 py-1 text-xs font-semibold text-ink-700 hover:bg-cream-200"
                >
                  Edit
                </button>
                {board.visibility !== "private" && (
                  <button
                    onClick={() => setShowCollab((s) => !s)}
                    className="rounded-full bg-cream-100 px-3 py-1 text-xs font-semibold text-ink-700 hover:bg-cream-200"
                  >
                    {showCollab ? "Hide" : "Manage"} collaborators
                  </button>
                )}
                {!board.isDefault && (
                  <button
                    onClick={handleDelete}
                    className="ml-auto rounded-full border border-clay-300/50 bg-white px-3 py-1 text-xs font-semibold text-clay-600 hover:bg-clay-50"
                  >
                    Delete
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {isOwner && showCollab && (
        <div className="space-y-2 border-b border-cream-300/60 bg-cream-100/60 px-3 py-3">
          <div className="px-2 text-xs font-semibold uppercase tracking-wider text-ink-500">
            Add collaborators (your friends)
          </div>
          {users
            .filter((u) => currentUser.friends.includes(u.id))
            .map((u) => {
              const isCollab = board.collaboratorIds.includes(u.id);
              return (
                <div
                  key={u.id}
                  className="flex items-center gap-3 rounded-2xl border border-cream-200 bg-white p-2.5 shadow-soft"
                >
                  <Avatar user={u} size={32} />
                  <div className="flex-1 min-w-0">
                    <div className="truncate text-sm font-semibold text-ink-900">
                      {u.name}
                    </div>
                    <div className="text-xs text-ink-500">@{u.username}</div>
                  </div>
                  <button
                    onClick={() => toggleBoardCollaborator(board.id, u.id)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      isCollab
                        ? "bg-cream-100 text-ink-700"
                        : "bg-moss-700 text-cream-50 hover:bg-moss-800"
                    }`}
                  >
                    {isCollab ? "Remove" : "Add"}
                  </button>
                </div>
              );
            })}
        </div>
      )}

      <div className="border-t border-cream-300/60 px-5 pt-4 pb-2 text-xs font-semibold uppercase tracking-[0.18em] text-moss-600">
        Saved spots
      </div>
      <div className="pt-2">
        {boardPosts.length === 0 ? (
          <div className="mx-3 my-4 rounded-2xl border border-dashed border-cream-300 bg-white/60 p-8 text-center text-sm text-ink-500">
            No posts saved yet. Save spots from the feed or map.
          </div>
        ) : (
          boardPosts.map((p) => <PostCard key={p.id} post={p} />)
        )}
      </div>
    </div>
  );
}

function SimpleHeader({ nav }: { nav: ReturnType<typeof useNavigate> }) {
  return (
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
      <h1 className="display text-lg font-semibold text-ink-900">Board</h1>
    </header>
  );
}
