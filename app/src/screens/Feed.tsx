import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import type { Post, User } from "../data/types";
import { useStore } from "../data/store";
import { logEvent } from "../data/metrics";
import TagFilterBar from "../components/TagFilterBar";
import TagPill from "../components/TagPill";
import SaveButton from "../components/SaveButton";
import { fmtCoords, timeAgo } from "../components/util";

type ViewMode = "map" | "grid";

type Cluster = {
  key: string;
  lat: number;
  lng: number;
  locationName: string;
  posts: Post[];
  totalEndorsements: number;
  highlyRecommended: boolean;
};

const STAR_PATH =
  "M12 2l2.6 6.5 6.9.5-5.3 4.5 1.7 6.7L12 16.6 6.1 20.2l1.7-6.7L2.5 9l6.9-.5z";

function placeKey(lat: number, lng: number) {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

function pinTier(count: number): { color: string; size: number } {
  if (count >= 4) return { color: "#0c1f15", size: 38 };
  if (count >= 2) return { color: "#345f44", size: 33 };
  return { color: "#9fbba7", size: 28 };
}

function buildIcon({
  count,
  hr,
  focused,
}: {
  count: number;
  hr: boolean;
  focused: boolean;
}) {
  const { color, size } = pinTier(count);
  const dot = size * 0.36;
  const star = size * 0.55;
  const dotColor = count <= 1 ? "#0c1f15" : "#fdfbf6";
  const ring = focused
    ? "box-shadow:0 0 0 4px rgba(245,195,70,0.55), 0 6px 16px rgba(26,36,33,0.45);"
    : "box-shadow:0 4px 10px rgba(26,36,33,0.35);";

  const inner = hr
    ? `<svg width="${star}" height="${star}" viewBox="0 0 24 24" fill="#f5c346"><path d="${STAR_PATH}"/></svg>`
    : `<div style="width:${dot}px;height:${dot}px;border-radius:50%;background:${dotColor};"></div>`;

  return L.divIcon({
    className: "",
    html: `<div style="
      width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;
      background:${color};transform:rotate(-45deg);
      border:2px solid #fdfbf6;${ring}
      display:flex;align-items:center;justify-content:center;">
      <div style="transform:rotate(45deg);display:flex;align-items:center;justify-content:center;">
        ${inner}
      </div>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  });
}

function bounds(coords: [number, number][]): L.LatLngBoundsExpression {
  if (coords.length === 0) {
    return [
      [37.4, -122.5],
      [37.95, -122.0],
    ];
  }
  const lats = coords.map((c) => c[0]);
  const lngs = coords.map((c) => c[1]);
  return [
    [Math.min(...lats) - 0.05, Math.min(...lngs) - 0.05],
    [Math.max(...lats) + 0.05, Math.max(...lngs) + 0.05],
  ];
}

function FocusOn({ target }: { target: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, 14, { duration: 0.6 });
  }, [target, map]);
  return null;
}

export default function Feed() {
  const {
    visiblePosts,
    currentUser,
    getUser,
    allTags,
    selectedTags,
    toggleSelectedTag,
    clearSelectedTags,
  } = useStore();

  const [params, setParams] = useSearchParams();
  const focusedId = params.get("post");
  const [view, setView] = useState<ViewMode>("map");
  const [query, setQuery] = useState("");

  // One `search` event 600ms after typing stops. Length only, not content.
  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const t = setTimeout(() => {
      logEvent("search", { length: q.length });
    }, 600);
    return () => clearTimeout(t);
  }, [query]);

  const tagsInUse = useMemo(() => {
    const used = new Set<string>();
    visiblePosts.forEach((p) => p.tags?.forEach((t) => used.add(t)));
    return allTags.filter((t) => used.has(t));
  }, [allTags, visiblePosts]);

  const availableYears = useMemo(() => {
    const ys = new Set<number>();
    visiblePosts.forEach((p) => ys.add(new Date(p.createdAt).getFullYear()));
    return Array.from(ys).sort((a, b) => a - b);
  }, [visiblePosts]);

  const minYear = availableYears[0] ?? new Date().getFullYear();
  const maxYear =
    availableYears[availableYears.length - 1] ?? new Date().getFullYear();
  const [yearFrom, setYearFrom] = useState<number>(minYear);
  const [yearTo, setYearTo] = useState<number>(maxYear);
  useEffect(() => {
    setYearFrom(minYear);
    setYearTo(maxYear);
  }, [minYear, maxYear]);
  const yearFiltered = yearFrom !== minYear || yearTo !== maxYear;

  const q = query.trim().toLowerCase();

  const filteredPosts = useMemo(() => {
    return visiblePosts.filter((p) => {
      if (
        selectedTags.length > 0 &&
        !selectedTags.every((t) => (p.tags ?? []).includes(t))
      )
        return false;
      if (q) {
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
        if (!haystack.includes(q)) return false;
      }
      if (view === "map") {
        const y = new Date(p.createdAt).getFullYear();
        if (y < yearFrom || y > yearTo) return false;
      }
      return true;
    });
  }, [visiblePosts, selectedTags, q, getUser, view, yearFrom, yearTo]);

  const gridPosts = useMemo(
    () => [...filteredPosts].sort((a, b) => b.createdAt - a.createdAt),
    [filteredPosts]
  );

  // Is the visible set actually being narrowed by a search/tag/year filter?
  // Only then is the "X of Y" framing meaningful — otherwise it always reads
  // "N of N", which confused users.
  const isNarrowed =
    !!q ||
    selectedTags.length > 0 ||
    (view === "map" && yearFiltered);

  const clusters = useMemo<Cluster[]>(() => {
    const map = new Map<string, Cluster>();
    for (const p of filteredPosts) {
      const k = placeKey(p.lat, p.lng);
      const existing = map.get(k);
      if (existing) {
        existing.posts.push(p);
        existing.totalEndorsements += p.endorsedBy.length;
      } else {
        map.set(k, {
          key: k,
          lat: p.lat,
          lng: p.lng,
          locationName: p.locationName,
          posts: [p],
          totalEndorsements: p.endorsedBy.length,
          highlyRecommended: false,
        });
      }
    }
    for (const c of map.values()) {
      c.posts.sort((a, b) => b.createdAt - a.createdAt);
      c.highlyRecommended =
        c.totalEndorsements >= 3 ||
        (c.posts.length >= 2 && c.totalEndorsements >= 2);
    }
    return Array.from(map.values());
  }, [filteredPosts]);

  const focusedCluster = useMemo(() => {
    if (!focusedId) return null;
    return clusters.find((c) => c.posts.some((p) => p.id === focusedId)) ?? null;
  }, [clusters, focusedId]);

  const markerRefs = useRef<Record<string, L.Marker | null>>({});
  useEffect(() => {
    if (view !== "map") return;
    if (focusedCluster) {
      const m = markerRefs.current[focusedCluster.key];
      if (m) setTimeout(() => m.openPopup(), 650);
    }
  }, [focusedCluster, view]);

  const coords = useMemo(
    () => clusters.map((c) => [c.lat, c.lng] as [number, number]),
    [clusters]
  );

  // ?post=X always lands on the map.
  useEffect(() => {
    if (focusedId) setView("map");
  }, [focusedId]);

  const clearFocus = () => {
    params.delete("post");
    setParams(params, { replace: true });
  };

  return (
    <div>
      <header className="sticky top-0 z-20 border-b border-cream-300/60 bg-cream-50/95 px-5 pt-5 pb-3 backdrop-blur">
        <div className="flex items-end justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-600">
              Pixie
            </p>
            <h1 className="display truncate text-3xl font-semibold leading-tight text-ink-900">
              Hi, {currentUser.name.split(" ")[0]}
            </h1>
            <p className="mt-0.5 text-xs text-ink-500">
              {isNarrowed
                ? `${filteredPosts.length} of ${visiblePosts.length} spots match`
                : `${visiblePosts.length} ${
                    visiblePosts.length === 1 ? "spot" : "spots"
                  } from your network`}
            </p>
          </div>
          <Link
            to="/new"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-moss-700 text-cream-50 shadow-soft transition hover:bg-moss-800"
            aria-label="New spot"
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
            placeholder="Search spots, places, friends..."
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

        <div className="mt-3 flex items-center gap-1 rounded-full bg-cream-100 p-1">
          {(["map", "grid"] as ViewMode[]).map((v) => (
            <button
              key={v}
              onClick={() => {
                if (view === "map" && v !== "map" && focusedId) clearFocus();
                setView(v);
              }}
              className={`flex-1 rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${
                view === v
                  ? "bg-white text-ink-900 shadow-soft"
                  : "text-ink-600 hover:text-ink-900"
              }`}
            >
              {v === "map" ? "Map" : "Grid"}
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

      {view === "map" ? (
        <MapPane
          clusters={clusters}
          coords={coords}
          focusedCluster={focusedCluster}
          markerRefs={markerRefs}
          getUser={getUser}
          availableYears={availableYears}
          minYear={minYear}
          maxYear={maxYear}
          yearFrom={yearFrom}
          yearTo={yearTo}
          setYearFrom={setYearFrom}
          setYearTo={setYearTo}
          yearFiltered={yearFiltered}
        />
      ) : (
        <GridPane posts={gridPosts} hasFilters={!!q || selectedTags.length > 0} />
      )}
    </div>
  );
}

function GridPane({
  posts,
  hasFilters,
}: {
  posts: Post[];
  hasFilters: boolean;
}) {
  if (posts.length === 0) {
    return (
      <div className="mx-3 mt-4 rounded-2xl border border-dashed border-cream-300 bg-white/60 p-8 text-center text-sm text-ink-500">
        {hasFilters ? "No matches." : "No posts yet from your network."}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-3 gap-0.5 px-0.5 pb-24 pt-2">
      {posts.map((p) => (
        <Link
          key={p.id}
          to={`/post/${p.id}`}
          className="relative block aspect-square overflow-hidden bg-cream-200"
          aria-label={p.title}
        >
          {p.photos[0] ? (
            <img
              src={p.photos[0]}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center px-2 text-center text-xs text-ink-400">
              {p.title}
            </div>
          )}
          {p.photos.length > 1 && (
            <span className="absolute right-1.5 top-1.5 rounded-full bg-ink-900/70 px-1.5 py-0.5 text-[10px] font-semibold text-cream-50">
              {p.photos.length}
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}

function MapPane({
  clusters,
  coords,
  focusedCluster,
  markerRefs,
  getUser,
  availableYears,
  minYear,
  maxYear,
  yearFrom,
  yearTo,
  setYearFrom,
  setYearTo,
  yearFiltered,
}: {
  clusters: Cluster[];
  coords: [number, number][];
  focusedCluster: Cluster | null;
  markerRefs: React.MutableRefObject<Record<string, L.Marker | null>>;
  getUser: (id: string) => User | undefined;
  availableYears: number[];
  minYear: number;
  maxYear: number;
  yearFrom: number;
  yearTo: number;
  setYearFrom: (n: number) => void;
  setYearTo: (n: number) => void;
  yearFiltered: boolean;
}) {
  return (
    <>
      <Legend />
      {availableYears.length > 1 && (
        <div className="flex items-center gap-2 border-b border-cream-300/60 bg-cream-50 px-5 py-2 text-xs">
          <span className="font-semibold uppercase tracking-wider text-ink-500">
            Year
          </span>
          <select
            value={yearFrom}
            onChange={(e) => {
              const v = Number(e.target.value);
              setYearFrom(v);
              if (v > yearTo) setYearTo(v);
            }}
            className="rounded-full border border-cream-300 bg-white px-2.5 py-1 font-medium text-ink-800"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <span className="text-ink-400">→</span>
          <select
            value={yearTo}
            onChange={(e) => {
              const v = Number(e.target.value);
              setYearTo(v);
              if (v < yearFrom) setYearFrom(v);
            }}
            className="rounded-full border border-cream-300 bg-white px-2.5 py-1 font-medium text-ink-800"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          {yearFiltered && (
            <button
              onClick={() => {
                setYearFrom(minYear);
                setYearTo(maxYear);
              }}
              className="ml-auto font-semibold text-clay-600 hover:text-clay-700"
            >
              Reset
            </button>
          )}
        </div>
      )}
      <div style={{ height: "calc(100vh - 280px)" }}>
        <MapContainer
          bounds={bounds(coords)}
          style={{ height: "100%", width: "100%" }}
          scrollWheelZoom
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FocusOn
            target={
              focusedCluster ? [focusedCluster.lat, focusedCluster.lng] : null
            }
          />
          {clusters.map((c) => {
            const isFocused = focusedCluster?.key === c.key;
            return (
              <Marker
                key={c.key}
                position={[c.lat, c.lng]}
                icon={buildIcon({
                  count: c.posts.length,
                  hr: c.highlyRecommended,
                  focused: isFocused,
                })}
                ref={(ref) => {
                  markerRefs.current[c.key] = ref;
                }}
              >
                <Popup>
                  <ClusterPopup cluster={c} getUser={getUser} />
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </>
  );
}

function Legend() {
  return (
    <div className="flex items-center gap-4 overflow-x-auto border-b border-cream-300/60 bg-cream-50 px-5 py-2 text-[11px] text-ink-600">
      <span className="shrink-0 font-semibold uppercase tracking-wider text-ink-500">
        Pins
      </span>
      <LegendDot color="#9fbba7" size={10} label="1 post" />
      <LegendDot color="#345f44" size={12} label="2–3" />
      <LegendDot color="#0c1f15" size={14} label="4+" />
      <LegendStar />
    </div>
  );
}

function LegendDot({
  color,
  size,
  label,
}: {
  color: string;
  size: number;
  label: string;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <span
        className="inline-block rounded-full border border-cream-50 shadow-soft"
        style={{ background: color, width: size, height: size }}
      />
      <span>{label}</span>
    </span>
  );
}

function LegendStar() {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <span
        className="inline-flex items-center justify-center rounded-full border border-cream-50 shadow-soft"
        style={{ background: "#345f44", width: 14, height: 14 }}
      >
        <svg width="8" height="8" viewBox="0 0 24 24" fill="#f5c346">
          <path d={STAR_PATH} />
        </svg>
      </span>
      <span>recommended</span>
    </span>
  );
}

function ClusterPopup({
  cluster,
  getUser,
}: {
  cluster: Cluster;
  getUser: (id: string) => User | undefined;
}) {
  const single = cluster.posts.length === 1;
  const placeUrl = `/place/${cluster.key}`;

  if (single) {
    const p = cluster.posts[0];
    const author = getUser(p.authorId);
    return (
      <div className="w-52">
        <div className="text-[10px] uppercase tracking-wider text-ink-500">
          @{author?.username} · {timeAgo(p.createdAt)}
        </div>
        <div className="display mt-0.5 text-base font-semibold leading-tight text-ink-900">
          {p.title}
        </div>
        <Link
          to={placeUrl}
          className="flex items-center gap-1 text-xs text-moss-600 hover:text-clay-600 hover:underline"
        >
          {p.locationName}
          {cluster.highlyRecommended && <StarBadge />}
        </Link>
        <div className="font-mono text-[10px] text-ink-400">
          {fmtCoords(p.lat, p.lng)}
        </div>
        {p.photos[0] && (
          <img
            src={p.photos[0]}
            alt=""
            className="mt-2 h-20 w-full rounded-lg object-cover"
          />
        )}
        {p.tags && p.tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {p.tags.slice(0, 3).map((t) => (
              <TagPill key={t} tag={t} size="xs" />
            ))}
          </div>
        )}
        <div className="mt-2 flex items-center justify-between">
          <Link
            to={`/post/${p.id}`}
            className="text-xs font-semibold text-clay-600 hover:text-clay-700"
          >
            View post →
          </Link>
          <SaveButton postId={p.id} size={16} />
        </div>
      </div>
    );
  }

  return (
    <div className="w-60">
      <div className="text-[10px] uppercase tracking-wider text-ink-500">
        {cluster.posts.length} posts at this place
      </div>
      <Link
        to={placeUrl}
        className="display mt-0.5 flex items-center gap-1.5 text-base font-semibold leading-tight text-ink-900 hover:text-moss-700 hover:underline"
      >
        {cluster.locationName}
        {cluster.highlyRecommended && <StarBadge />}
      </Link>
      <div className="font-mono text-[10px] text-ink-400">
        {fmtCoords(cluster.lat, cluster.lng)}
      </div>
      <ul className="mt-2 max-h-52 space-y-2 overflow-y-auto pr-1">
        {cluster.posts.map((p) => {
          const author = getUser(p.authorId);
          return (
            <li key={p.id}>
              <Link
                to={`/post/${p.id}`}
                className="flex items-center gap-2 rounded-lg p-1 hover:bg-cream-100"
              >
                {p.photos[0] && (
                  <img
                    src={p.photos[0]}
                    alt=""
                    className="h-12 w-12 shrink-0 rounded-md object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-ink-900">
                    {p.title}
                  </div>
                  <div className="truncate text-[10px] text-ink-500">
                    @{author?.username} · {timeAgo(p.createdAt)}
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        to={placeUrl}
        className="mt-2 inline-block text-xs font-semibold text-clay-600 hover:text-clay-700"
      >
        View all posts at this place →
      </Link>
    </div>
  );
}

function StarBadge() {
  return (
    <span
      className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-ink-900 shadow-soft"
      title="Recommended"
    >
      <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor">
        <path d={STAR_PATH} />
      </svg>
    </span>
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
