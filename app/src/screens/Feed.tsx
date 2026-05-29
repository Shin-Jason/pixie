import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import type { Post, User } from "../data/types";
import { useStore } from "../data/store";
import { logEvent } from "../data/metrics";
import { geocode } from "../data/geocode";
import TagFilterBar from "../components/TagFilterBar";
import TagPill from "../components/TagPill";
import SaveButton from "../components/SaveButton";
import Avatar from "../components/Avatar";
import { fmtCoords, timeAgo } from "../components/util";

type ViewMode = "map" | "grid";
type Scope = "network" | "everyone";

// Pin category, in priority order: trending beats recommended beats plain.
type PinKind = "trending" | "recommended" | "post";

type Cluster = {
  key: string;
  lat: number;
  lng: number;
  locationName: string;
  posts: Post[];
  kind: PinKind;
};

const STAR_PATH =
  "M12 2l2.6 6.5 6.9.5-5.3 4.5 1.7 6.7L12 16.6 6.1 20.2l1.7-6.7L2.5 9l6.9-.5z";
const FLAME_PATH =
  "M12 2c1 3-1.5 4.5-1.5 7A2.5 2.5 0 0012 11a2.5 2.5 0 002-4c2 1.5 3 4 3 6a5 5 0 11-10 0c0-3 2.5-4.5 5-11z";

// Distinct, high-contrast colors per category (no more shades-of-green tiers).
const PIN_COLOR: Record<PinKind, string> = {
  post: "#5b7e64", // muted moss
  recommended: "#e0a72e", // amber
  trending: "#c95630", // clay / hot
};

const TRENDING_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
const TRENDING_MIN_ENGAGEMENT = 3;

