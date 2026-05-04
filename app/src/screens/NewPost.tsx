import { useState } from "react";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { useStore } from "../data/store";

const markerIcon = L.divIcon({
  className: "",
  html: `<div style="
    width:24px;height:24px;border-radius:50% 50% 50% 0;
    background:#dc2626;transform:rotate(-45deg);
    border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 24],
});

function ClickToPlace({
  onChange,
}: {
  onChange: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onChange(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function Recenter({ center }: { center: [number, number] | null }) {
  const map = useMap();
  if (center) map.setView(center, Math.max(map.getZoom(), 13));
  return null;
}

export default function NewPost() {
  const { addPost, users, currentUser } = useStore();
  const nav = useNavigate();

  const [title, setTitle] = useState("");
  const [locationName, setLocationName] = useState("");
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [coords, setCoords] = useState<[number, number] | null>(null);
  const [taggedUserIds, setTaggedUserIds] = useState<string[]>([]);
  const [showMap, setShowMap] = useState(false);
  const [showTagPicker, setShowTagPicker] = useState(false);

  const friends = users.filter((u) => currentUser.friends.includes(u.id));

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((f) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setPhotos((prev) => [...prev, reader.result as string]);
          if (!coords) {
            setCoords([
              37.42 + (Math.random() - 0.5) * 0.05,
              -122.17 + (Math.random() - 0.5) * 0.05,
            ]);
          }
        }
      };
      reader.readAsDataURL(f);
    });
  };

  const removePhoto = (idx: number) =>
    setPhotos((p) => p.filter((_, i) => i !== idx));

  const canPost = title.trim() && coords && photos.length > 0;

  const submit = () => {
    if (!canPost || !coords) return;
    const post = addPost({
      title: title.trim(),
      locationName: locationName.trim() || "Unknown location",
      lat: coords[0],
      lng: coords[1],
      notes: notes.trim(),
      photos,
      taggedUserIds,
    });
    nav(`/post/${post.id}`);
  };

  return (
    <div>
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
        <button
          onClick={() => nav(-1)}
          className="text-sm text-gray-600 hover:text-gray-900"
        >
          Cancel
        </button>
        <h1 className="text-base font-bold text-gray-900">New Post</h1>
        <button
          onClick={submit}
          disabled={!canPost}
          className="rounded-full bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white shadow disabled:cursor-not-allowed disabled:opacity-40"
        >
          Post
        </button>
      </header>

      <div className="space-y-4 p-4">
        <input
          type="text"
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full border-b border-gray-300 pb-1 text-xl font-bold text-gray-900 placeholder-gray-400 focus:border-brand-600 focus:outline-none"
        />

        <input
          type="text"
          placeholder="Location (description)"
          value={locationName}
          onChange={(e) => setLocationName(e.target.value)}
          className="w-full border-b border-gray-300 pb-1 text-sm text-gray-900 placeholder-gray-400 focus:border-brand-600 focus:outline-none"
        />

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowMap((s) => !s)}
            className="flex items-center gap-1 rounded-full border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
          >
            <PinIcon />
            {coords
              ? `${coords[0].toFixed(4)}, ${coords[1].toFixed(4)}`
              : "Select coordinates"}
          </button>
          <button
            onClick={() => setShowTagPicker((s) => !s)}
            className="flex items-center gap-1 rounded-full border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
          >
            <TagIcon />
            {taggedUserIds.length > 0
              ? `${taggedUserIds.length} tagged`
              : "Tag users"}
          </button>
        </div>

        {showMap && (
          <div className="overflow-hidden rounded-lg border border-gray-200">
            <div className="bg-gray-50 px-3 py-2 text-xs text-gray-600">
              Tap on the map to set the spot
            </div>
            <div style={{ height: 240 }}>
              <MapContainer
                center={coords ?? [37.7749, -122.4194]}
                zoom={11}
                style={{ height: "100%", width: "100%" }}
              >
                <TileLayer
                  attribution='&copy; OpenStreetMap'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <ClickToPlace
                  onChange={(lat, lng) => setCoords([lat, lng])}
                />
                {coords && <Marker position={coords} icon={markerIcon} />}
                <Recenter center={coords} />
              </MapContainer>
            </div>
          </div>
        )}

        {showTagPicker && (
          <div className="rounded-lg border border-gray-200 p-3">
            <div className="mb-2 text-xs font-medium text-gray-600">
              Tag friends
            </div>
            <div className="flex flex-wrap gap-2">
              {friends.map((f) => {
                const on = taggedUserIds.includes(f.id);
                return (
                  <button
                    key={f.id}
                    onClick={() =>
                      setTaggedUserIds((prev) =>
                        on
                          ? prev.filter((id) => id !== f.id)
                          : [...prev, f.id]
                      )
                    }
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      on
                        ? "bg-brand-600 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    @{f.username}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Photos
          </label>
          <div className="flex flex-wrap gap-2">
            {photos.map((p, i) => (
              <div key={i} className="relative">
                <img
                  src={p}
                  alt=""
                  className="h-20 w-20 rounded-lg object-cover"
                />
                <button
                  onClick={() => removePhoto(i)}
                  className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-gray-900 text-xs text-white"
                  aria-label="Remove photo"
                >
                  ×
                </button>
              </div>
            ))}
            <label className="flex h-20 w-20 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-gray-300 text-gray-400 hover:border-gray-400 hover:text-gray-600">
              <span className="text-2xl">+</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />
            </label>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Notes
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            placeholder="Tell your friends about this spot..."
            className="w-full rounded-lg border border-gray-300 p-2 text-sm placeholder-gray-400 focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
          />
        </div>

        {!canPost && (
          <p className="text-xs text-gray-500">
            Add a title, at least one photo, and pick a spot to post.
          </p>
        )}
      </div>
    </div>
  );
}

function PinIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 2c-3.3 0-6 2.6-6 5.9 0 4.4 6 12.1 6 12.1s6-7.7 6-12.1C18 4.6 15.3 2 12 2z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="8" r="2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function TagIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M4 21c0-4 3.6-7 8-7s8 3 8 7"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  );
}
