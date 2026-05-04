import { useMemo } from "react";
import { Link } from "react-router-dom";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import { useStore } from "../data/store";
import { fmtCoords, timeAgo } from "../components/util";

const markerIcon = L.divIcon({
  className: "",
  html: `<div style="
    width:28px;height:28px;border-radius:50% 50% 50% 0;
    background:#2563eb;transform:rotate(-45deg);
    border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);
    display:flex;align-items:center;justify-content:center;">
      <div style="width:10px;height:10px;border-radius:50%;background:white;"></div>
    </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  popupAnchor: [0, -28],
});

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

export default function MapView() {
  const { visiblePosts, getUser } = useStore();

  const coords = useMemo(
    () => visiblePosts.map((p) => [p.lat, p.lng] as [number, number]),
    [visiblePosts]
  );

  return (
    <div>
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Map</h1>
          <p className="text-xs text-gray-500">
            {visiblePosts.length} spots from your network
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
      <div style={{ height: "calc(100vh - 64px - 64px)" }}>
        <MapContainer
          bounds={bounds(coords)}
          style={{ height: "100%", width: "100%" }}
          scrollWheelZoom
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {visiblePosts.map((p) => {
            const author = getUser(p.authorId);
            return (
              <Marker key={p.id} position={[p.lat, p.lng]} icon={markerIcon}>
                <Popup>
                  <div className="w-44">
                    <div className="text-xs text-gray-500">
                      @{author?.username} · {timeAgo(p.createdAt)}
                    </div>
                    <div className="font-semibold text-gray-900">{p.title}</div>
                    <div className="text-xs text-gray-600">{p.locationName}</div>
                    <div className="font-mono text-[10px] text-gray-400">
                      {fmtCoords(p.lat, p.lng)}
                    </div>
                    {p.photos[0] && (
                      <img
                        src={p.photos[0]}
                        alt=""
                        className="mt-1 h-20 w-full rounded object-cover"
                      />
                    )}
                    <Link
                      to={`/post/${p.id}`}
                      className="mt-1 inline-block text-xs font-semibold text-brand-600"
                    >
                      View post →
                    </Link>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}
