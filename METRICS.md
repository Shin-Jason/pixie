# Pixie · Metrics & Analytics

Source of truth for what we track, why, and how to read it back for the
CS 278 social-computing writeup. Update this file whenever you add or
change a metric or event.

- **State** lives in Firestore (`users`, `posts`, `comments`, `boards`) — captures *what users have done*.
- **Events** live in `analytics_events` (new) — captures *what users did during a session* (navigation, search, filter use, plus a timestamped copy of every state-changing action).
- **Compute functions** in [app/src/data/metrics.ts](app/src/data/metrics.ts) are pure and unit-tested ([metrics.test.ts](app/src/data/metrics.test.ts)). Run them in-app or offline against an export.
- Tests: `cd app && npm test`.

## ⚠️ Required Firestore rule — events are NOT captured without it

As of the last check, the Firestore security rules **deny all writes to
`analytics_events`**, so `logEvent` fails silently on every call (it catches
the error and `console.warn`s — see [metrics.ts](app/src/data/metrics.ts)) and
**the collection is empty**. The instrumentation is fully wired up; the data
just isn't landing. Until the rule below is published, every metric computes to
zero.

Fix (project owner — Firebase Console → Firestore → Rules → add inside
`service cloud.firestore`):

```
match /analytics_events/{eventId} {
  // Append-only: any signed-in client may record an event, nobody may read,
  // edit, or delete from the client. Analysis happens via the Console or the
  // Admin SDK, which bypass these rules.
  allow create: if request.auth != null;
  allow read, update, delete: if false;
}
```

