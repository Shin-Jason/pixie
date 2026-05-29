import { describe, it, expect } from "vitest";
import {
  computeUserActivity,
  computeUserReach,
  computeNetworkMetrics,
  computeTagUsage,
  computePlacePopularity,
  computeUserSummaries,
  summarizeEvents,
  type AnalyticsEvent,
} from "./metrics";
import type { Board, Comment, Post, User } from "./types";

// ─── Fixtures ─────────────────────────────────────────────────────────────
//
// A tiny "social graph" with three users (alice, bob, carol):
//   alice <-> bob          (reciprocated)
//   alice  -> carol        (one-way; carol has not friended back)
//
// Posts:
//   p1: alice authored, liked by bob & carol, endorsed by bob (with note)
//   p2: alice authored, liked by bob
//   p3: bob authored, liked by alice, endorsed by carol (no note)
//   p4: carol authored, no engagement
//
// Comments:
//   c1: bob comments on p1, c2: carol on p1, c3: alice on p3 (own friend), c4: alice on p2 (own post)
//
// Boards:
//   b1: alice's default "Saved" — empty
//   b2: bob's public board "Eats" with p1
//   b3: carol's private board "Trips" with p2 and p3

const users: User[] = [
  {
    id: "alice",
    username: "alice",
    name: "Alice",
    avatarColor: "#1",
    friends: ["bob", "carol"],
  },
  {
    id: "bob",
    username: "bob",
    name: "Bob",
    avatarColor: "#2",
    friends: ["alice"],
  },
  {
    id: "carol",
    username: "carol",
    name: "Carol",
    avatarColor: "#3",
    friends: [],
  },
];

const posts: Post[] = [
  {
    id: "p1",
    authorId: "alice",
    title: "Brunch",
    locationName: "Cafe A",
    lat: 37.4275,
    lng: -122.1697,
    notes: "",
    photos: [],
    taggedUserIds: [],
    tags: ["food", "brunch"],
    createdAt: 100,
    likedBy: ["bob", "carol"],
    endorsedBy: ["bob"],
    endorsementMeta: { bob: { createdAt: 105, note: "Best omelette" } },
  },
  {
    id: "p2",
    authorId: "alice",
    title: "Walk",
    locationName: "Lake B",
    lat: 37.5,
    lng: -122.2,
    notes: "",
    photos: [],
    taggedUserIds: [],
    tags: ["outdoors"],
    createdAt: 200,
    likedBy: ["bob"],
    endorsedBy: [],
  },
  {
    id: "p3",
    authorId: "bob",
    title: "Coffee",
    locationName: "Cafe A",
    lat: 37.4275,
    lng: -122.1697,
    notes: "",
    photos: [],
    taggedUserIds: [],
    tags: ["food", "coffee"],
    createdAt: 300,
    likedBy: ["alice"],
    endorsedBy: ["carol"],
    endorsementMeta: { carol: { createdAt: 305 } },
  },
  {
    id: "p4",
    authorId: "carol",
    title: "Hike",
    locationName: "Trail C",
    lat: 37.6,
    lng: -122.3,
    notes: "",
    photos: [],
    taggedUserIds: [],
    tags: ["outdoors"],
    createdAt: 400,
    likedBy: [],
    endorsedBy: [],
  },
];

const comments: Comment[] = [
  { id: "c1", postId: "p1", authorId: "bob", text: "yum", createdAt: 110 },
  { id: "c2", postId: "p1", authorId: "carol", text: "looks great", createdAt: 120 },
  { id: "c3", postId: "p3", authorId: "alice", text: "let's go", createdAt: 310 },
  { id: "c4", postId: "p2", authorId: "alice", text: "self note", createdAt: 210 },
];

const boards: Board[] = [
  {
    id: "b1",
    ownerId: "alice",
    name: "Saved",
    visibility: "private",
    collaboratorIds: [],
    postIds: [],
    postAddedAt: {},
    createdAt: 50,
    isDefault: true,
  },
  {
    id: "b2",
    ownerId: "bob",
    name: "Eats",
    visibility: "public",
    collaboratorIds: [],
    postIds: ["p1"],
    postAddedAt: { p1: 150 },
    createdAt: 130,
  },
  {
    id: "b3",
    ownerId: "carol",
    name: "Trips",
    visibility: "private",
    collaboratorIds: [],
    postIds: ["p2", "p3"],
    postAddedAt: { p2: 250, p3: 350 },
    createdAt: 220,
  },
];

// ─── computeUserActivity ──────────────────────────────────────────────────

