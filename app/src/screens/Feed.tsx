import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PostCard from "../components/PostCard";
import TagFilterBar from "../components/TagFilterBar";
import { useStore } from "../data/store";
import { logEvent } from "../data/analytics";

type SortKey = "recent" | "liked" | "recommended";

export default function Feed() {
  const {
    visiblePosts,
    currentUser,
    allTags,
    getUser,
    selectedTags,
    toggleSelectedTag,
    clearSelectedTags,
  } = useStore();
  const [sort, setSort] = useState<SortKey>("recent");
  const [query, setQuery] = useState("");

  useEffect(() => { logEvent("screen_view", { screen: "feed" }); }, []);

  // Log a search event once the query has been stable for 1 s
  useEffect(() => {
    if (!query) return;
    const t = setTimeout(
      () => logEvent("search", { query, result_count: posts.length }),
      1000
    );
    return () => clearTimeout(t);
  }, [query, posts.length]);

  const tagsInUse = useMemo(() => {
    const used = new Set<string>();
    visiblePosts.forEach((p) => p.tags?.forEach((t) => used.add(t)));
    return allTags.filter((t) => used.has(t));
  }, [allTags, visiblePosts]);

  const posts = useMemo(() => {
    const q = query.trim().toLowerCase();
    let arr = [...visiblePosts];

    if (selectedTags.length > 0) {
      arr = arr.filter((p) =>
        selectedTags.every((t) => (p.tags ?? []).includes(t))
      );
    }

    if (q) {
      arr = arr.filter((p) => {
        const author = getUser(p.authorId);
        const haystack = [
          p.title,
          p.locationName,
          p.notes,
          ...(p.tags ?? []),
          author?.username ?? "",
          author?.name ?? "",
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      });
    }

    if (sort === "liked")
      arr.sort((a, b) => b.likedBy.length - a.likedBy.length);
    if (sort === "recommended")
      arr.sort((a, b) => b.endorsedBy.length - a.endorsedBy.length);
    return arr;
  }, [visiblePosts, sort, selectedTags, query, getUser]);

  return (
    <div>
      <header className="sticky top-0 z-20 border-b border-cream-300/60 bg-cream-50/95 px-5 pt-5 pb-3 backdrop-blur">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-600">
              Trail
            </p>
            <h1 className="display text-3xl font-semibold leading-tight text-ink-900">
              Hi, {currentUser.name.split(" ")[0]}
            </h1>
            <p className="mt-0.5 text-xs text-ink-500">
              {visiblePosts.length} spots from your network
            </p>
          </div>
          <Link
            to="/new"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-moss-700 text-cream-50 shadow-soft transition hover:bg-moss-800"
            aria-label="New post"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 5v14M5 12h14"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </Link>
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-full border border-cream-300 bg-white px-3.5 py-2 shadow-soft focus-within:border-moss-400">
          <SearchIcon />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search posts, places, friends..."
            className="flex-1 bg-transparent text-sm text-ink-900 placeholder-ink-400 focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="text-xs font-medium text-ink-500 hover:text-ink-900"
            >
              Clear
            </button>
          )}
        </div>

        <div className="mt-3 flex gap-2">
          {(
            [
              { k: "recent", label: "Recent" },
              { k: "liked", label: "Most liked" },
              { k: "recommended", label: "Most recommended" },
            ] as { k: SortKey; label: string }[]
          ).map(({ k, label }) => (
            <button
              key={k}
              onClick={() => setSort(k)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold tracking-tight transition ${
                sort === k
                  ? "bg-ink-900 text-cream-50"
                  : "bg-cream-100 text-ink-700 hover:bg-cream-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <TagFilterBar
        tags={tagsInUse}
        selected={selectedTags}
        onToggle={toggleSelectedTag}
        onClear={clearSelectedTags}
      />

      <div className="pt-4">
        {posts.length === 0 ? (
          <div className="mx-3 rounded-2xl border border-dashed border-cream-300 bg-white/60 p-8 text-center text-sm text-ink-500">
            {query
              ? `No matches for "${query}".`
              : selectedTags.length > 0
              ? "No posts match these tags."
              : "No posts yet from your network."}
          </div>
        ) : (
          posts.map((p) => <PostCard key={p.id} post={p} />)
        )}
      </div>
    </div>
  );
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <circle cx="11" cy="11" r="6" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M20 20l-3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
