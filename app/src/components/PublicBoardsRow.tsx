import { Link } from "react-router-dom";
import BoardCover from "./BoardCover";
import { useStore } from "../data/store";

export default function PublicBoardsRow({
  userId,
  ownView,
}: {
  userId: string;
  ownView: boolean;
}) {
  const { publicBoardsByUser } = useStore();
  const boards = publicBoardsByUser(userId);

  if (boards.length === 0) {
    return ownView ? (
      <div className="px-5 pb-2 text-xs italic text-ink-500">
        Your public boards will show up here.
      </div>
    ) : null;
  }

  return (
    <div className="overflow-x-auto px-5 pb-3">
      <div className="flex gap-3">
        {boards.map((b) => (
          <Link
            key={b.id}
            to={`/board/${b.id}`}
            className="block w-44 shrink-0 overflow-hidden rounded-2xl border border-cream-300/70 bg-white p-2 shadow-soft transition hover:shadow-card"
          >
            <BoardCover board={b} height={96} />
            <div className="mt-2">
              <div className="display truncate text-sm font-semibold text-ink-900">
                {b.name}
              </div>
              <div className="text-[11px] text-ink-500">
                {b.postIds.length}{" "}
                {b.postIds.length === 1 ? "post" : "posts"}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
