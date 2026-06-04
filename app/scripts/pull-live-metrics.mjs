// Pull the live Pixie state (users/posts/comments/boards) and roll it up into
// the metrics used for the CS 278 writeup. Authenticates a throwaway account
// (state collections are world-readable to any signed-in client), reads the
// four collections, runs the same aggregations as app/src/data/metrics.ts, and
// writes a JSON snapshot to metrics-output/live-metrics.json.
//
//   node app/scripts/pull-live-metrics.mjs
//
// NOTE: this does NOT include analytics_events (sessions / screen_view /
// search / filter_apply). Those are client-read-denied; export them with the
// Admin SDK or `gcloud firestore export` from an account with access to the
// trail-674d5 project. See METRICS.md.
import { writeFileSync, mkdirSync } from "node:fs";
import { initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { collection, getDocs, getFirestore } from "firebase/firestore";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDy79-kmTERtvVm9klca3arcVK_o0UnAzQ",
  authDomain: "trail-674d5.firebaseapp.com",
  projectId: "trail-674d5",
  storageBucket: "trail-674d5.firebasestorage.app",
  messagingSenderId: "1076279292702",
  appId: "1:1076279292702:web:8cef775980ce4673e0cf0f",
};

// ─── Ported verbatim from app/src/data/metrics.ts (pure compute functions) ──
function computeUserActivity(userId, posts, comments, boards) {
  const ownedBoards = boards.filter((b) => b.ownerId === userId);
  return {
    userId,
    postsCreated: posts.filter((p) => p.authorId === userId).length,
    commentsAuthored: comments.filter((c) => c.authorId === userId).length,
    likesGiven: posts.filter((p) => (p.likedBy ?? []).includes(userId)).length,
    endorsementsGiven: posts.filter((p) => (p.endorsedBy ?? []).includes(userId))
      .length,
    endorsementsWithNote: posts.filter((p) => !!p.endorsementMeta?.[userId]?.note)
      .length,
    savesMade: ownedBoards.reduce((a, b) => a + (b.postIds?.length ?? 0), 0),
    boardsCreated: ownedBoards.filter((b) => !b.isDefault).length,
  };
}

function computeUserReach(userId, posts, comments, boards) {
  const myPosts = posts.filter((p) => p.authorId === userId);
  const myPostIds = new Set(myPosts.map((p) => p.id));
  const likers = new Set();
  const endorsers = new Set();
  let likesReceived = 0;
  let endorsementsReceived = 0;
  for (const p of myPosts) {
    for (const uid of p.likedBy ?? [])
      if (uid !== userId) (likesReceived++, likers.add(uid));
    for (const uid of p.endorsedBy ?? [])
      if (uid !== userId) (endorsementsReceived++, endorsers.add(uid));
  }
  const commentsOnMine = comments.filter(
    (c) => myPostIds.has(c.postId) && c.authorId !== userId
  );
  const savesReceived = boards
    .filter((b) => b.ownerId !== userId)
    .reduce(
      (a, b) => a + (b.postIds ?? []).filter((id) => myPostIds.has(id)).length,
      0
    );
  return {
    userId,
    likesReceived,
    commentsReceived: commentsOnMine.length,
    endorsementsReceived,
    savesReceived,
    uniqueLikers: likers.size,
    uniqueCommenters: new Set(commentsOnMine.map((c) => c.authorId)).size,
    uniqueEndorsers: endorsers.size,
  };
}

function computeNetworkMetrics(users) {
  const idSet = new Set(users.map((u) => u.id));
  let edgeCount = 0;
  let reciprocated = 0;
  let isolates = 0;
  const degreeHistogram = {};
  const friendsByUser = new Map();
  for (const u of users) {
    const valid = (u.friends ?? []).filter((f) => idSet.has(f) && f !== u.id);
    friendsByUser.set(u.id, new Set(valid));
    edgeCount += valid.length;
    if (valid.length === 0) isolates++;
    degreeHistogram[valid.length] = (degreeHistogram[valid.length] ?? 0) + 1;
  }
  for (const [uid, friends] of friendsByUser)
    for (const f of friends) if (friendsByUser.get(f)?.has(uid)) reciprocated++;
  return {
    userCount: users.length,
    edgeCount,
    meanDegree: users.length ? edgeCount / users.length : 0,
    isolates,
    reciprocityRate: edgeCount ? reciprocated / edgeCount : 0,
    degreeHistogram,
  };
}

function computeTagUsage(posts) {
  const byTag = new Map();
  for (const p of posts)
    for (const t of p.tags ?? []) {
      const e = byTag.get(t) ?? { count: 0, authors: new Set() };
      e.count++;
      e.authors.add(p.authorId);
      byTag.set(t, e);
    }
  return Array.from(byTag.entries())
    .map(([tag, e]) => ({ tag, postCount: e.count, uniqueAuthors: e.authors.size }))
    .sort((a, b) => b.postCount - a.postCount);
}

