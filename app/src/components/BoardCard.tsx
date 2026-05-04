import { Link } from "react-router-dom";
import type { Board } from "../data/types";
import BoardCover from "./BoardCover";
import { useStore } from "../data/store";

export default function BoardCard({ board }: { board: Board }) {
  const { getUser, currentUser } = useStore();
  const owner = getUser(board.ownerId);
  const isMine = board.ownerId === currentUser.id;
  const collabCount = board.collaboratorIds.length;

  return (
    <Link
      to={`/board/${board.id}`}
      className="block overflow-hidden rounded-2xl border border-cream-300/70 bg-white p-3 shadow-soft transition hover:shadow-card"
    >
      <BoardCover board={board} height={120} />
      <div className="mt-2.5 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="display truncate text-base font-semibold leading-tight text-ink-900">
            {board.name}
          </div>
          <div className="mt-0.5 text-[11px] text-ink-500">
            {board.postIds.length}{" "}
            {board.postIds.length === 1 ? "post" : "posts"}
            {!isMine && owner && <> · by @{owner.username}</>}
            {collabCount > 0 && <> · {collabCount} collab</>}
          </div>
        </div>
        <VisibilityChip visibility={board.visibility} />
      </div>
    </Link>
  );
}

function VisibilityChip({ visibility }: { visibility: Board["visibility"] }) {
  const styles =
    visibility === "public"
      ? "bg-clay-100 text-clay-700"
      : visibility === "shared"
      ? "bg-moss-50 text-moss-700"
      : "bg-cream-200 text-ink-700";
  return (
    <span
      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${styles}`}
    >
      {visibility}
    </span>
  );
}
