# Pixie

A geo-located photo-sharing platform for friends. Discover what people you know
have done in a place, post your own spots, and save ideas for trips.

> CS 278 final project · React + TypeScript + Vite + Leaflet · Firebase backend.

## Run it

Requires Node 18+.

```bash
cd app
npm install
npm run dev      # http://localhost:5173
npm run build    # production build (verifies type-check)
npm test         # run the test suite (Vitest)
```

The Firebase project config is committed in [app/src/firebase.ts](app/src/firebase.ts) — no `.env` setup needed. Sign in with Google or email/password; first sign-in routes through a username picker before landing on the feed.

## Tests

```bash
cd app
npm test          # one-shot run (used in CI / before pushing)
npm run test:watch  # re-run on file save
```

Tests live next to the code they cover (`*.test.ts`), and are powered by
[Vitest](https://vitest.dev/). The current suite focuses on the analytics
compute functions in [app/src/data/metrics.ts](app/src/data/metrics.ts) —
see [METRICS.md](METRICS.md) for what's being measured and why.

## Analytics

User-interaction metrics are documented in **[METRICS.md](METRICS.md)** —
event log schema, the metric catalog, how to read it back through the
Firebase Console, and how to run the same compute functions against an
exported snapshot for the class writeup.

## Features

**Feed & Map** (one screen, two views)
- **Scope toggle — My network / Everyone:** "My network" shows posts by you and
  your friends; "Everyone" also surfaces every **public** post. Applies to both
  the map and the grid.
- **Map view:** Leaflet + OpenStreetMap. Centers on your location on load (with
  permission; falls back to the Bay Area). Pins come in three clear categories —
  **Spot** (moss dot), **Recommended** (amber star — has ≥1 endorsement), and
  **Trending** (clay flame — posted recently with high engagement). Multi-post
  places show a count badge and open a cluster popup. The search box acts as an
  **area search**: type "Palo Alto" and the map flies there.
- **Grid view:** square photo grid, each cell tagged with the author's avatar +
  name. The search box here filters across title, location, notes, tags, and
  friends.
- Year-range + tag filters; the filtered count shows under the tag bar. Tag chips
  on a post jump to the feed with that tag selected.

**Posts**
- New post: title, location name, **place search + tap/drag the pin** on a mini
  map, multi-photo upload (Firebase Storage), tag friends, topic chips, notes,
  and a **visibility** choice — **Friends** (network only, default) or **Public**.
- Post detail: photo grid with **tap-to-open full-screen lightbox**, location
  chip → map, like, comment (**with single-level replies**), **save**, **recommend
  this spot** (optional 80-char note), inline endorser list with notes.
- **Edit / delete your own posts** (delete also cleans up your comments and board
  references); authors see a visibility badge on their own spots.
- Recommended-by panel respects privacy: in-network endorsers shown by username +
  their note; everyone else collapses into "+ N people outside your network".

**Boards (Save for later)**
- Bookmark on any post → board picker bottom sheet
- Each user has a default "Saved" board; create more for trip planning, themed lists, etc.
- Per-board visibility: **private**, **shared** (with collaborator friends), **public**
- Public boards appear on the owner's profile
- Collaborators can save/unsave; only the owner can rename, set visibility, manage
  collaborators, or delete

**Place detail** (`/place/:latlng`)
- All posts at a single location, plus post count, total recommendations, and
  contributor avatars

**Friends & requests**
- Adding a friend sends a **request** the recipient accepts or declines (no more
  instant add). Friendship is modeled symmetrically — see Backend below.
- Profile → Friends: incoming requests, sent requests, current friends, a
  **search** box, and **"People you may know"** suggestions ranked by mutual
  friends.
- Mutual-friend counts shown on profiles and suggestions.

**User profiles**
- Name, username, bio, avatar, friend count, post count, mutual-friend count
- Toggle "chronological feed" / "map view" of that user's posts
- Public boards row; friend-request button reflecting state (Add / Request sent /
  Accept / Friends)

**Activity (notifications)**
- Bottom-nav tab with unread dot
- Surfaces: **friend requests** (with inline Accept / Decline), comments on your
  posts, recommendations of your posts (with note), tags of you, saves of your
  posts to public boards, board-collaborator invites
- Tap a notification to jump to the relevant post or board

**Design**
- Mobile-first, responsive, max-width single column
- Editorial palette: cream backgrounds, deep moss + warm clay accents, Fraunces serif
  for display + Inter for body
- Floating pill bottom nav

## Backend

Firebase (project `trail-674d5`):

- **Auth** — Google sign-in + email/password. Auth state is wired through
  [app/src/data/AuthProvider.tsx](app/src/data/AuthProvider.tsx).
- **Firestore** — `users`, `posts`, `comments`, `boards` collections. The store
  ([app/src/data/store.tsx](app/src/data/store.tsx)) subscribes via `onSnapshot`,
  so changes propagate live across clients. Notable fields added over time:
  `Post.visibility` (`public` | `friends`, missing = friends), `Comment.parentId`
  (single-level reply threading), and friend-request state on the user doc
  (`outgoingRequests`, `declinedRequests`, `removedFriends`).
- **Storage** — uploaded photos live under `posts/{uid}/{ts}/{i}-{filename}`.

**Friendship model:** Firestore rules only let each user write their *own* doc, so
a friendship can't be written to both sides atomically. It's modeled
**symmetrically** instead — A and B are friends if either lists the other in
`friends`, minus anyone either side put in `removedFriends`. Sending a request
adds the target to the sender's `outgoingRequests`; accepting adds the sender to
the accepter's `friends`. Always read friendship through the store helpers
(`areFriends` / `friendIdsOf` / `friendStatus`), never `user.friends` directly.

Privacy note: the network/public scoping, friends-only filter, and out-of-network
endorser hiding are enforced **client-side**. A post opened by direct URL still
loads regardless of visibility (Firestore reads are open). For production these
checks should move into Firestore security rules.

## Project structure

```
app/
  src/
    firebase.ts          Firebase init (auth, db, storage)
    data/
      AuthProvider.tsx   firebaseUser + pixieUser + loading
      store.tsx          Firestore-backed StoreProvider + useStore
      types.ts           User, Post (+ visibility), Comment (+ parentId), Board, NotificationItem
      tags.ts            default tags + color helper
      geocode.ts         Nominatim (OpenStreetMap) place-search helper
      metrics.ts         analytics event log + pure compute functions
    components/          AppShell, Avatar, BottomNav, PostCard, BoardCard/Cover/Picker,
                         SaveButton, TagFilterBar, TagPicker, TagPill, UserPostsView,
                         BookmarkIcon, PublicBoardsRow, util
    screens/
      Login.tsx          Google + email/password
      PickUsername.tsx   first-sign-in profile setup
      Feed.tsx           home feed — map + grid views, scope toggle, pins, area search
      NewPost.tsx        post create & edit (/new and /edit/:id): map pin, place search, photos, visibility
      PostDetail.tsx     post + lightbox + recommend/note + comments/replies + edit/delete
      PlaceDetail.tsx    all posts at one location
      Profile.tsx        self profile + friends/requests/suggestions/privacy/settings
      UserProfile.tsx    another user's profile + friend-request button
      Boards.tsx         all your boards
      BoardDetail.tsx    single board + posts + collaborator management
      Notifications.tsx  activity inbox (incl. friend requests)
    App.tsx              router + auth gating
    main.tsx             entry
```