describe("computeUserActivity", () => {
  it("counts alice's outbound actions", () => {
    const a = computeUserActivity("alice", posts, comments, boards);
    expect(a).toEqual({
      userId: "alice",
      postsCreated: 2, // p1, p2
      commentsAuthored: 2, // c3, c4
      likesGiven: 1, // liked p3
      endorsementsGiven: 0,
      endorsementsWithNote: 0,
      savesMade: 0, // default board is empty
      boardsCreated: 0, // only has the default
    });
  });

  it("counts bob's outbound actions including a board save and a noted endorsement", () => {
    const a = computeUserActivity("bob", posts, comments, boards);
    expect(a.postsCreated).toBe(1);
    expect(a.commentsAuthored).toBe(1);
    expect(a.likesGiven).toBe(2); // liked p1, p2
    expect(a.endorsementsGiven).toBe(1); // p1
    expect(a.endorsementsWithNote).toBe(1);
    expect(a.savesMade).toBe(1); // b2 has p1
    expect(a.boardsCreated).toBe(1); // b2 (non-default)
  });

  it("returns zeros for an unknown user", () => {
    const a = computeUserActivity("ghost", posts, comments, boards);
    expect(a).toEqual({
      userId: "ghost",
      postsCreated: 0,
      commentsAuthored: 0,
      likesGiven: 0,
      endorsementsGiven: 0,
      endorsementsWithNote: 0,
      savesMade: 0,
      boardsCreated: 0,
    });
  });
});

// ─── computeUserReach ─────────────────────────────────────────────────────

describe("computeUserReach", () => {
  it("counts inbound engagement on alice's posts", () => {
    const r = computeUserReach("alice", posts, comments, boards);
    // p1 likes from bob+carol = 2, p2 likes from bob = 1
    expect(r.likesReceived).toBe(3);
    expect(r.uniqueLikers).toBe(2);
    // p1 endorsed by bob
    expect(r.endorsementsReceived).toBe(1);
    expect(r.uniqueEndorsers).toBe(1);
    // comments on alice's posts authored by NOT alice: c1, c2 on p1
    expect(r.commentsReceived).toBe(2);
    expect(r.uniqueCommenters).toBe(2);
    // saves of alice's posts by OTHERS: b2 saved p1, b3 saved p2 → 2
    expect(r.savesReceived).toBe(2);
  });

  it("ignores self-likes / self-comments / self-saves", () => {
    // Alice commented on her own p2 (c4); that should not count as comment received.
    const r = computeUserReach("alice", posts, comments, boards);
    expect(r.commentsReceived).toBe(2);
  });

  it("returns zero reach for a user with no posts", () => {
    const r = computeUserReach("ghost", posts, comments, boards);
    expect(r.likesReceived).toBe(0);
    expect(r.commentsReceived).toBe(0);
    expect(r.endorsementsReceived).toBe(0);
    expect(r.savesReceived).toBe(0);
  });
});

// ─── computeNetworkMetrics ────────────────────────────────────────────────

describe("computeNetworkMetrics", () => {
  it("reports edges, isolates, and reciprocity for the fixture graph", () => {
    const n = computeNetworkMetrics(users);
    // edges: alice→bob, alice→carol, bob→alice = 3
    expect(n.edgeCount).toBe(3);
    expect(n.userCount).toBe(3);
    expect(n.meanDegree).toBeCloseTo(1, 5);
    // reciprocated: alice↔bob (2 directed); alice→carol not reciprocated
    expect(n.reciprocityRate).toBeCloseTo(2 / 3, 5);
    // carol has 0 friends → 1 isolate
    expect(n.isolates).toBe(1);
    expect(n.degreeHistogram).toEqual({ 0: 1, 1: 1, 2: 1 });
  });

  it("ignores friend entries that point at non-existent users", () => {
    const withGhost: User[] = [
      { ...users[0], friends: ["bob", "ghost"] },
      users[1],
      users[2],
    ];
    const n = computeNetworkMetrics(withGhost);
    // alice→bob still counted, alice→ghost dropped
    expect(n.edgeCount).toBe(2);
  });

  it("handles an empty user list", () => {
    const n = computeNetworkMetrics([]);
    expect(n).toEqual({
      userCount: 0,
      edgeCount: 0,
      meanDegree: 0,
      isolates: 0,
      reciprocityRate: 0,
      degreeHistogram: {},
    });
  });
});

// ─── computeTagUsage ──────────────────────────────────────────────────────

