// Pixie analytics.
//
// Two parts live here:
//
//   1. logEvent — best-effort event sink that writes to the Firestore
//      `analytics_events` collection. Used for interactions that aren't
//      already persisted as state (screen views, search, filter use, plus
//      a redundant trail for state-changing actions so we can reconstruct
//      timing later).
//
//   2. Pure compute functions — take the existing User/Post/Comment/Board
//      arrays (and optionally an event log) and return rolled-up metrics.
//      These have no Firebase dependency so they're trivial to unit-test
//      and re-runnable offline against an exported snapshot.
//
// See METRICS.md at the repo root for the metric catalog and monitoring
// workflow.

import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import type { Board, Comment, Post, User } from "./types";

// ─── Event logging ────────────────────────────────────────────────────────

export type EventType =
  | "session_start"
  | "screen_view"
  | "search"
  | "filter_apply"
  | "post_create"
  | "post_update"
  | "post_delete"
  | "post_like"
  | "post_unlike"
  | "post_endorse"
  | "post_unendorse"
  | "comment_create"
  | "board_create"
  | "board_save"
  | "board_unsave"
  | "board_collab_add"
  | "board_collab_remove"
  | "friend_add"
  | "friend_remove";

export type AnalyticsEvent = {
  id?: string;
  type: EventType;
  userId: string | null;
  sessionId: string;
  // Free-form props (path, postId, tag, etc.). Keep values primitive so the
  // Firestore document stays small and human-readable in the console.
  props: Record<string, string | number | boolean | null>;
  // Client-side wall clock — convenient for sorting in tests.
  clientTs: number;
  // Filled by the server; preferred for any time-window analysis.
  serverTs?: unknown;
};

let currentUserId: string | null = null;

export function setMetricsUser(uid: string | null) {
  currentUserId = uid;
}

const SESSION_KEY = "pixie.metrics.sessionId";
const SESSION_STARTED_KEY = "pixie.metrics.sessionStarted";

function getSessionId(): string {
  if (typeof window === "undefined") return "node";
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return "no-storage";
  }
}

/**
 * Log `session_start` exactly once per browser session (sessionStorage scope).
 * `onAuthStateChanged` fires on every page load AND on every token refresh
 * (~hourly while a tab is open), so calling logEvent directly from the auth
 * callback would produce many phantom "sessions" for a single real visit.
 * This guard keys off the same sessionId every event already uses.
 */
export function logSessionStartOnce(
  uid: string | null = currentUserId
): void {
  if (typeof window !== "undefined") {
    try {
      const sid = getSessionId();
      if (window.sessionStorage.getItem(SESSION_STARTED_KEY) === sid) return;
      window.sessionStorage.setItem(SESSION_STARTED_KEY, sid);
    } catch {
      // storage disabled (private mode etc.) — fall through and log
    }
  }
  void logEvent("session_start", {}, uid);
}

export async function logEvent(
  type: EventType,
  props: AnalyticsEvent["props"] = {},
  uid: string | null = currentUserId
): Promise<void> {
  const payload: Omit<AnalyticsEvent, "id"> = {
    type,
    userId: uid,
    sessionId: getSessionId(),
    props,
    clientTs: Date.now(),
    serverTs: serverTimestamp(),
  };
  try {
    await addDoc(collection(db, "analytics_events"), payload);
  } catch (err) {
    // Never let analytics break the app. Log and move on.
    // eslint-disable-next-line no-console
    console.warn("[metrics] logEvent failed", type, err);
  }
}

// ─── Pure compute functions ───────────────────────────────────────────────
//
// These accept plain arrays so they can be reused both inside the running app
// (e.g. an in-app admin view) and offline against an exported snapshot. They
// must stay free of Firebase imports — that's enforced by the test suite,
// which calls them without any window or db available.

export type UserActivity = {
  userId: string;
  postsCreated: number;
  commentsAuthored: number;
  likesGiven: number;
  endorsementsGiven: number;
  endorsementsWithNote: number;
  savesMade: number;
  boardsCreated: number;
};

/**
 * What did this user *do*? Sums their own outbound actions.
 */
