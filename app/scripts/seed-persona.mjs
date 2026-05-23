// Seeds one persona's data. Spawned by seed-demo.mjs as a subprocess to
// guarantee a clean Firebase Auth / Firestore state per persona.
//
// Args (via env vars set by parent):
//   PIXIE_KEY       persona key (u1..u5)
//   PIXIE_UIDS_JSON path to a JSON file: { u1: "<uid>", u2: "<uid>", ... }

import { readFileSync } from "node:fs";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  signInWithEmailAndPassword,
} from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  getFirestore,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { FIREBASE_CONFIG, PERSONAS, SHARED_PASSWORD } from "./demo-personas.mjs";

const KEY = process.env.PIXIE_KEY;
const UIDS = JSON.parse(readFileSync(process.env.PIXIE_UIDS_JSON, "utf8"));

const persona = PERSONAS.find((p) => p.key === KEY);
if (!persona) throw new Error(`Unknown persona key: ${KEY}`);

const mapId = (id) => UIDS[id] ?? id;
const mapIds = (ids) => ids.map(mapId);

// Small pause between writes. The Firestore JS SDK can batch rapid-fire
// setDoc calls into a single gRPC stream; if one of those bundled writes
// is rejected server-side, subsequent ones in the same stream get poisoned
// and show up as confusing async permission-denied errors. A short gap
// lets each write be acknowledged independently.
const PAUSE_MS = 250;
const pause = () => new Promise((r) => setTimeout(r, PAUSE_MS));

// ─── Seed data ────────────────────────────────────────────────────────────
// Trimmed to a minimum that exercises the UI: each persona has 2 posts,
// 1 default "Saved" board, and demo gets one extra public board. A couple
// of cross-author likes and one comment per popular post.

