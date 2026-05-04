import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PostCard from "../components/PostCard";
import { useStore } from "../data/store";

type SortKey = "recent" | "liked" | "endorsed";

export default function Feed() {
  const { visiblePosts, currentUser } = useStore();
  const [sort, setSort] = useState<SortKey>("recent");

  const posts = useMemo(() => {
    const arr = [...visiblePosts];
    if (sort === "liked")
      arr.sort((a, b) => b.likedBy.length - a.likedBy.length);
    if (sort === "endorsed")
      arr.sort((a, b) => b.endorsedBy.length - a.endorsedBy.length);
    return arr;
  }, [visiblePosts, sort]);

  return (
    <div>
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Feed</h1>
          <p className="text-xs text-gray-500">
            Hi {currentUser.username} · {visiblePosts.length} posts
          </p>
        </div>
        <Link
          to="/new"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-white shadow hover:bg-brand-700"
          aria-label="New post"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 5v14M5 12h14"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </Link>
      </header>

      <div className="flex gap-2 border-b border-gray-200 px-4 py-2">
        {(
          [
            { k: "recent", label: "Recent" },
            { k: "liked", label: "Most liked" },
            { k: "endorsed", label: "Most endorsed" },
          ] as { k: SortKey; label: string }[]
        ).map(({ k, label }) => (
          <button
            key={k}
            onClick={() => setSort(k)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              sort === k
                ? "bg-gray-900 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {posts.length === 0 ? (
        <div className="p-8 text-center text-sm text-gray-500">
          No posts yet from your network. Add friends or create the first post!
        </div>
      ) : (
        <div>
          {posts.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </div>
      )}
    </div>
  );
}