function placeKey(lat: number, lng: number) {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

function buildIcon({
  kind,
  count,
  focused,
}: {
  kind: PinKind;
  count: number;
  focused: boolean;
}) {
  const color = PIN_COLOR[kind];
  const size = 34;
  const ring = focused
    ? "box-shadow:0 0 0 4px rgba(245,195,70,0.55), 0 6px 16px rgba(26,36,33,0.45);"
    : "box-shadow:0 4px 10px rgba(26,36,33,0.35);";

  const glyph =
    kind === "recommended"
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="#fdfbf6"><path d="${STAR_PATH}"/></svg>`
      : kind === "trending"
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="#fdfbf6"><path d="${FLAME_PATH}"/></svg>`
      : `<div style="width:9px;height:9px;border-radius:50%;background:#fdfbf6;"></div>`;

  // Small count badge for multi-post places (replaces the old size tiers).
  const badge =
    count > 1
      ? `<div style="position:absolute;top:-6px;right:-6px;min-width:16px;height:16px;
          padding:0 3px;border-radius:8px;background:#0c1f15;color:#fdfbf6;
          font-size:10px;font-weight:700;line-height:16px;text-align:center;
          border:1.5px solid #fdfbf6;">${count}</div>`
      : "";

  return L.divIcon({
    className: "",
    html: `<div style="position:relative;width:${size}px;height:${size}px;">
      <div style="
        width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;
        background:${color};transform:rotate(-45deg);
        border:2px solid #fdfbf6;${ring}
        display:flex;align-items:center;justify-content:center;">
        <div style="transform:rotate(45deg);display:flex;align-items:center;justify-content:center;">
          ${glyph}
        </div>
      </div>
      ${badge}
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  });
}

const BAY_AREA_BOUNDS: L.LatLngBoundsExpression = [
  [37.4, -122.5],
  [37.95, -122.0],
];

function bounds(coords: [number, number][]): L.LatLngBoundsExpression {
  if (coords.length === 0) return BAY_AREA_BOUNDS;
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

// One-shot recenter to the user's geolocation (or an area-search result)
// once it's available — but never override an active pin focus.
function FlyToOnce({
  target,
  zoom,
  enabled,
}: {
  target: [number, number] | null;
  zoom: number;
  enabled: boolean;
}) {
  const map = useMap();
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (!enabled || !target) return;
    const key = `${target[0]},${target[1]}`;
    if (done.current === key) return;
    done.current = key;
    map.flyTo(target, zoom, { duration: 0.8 });
  }, [target, zoom, enabled, map]);
  return null;
}

export default function Feed() {
  const {
    visiblePosts,
    discoverablePosts,
    comments,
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
  const [scope, setScope] = useState<Scope>("network");
  const [query, setQuery] = useState("");
  const [geo, setGeo] = useState<[number, number] | null>(null);
  const [areaTarget, setAreaTarget] = useState<[number, number] | null>(null);

  const basePosts = scope === "everyone" ? discoverablePosts : visiblePosts;

  // Ask for the user's location once on mount to center the map nearby.
  // Silently fall back to the Bay Area if denied/unavailable.
  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setGeo([pos.coords.latitude, pos.coords.longitude]),
      () => {},
      { timeout: 8000, maximumAge: 5 * 60 * 1000 }
    );
  }, []);

  // One `search` event 600ms after typing stops. Length only, not content.
  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const t = setTimeout(() => logEvent("search", { length: q.length }), 600);
    return () => clearTimeout(t);
  }, [query]);

  // Map view: treat the search box as an AREA search. 700ms after typing
  // stops, geocode the query and fly there so you can see the pins in that
  // area (we do NOT text-filter pins on the map — see filteredPosts below).
  const areaReq = useRef(0);
  useEffect(() => {
    if (view !== "map") return;
    const q = query.trim();
    if (q.length < 3) {
      setAreaTarget(null);
      return;
    }
    const myReq = ++areaReq.current;
    const t = setTimeout(async () => {
      try {
        const results = await geocode(q);
        if (myReq !== areaReq.current) return;
        if (results[0]) setAreaTarget([results[0].lat, results[0].lng]);
      } catch {
        // ignore — leave the map where it is
      }
    }, 700);
    return () => clearTimeout(t);
  }, [query, view]);

  const tagsInUse = useMemo(() => {
    const used = new Set<string>();
    basePosts.forEach((p) => p.tags?.forEach((t) => used.add(t)));
    return allTags.filter((t) => used.has(t));
  }, [allTags, basePosts]);

  const availableYears = useMemo(() => {
    const ys = new Set<number>();
    basePosts.forEach((p) => ys.add(new Date(p.createdAt).getFullYear()));
    return Array.from(ys).sort((a, b) => a - b);
  }, [basePosts]);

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

  // Engagement-based "trending" needs comment counts per post.
  const commentCountByPost = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of comments) m.set(c.postId, (m.get(c.postId) ?? 0) + 1);
    return m;
  }, [comments]);

  // A post created recently with enough total engagement is "trending".
  // No per-like timestamps exist, so recency is keyed off the post date.
  const nowMs = useRef(Date.now()).current;
  const isTrending = (p: Post) => {
    if (nowMs - p.createdAt > TRENDING_WINDOW_MS) return false;
    const engagement =
      p.likedBy.length +
      p.endorsedBy.length +
      (commentCountByPost.get(p.id) ?? 0);
    return engagement >= TRENDING_MIN_ENGAGEMENT;
  };

  const filteredPosts = useMemo(() => {
    return basePosts.filter((p) => {
      if (
        selectedTags.length > 0 &&
        !selectedTags.every((t) => (p.tags ?? []).includes(t))
      )
        return false;
      // Text search only narrows the GRID. On the map the same box is an
      // area search (geocode + fly), so pins aren't text-filtered there.
      if (view === "grid" && q) {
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
  }, [basePosts, selectedTags, q, getUser, view, yearFrom, yearTo]);

  const gridPosts = useMemo(
    () => [...filteredPosts].sort((a, b) => b.createdAt - a.createdAt),
    [filteredPosts]
  );

  const isNarrowed =
    (view === "grid" && !!q) ||
    selectedTags.length > 0 ||
    (view === "map" && yearFiltered);

  const clusters = useMemo<Cluster[]>(() => {
    const map = new Map<string, Cluster>();
    for (const p of filteredPosts) {
      const k = placeKey(p.lat, p.lng);
      const existing = map.get(k);
      if (existing) {
        existing.posts.push(p);
      } else {
        map.set(k, {
          key: k,
          lat: p.lat,
          lng: p.lng,
          locationName: p.locationName,
          posts: [p],
          kind: "post",
        });
      }
    }
    for (const c of map.values()) {
      c.posts.sort((a, b) => b.createdAt - a.createdAt);
      const anyTrending = c.posts.some(isTrending);
      const anyRecommended = c.posts.some((p) => p.endorsedBy.length > 0);
      c.kind = anyTrending
        ? "trending"
        : anyRecommended
        ? "recommended"
        : "post";
    }
    return Array.from(map.values());
    // isTrending depends on commentCountByPost/nowMs which are stable per render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredPosts, commentCountByPost]);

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

  const countLabel = isNarrowed
    ? `${filteredPosts.length} of ${basePosts.length} spots`
    : `${basePosts.length} ${basePosts.length === 1 ? "spot" : "spots"}`;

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
            placeholder={
              view === "map"
                ? "Search an area, e.g. Palo Alto"
                : "Search spots, places, friends..."
            }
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

        <div className="mt-3 flex items-center gap-2">
          <div className="flex flex-1 items-center gap-1 rounded-full bg-cream-100 p-1">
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
          <div className="flex flex-1 items-center gap-1 rounded-full bg-cream-100 p-1">
            {(
              [
                { s: "network" as const, label: "My network" },
                { s: "everyone" as const, label: "Everyone" },
              ]
            ).map(({ s, label }) => (
              <button
                key={s}
                onClick={() => setScope(s)}
                className={`flex-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  scope === s
                    ? "bg-white text-ink-900 shadow-soft"
                    : "text-ink-600 hover:text-ink-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <TagFilterBar
        tags={tagsInUse}
        selected={selectedTags}
        onToggle={toggleSelectedTag}
        onClear={clearSelectedTags}
      />

      <div className="flex items-center justify-between border-b border-cream-300/60 bg-cream-50 px-5 py-1.5 text-[11px] text-ink-500">
        <span>{countLabel}</span>
        <span className="text-ink-400">
          {scope === "everyone" ? "Everyone's public spots" : "From your network"}
        </span>
      </div>

      {view === "map" ? (
        <MapPane
          clusters={clusters}
          coords={coords}
          geo={geo}
          areaTarget={areaTarget}
          hasFocus={!!focusedId}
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
        <GridPane
          posts={gridPosts}
          getUser={getUser}
          hasFilters={!!q || selectedTags.length > 0}
        />
      )}
    </div>
  );
}

function GridPane({
  posts,
  getUser,
  hasFilters,
}: {
  posts: Post[];
  getUser: (id: string) => User | undefined;
  hasFilters: boolean;
}) {
  if (posts.length === 0) {
    return (
      <div className="mx-3 mt-4 rounded-2xl border border-dashed border-cream-300 bg-white/60 p-8 text-center text-sm text-ink-500">
        {hasFilters ? "No matches." : "No spots yet."}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-3 gap-0.5 px-0.5 pb-24 pt-2">
      {posts.map((p) => {
        const author = getUser(p.authorId);
        return (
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
            {/* Author preview: who posted this. */}
            <div className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-t from-ink-900/75 to-transparent px-1.5 pb-1.5 pt-5">
              {author && <Avatar user={author} size={18} />}
              <span className="truncate text-[10px] font-semibold text-cream-50">
                {author?.name ?? author?.username ?? ""}
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

function MapPane({
  clusters,
  coords,
  geo,
  areaTarget,
  hasFocus,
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
  geo: [number, number] | null;
  areaTarget: [number, number] | null;
  hasFocus: boolean;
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
  // Initial center: prefer geolocation, else fit to pins, else Bay Area.
  const initialCenter: [number, number] = geo ?? [37.7749, -122.4194];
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
      <div style={{ height: "calc(100vh - 320px)" }}>
        <MapContainer
          center={geo ? initialCenter : undefined}
          zoom={geo ? 12 : undefined}
          bounds={geo ? undefined : bounds(coords)}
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
          {/* Recenter to geolocation once it arrives (unless a pin is focused). */}
          <FlyToOnce target={geo} zoom={12} enabled={!hasFocus && !areaTarget} />
          {/* Fly to a typed area search result. */}
          <FlyToOnce target={areaTarget} zoom={13} enabled={!hasFocus} />
          {clusters.map((c) => {
            const isFocused = focusedCluster?.key === c.key;
            return (
              <Marker
                key={c.key}
                position={[c.lat, c.lng]}
                icon={buildIcon({
                  kind: c.kind,
                  count: c.posts.length,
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
      <LegendItem kind="post" label="Spot" />
      <LegendItem kind="recommended" label="Recommended" />
      <LegendItem kind="trending" label="Trending" />
    </div>
  );
}

function LegendItem({ kind, label }: { kind: PinKind; label: string }) {
  const color = PIN_COLOR[kind];
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <span
        className="inline-flex items-center justify-center rounded-full border border-cream-50 shadow-soft"
        style={{ background: color, width: 16, height: 16 }}
      >
        {kind === "recommended" && (
          <svg width="9" height="9" viewBox="0 0 24 24" fill="#fdfbf6">
            <path d={STAR_PATH} />
          </svg>
        )}
        {kind === "trending" && (
          <svg width="9" height="9" viewBox="0 0 24 24" fill="#fdfbf6">
            <path d={FLAME_PATH} />
          </svg>
        )}
      </span>
      <span>{label}</span>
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
          <KindBadge kind={cluster.kind} />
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
            View spot →
          </Link>
          <SaveButton postId={p.id} size={16} />
        </div>
      </div>
    );
  }

  return (
    <div className="w-60">
      <div className="text-[10px] uppercase tracking-wider text-ink-500">
        {cluster.posts.length} spots at this place
      </div>
      <Link
        to={placeUrl}
        className="display mt-0.5 flex items-center gap-1.5 text-base font-semibold leading-tight text-ink-900 hover:text-moss-700 hover:underline"
      >
        {cluster.locationName}
        <KindBadge kind={cluster.kind} />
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
        View all spots at this place →
      </Link>
    </div>
  );
}

function KindBadge({ kind }: { kind: PinKind }) {
  if (kind === "post") return null;
  const color = PIN_COLOR[kind];
  return (
    <span
      className="inline-flex h-4 w-4 items-center justify-center rounded-full text-ink-900 shadow-soft"
      style={{ background: color }}
      title={kind === "trending" ? "Trending" : "Recommended"}
    >
      <svg width="9" height="9" viewBox="0 0 24 24" fill="#fdfbf6">
        <path d={kind === "trending" ? FLAME_PATH : STAR_PATH} />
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
