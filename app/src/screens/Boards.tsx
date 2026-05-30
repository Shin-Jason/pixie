import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import BoardCard from "../components/BoardCard";
import { useStore } from "../data/store";
import { logEvent } from "../data/metrics";
import type { Board, BoardVisibility } from "../data/types";

export default function Boards() {
  const { myBoards, currentUser, createBoard } = useStore();
  const nav = useNavigate();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<BoardVisibility>("private");

  useEffect(() => {
    logEvent("screen_view", { screen: "boards" });
  }, []);

  const owned = useMemo(
    () => myBoards.filter((b) => b.ownerId === currentUser.id),
    [myBoards, currentUser.id]
  );
  const collab = useMemo(
    () => myBoards.filter((b) => b.ownerId !== currentUser.id),
    [myBoards, currentUser.id]
  );
  const privateBoards = useMemo(
    () => owned.filter((b) => b.visibility === "private"),
    [owned]
  );
  const sharedBoards = useMemo(
    () => owned.filter((b) => b.visibility === "shared"),
    [owned]
  );
  const publicBoards = useMemo(
    () => owned.filter((b) => b.visibility === "public"),
    [owned]
  );

  const handleCreate = async () => {
    if (!name.trim()) return;
    await createBoard(name, visibility, description);
    setName("");
    setDescription("");
    setVisibility("private");
    setCreating(false);
  };

  return (
    <div>
      <header className="sticky top-0 z-20 flex items-start gap-3 border-b border-cream-300/60 bg-cream-50/95 px-4 pt-4 pb-3 backdrop-blur">
        <button
          onClick={() => nav(-1)}
          className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream-100 text-ink-700 hover:bg-cream-200"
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
        <div className="flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-600">
            Pixie
          </p>
          <h1 className="display text-3xl font-semibold leading-tight text-ink-900">
            Boards
          </h1>
          <p className="mt-0.5 text-xs text-ink-500">
            Save spots for later, plan trips, share with friends
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-moss-700 text-cream-50 shadow-soft transition hover:bg-moss-800"
          aria-label="New board"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 5v14M5 12h14"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </header>

      {creating && (
        <div className="border-b border-cream-300/60 bg-white px-5 py-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-moss-600">
            New board
          </div>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Board name (e.g., Tahoe trip)"
            className="display mt-1 w-full border-b border-cream-300 bg-transparent pb-1 text-xl font-semibold placeholder-ink-400 focus:border-moss-600 focus:outline-none"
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
                onClick={() => {
                  setCreating(false);
                  setName("");
                  setDescription("");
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
      )}

      {owned.length > 0 && (
        <section className="px-3 pt-4">
          <div className="mb-2 px-2 text-xs font-semibold uppercase tracking-[0.18em] text-moss-600">
            My boards
          </div>
          <Subsection title="Private" boards={privateBoards} />
          <Subsection title="Shared" boards={sharedBoards} />
          <Subsection title="Public" boards={publicBoards} />
        </section>
      )}

      {collab.length > 0 && (
        <section className="px-3 pt-6">
          <div className="mb-2 px-2 text-xs font-semibold uppercase tracking-[0.18em] text-moss-600">
            Shared with me
          </div>
          <div className="grid grid-cols-2 gap-3">
            {collab.map((b) => (
              <BoardCard key={b.id} board={b} />
            ))}
          </div>
        </section>
      )}

      {myBoards.length === 0 && !creating && (
        <div className="mx-3 mt-6 rounded-2xl border border-dashed border-cream-300 bg-white/60 p-8 text-center text-sm text-ink-500">
          You don't have any boards yet.{" "}
          <Link
            to="#"
            onClick={(e) => {
              e.preventDefault();
              setCreating(true);
            }}
            className="font-semibold text-moss-700"
          >
            Make your first one →
          </Link>
        </div>
      )}
    </div>
  );
}

function Subsection({
  title,
  boards,
}: {
  title: string;
  boards: Board[];
}) {
  if (boards.length === 0) return null;
  return (
    <div className="mt-3 first:mt-1">
      <div className="mb-2 flex items-center gap-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-500">
        {title}
        <span className="rounded-full bg-cream-100 px-1.5 py-0.5 text-[9px] font-medium text-ink-600">
          {boards.length}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {boards.map((b) => (
          <BoardCard key={b.id} board={b} />
        ))}
      </div>
    </div>
  );
}