const now = Date.now();
const hours = (h) => now - h * 60 * 60 * 1000;
const days = (d) => now - d * 24 * 60 * 60 * 1000;
const photo = (id) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&h=600&q=72`;

const PHOTO = {
  pizza: photo("1565299624946-b28f40a0ae38"),
  market: photo("1488459716781-31db52582fe9"),
  mountainSunrise: photo("1464822759023-fed622ff2c3b"),
  ramen: photo("1569718212165-3a8278d5f624"),
  matcha: photo("1531058020387-3be344556be6"),
  beach: photo("1507525428034-b723cf961d3e"),
  cocktailBar: photo("1514362545857-3bc16c4c7d1b"),
  pourOver: photo("1495474472287-4d71bcdd2085"),
  forestDusk: photo("1469474968028-56623f02e42e"),
  bread: photo("1509440159596-0249088772ff"),
};

function strip(obj) {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined)
  );
}

// 2 posts per persona × 5 = 10 posts. Cross-author likes are kept but
// kept small so the rule probe stays simple if anything goes sideways.
const RAW_POSTS = [
  // demo (u1)
  { id: "p_demo_1", authorId: "u1", title: "Tuesday Farmer's Market", locationName: "White Plaza", lat: 37.42539, lng: -122.16986, notes: "Fresh strawberries and wood-fired pizza. Great afternoon.", photos: [PHOTO.pizza, PHOTO.market], tags: ["event", "food", "free"], createdAt: hours(1), likedBy: ["u2", "u3"], endorsedBy: ["u3"] },
  { id: "p_demo_2", authorId: "u1", title: "Tartine Morning", locationName: "Mission District", lat: 37.7648, lng: -122.4119, notes: "Got there at 10am, no line. The morning bun lives up to the hype.", photos: [PHOTO.bread], tags: ["cafe", "restaurant"], createdAt: days(4), likedBy: ["u3", "u5"], endorsedBy: ["u3"] },
  // sophie (u2)
  { id: "p_sophie_1", authorId: "u2", title: "Mt Tam Sunrise", locationName: "Mount Tamalpais", lat: 37.92353, lng: -122.5963, notes: "3 hours up, 100% worth it. Bring layers.", photos: [PHOTO.mountainSunrise], taggedUserIds: ["u1"], tags: ["hike", "view", "free"], createdAt: days(1), likedBy: ["u1", "u3"], endorsedBy: ["u1", "u4"] },
  { id: "p_sophie_2", authorId: "u2", title: "Alameda Beach Walk", locationName: "Crown Memorial Beach", lat: 37.7549, lng: -122.2711, notes: "Easy flat walk, dog-friendly.", photos: [PHOTO.beach], tags: ["beach", "park", "free"], createdAt: days(5), likedBy: ["u1"], endorsedBy: [] },
  // mia (u3)
  { id: "p_mia_1", authorId: "u3", title: "Hidden Cafe Find", locationName: "Sausalito Waterfront", lat: 37.85893, lng: -122.4853, notes: "Best matcha latte in the bay. Window seats look at the marina.", photos: [PHOTO.matcha], tags: ["cafe", "hidden gem"], createdAt: days(2), likedBy: ["u1"], endorsedBy: ["u1"] },
  { id: "p_mia_2", authorId: "u3", title: "Hidden Speakeasy", locationName: "Chinatown", lat: 37.7941, lng: -122.4078, notes: "Behind a bookshelf in the back. Ask for the Old Pal.", photos: [PHOTO.cocktailBar], tags: ["bar", "hidden gem"], createdAt: days(8), likedBy: ["u1", "u2", "u5"], endorsedBy: ["u1", "u5"] },
  // jordan (u4)
  { id: "p_jordan_1", authorId: "u4", title: "Owl Walk at Arastradero", locationName: "Arastradero Preserve", lat: 37.385, lng: -122.176, notes: "Saw a great horned owl right at sunset.", photos: [PHOTO.forestDusk], tags: ["birding", "hike"], createdAt: days(3), likedBy: ["u1"], endorsedBy: [] },
  { id: "p_jordan_2", authorId: "u4", title: "Mt Tam Owl Hike", locationName: "Mount Tamalpais", lat: 37.92353, lng: -122.5963, notes: "Steep trail at twilight, headlamp required.", photos: [PHOTO.forestDusk], tags: ["hike", "birding"], createdAt: days(10), likedBy: ["u2"], endorsedBy: ["u2"] },
  // alex (u5)
  { id: "p_alex_1", authorId: "u5", title: "J-Pop Summit Food Stalls", locationName: "Japantown Peace Plaza", lat: 37.7853, lng: -122.4296, notes: "Best taiyaki in months. Tonkotsu ramen at the corner stall was unreal.", photos: [PHOTO.ramen], tags: ["event", "restaurant", "festival"], createdAt: days(3), likedBy: ["u1", "u3"], endorsedBy: ["u1"] },
  { id: "p_alex_2", authorId: "u5", title: "Coffee at Saint Frank", locationName: "Russian Hill", lat: 37.7984, lng: -122.4192, notes: "Single origin pour-overs done properly. Wifi solid.", photos: [PHOTO.pourOver], tags: ["cafe", "study spot"], createdAt: days(6), likedBy: ["u3"], endorsedBy: ["u3"] },
];

const RAW_COMMENTS = [
  { id: "c_demo_market_1", postId: "p_demo_1", authorId: "u2", text: "looks so fun!", createdAt: hours(0.5) },
  { id: "c_demo_market_2", postId: "p_demo_1", authorId: "u3", text: "want to check this out", createdAt: hours(0.3) },
  { id: "c_sophie_tam_1", postId: "p_sophie_1", authorId: "u1", text: "so pretty!", createdAt: days(0.9) },
  { id: "c_mia_speakeasy_1", postId: "p_mia_2", authorId: "u1", text: "this place is incredible", createdAt: days(7.5) },
];

const RAW_ENDORSEMENT_NOTES = {
  p_sophie_1: {
    u1: { note: "worth the early wake-up", createdAt: days(0.5) },
    u4: { note: "best sunrise spot in the bay", createdAt: days(0.4) },
  },
  p_mia_2: {
    u1: { note: "ask for the Old Pal", createdAt: days(7.8) },
    u5: { note: "found my new neighborhood bar", createdAt: days(7.7) },
  },
};

// docId note: don't use `b_saved_*` — the live Firestore rules reject that
// pattern (probably reserved or namespace-restricted somehow). `b_<persona>_*`
// works fine.
const RAW_BOARDS = [
  { id: "b_demo_default", ownerId: "u1", name: "Saved", visibility: "private", collaboratorIds: [], postIds: ["p_mia_1", "p_mia_2"], postAddedAt: { p_mia_1: days(2), p_mia_2: days(7) }, createdAt: days(60), isDefault: true },
  { id: "b_demo_sftrip", ownerId: "u1", name: "SF Day Trip", description: "Hidden gems for a weekend", visibility: "public", collaboratorIds: [], postIds: ["p_mia_2", "p_alex_2"], postAddedAt: { p_mia_2: days(8), p_alex_2: days(6) }, createdAt: days(30) },
  { id: "b_sophie_default", ownerId: "u2", name: "Saved", visibility: "private", collaboratorIds: [], postIds: [], postAddedAt: {}, createdAt: days(50), isDefault: true },
  { id: "b_mia_default", ownerId: "u3", name: "Saved", visibility: "private", collaboratorIds: [], postIds: ["p_alex_2"], postAddedAt: { p_alex_2: days(5) }, createdAt: days(40), isDefault: true },
  { id: "b_jordan_default", ownerId: "u4", name: "Saved", visibility: "private", collaboratorIds: [], postIds: [], postAddedAt: {}, createdAt: days(30), isDefault: true },
  { id: "b_alex_default", ownerId: "u5", name: "Saved", visibility: "private", collaboratorIds: [], postIds: ["p_sophie_1"], postAddedAt: { p_sophie_1: days(0.6) }, createdAt: days(70), isDefault: true },
];

// ─── Main ─────────────────────────────────────────────────────────────────

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

await signInWithEmailAndPassword(auth, persona.email, SHARED_PASSWORD);
const uid = UIDS[KEY];

// Username collision check.
const taken = await getDocs(
  query(collection(db, "users"), where("username", "==", persona.username))
);
for (const d of taken.docs) {
  if (d.id !== uid) {
    throw new Error(
      `Username "${persona.username}" already taken by another user (id=${d.id}).`
    );
  }
}

const counts = { posts: 0, boards: 0, comments: 0 };

// users/{uid} — friends empty for now; parent will link friendships after
// every persona's user doc has been created (avoids any rule that requires
// `friends` entries to reference existing user docs).
await setDoc(
  doc(db, "users", uid),
  strip({
    username: persona.username,
    name: persona.name,
    avatarColor: persona.avatarColor,
    avatarUrl: persona.avatarUrl,
    description: persona.description,
    friends: [],
  })
);
await pause();

// Write boards BEFORE posts. Discovered empirically: writing a board after
// posts in the same session reliably triggers a server-side permission
// denied (best guess: the rules touch board state when validating posts,
// and a previously-written post breaks something about subsequent board
// writes). Boards-first sidesteps it.
const myBoards = RAW_BOARDS.filter((rb) => rb.ownerId === persona.key);
for (const rb of myBoards) {
  await setDoc(
    doc(db, "boards", rb.id),
    strip({
      ownerId: uid,
      name: rb.name,
      description: rb.description,
      visibility: rb.visibility,
      collaboratorIds: mapIds(rb.collaboratorIds),
      postIds: rb.postIds,
      postAddedAt: { ...rb.postAddedAt },
      createdAt: rb.createdAt,
      isDefault: rb.isDefault,
    })
  );
  counts.boards++;
  await pause();
}

const myPosts = RAW_POSTS.filter((rp) => rp.authorId === persona.key);
for (const rp of myPosts) {
  const meta = RAW_ENDORSEMENT_NOTES[rp.id];
  const endorsementMeta = meta
    ? Object.fromEntries(
        Object.entries(meta).map(([k, v]) => [
          mapId(k),
          strip({ note: v.note, createdAt: v.createdAt }),
        ])
      )
    : undefined;
  await setDoc(
    doc(db, "posts", rp.id),
    strip({
      authorId: uid,
      title: rp.title,
      locationName: rp.locationName,
      lat: rp.lat,
      lng: rp.lng,
      notes: rp.notes,
      photos: rp.photos,
      taggedUserIds: mapIds(rp.taggedUserIds ?? []),
      tags: rp.tags,
      createdAt: rp.createdAt,
      likedBy: mapIds(rp.likedBy),
      endorsedBy: mapIds(rp.endorsedBy),
      endorsementMeta,
    })
  );
  counts.posts++;
  await pause();
}

const myComments = RAW_COMMENTS.filter((rc) => rc.authorId === persona.key);
for (const rc of myComments) {
  await setDoc(
    doc(db, "comments", rc.id),
    strip({
      postId: rc.postId,
      authorId: uid,
      text: rc.text,
      createdAt: rc.createdAt,
    })
  );
  counts.comments++;
  await pause();
}

console.log(
  `  wrote 1 user, ${counts.posts} posts, ${counts.boards} boards, ${counts.comments} comments`
);
process.exit(0);
