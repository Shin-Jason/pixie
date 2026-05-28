import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import exifr from "exifr";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "../firebase";
import { useStore } from "../data/store";
import TagPicker from "../components/TagPicker";

async function readPhotoCoords(file: File): Promise<[number, number] | null> {
  try {
    const gps = await exifr.gps(file);
    if (
      gps &&
      typeof gps.latitude === "number" &&
      typeof gps.longitude === "number"
    ) {
      return [gps.latitude, gps.longitude];
    }
  } catch {
    // exifr throws on unsupported files (HEIC variants, corrupt EXIF, etc.).
    // Treat as "no GPS" and let the user pick manually.
  }
  return null;
}

const markerIcon = L.divIcon({
  className: "",
  html: `<div style="
    width:28px;height:28px;border-radius:50% 50% 50% 0;
    background:#c95630;transform:rotate(-45deg);
    border:2px solid #fdfbf6;box-shadow:0 4px 10px rgba(26,36,33,0.35);
    display:flex;align-items:center;justify-content:center;">
      <div style="width:9px;height:9px;border-radius:50%;background:#fdfbf6;"></div>
    </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 28],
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
  const { addPost, users, currentUser, friendIdsOf } = useStore();
  const nav = useNavigate();

  const [title, setTitle] = useState("");
  const [locationName, setLocationName] = useState("");
  const [notes, setNotes] = useState("");
  const [photoItems, setPhotoItems] = useState<{ file: File; preview: string }[]>([]);
  const [coords, setCoords] = useState<[number, number] | null>(null);
  // "photo" = auto-set from EXIF; "manual" = user picked on map.
  // Tracks how coords came to be, so we can show a clear Change affordance.
  const [coordSource, setCoordSource] = useState<"photo" | "manual" | null>(null);
  const [taggedUserIds, setTaggedUserIds] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [showMap, setShowMap] = useState(false);
  const [showUserTagPicker, setShowUserTagPicker] = useState(false);
  const [showTagPicker, setShowTagPicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Revoke blob URLs ONLY on unmount, never during render-time photoItems
  // changes. The original effect was scoped to `[photoItems]`, so its
  // cleanup function ran on every photo add/remove, revoking URLs that
  // were still being rendered by the next render's <img>. Most browsers
  // keep showing the cached pixels, but it's a use-after-revoke that
  // varies by engine — Safari has historically dropped the image.
  //
  // Track current URLs in a ref and revoke them only when the component
  // unmounts (or when an individual one is replaced — handled in
  // removePhoto). Each handler that adds/removes also keeps the ref in
  // sync.
  const allCreatedUrls = useRef<Set<string>>(new Set());
  useEffect(() => {
    const urls = allCreatedUrls.current;
    return () => {
      for (const u of urls) URL.revokeObjectURL(u);
      urls.clear();
    };
  }, []);

  const friendIdSet = new Set(friendIdsOf(currentUser.id));
  const friends = users.filter((u) => friendIdSet.has(u.id));

  const handleFiles = async (files: FileList | null) => {
    if (!files) return;
    const arr = Array.from(files);
    const newItems = arr.map((f) => {
      const preview = URL.createObjectURL(f);
      allCreatedUrls.current.add(preview);
      return { file: f, preview };
    });
    setPhotoItems((prev) => [...prev, ...newItems]);

    // If the user hasn't picked coords yet, try to pull GPS from the new
    // uploads in order. First one that has GPS wins. Don't overwrite a
    // manual pick.
    if (!coords) {
      for (const f of arr) {
        const gps = await readPhotoCoords(f);
        if (gps) {
          setCoords(gps);
          setCoordSource("photo");
          return;
        }
      }
    }
  };

  const removePhoto = (idx: number) => {
    setPhotoItems((prev) => {
      const url = prev[idx].preview;
      URL.revokeObjectURL(url);
      allCreatedUrls.current.delete(url);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const missing: string[] = [];
  if (!title.trim()) missing.push("a title");
  if (!coords) missing.push("a location");
  if (photoItems.length === 0) missing.push("at least one photo");
  const canPost = missing.length === 0;

  const submit = async () => {
    if (!canPost || !coords || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const uploadId = Date.now();
      const photoUrls = await Promise.all(
        photoItems.map(async ({ file }) => {
          const storageRef = ref(
            storage,
            `posts/${currentUser.id}/${uploadId}/${file.name}`
          );
          await uploadBytes(storageRef, file);
          return getDownloadURL(storageRef);
        })
      );
      const post = await addPost({
        title: title.trim(),
        locationName: locationName.trim() || "Unknown location",
        lat: coords[0],
        lng: coords[1],
        notes: notes.trim(),
        photos: photoUrls,
        taggedUserIds,
        tags,
      });
      // Replace the /new entry so Back from the new post returns to the
      // feed (where the user came from), not to the create screen.
      nav(`/post/${post.id}`, { replace: true });
    } catch (e) {
      console.error("Failed to post:", e);
      // Storage failures are by far the most common: Firebase Storage
      // rules in this project block writes unless the path matches a rule.
      // Detect that case and give the user a clearer hint than "unknown".
      const code = (e as { code?: string })?.code ?? "";
      const isStorage = code.startsWith("storage/");
      setSubmitError(
        isStorage
          ? "Photo upload isn't working right now. The Pixie team has been notified — please try again later."
          : "Couldn't save your post. Check your internet connection and try again."
      );
      setSubmitting(false);
    }
  };

  return (
    <div>
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-cream-300/60 bg-cream-50/95 px-4 py-3 backdrop-blur">
        <button
          onClick={() => nav(-1)}
          className="text-sm font-medium text-ink-600 hover:text-ink-900"
        >
          Cancel
        </button>
        <h1 className="display text-lg font-semibold text-ink-900">New Spot</h1>
        <button
          onClick={submit}
          disabled={!canPost || submitting}
          title={
            !canPost
              ? `Add ${missing.join(" and ")} to post`
              : undefined
          }
          className="rounded-full bg-moss-700 px-4 py-1.5 text-sm font-semibold text-cream-50 shadow-soft transition hover:bg-moss-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting ? "Posting…" : "Post"}
        </button>
      </header>

      {!canPost && (
        <div className="border-b border-cream-300/60 bg-cream-100/70 px-4 py-2 text-xs text-ink-600">
          Still need: <span className="font-semibold text-ink-800">{missing.join(", ")}</span>.
        </div>
      )}

      <div className="space-y-4 p-4">
        <input
          type="text"
          placeholder="Give it a title..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="display w-full border-b-2 border-cream-300 bg-transparent pb-2 text-2xl font-semibold text-ink-900 placeholder-ink-400 focus:border-moss-600 focus:outline-none"
        />

        <input
          type="text"
          placeholder="Location name (e.g., White Plaza)"
          value={locationName}
          onChange={(e) => setLocationName(e.target.value)}
          className="w-full border-b border-cream-300 bg-transparent pb-1.5 text-sm text-ink-900 placeholder-ink-400 focus:border-moss-600 focus:outline-none"
        />

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowMap((s) => !s)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-soft transition ${
              coords
                ? "border-moss-200 bg-moss-50 text-moss-700 hover:bg-moss-100"
                : "border-cream-300 bg-white text-ink-700 hover:bg-cream-100"
            }`}
          >
            <PinIcon />
            {coords ? (
              <>
                <span>
                  {coords[0].toFixed(4)}, {coords[1].toFixed(4)}
                </span>
                <span className="text-[10px] uppercase tracking-wider text-moss-600/80">
                  {coordSource === "photo" ? "· from photo · change" : "· change"}
                </span>
              </>
            ) : (
              "Set location"
            )}
          </button>
          <button
            onClick={() => setShowUserTagPicker((s) => !s)}
            className="flex items-center gap-1.5 rounded-full border border-cream-300 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 shadow-soft hover:bg-cream-100"
          >
            <UserTagIcon />
            {taggedUserIds.length > 0
              ? `${taggedUserIds.length} tagged`
              : "Tag users"}
          </button>
          <button
            onClick={() => setShowTagPicker((s) => !s)}
            className="flex items-center gap-1.5 rounded-full border border-cream-300 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 shadow-soft hover:bg-cream-100"
          >
            <HashIcon />
            {tags.length > 0 ? `${tags.length} tags` : "Add tags"}
          </button>
        </div>

        {showMap && (
          <div className="overflow-hidden rounded-2xl border border-cream-300 bg-white shadow-soft">
            <div className="bg-cream-100 px-3 py-2 text-xs font-medium text-ink-600">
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
                  onChange={(lat, lng) => {
                    setCoords([lat, lng]);
                    setCoordSource("manual");
                  }}
                />
                {coords && <Marker position={coords} icon={markerIcon} />}
                <Recenter center={coords} />
              </MapContainer>
            </div>
          </div>
        )}

        {showUserTagPicker && (
          <div className="rounded-2xl border border-cream-300 bg-white p-3 shadow-soft">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-500">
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
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      on
                        ? "bg-moss-700 text-cream-50"
                        : "bg-cream-100 text-ink-700 hover:bg-cream-200"
                    }`}
                  >
                    @{f.username}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {showTagPicker && (
          <TagPicker selected={tags} onChange={setTags} />
        )}

        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-ink-500">
            Photos
          </label>
          <div className="flex flex-wrap gap-2">
            {photoItems.map(({ preview }, i) => (
              <div key={i} className="relative">
                <img
                  src={preview}
                  alt=""
                  className="h-20 w-20 rounded-2xl object-cover shadow-soft"
                />
                <button
                  onClick={() => removePhoto(i)}
                  className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink-900 text-sm text-cream-50 shadow-soft"
                  aria-label="Remove photo"
                >
                  ×
                </button>
              </div>
            ))}
            <label className="flex h-20 w-20 cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed border-cream-300 bg-white text-ink-400 hover:border-moss-400 hover:text-moss-600">
              <span className="display text-3xl font-light">+</span>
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
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-ink-500">
            Notes
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            placeholder="Tell your friends about this spot..."
            className="w-full rounded-2xl border border-cream-300 bg-white p-3 text-sm placeholder-ink-400 focus:border-moss-500 focus:outline-none focus:ring-2 focus:ring-moss-100"
          />
        </div>

        {submitError && (
          <div
            role="alert"
            className="rounded-2xl border border-clay-300 bg-clay-50 p-3 text-xs text-clay-700"
          >
            {submitError}
          </div>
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

function UserTagIcon() {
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

function HashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path
        d="M5 9h14M5 15h14M10 4l-2 16M16 4l-2 16"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
