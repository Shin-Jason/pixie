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

**Feed**
- Friend-network feed (only posts by you and your friends)
- Sort by recent / most liked / most recommended
- Search across title, location, notes, tags, and friends
- Tag filter bar shared with Map; tag chips on a post jump to Feed with that tag selected

**Map**
- Leaflet + OpenStreetMap, single-hue moss color ramp by post count at a place
  (1 / 2–3 / 4+) with size scaling
- Recommended places carry a gold star inside the pin
- Year-range filter + tag filter (shared with Feed)
- Multi-post pins open a cluster popup; place name links to `/place/:latlng`

**Posts**
- New post: title, location name, tap-to-set coordinates on a mini map, multi-photo
  upload (Firebase Storage), tag friends, topic chips (search/create custom), notes
- Post detail: photo grid, location chip → map, like, comment, **save**, **recommend
  this spot** (optional 80-char note), inline endorser list with notes
- Recommended-by panel respects privacy: in-network endorsers shown by username +
  their note; everyone else collapses into "+ N people outside your network"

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

**User profiles**
- Name, username, bio, avatar, friend count, post count
- Toggle "chronological feed" / "map view" of that user's posts
- Public boards row; add / remove friend

**Activity (notifications)**
- Bottom-nav tab with unread dot
- Surfaces: comments on your posts, recommendations of your posts (with note),
  tags of you, saves of your posts to public boards, board-collaborator invites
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
  so changes propagate live across clients.
- **Storage** — uploaded photos live under `posts/{uid}/{ts}/{filename}`.

Privacy note: the friends-only feed filter and out-of-network endorser hiding are
enforced **client-side**. For real production use, those checks should be moved
into Firestore security rules.

## Project structure

```
app/
  src/
    firebase.ts          Firebase init (auth, db, storage)
    data/
      AuthProvider.tsx   firebaseUser + pixieUser + loading
      store.tsx          Firestore-backed StoreProvider + useStore
      types.ts           User, Post, Comment, Board, NotificationItem
      tags.ts            default tags + color helper
    components/          AppShell, Avatar, BottomNav, PostCard, BoardCard/Cover/Picker,
                         SaveButton, TagFilterBar, TagPicker, TagPill, UserPostsView,
                         BookmarkIcon, PublicBoardsRow, util
    screens/
      Login.tsx          Google + email/password
      PickUsername.tsx   first-sign-in profile setup
      Feed.tsx           home feed
      MapView.tsx        clustered map with year + tag filters
      NewPost.tsx        post creation
      PostDetail.tsx     post + recommend/note + comments
      PlaceDetail.tsx    all posts at one location
      Profile.tsx        self profile + friends/privacy/settings
      UserProfile.tsx    another user's profile
      Boards.tsx         all your boards
      BoardDetail.tsx    single board + posts + collaborator management
      Notifications.tsx  activity inbox
    App.tsx              router + auth gating
    main.tsx             entry
```