describe("computeTagUsage", () => {
  it("ranks tags by post count and reports author breadth", () => {
    const usage = computeTagUsage(posts);
    const food = usage.find((t) => t.tag === "food")!;
    const outdoors = usage.find((t) => t.tag === "outdoors")!;
    expect(food.postCount).toBe(2); // p1, p3
    expect(food.uniqueAuthors).toBe(2); // alice, bob
    expect(outdoors.postCount).toBe(2); // p2, p4
    expect(outdoors.uniqueAuthors).toBe(2);
    expect(usage[0].postCount).toBeGreaterThanOrEqual(usage[1].postCount);
  });
});

// ─── computePlacePopularity ───────────────────────────────────────────────

describe("computePlacePopularity", () => {
  it("clusters posts at the same lat/lng (4 decimals)", () => {
    const places = computePlacePopularity(posts);
    const cafeA = places.find((p) => p.locationName === "Cafe A")!;
    // p1 and p3 share Cafe A coordinates
    expect(cafeA.postCount).toBe(2);
    expect(cafeA.uniqueAuthors).toBe(2);
    expect(cafeA.endorsementCount).toBe(2); // 1 from p1.bob + 1 from p3.carol
  });

  it("returns one entry per distinct location", () => {
    const places = computePlacePopularity(posts);
    // Cafe A, Lake B, Trail C
    expect(places).toHaveLength(3);
  });
});

// ─── summarizeEvents ──────────────────────────────────────────────────────

describe("summarizeEvents", () => {
  const events: AnalyticsEvent[] = [
    {
      type: "session_start",
      userId: "alice",
      sessionId: "s1",
      props: {},
      clientTs: 1,
    },
    {
      type: "screen_view",
      userId: "alice",
      sessionId: "s1",
      props: { path: "/" },
      clientTs: 2,
    },
    {
      type: "screen_view",
      userId: "alice",
      sessionId: "s1",
      props: { path: "/map" },
      clientTs: 3,
    },
    {
      type: "session_start",
      userId: "alice",
      sessionId: "s2",
      props: {},
      clientTs: 1000,
    },
    {
      type: "session_start",
      userId: "bob",
      sessionId: "s3",
      props: {},
      clientTs: 1100,
    },
    {
      type: "post_create",
      userId: "bob",
      sessionId: "s3",
      props: { postId: "p_new" },
      clientTs: 1200,
    },
  ];

  it("rolls up totals and per-user session counts", () => {
    const s = summarizeEvents(events);
    expect(s.totalEvents).toBe(6);
    expect(s.uniqueUsers).toBe(2);
    expect(s.uniqueSessions).toBe(3);
    expect(s.countsByType.screen_view).toBe(2);
    expect(s.countsByType.session_start).toBe(3);
    expect(s.countsByType.post_create).toBe(1);
    expect(s.sessionsPerUser).toEqual({ alice: 2, bob: 1 });
  });

  it("returns zero-filled type counts on an empty stream", () => {
    const s = summarizeEvents([]);
    expect(s.totalEvents).toBe(0);
    expect(s.uniqueUsers).toBe(0);
    expect(s.countsByType.post_like).toBe(0);
    expect(s.countsByType.session_start).toBe(0);
  });

  it("zero-fills every declared EventType (regression: forgetting to add a new key to EMPTY_TYPE_COUNTS)", () => {
    const s = summarizeEvents([]);
    const expectedTypes = [
      "session_start",
      "screen_view",
      "search",
      "filter_apply",
      "post_create",
      "post_update",
      "post_delete",
      "post_like",
      "post_unlike",
      "post_endorse",
      "post_unendorse",
      "comment_create",
      "board_create",
      "board_save",
      "board_unsave",
      "board_collab_add",
      "board_collab_remove",
      "friend_add",
      "friend_remove",
    ];
    for (const t of expectedTypes) {
      expect(s.countsByType).toHaveProperty(t, 0);
    }
    expect(Object.keys(s.countsByType).sort()).toEqual([...expectedTypes].sort());
  });
});

// ─── computeUserSummaries ─────────────────────────────────────────────────

describe("computeUserSummaries", () => {
  it("joins activity, reach, friend count and session count per user", () => {
    const events: AnalyticsEvent[] = [
      { type: "session_start", userId: "alice", sessionId: "s1", props: {}, clientTs: 1 },
      { type: "session_start", userId: "alice", sessionId: "s2", props: {}, clientTs: 2 },
    ];
    const out = computeUserSummaries(users, posts, comments, boards, events);
    const alice = out.find((r) => r.userId === "alice")!;
    expect(alice.activity.postsCreated).toBe(2);
    expect(alice.reach.likesReceived).toBe(3);
    expect(alice.friendCount).toBe(2);
    expect(alice.sessions).toBe(2);
    const carol = out.find((r) => r.userId === "carol")!;
    expect(carol.sessions).toBe(0);
  });
});