function computePlacePopularity(posts) {
  const byKey = new Map();
  for (const p of posts) {
    const key = `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`;
    const e =
      byKey.get(key) ??
      {
        locationName: p.locationName,
        lat: p.lat,
        lng: p.lng,
        postCount: 0,
        endorsementCount: 0,
        authors: new Set(),
      };
    e.postCount++;
    e.endorsementCount += (p.endorsedBy ?? []).length;
    e.authors.add(p.authorId);
    byKey.set(key, e);
  }
  return Array.from(byKey.values())
    .map(({ authors, ...rest }) => ({ ...rest, uniqueAuthors: authors.size }))
    .sort((a, b) => b.postCount - a.postCount);
}

// ─── Pull ───────────────────────────────────────────────────────────────────
const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);
const email = `mtest-${Date.now().toString(36)}@pixie.test`;
let cred;
try {
  cred = await createUserWithEmailAndPassword(auth, email, "probe-pass-123");
} catch {
  cred = await signInWithEmailAndPassword(auth, email, "probe-pass-123");
}
const pull = async (name) => {
  const snap = await getDocs(collection(db, name));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};
// Developer test accounts, confirmed by the project owner. Excluded from the
// cohort so participation rates and the friend graph reflect real users only.
// All three were fully dormant, so engagement totals are unaffected — only
// denominators (user count, posting rate, isolates) change.
const EXCLUDED_USERNAMES = new Set([
  "nataliehampton",
  "wallishampton",
  "nicoleahampton",
]);
const allUsers = await pull("users");
const excluded = allUsers.filter((u) => EXCLUDED_USERNAMES.has(u.username));
const users = allUsers.filter((u) => !EXCLUDED_USERNAMES.has(u.username));
const posts = await pull("posts");
const comments = await pull("comments");
const boards = await pull("boards");

const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
const userSummaries = users
  .map((u) => ({
    userId: u.id,
    username: u.username,
    activity: computeUserActivity(u.id, posts, comments, boards),
    reach: computeUserReach(u.id, posts, comments, boards),
    friendCount: (u.friends ?? []).length,
  }))
  .sort((a, b) => b.activity.postsCreated - a.activity.postsCreated);

const out = {
  pulledAt: new Date().toISOString(),
  note: "Live state snapshot, developer test accounts excluded. analytics_events NOT included (client read denied).",
  excludedTestAccounts: excluded.map((u) => ({ username: u.username, id: u.id })),
  counts: {
    users: users.length,
    posts: posts.length,
    comments: comments.length,
    boards: boards.length,
  },
  engagement: {
    totalLikes: sum(posts, (p) => (p.likedBy ?? []).length),
    totalEndorsements: sum(posts, (p) => (p.endorsedBy ?? []).length),
    endorsementsWithNote: sum(
      posts,
      (p) => Object.values(p.endorsementMeta ?? {}).filter((m) => !!m?.note).length
    ),
    totalComments: comments.length,
    replies: comments.filter((c) => !!c.parentId).length,
    totalSaves: sum(boards, (b) => (b.postIds ?? []).length),
    totalTaggedUsers: sum(posts, (p) => (p.taggedUserIds ?? []).length),
  },
  content: {
    totalPhotos: sum(posts, (p) => (p.photos ?? []).length),
    postsWithPhotos: posts.filter((p) => (p.photos ?? []).length > 0).length,
    postsWithNotes: posts.filter((p) => (p.notes ?? "").trim().length > 0).length,
    postVisibility: posts.reduce((acc, p) => {
      const v = p.visibility ?? "friends";
      acc[v] = (acc[v] ?? 0) + 1;
      return acc;
    }, {}),
  },
  boards: {
    total: boards.length,
    defaultBoards: boards.filter((b) => b.isDefault).length,
    customBoards: boards.filter((b) => !b.isDefault).length,
    boardsWithCollaborators: boards.filter((b) => (b.collaboratorIds ?? []).length > 0)
      .length,
    boardVisibility: boards.reduce((acc, b) => {
      acc[b.visibility] = (acc[b.visibility] ?? 0) + 1;
      return acc;
    }, {}),
  },
  social: {
    usersWhoPosted: userSummaries.filter((u) => u.activity.postsCreated > 0).length,
    usersWhoCommented: new Set(comments.map((c) => c.authorId)).size,
    outgoingRequests: sum(users, (u) => (u.outgoingRequests ?? []).length),
    declinedRequests: sum(users, (u) => (u.declinedRequests ?? []).length),
    removedFriends: sum(users, (u) => (u.removedFriends ?? []).length),
  },
  network: computeNetworkMetrics(users),
  tagUsage: computeTagUsage(posts),
  placePopularity: computePlacePopularity(posts),
  userSummaries,
};

mkdirSync("metrics-output", { recursive: true });
writeFileSync("metrics-output/live-metrics.json", JSON.stringify(out, null, 2));
console.log("WROTE metrics-output/live-metrics.json");
console.log(JSON.stringify(out.counts), JSON.stringify(out.engagement));
console.log(JSON.stringify(out.network));
try {
  await deleteUser(cred.user);
} catch {
  /* ignore */
}
process.exit(0);