After publishing, re-run `node app/scripts/probe-metrics.mjs` to confirm writes
land and the collection starts filling. (If you want an in-app admin dashboard
that reads events live, also `allow read: if request.auth != null;` — but the
writeup workflow below uses Console/Admin SDK, which don't need it.)

## Questions we want to answer

- Do people post more when they have more friends? (network effect on contribution)
- How reciprocal is the friend graph? Who are bridges vs. consumers?
- Are recommendations real social signals (notes, from friends) or just clicks?
- Which tags cross authors vs. stay one-person hobbies?
- How does engagement on a post correlate with the author's friend count?

## Metric catalog

All functions live in [app/src/data/metrics.ts](app/src/data/metrics.ts).

| Function | Returns | Notes |
|---|---|---|
| `computeUserActivity(uid, posts, comments, boards)` | `postsCreated`, `commentsAuthored`, `likesGiven`, `endorsementsGiven`, `endorsementsWithNote`, `savesMade`, `boardsCreated` | Outbound actions. `boardsCreated` excludes the auto-created default "Saved" board. |
| `computeUserReach(uid, posts, comments, boards)` | `likesReceived`, `commentsReceived`, `endorsementsReceived`, `savesReceived`, `uniqueLikers`, `uniqueCommenters`, `uniqueEndorsers` | Inbound from *others* only. `uniqueX` vs. raw matters: 10 likes from 1 person ≠ 10 likes from 10 people. |
| `computeNetworkMetrics(users)` | `userCount`, `edgeCount`, `meanDegree`, `isolates`, `reciprocityRate`, `degreeHistogram` | `friends[]` treated as directed edges. `reciprocityRate = 1.0` means fully mutual. Unknown ids dropped. |
| `computeTagUsage(posts)` | `[{ tag, postCount, uniqueAuthors }]` sorted by `postCount` desc | High `postCount` + low `uniqueAuthors` = personal label; vice versa = real shared topic. |
| `computePlacePopularity(posts)` | `[{ locationName, lat, lng, postCount, endorsementCount, uniqueAuthors }]` | Clustered by lat/lng to 4 decimals (~10 m), same as the map pins. |
| `summarizeEvents(events)` | `totalEvents`, `uniqueUsers`, `uniqueSessions`, `countsByType` (zero-filled), `sessionsPerUser` | `sessionsPerUser` is the return-visit proxy. |
| `computeUserSummaries(users, posts, comments, boards, events?)` | Per-user join of activity + reach + friend count + sessions | One-row-per-user; dump to CSV for the writeup. |

## Event log

Each `analytics_events` doc:

```ts
{ type: EventType, userId: string|null, sessionId: string,
  props: { ... }, clientTs: number, serverTs: Timestamp }
```

`sessionId` is created once per browser session in `sessionStorage`. Use
`serverTs` for any time-window analysis.

| Type | When | Props |
|---|---|---|
| `session_start` | First auth resolve in a browser session. De-duped via `sessionStorage` — token refresh and reloads do **not** re-fire. | — |
| `screen_view` | React Router pathname change (authed app only — no Login/PickUsername). Ref-guarded against StrictMode double-mount. | `path` |
| `search` | Feed search input, 600 ms after typing stops. **Length only**, never query content. | `length` |
| `filter_apply` | Tag toggled in the shared filter bar | `tag`, `added`, `totalSelected` |
| `post_create` | New post submitted | `postId`, `tagCount`, `photoCount`, `taggedUserCount`, `hasNotes` |
| `post_update` | Existing post edited | `postId`, `fields` (comma-joined changed field names) |
| `post_delete` | Post deleted by its author | `postId` |
| `post_like` / `post_unlike` | Like toggle | `postId`, `postAuthorId` |
| `post_endorse` / `post_unendorse` | "Recommend this spot" toggle | `postId`, `postAuthorId`, `hasNote`, `noteLength` |
| `comment_create` | Comment submit (top-level or reply) | `postId`, `postAuthorId`, `length`, `isReply` |
| `board_create` | New non-default board | `boardId`, `visibility`, `hasDescription` |
| `board_save` / `board_unsave` | Post added/removed from a board (owner or collaborator) | `boardId`, `postId`, `postAuthorId`, `boardVisibility` |
| `board_collab_add` / `board_collab_remove` | Owner adds/removes a collaborator | `boardId`, `targetUserId`, `boardVisibility` |
| `friend_add` / `friend_remove` | Friend-request lifecycle | `targetUserId`, `action` (`request_sent` / `request_accepted` / `request_cancelled` / `request_declined` / `removed`) |

**Not captured** (intentional, flag in writeup): pre-auth screen views;
timing of `updateBoard`, `deleteBoard`, `setEndorsementNote`, `addCustomTag`
(final state is still in Firestore — only timing is lost).

## Monitoring

**Is logging working?** Run `node app/scripts/probe-metrics.mjs` — it tests an
`analytics_events` write, reads the collection, and prints a count-by-type
rollup. If the write fails with `permission-denied`, the rule above hasn't been
published yet and nothing is being captured.

**Live — Firebase Console.** Project `trail-674d5` → Firestore → `analytics_events`. Filter by `type ==` or `userId ==`, sort by `serverTs` desc. Good for spot-checks.

**Batch — export + Node analysis** (use this for the writeup). Export via `gcloud firestore export gs://trail-674d5.firebasestorage.app/exports/$(date +%Y%m%d)` (one-time: `brew install --cask google-cloud-sdk`), or read collections directly with the Firebase Admin SDK. Then:

```ts
import {
  computeUserSummaries, summarizeEvents, computeNetworkMetrics,
} from "./app/src/data/metrics";

const perUser = computeUserSummaries(users, posts, comments, boards, events);
const network = computeNetworkMetrics(users);
const summary = summarizeEvents(events);
// dump perUser to CSV for plotting
```

These are the exact functions the unit tests exercise.

**Ad-hoc.** Console query builder or Admin SDK with `where("serverTs", ">=", cutoff)` on `analytics_events`.

## Privacy

- Keyed by Firestore user id only — no names or emails in events.
- `search` event records length, not content.
- `analytics_events` is **append-only** from the client once the rule above is
  published — clients can create events but not read, edit, or delete them
  (see the Required Firestore rule section). Analysis is done via the Firebase
  Console / Admin SDK, which bypass client rules.
- Consent statement should mention that interaction events (navigation, taps on like/comment/save, tag selections) are logged alongside content.

## Extending

**New metric** — add a pure function + a test using the existing fixtures + a row in the metric catalog. `npm test`.

**New event** — add to the `EventType` union *and* to `EMPTY_TYPE_COUNTS` (tsc + a pinning test will fail loudly if you forget), call `logEvent(...)` at the call site, add a row above.