export function computeUserActivity(
  userId: string,
  posts: Post[],
  comments: Comment[],
  boards: Board[]
): UserActivity {
  const postsCreated = posts.filter((p) => p.authorId === userId).length;
  const commentsAuthored = comments.filter((c) => c.authorId === userId).length;
  const likesGiven = posts.filter((p) => p.likedBy.includes(userId)).length;
  const endorsementsGiven = posts.filter((p) =>
    p.endorsedBy.includes(userId)
  ).length;
  const endorsementsWithNote = posts.filter(
    (p) => !!p.endorsementMeta?.[userId]?.note
  ).length;
  const ownedBoards = boards.filter((b) => b.ownerId === userId);
  const savesMade = ownedBoards.reduce((acc, b) => acc + b.postIds.length, 0);
  const boardsCreated = ownedBoards.filter((b) => !b.isDefault).length;
  return {
    userId,
    postsCreated,
    commentsAuthored,
    likesGiven,
    endorsementsGiven,
    endorsementsWithNote,
    savesMade,
    boardsCreated,
  };
}

export type UserReach = {
  userId: string;
  likesReceived: number;
  commentsReceived: number;
  endorsementsReceived: number;
  savesReceived: number;
  uniqueLikers: number;
  uniqueCommenters: number;
  uniqueEndorsers: number;
};

/**
 * What did this user *receive*? Sums inbound engagement on their posts.
 */
export function computeUserReach(
  userId: string,
  posts: Post[],
  comments: Comment[],
  boards: Board[]
): UserReach {
  const myPosts = posts.filter((p) => p.authorId === userId);
  const myPostIds = new Set(myPosts.map((p) => p.id));
  const likers = new Set<string>();
  const endorsers = new Set<string>();
  let likesReceived = 0;
  let endorsementsReceived = 0;
  for (const p of myPosts) {
    for (const uid of p.likedBy) {
      if (uid !== userId) {
        likesReceived++;
        likers.add(uid);
      }
    }
    for (const uid of p.endorsedBy) {
      if (uid !== userId) {
        endorsementsReceived++;
        endorsers.add(uid);
      }
    }
  }
  const commentsOnMine = comments.filter(
    (c) => myPostIds.has(c.postId) && c.authorId !== userId
  );
  const commenters = new Set(commentsOnMine.map((c) => c.authorId));
  const savesReceived = boards
    .filter((b) => b.ownerId !== userId)
    .reduce(
      (acc, b) => acc + b.postIds.filter((id) => myPostIds.has(id)).length,
      0
    );
  return {
    userId,
    likesReceived,
    commentsReceived: commentsOnMine.length,
    endorsementsReceived,
    savesReceived,
    uniqueLikers: likers.size,
    uniqueCommenters: commenters.size,
    uniqueEndorsers: endorsers.size,
  };
}

export type NetworkMetrics = {
  userCount: number;
  edgeCount: number;
  meanDegree: number;
  isolates: number;
  reciprocityRate: number;
  degreeHistogram: Record<number, number>;
};

/**
 * Friend-graph shape. We treat `users[i].friends` as a directed edge from
 * users[i] to each target; a "reciprocated" edge is one where both ends list
 * each other. Reciprocity is reported as (reciprocated directed edges) /
 * (directed edges), so 1.0 means a fully mutual graph.
 */
export function computeNetworkMetrics(users: User[]): NetworkMetrics {
  const idSet = new Set(users.map((u) => u.id));
  let edgeCount = 0;
  let reciprocated = 0;
  let isolates = 0;
  const degreeHistogram: Record<number, number> = {};
  const friendsByUser = new Map<string, Set<string>>();
  for (const u of users) {
    const validFriends = u.friends.filter((f) => idSet.has(f) && f !== u.id);
    friendsByUser.set(u.id, new Set(validFriends));
    edgeCount += validFriends.length;
    if (validFriends.length === 0) isolates++;
    degreeHistogram[validFriends.length] =
      (degreeHistogram[validFriends.length] ?? 0) + 1;
  }
  for (const [uid, friends] of friendsByUser) {
    for (const f of friends) {
      if (friendsByUser.get(f)?.has(uid)) reciprocated++;
    }
  }
  return {
    userCount: users.length,
    edgeCount,
    meanDegree: users.length === 0 ? 0 : edgeCount / users.length,
    isolates,
    reciprocityRate: edgeCount === 0 ? 0 : reciprocated / edgeCount,
    degreeHistogram,
  };
}

export type TagUsage = {
  tag: string;
  postCount: number;
  uniqueAuthors: number;
};

/**
 * Frequency + author breadth per tag — surfaces which topics catch on broadly
 * vs. which are dominated by a single power-user.
 */
