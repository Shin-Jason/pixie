import type { Board } from "../data/types";
import { useStore } from "../data/store";

export default function BoardCover({
  board,
  height = 96,
}: {
  board: Board;
  height?: number;
}) {
  const { posts } = useStore();
  const photos = board.postIds
    .map((id) => posts.find((p) => p.id === id)?.photos[0])
    .filter((src): src is string => Boolean(src))
    .slice(0, 4);

  if (photos.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-2xl border border-dashed border-cream-300 bg-cream-100 text-xs italic text-ink-400"
        style={{ height }}
      >
        empty
      </div>
    );
  }

  if (photos.length === 1) {
    return (
      <img
        src={photos[0]}
        alt=""
        className="w-full rounded-2xl object-cover"
        style={{ height }}
      />
    );
  }

  if (photos.length === 2) {
    return (
      <div
        className="grid grid-cols-2 gap-0.5 overflow-hidden rounded-2xl"
        style={{ height }}
      >
        {photos.map((src, i) => (
          <img key={i} src={src} alt="" className="h-full w-full object-cover" />
        ))}
      </div>
    );
  }

  // 3 or 4 photos: featured left + stacked right
  const [first, ...rest] = photos;
  return (
    <div
      className="grid grid-cols-2 gap-0.5 overflow-hidden rounded-2xl"
      style={{ height }}
    >
      <img src={first} alt="" className="h-full w-full object-cover" />
      <div className="grid grid-rows-2 gap-0.5">
        {rest.slice(0, 2).map((src, i) => (
          <img key={i} src={src} alt="" className="h-full w-full object-cover" />
        ))}
      </div>
    </div>
  );
}
