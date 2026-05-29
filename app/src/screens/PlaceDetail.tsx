import { useEffect, useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import L from "leaflet";
import { MapContainer, Marker, TileLayer } from "react-leaflet";
import Avatar from "../components/Avatar";
import PostCard from "../components/PostCard";
import { fmtCoords } from "../components/util";
import { useStore } from "../data/store";
import { logEvent } from "../data/analytics";

const STAR_PATH =
  "M12 2l2.6 6.5 6.9.5-5.3 4.5 1.7 6.7L12 16.6 6.1 20.2l1.7-6.7L2.5 9l6.9-.5z";

const placeMarker = L.divIcon({
  className: "",
  html: `<div style="
    width:32px;height:32px;border-radius:50% 50% 50% 0;
    background:#284c36;transform:rotate(-45deg);
    border:2px solid #fdfbf6;box-shadow:0 6px 14px rgba(26,36,33,0.4);
    display:flex;align-items:center;justify-content:center;">
      <div style="width:11px;height:11px;border-radius:50%;background:#fdfbf6;"></div>
    </div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
});

export default function PlaceDetail() {
  const { latlng } = useParams();
  const nav = useNavigate();
  const { visiblePosts, getUser } = useStore();

  useEffect(() => {
    if (latlng) logEvent("screen_view", { screen: "place_detail", latlng });
  }, [latlng]);

  const [latStr, lngStr] = (latlng ?? "").split(",");
  const lat = Number(latStr);
  const lng = Number(lngStr);

  const posts = useMemo(() => {
    if (Number.isNaN(lat) || Number.isNaN(lng)) return [];
    return visiblePosts
      .filter(
        (p) =>
          Math.abs(p.lat - lat) < 0.0001 && Math.abs(p.lng - lng) < 0.0001
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [visiblePosts, lat, lng]);

  if (posts.length === 0) {
    return (
      <div>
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
          <h1 className="display text-lg font-semibold text-ink-900">Place</h1>
        </header>
        <div className="p-8 text-center text-sm text-ink-500">
          No posts at this place in your network.{" "}
          <Link to="/" className="text-clay-600 hover:underline">
            Back to feed
          </Link>
        </div>
      </div>
    );
  }

  const placeName = posts[0].locationName;
  const totalEndorsements = posts.reduce(
    (s, p) => s + p.endorsedBy.length,
    0
  );
  const totalLikes = posts.reduce((s, p) => s + p.likedBy.length, 0);
  const contributorIds = Array.from(new Set(posts.map((p) => p.authorId)));
  const contributors = contributorIds
    .map(getUser)
    .filter((u): u is NonNullable<typeof u> => Boolean(u));
  const isHR =
    totalEndorsements >= 3 ||
    (posts.length >= 2 && totalEndorsements >= 2);

  return (
    <div>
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
        <h1 className="display text-lg font-semibold text-ink-900">Place</h1>
      </header>

      <section className="bg-gradient-to-b from-moss-100/60 to-cream-50 px-5 pt-6 pb-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-600">
          Place
        </p>
        <div className="mt-1 flex items-start gap-2">
          <h2 className="display flex-1 text-3xl font-semibold leading-tight text-ink-900">
            {placeName}
          </h2>
          {isHR && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ink-900 shadow-soft">
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d={STAR_PATH} />
              </svg>
              Recommended
            </span>
          )}
        </div>
        <p className="mt-1 font-mono text-[11px] text-ink-500">
          {fmtCoords(lat, lng)}
        </p>

        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-600">
          <span>
            <strong className="display text-base font-semibold text-ink-900">
              {posts.length}
            </strong>{" "}
            posts
          </span>
          <span>
            <strong className="display text-base font-semibold text-ink-900">
              {totalEndorsements}
            </strong>{" "}
            recommendations
          </span>
          <span>
            <strong className="display text-base font-semibold text-ink-900">
              {totalLikes}
            </strong>{" "}
            likes
          </span>
          <span>
            <strong className="display text-base font-semibold text-ink-900">
              {contributors.length}
            </strong>{" "}
            contributors
          </span>
        </div>

        {contributors.length > 0 && (
          <div className="mt-3 flex items-center gap-2">
            <div className="flex -space-x-2">
              {contributors.slice(0, 5).map((u) => (
                <Link
                  key={u.id}
                  to={`/user/${u.id}`}
                  className="rounded-full ring-2 ring-cream-50 transition hover:scale-105"
                  title={`@${u.username}`}
                >
                  <Avatar user={u} size={28} />
                </Link>
              ))}
            </div>
            {contributors.length > 5 && (
              <span className="text-xs text-ink-500">
                +{contributors.length - 5} more
              </span>
            )}
          </div>
        )}

        <div className="mt-4 overflow-hidden rounded-2xl border border-cream-300/70 shadow-soft">
          <div style={{ height: 160 }}>
            <MapContainer
              center={[lat, lng]}
              zoom={13}
              dragging={false}
              scrollWheelZoom={false}
              doubleClickZoom={false}
              zoomControl={false}
              style={{ height: "100%", width: "100%" }}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <Marker position={[lat, lng]} icon={placeMarker} />
            </MapContainer>
          </div>
        </div>
      </section>

      <div className="border-t border-cream-300/60 px-5 pt-4 pb-2 text-xs font-semibold uppercase tracking-[0.18em] text-moss-600">
        All posts here
      </div>
      <div className="pt-2">
        {posts.map((p) => (
          <PostCard key={p.id} post={p} />
        ))}
      </div>
    </div>
  );
}