export function computeTagUsage(posts: Post[]): TagUsage[] {
  const byTag = new Map<string, { count: number; authors: Set<string> }>();
  for (const p of posts) {
    for (const t of p.tags ?? []) {
      const e = byTag.get(t) ?? { count: 0, authors: new Set<string>() };
      e.count++;
      e.authors.add(p.authorId);
      byTag.set(t, e);
    }
  }
  return Array.from(byTag.entries())
    .map(([tag, e]) => ({
      tag,
      postCount: e.count,
      uniqueAuthors: e.authors.size,
    }))
    .sort((a, b) => b.postCount - a.postCount);
}

export type PlacePopularity = {
  locationName: string;
  lat: number;
  lng: number;
  postCount: number;
  endorsementCount: number;
  uniqueAuthors: number;
};

/**
 * Same place is keyed by 4-decimal-place lat/lng (~10m). Matches the way
 * the map clusters pins.
 */
export function computePlacePopularity(posts: Post[]): PlacePopularity[] {
  const byKey = new Map<
    string,
    {
      locationName: string;
      lat: number;
      lng: number;
      postCount: number;
      endorsementCount: number;
      authors: Set<string>;
    }
  >();
  for (const p of posts) {
    const key = `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`;
    const e =
      byKey.get(key) ?? {
        locationName: p.locationName,
        lat: p.lat,
        lng: p.lng,
        postCount: 0,
        endorsementCount: 0,
        authors: new Set<string>(),
      };
    e.postCount++;
    e.endorsementCount += p.endorsedBy.length;
    e.authors.add(p.authorId);
    byKey.set(key, e);
  }
  return Array.from(byKey.values())
    .map(({ authors, ...rest }) => ({ ...rest, uniqueAuthors: authors.size }))
    .sort((a, b) => b.postCount - a.postCount);
}

export type EventSummary = {
  totalEvents: number;
  uniqueUsers: number;
  uniqueSessions: number;
  countsByType: Record<EventType, number>;
  sessionsPerUser: Record<string, number>;
};

const EMPTY_TYPE_COUNTS: Record<EventType, number> = {
  session_start: 0,
  screen_view: 0,
  search: 0,
  filter_apply: 0,
  post_create: 0,
  post_update: 0,
  post_delete: 0,
  post_like: 0,
  post_unlike: 0,
  post_endorse: 0,
  post_unendorse: 0,
  comment_create: 0,
  board_create: 0,
  board_save: 0,
  board_unsave: 0,
  board_collab_add: 0,
  board_collab_remove: 0,
  friend_add: 0,
  friend_remove: 0,
};

/**
 * Rolls a raw event stream up into counts. Use this after exporting the
 * `analytics_events` collection — see METRICS.md for the export workflow.
 */
export function summarizeEvents(events: AnalyticsEvent[]): EventSummary {
  const countsByType: Record<EventType, number> = { ...EMPTY_TYPE_COUNTS };
  const users = new Set<string>();
  const sessions = new Set<string>();
  const sessionsByUser = new Map<string, Set<string>>();
  for (const ev of events) {
    countsByType[ev.type] = (countsByType[ev.type] ?? 0) + 1;
    if (ev.userId) {
      users.add(ev.userId);
      const set = sessionsByUser.get(ev.userId) ?? new Set<string>();
      set.add(ev.sessionId);
      sessionsByUser.set(ev.userId, set);
    }
    sessions.add(ev.sessionId);
  }
  const sessionsPerUser: Record<string, number> = {};
  for (const [uid, set] of sessionsByUser) sessionsPerUser[uid] = set.size;
  return {
    totalEvents: events.length,
    uniqueUsers: users.size,
    uniqueSessions: sessions.size,
    countsByType,
    sessionsPerUser,
  };
}

/**
 * Convenience roll-up that joins everything together: for each known user,
 * their activity, their reach, and (if events are supplied) their session
 * count. Handy for a quick "leaderboard" CSV.
 */
export function computeUserSummaries(
  users: User[],
  posts: Post[],
  comments: Comment[],
  boards: Board[],
  events: AnalyticsEvent[] = []
) {
  const summary = summarizeEvents(events);
  return users.map((u) => ({
    userId: u.id,
    username: u.username,
    activity: computeUserActivity(u.id, posts, comments, boards),
    reach: computeUserReach(u.id, posts, comments, boards),
    friendCount: u.friends.length,
    sessions: summary.sessionsPerUser[u.id] ?? 0,
  }));
}
