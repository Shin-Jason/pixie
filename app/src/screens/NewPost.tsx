import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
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
import { logEvent } from "../data/metrics";
import TagPicker from "../components/TagPicker";
import type { PostVisibility } from "../data/types";
import { geocode, type GeoResult } from "../data/geocode";

// A photo in the composer is either one already saved on the post (an https
// URL — only relevant in edit mode) or a freshly-selected File that still
// needs uploading. Keeping both in one ordered list lets the user reorder/
// remove existing photos and interleave new ones; on submit we upload the
// new ones and stitch the final URL list back together in display order.
type PhotoItem =
  | { kind: "existing"; uid: string; url: string }
  | { kind: "new"; uid: string; file: File; preview: string };

// Stable per-item id for React keys. URLs alone aren't safe — in edit mode a
// post could legitimately carry the same photo URL twice, which would
// collide as keys and make index-based removal target the wrong row.
const newUid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `p_${Math.random().toString(36).slice(2)}`;

function previewOf(item: PhotoItem): string {
  return item.kind === "existing" ? item.url : item.preview;
}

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
  const { id: editId } = useParams();
  const isEdit = !!editId;
  const { addPost, updatePost, posts, users, currentUser, friendIdsOf } =
    useStore();
  const nav = useNavigate();

  const editingPost = isEdit ? posts.find((p) => p.id === editId) : undefined;

  const [title, setTitle] = useState("");
  const [locationName, setLocationName] = useState("");
  const [notes, setNotes] = useState("");
  const [photoItems, setPhotoItems] = useState<PhotoItem[]>([]);
  const [coords, setCoords] = useState<[number, number] | null>(null);
  // "photo" = auto-set from EXIF; "manual" = user picked/dragged on map;
  // "search" = chosen from place-search results.
  const [coordSource, setCoordSource] = useState<
    "photo" | "manual" | "search" | null
  >(null);
  const [taggedUserIds, setTaggedUserIds] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [visibility, setVisibility] = useState<PostVisibility>("friends");
  const [showMap, setShowMap] = useState(false);
  const [showUserTagPicker, setShowUserTagPicker] = useState(false);
  const [showTagPicker, setShowTagPicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (isEdit && editId) {
      logEvent("screen_view", { screen: "post_edit", post_id: editId });
    } else {
      logEvent("screen_view", { screen: "new_post" });
    }
  }, [isEdit, editId]);

  // Populate the form once from the post being edited. Guard so we don't
  // clobber the user's in-progress edits when the Firestore snapshot
  // re-fires (which produces a new `editingPost` object reference).
  const hydrated = useRef(false);
  useEffect(() => {
    if (!isEdit || hydrated.current || !editingPost) return;
    hydrated.current = true;
    setTitle(editingPost.title);
    setLocationName(editingPost.locationName);
    setNotes(editingPost.notes ?? "");
    setTags(editingPost.tags ?? []);
    setTaggedUserIds(editingPost.taggedUserIds ?? []);
    setVisibility(editingPost.visibility ?? "friends");
    setCoords([editingPost.lat, editingPost.lng]);
    setCoordSource("manual");
    setPhotoItems(
      (editingPost.photos ?? []).map((url) => ({
        kind: "existing" as const,
        uid: newUid(),
        url,
      }))
    );
  }, [isEdit, editingPost]);

  // In edit mode, only the author may edit — bounce others to the post view.
  useEffect(() => {
    if (isEdit && editingPost && editingPost.authorId !== currentUser.id) {
      nav(`/post/${editId}`, { replace: true });
    }
  }, [isEdit, editingPost, currentUser.id, editId, nav]);

  // Revoke blob URLs only on unmount (see prior note). Existing-photo URLs
  // are https and don't need revoking; we only track the object URLs.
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
    const newItems: PhotoItem[] = arr.map((f) => {
      const preview = URL.createObjectURL(f);
      allCreatedUrls.current.add(preview);
      return { kind: "new" as const, uid: newUid(), file: f, preview };
    });
    setPhotoItems((prev) => [...prev, ...newItems]);

    // If no coords yet, try to pull GPS from the new uploads in order.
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
      const item = prev[idx];
      if (item.kind === "new") {
        URL.revokeObjectURL(item.preview);
        allCreatedUrls.current.delete(item.preview);
      }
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
      // Upload any new files, keep existing URLs, preserve display order.
      const uploadId = Date.now();
      const photoUrls = await Promise.all(
        photoItems.map(async (item, i) => {
          if (item.kind === "existing") return item.url;
          // Prefix with the index so two files chosen with the same name in
          // one submit don't overwrite each other in Storage.
          const storageRef = ref(
            storage,
            `posts/${currentUser.id}/${uploadId}/${i}-${item.file.name}`
          );
          await uploadBytes(storageRef, item.file);
          return getDownloadURL(storageRef);
        })
      );

      const fields = {
        title: title.trim(),
        locationName: locationName.trim() || "Unknown location",
        lat: coords[0],
        lng: coords[1],
        notes: notes.trim(),
        photos: photoUrls,
        taggedUserIds,
        tags,
        visibility,
      };

      if (isEdit && editId) {
        updatePost(editId, fields);
        nav(`/post/${editId}`, { replace: true });
      } else {
        const post = await addPost(fields);
        // Replace /new in history so Back goes to the feed, not the composer.
        nav(`/post/${post.id}`, { replace: true });
      }
    } catch (e) {
      console.error("Failed to save post:", e);
      const code = (e as { code?: string })?.code ?? "";
      const isStorage = code.startsWith("storage/");
      setSubmitError(
        isStorage
          ? "Photo upload isn't working right now. Please try again in a moment."
          : "Couldn't save. Check your internet connection and try again."
      );
      setSubmitting(false);
    }
  };

  const saveLabel = isEdit ? "Save" : "Post";

  // Store gates rendering behind `ready`, so `posts` is fully loaded by the
  // time we render. If we're in edit mode and the post still isn't found,
  // it genuinely doesn't exist (deleted or bad link) — show a dead end
  // instead of a blank "Edit Spot" form that silently no-ops on save.
  if (isEdit && !editingPost) {
    return (
      <div className="p-8 text-center text-sm text-ink-500">
        That spot doesn't exist.{" "}
        <button
          onClick={() => nav("/", { replace: true })}
          className="font-semibold text-moss-700 hover:underline"
        >
          Back to feed
        </button>
      </div>
    );
  }

  return (
    <div>
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-cream-300/60 bg-cream-50/95 px-4 py-3 backdrop-blur">
        <button
          onClick={() => nav(-1)}
          className="text-sm font-medium text-ink-600 hover:text-ink-900"
        >
          Cancel
        </button>
        <h1 className="display text-lg font-semibold text-ink-900">
          {isEdit ? "Edit Spot" : "New Spot"}
        </h1>
        <button
          onClick={submit}
          disabled={!canPost || submitting}
          title={!canPost ? `Add ${missing.join(" and ")} to ${saveLabel.toLowerCase()}` : undefined}
          className="rounded-full bg-moss-700 px-4 py-1.5 text-sm font-semibold text-cream-50 shadow-soft transition hover:bg-moss-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting ? "Saving…" : saveLabel}
        </button>
      </header>

      {!canPost && (
        <div className="border-b border-cream-300/60 bg-cream-100/70 px-4 py-2 text-xs text-ink-600">
          Still need:{" "}
          <span className="font-semibold text-ink-800">
            {missing.join(", ")}
          </span>
          .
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
            className={`flex max-w-[60%] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-soft transition ${
              coords
                ? "border-moss-200 bg-moss-50 text-moss-700 hover:bg-moss-100"
                : "border-cream-300 bg-white text-ink-700 hover:bg-cream-100"
            }`}
          >
            <PinIcon />
            {coords ? (
              <>
                <span className="truncate">
                  {locationName.trim() ||
                    `${coords[0].toFixed(4)}, ${coords[1].toFixed(4)}`}
                </span>
                {coordSource === "photo" && (
                  <span className="shrink-0 rounded-full bg-moss-100 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-moss-700">
                    from photo
                  </span>
                )}
              </>
            ) : (
              "Set location"
            )}
          </button>
          {coords && (
            <button
              onClick={() => {
                setCoords(null);
                setCoordSource(null);
              }}
              className="flex items-center gap-1 rounded-full border border-cream-300 bg-white px-2.5 py-1.5 text-xs font-medium text-ink-500 shadow-soft hover:bg-cream-100"
              title="Clear location"
            >
              × clear
            </button>
          )}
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
          <MapPicker
            coords={coords}
            onPick={(lat, lng, source, label) => {
              setCoords([lat, lng]);
              setCoordSource(source);
              // Only auto-fill the location name from search if the user
              // hasn't typed one yet — don't overwrite their own wording.
              if (source === "search" && label && !locationName.trim()) {
                setLocationName(label);
              }
            }}
          />
        )}

        {showUserTagPicker && (
          <div className="rounded-2xl border border-cream-300 bg-white p-3 shadow-soft">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-500">
              Tag friends
            </div>
            <div className="flex flex-wrap gap-2">
              {friends.length === 0 && (
                <span className="text-xs italic text-ink-500">
                  Add some friends first to tag them.
                </span>
              )}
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

        {showTagPicker && <TagPicker selected={tags} onChange={setTags} />}

        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-ink-500">
            Photos
          </label>
          <div className="flex flex-wrap gap-2">
            {photoItems.map((item, i) => (
              <div key={item.uid} className="relative">
                <img
                  src={previewOf(item)}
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

        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-ink-500">
            Who can see this?
          </label>
          <div className="flex gap-2">
            {(
              [
                {
                  v: "friends" as const,
                  label: "Friends",
                  hint: "Only your network",
                },
                {
                  v: "public" as const,
                  label: "Public",
                  hint: "Anyone can discover it",
                },
              ]
            ).map(({ v, label, hint }) => (
              <button
                key={v}
                onClick={() => setVisibility(v)}
                className={`flex-1 rounded-2xl border px-3 py-2.5 text-left transition ${
                  visibility === v
                    ? "border-moss-600 bg-moss-50"
                    : "border-cream-300 bg-white hover:bg-cream-50"
                }`}
              >
                <div
                  className={`text-sm font-semibold ${
                    visibility === v ? "text-moss-800" : "text-ink-800"
                  }`}
                >
                  {label}
                </div>
                <div className="text-[11px] text-ink-500">{hint}</div>
              </button>
            ))}
          </div>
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

function MapPicker({
  coords,
  onPick,
}: {
  coords: [number, number] | null;
  onPick: (
    lat: number,
    lng: number,
    source: "manual" | "search",
    label?: string
  ) => void;
}) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<GeoResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  // Monotonic id so an older, slower geocode response can't clobber the
  // results of a newer search that the user kicked off after it.
  const reqId = useRef(0);

  const runSearch = async () => {
    const q = search.trim();
    if (!q || searching) return;
    const myReq = ++reqId.current;
    setSearching(true);
    setSearchError(null);
    setResults([]);
    try {
      const found = await geocode(q);
      if (myReq !== reqId.current) return; // a newer search superseded this one
      if (found.length === 0) setSearchError("No places found.");
      setResults(found);
    } catch {
      if (myReq !== reqId.current) return;
      setSearchError("Search failed — drop the pin manually instead.");
    } finally {
      if (myReq === reqId.current) setSearching(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-cream-300 bg-white shadow-soft">
      <div className="flex items-center gap-2 border-b border-cream-200 bg-cream-100 px-3 py-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              runSearch();
            }
          }}
          placeholder="Search a place, e.g. Blue Bottle, SF"
          className="flex-1 rounded-full border border-cream-300 bg-white px-3 py-1 text-xs placeholder-ink-400 focus:border-moss-500 focus:outline-none"
        />
        <button
          onClick={runSearch}
          disabled={!search.trim() || searching}
          className="rounded-full bg-moss-700 px-3 py-1 text-xs font-semibold text-cream-50 disabled:opacity-40"
        >
          {searching ? "…" : "Search"}
        </button>
      </div>

      {(results.length > 0 || searchError) && (
        <div className="max-h-36 overflow-y-auto border-b border-cream-200 bg-cream-50">
          {searchError && (
            <div className="px-3 py-2 text-xs italic text-ink-500">
              {searchError}
            </div>
          )}
          {results.map((r, i) => {
            const [primary, ...rest] = r.label.split(",");
            return (
              <button
                key={i}
                onClick={() => {
                  onPick(r.lat, r.lng, "search", primary.trim());
                  setResults([]);
                  setSearch("");
                }}
                className="block w-full px-3 py-2 text-left hover:bg-cream-100"
                title={r.label}
              >
                <div className="truncate text-xs font-semibold text-ink-900">
                  {primary.trim()}
                </div>
                {rest.length > 0 && (
                  <div className="truncate text-[10px] text-ink-400">
                    {rest.join(",").trim()}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="bg-cream-100 px-3 py-2 text-xs font-medium text-ink-600">
        Tap the map or drag the pin to fine-tune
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
          <ClickToPlace onChange={(lat, lng) => onPick(lat, lng, "manual")} />
          {coords && (
            <Marker
              position={coords}
              icon={markerIcon}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const ll = (e.target as L.Marker).getLatLng();
                  onPick(ll.lat, ll.lng, "manual");
                },
              }}
            />
          )}
          <Recenter center={coords} />
        </MapContainer>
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
