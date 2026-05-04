# Trail

A geo-located photo-sharing platform for friends. Discover what people you know
have done in a place, post your own spots, and save ideas for trips.

> CS 278 final project · React + TypeScript + Vite + Leaflet · prototype only.

## Run it

Requires Node 18+.

```bash
cd app
npm install
npm run dev      # http://localhost:5173
npm run build    # production build (verifies type-check)
```

## Features

**Feed**
- Friend-network feed (only posts by you and your friends)
- Sort by recent / most liked / most recommended
- Search across title, location, notes, tags, and friends
- Tag filter bar — selected tags pin to the front and show a clear active state with an `×`
- Tag selection is shared across Feed and Map; clicking any tag chip on a post jumps to Feed with that tag selected

**Map**
- Leaflet + OpenStreetMap, single-hue moss color ramp by post count at a place
  (1 / 2–3 / 4+) with size scaling — distinguishable at a glance
- Recommended places carry a gold star inside the pin
- Year-range filter (from / to dropdowns)
- Tag filter (shared with Feed)
- Click a multi-post pin → cluster popup with all posts at that location
- Place name in popup → `/place/:latlng` (place detail screen)

**Posts**
- New post flow: title, location description, tap-to-set coordinates on a mini map,
  photo upload (multi), tag friends, tag with topic chips (search/create custom), notes
- Post detail: photo grid, location chip → map, like, comment, **save**, **recommend
  this spot** (with optional 80-char note), inline endorser list with notes
- Recommended-by panel respects privacy: in-network endorsers shown by username +
  their note; everyone else collapses into "+ N people outside your network"

**Boards (Save for later)**
- Bookmark icon on every post → board picker bottom sheet
- Each user has a default "Saved" board; create more for trip planning, themed lists, etc.
- Visibility per board: **private**, **shared** (with collaborator friends), **public**
- Public boards appear on the owner's profile
- Collaborators can save/unsave to a shared board; only the owner can rename, set
  visibility, manage collaborators, or delete

**Place detail** (`/place/:latlng`)
- All posts at a single location, plus stats (post count, total recommendations,
  contributor count) and a contributor avatar stack

**User profiles**
- Name, username, bio, avatar (optional), friend count, post count
- Toggle "chronological feed" / "map view" of that user's posts
- Public boards row
- Add / remove friend (your own profile shows the same dual view + settings)

**Activity (notifications)**
- Bottom-nav tab with unread dot
- Surfaces: comments on your posts, recommendations of your posts (with the note),
  tags of you, saves of your posts to public boards, board-collaborator invites
- Tap a notification to jump to the relevant post or board

**Design**
- Mobile-first, responsive, max-width single column
- Editorial palette: cream backgrounds, deep moss + warm clay accents, Fraunces serif
  for display + Inter for body
- Floating pill bottom nav

## What's mocked vs. real

This is a **prototype**. There is no backend; everything runs in the browser:

- **Storage**: all state (users, posts, comments, boards, recommendations, custom
  tags, notification read-state) is persisted to `localStorage` under `geofeed.v5`.
  No server, no auth, no real network calls.
- **Auth**: there is no login. Switch which user you're "viewing as" via
  Profile → Settings → "View as" dropdown.
- **Photo upload**: file picker reads the image as a data URL — no cloud storage.
  Existing seed photos are hot-linked from Unsplash.
- **Coordinates from photo metadata**: not implemented. Set the location by tapping
  the inline map in the New Post form.
- **Notifications**: derived from existing data each render; no push, no email,
  no server-side fan-out.
- **Real-time**: none. There is no other client to sync with.
- **Friend graph growth**: only via the in-app toggle; no invites, no search-by-name,
  no friend-of-friend suggestions.
- **Privacy enforcement**: the friends-only filter and out-of-network endorser
  hiding are enforced client-side only — fine for a prototype, would need a real
  backend to be trustworthy.
- **The "must post to view map" gate** mentioned in the design doc is intentionally
  off for demo purposes.

## Reset / explore

If you change the seed data or want a fresh start:

1. Open the app
2. Profile → Settings → "Reset demo data"

The seed includes 5 users with friendships, 27 posts spanning 2023–2026 across the
Bay Area, several multi-post locations (to demo clusters), recommendation notes,
and example boards (`Saved`, `SF Day Trip`, `Bay Area Outdoors`, `Cafe Tour`,
`Dog-Friendly Spots`).

## Project structure

```
app/
  src/
    components/        Avatar, BottomNav, BoardCard/Cover/Picker, PostCard,
                       SaveButton, TagFilterBar, TagPicker, TagPill,
                       UserPostsView, BookmarkIcon, util
    data/
      seed.ts          users, posts, comments, boards, endorsement notes
      store.tsx        StoreProvider + useStore (localStorage-backed mock backend)
      tags.ts          default tags + color helper
      types.ts         User, Post, Comment, Board, Notification, EndorsementMeta
    screens/
      Feed.tsx         home feed
      MapView.tsx      clustered map with year + tag filters
      NewPost.tsx      post creation form
      PostDetail.tsx   single post + recommend/note + comments
      PlaceDetail.tsx  all posts at a single location
      Profile.tsx      self profile + friends/privacy/settings
      UserProfile.tsx  another user's profile
      Boards.tsx       all your boards
      BoardDetail.tsx  single board + posts + collaborator management
      Notifications.tsx activity inbox
    App.tsx            router
    main.tsx           entry
```
