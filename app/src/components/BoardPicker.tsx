import { useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../data/store";
import type { BoardVisibility } from "../data/types";

export default function BoardPicker({
  postId,
  onClose,
}: {
  postId: string;
  onClose: () => void;
}) {
  const { myBoards, isPostInBoard, togglePostInBoard, createBoard } =
    useStore();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [visibility, setVisibility] = useState<BoardVisibility>("private");

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const b = await createBoard(trimmed, visibility);
    togglePostInBoard(b.id, postId);
    setName("");
    setCreating(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/70 backdrop-blur"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border-2 border-cream-300 bg-white shadow-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-3">
          <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-cream-300" />
          <div className="mb-3 flex items-center justify-between">
            <h3 className="display text-lg font-semibold text-ink-900">
              Save to a board
            </h3>
            <button
              onClick={onClose}
              className="text-xs font-medium text-ink-500 hover:text-ink-900"
            >
              Done
            </button>
          </div>
        </div>

        <ul className="max-h-72 space-y-1 overflow-y-auto px-3 pb-2">
          {myBoards.map((b) => {
            const saved = isPostInBoard(b.id, postId);
            return (
              <li key={b.id}>
                <button
                  onClick={() => togglePostInBoard(b.id, postId)}
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-cream-100"
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      saved
                        ? "border-moss-700 bg-moss-700 text-cream-50"
                        : "border-cream-300 bg-white"
                    }`}
                  >
                    {saved && (
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M4 12l5 5L20 6" />
                      </svg>
                    )}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-ink-900">
                        {b.name}
                      </span>
                      <VisibilityChip visibility={b.visibility} />
                    </div>
                    <div className="text-[11px] text-ink-500">
                      {b.postIds.length}{" "}
                      {b.postIds.length === 1 ? "post" : "posts"}
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>

        {creating ? (
          <div className="border-t border-cream-200 bg-cream-50 px-5 py-3">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              placeholder="Board name"
              className="w-full rounded-full border border-cream-300 bg-cream-50 px-3 py-1.5 text-sm placeholder-ink-400 focus:border-moss-500 focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {(["private", "shared", "public"] as BoardVisibility[]).map(
                (v) => (
                  <button
                    key={v}
                    onClick={() => setVisibility(v)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize tracking-tight transition ${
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
                  onClick={() => {
                    setCreating(false);
                    setName("");
                  }}
                  className="text-xs font-medium text-ink-500"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreate}
                  disabled={!name.trim()}
                  className="rounded-full bg-moss-700 px-3 py-1 text-xs font-semibold text-cream-50 disabled:opacity-40"
                >
                  Create
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between border-t border-cream-200 bg-cream-50 px-5 py-3">
            <button
              onClick={() => setCreating(true)}
              className="flex items-center gap-1.5 text-sm font-semibold text-moss-700 hover:text-moss-800"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 5v14M5 12h14"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              New board
            </button>
            <Link
              to="/boards"
              onClick={onClose}
              className="text-xs font-medium text-ink-500 hover:underline"
            >
              Manage all boards →
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function VisibilityChip({ visibility }: { visibility: BoardVisibility }) {
  const styles =
    visibility === "public"
      ? "bg-clay-100 text-clay-700"
      : visibility === "shared"
      ? "bg-moss-50 text-moss-700"
      : "bg-cream-200 text-ink-700";
  return (
    <span
      className={`rounded-full px-1.5 py-0 text-[9px] font-semibold uppercase tracking-wider ${styles}`}
    >
      {visibility}
    </span>
  );
}
