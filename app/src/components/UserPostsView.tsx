import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import type { Post } from "../data/types";
import PostCard from "./PostCard";
import { fmtCoords, timeAgo } from "./util";

const markerIcon = L.divIcon({
  className: "",
  html: `<div style="
    width:26px;height:26px;border-radius:50% 50% 50% 0;
    background:#284c36;transform:rotate(-45deg);
    border:2px solid #fdfbf6;box-shadow:0 4px 10px rgba(26,36,33,0.35);
    display:flex;align-items:center;justify-content:center;">
      <div style="width:8px;height:8px;border-radius:50%;background:#fdfbf6;"></div>
    </div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 26],
  popupAnchor: [0, -26],
});

function bounds(coords: [number, number][]): L.LatLngBoundsExpression {
  if (coords.length === 0) {
    return [
      [37.4, -122.5],
      [37.95, -122.0],
    ];
  }
  if (coords.length === 1) {
    const [lat, lng] = coords[0];
    return [
      [lat - 0.05, lng - 0.05],
      [lat + 0.05, lng + 0.05],
    ];
  }
  const lats = coords.map((c) => c[0]);
  const lngs = coords.map((c) => c[1]);
  return [
    [Math.min(...lats) - 0.05, Math.min(...lngs) - 0.05],
    [Math.max(...lats) + 0.05, Math.max(...lngs) + 0.05],
  ];
}

export default function UserPostsView({ posts }: { posts: Post[] }) {
  const [view, setView] = useState<"list" | "map">("list");

  const sorted = useMemo(
    () => [...posts].sort((a, b) => b.createdAt - a.createdAt),
    [posts]
  );

  const coords = useMemo(
    () => sorted.map((p) => [p.lat, p.lng] as [number, number]),
    [sorted]
  );

  return (
    <div>
      <div className="flex gap-2 border-b border-cream-300/60 bg-cream-50 px-5 py-2.5">
        {(["list", "map"] as const).map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold tracking-tight transition ${
              view === v
                ? "bg-ink-900 text-cream-50"
                : "bg-cream-100 text-ink-700 hover:bg-cream-200"
            }`}
          >
            {v === "list" ? "Chronological" : "Map view"}
          </button>
        ))}
        <span className="ml-auto self-center text-xs text-ink-500">
          {posts.length} {posts.length === 1 ? "spot" : "spots"}
        </span>
      </div>

      {posts.length === 0 ? (
        <div className="mx-3 my-4 rounded-2xl border border-dashed border-cream-300 bg-white/60 p-8 text-center text-sm text-ink-500">
          No spots yet.
        </div>
      ) : view === "list" ? (
        <div className="pt-4">
          {sorted.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </div>
      ) : (
        <div className="mx-3 my-4 overflow-hidden rounded-2xl border border-cream-300/70 shadow-soft" style={{ height: "60vh" }}>
          <MapContainer
            bounds={bounds(coords)}
            style={{ height: "100%", width: "100%" }}
            scrollWheelZoom
          >
            <TileLayer
              attribution='&copy; OpenStreetMap'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {sorted.map((p) => (
              <Marker key={p.id} position={[p.lat, p.lng]} icon={markerIcon}>
                <Popup>
                  <div className="w-44">
                    <div className="text-[10px] uppercase tracking-wider text-ink-500">
                      {timeAgo(p.createdAt)}
                    </div>
                    <div className="display mt-0.5 text-base font-semibold leading-tight text-ink-900">
                      {p.title}
                    </div>
                    <div className="text-xs text-moss-600">
                      {p.locationName}
                    </div>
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
                    <Link
                      to={`/post/${p.id}`}
                      className="mt-2 inline-block text-xs font-semibold text-clay-600 hover:text-clay-700"
                    >
                      View post →
                    </Link>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      )}
    </div>
  );
}
