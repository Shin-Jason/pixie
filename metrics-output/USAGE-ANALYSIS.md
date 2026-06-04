# Pixie — Final Usage Analysis

**Prepared for:** teammate doing the deeper CS 278 social-computing analysis
**Date of snapshot:** 2026-06-04 (pulled live from Firestore project `trail-674d5`)
**Raw data:** [`metrics-output/live-metrics.json`](./live-metrics.json) — every number below comes from this file.
**Cohort:** **28 real users.** Three developer test accounts (`nataliehampton`, `wallishampton`, `nicoleahampton`) are confirmed and **excluded** from all figures below. They were fully dormant, so engagement totals are unaffected — only user-count denominators and the friend graph change. See §7.

This is a **first-pass summary and orientation**, not the final analysis. It tells you
what we have, what the numbers say at face value, where the traps are, and which
threads are worth pulling. Read the "Caveats" section before quoting anything.

---

## 1. What Pixie is (one paragraph)

Pixie is a geo-located, friends-first photo-sharing app (CS 278 final project). Users
drop **posts** pinned to a map location, each with photos, free-text notes, hashtag-style
**tags**, optional **@-tagged friends**, and a **visibility** setting (friends-only or
public). Other users **like**, **comment** (one level of replies supported), **endorse**
("recommend this spot," optionally with a short note), and **save** posts into **boards**
(Pinterest-style collections, optionally shared with collaborators). There's a **friend
graph** with requests/accepts, and an activity feed. Stack: React + Firebase
(Auth/Firestore/Storage).

---

## 2. How usage is measured (two data layers — read this)

The app instruments usage in **two separate places**, and this analysis only covers one
of them:

| Layer | What it captures | Lives in | Status for this analysis |
|---|---|---|---|
| **State** | The durable result of what people did: every post, comment, like, endorsement, save, board, friendship | Firestore `users`, `posts`, `comments`, `boards` | ✅ **Fully pulled & analyzed below** |
| **Event log** | *Behavioral* events during sessions: `session_start`, `screen_view`, `search`, `filter_apply`, plus timestamped copies of state changes | Firestore `analytics_events` | ❌ **NOT included** — see below |

**Why the event log is missing.** `analytics_events` is append-only and **client-read-denied**
by Firestore security rules (by design — clients can write events but not read them). Reading
it requires the Admin SDK or `gcloud firestore export` from a Google account that owns the
`trail-674d5` project. The account available for this pull (`nahampton1@gmail.com`) does **not**
have IAM access to that project, so the behavioral layer could not be retrieved.

**Confirmed:** event *writes* now succeed (the required Firestore rule has since been published —
a probe write landed cleanly), so events *are* being collected — they just can't be read out
from here. **This is the single biggest gap.** Everything about navigation, screen popularity,
search usage, filter usage, sessions, and return-visits/retention lives in that log and is
**absent from this report**. See §8 for how to get it.

> Everything below is derived from **durable state** — i.e. *outcomes*, not *behavior*.

---

## 3. Headline numbers

| Metric | Value |
|---|---|
| Registered users (real cohort) | **28** |
| Posts | **63** |
| Comments | **25** (all top-level — **0 replies**) |
| Boards | **40** (35 default "Saved" + 5 custom) |
| Photos uploaded | **74** (100% of posts have ≥1 photo; avg 1.17/post) |
| Likes | **44** (0.70 per post) |
| Endorsements ("recommends") | **27** (0.43 per post); **12 carry a note** (44%) |
| Saves (posts added to boards) | **30** |
| @-tagged users | **9** (across all 63 posts) |
| Friend edges (directed, stored) | **31** |
| Pending outgoing friend requests | **44** |

---

## 4. Participation — a steep contribution curve

Classic social-app skew: a few people make most of the content, most people consume.

- **20 of 28 users posted** (71%). 8 never posted.
- **11 of 28 commented** (39%).
- **8 users are completely dormant** — zero posts, comments, likes, endorsements, saves, or
  friends. (These are real accounts that lurked, distinct from the 3 excluded test accounts in §7.)
- **Contribution concentration:**
  - Top author `romalmitr`: **11 posts = 17%** of all content.
  - Top 3 authors (`romalmitr` 11, `nataliehamptonn` 6, `jasonshin` 5): **35%** of posts.
  - Top 5 (add `nikhil` 4, `tyler` 4): **48%** of posts.
- **Engagement also concentrates on one hub.** `romalmitr` received **14 of 44 likes (32%)**
  and **11 of 25 comments (44%)**, from 3 unique likers and 4 unique commenters. Most other
  posts got little or no engagement.

**Most active all-rounders** (post + comment + react): `jasonshin` (5 posts, 5 comments, 8 likes,
4 endorsements), `romalmitr` (11 posts, hub of received engagement), `miqiao` (0 posts but
**4 comments + 9 likes given** — an engaged "consumer"), `hannaahyu` (2 posts, 4 likes given,
received 4 endorsements from 3 people).

> **Thread for deeper analysis:** the gap between *posting* (20 users) and *reacting* (a handful)
> is where the "lurker vs. creator" story lives. With the event log you could add a third tier —
> people who logged in and browsed but never acted at all.

---

## 5. Engagement mechanics — what got used, what didn't

**Used meaningfully:**
- **Likes** (44) and **endorsements** (27) both saw real use. Endorsements are the more
  effortful signal, and **44% came with a written note** — evidence the "recommend" feature is
  treated as a genuine recommendation, not a reflex tap. Worth testing the hypothesis that
  endorsements correlate with friendship (are people recommending friends' spots?).
- **Photos & notes:** every post has a photo; **78% (49/63) also have a written note.**
  High-effort content — people aren't posting empty pins.

**Barely or never used:**
- **Comment replies: 0.** All 25 comments are top-level. The threaded-reply feature got zero
  uptake — either undiscovered or unneeded at this scale.
- **@-tagging users: 9 total** across 63 posts. Marginal.
- **Board collaborators: 2 boards** have any; **shared/public boards: 5 of 40.** The
  collaborative-board feature is essentially dormant.
- **Custom boards: 5** (vs 35 default "Saved" boards). Only a handful of users curated beyond
  the default bucket. **30 saves total**, ~0.48 per post.

**Visibility:** 54 posts friends-only (86%), 9 public (14%). People mostly kept content to their
network — consistent with a "friends-first" framing.

---

## 6. The friend graph — read the caveat before interpreting

Face-value network metrics:

| Metric | Value |
|---|---|
| Users | 28 |
| Directed friend edges (stored) | 31 |
| Mean degree | 1.11 |
| Isolates (out-degree 0) | **21** |
| Reciprocity rate | **0.13** |
| Degree histogram | 0:21, 1:1, 2:2, 4:1, 7:2, 8:1 |
| Pending outgoing requests | 44 |
| Declined requests / removals | 0 / 0 |

**⚠️ Do not take reciprocity (0.13) or isolates (21) at face value.** The app's friendship model
is **symmetric in logic but stored one-sided**: Firestore rules only let a user write their *own*
document, so when B accepts A's request, the friendship is recorded on **one** side only. The
`computeNetworkMetrics` function treats `friends[]` as **directed** edges, so a genuinely mutual
friendship that's physically stored once shows up as non-reciprocal, and the person on the
un-stored side counts as an "isolate."

**What this means for you:**
- The **31 directed edges ≈ the real number of distinct friendships** (each stored once).
- True undirected mean degree is closer to **2×31/28 ≈ 2.2**, not 1.11.
- The "21 isolates" is inflated — it includes people who *were* friended by a hub but never
  added anyone themselves.
- **Before any social-graph analysis, symmetrize the edges** (treat A→B as A↔B and de-dup).

**The real shape:** friendships cluster on a handful of hub users (degrees of 8, 7, 7, 4, 2, 2, 1).
The cohort is a small, hub-centric network, not a dense mesh.

**Friend requests:** 44 outgoing requests are still pending against only 31 accepted edges, and
**nobody declined or removed anyone.** Either a wave of requests went out late (near the
assignment deadline) and hadn't been accepted at snapshot time, or acceptance friction is high.
The event log's `friend_add`/`friend_remove` timeline would disambiguate.

---

## 7. Excluded test/dev accounts (confirmed)

The developer is **Natalie Hampton**. Three accounts sharing that surname were fully dormant and
**confirmed by the project owner as developer test accounts**. They are **excluded from every
figure in this report** (cohort = 28 real users), via an explicit list in
[`pull-live-metrics.mjs`](../app/scripts/pull-live-metrics.mjs):

| Username | UID (prefix) | Note |
|---|---|---|
| `nataliehampton` | `tMU8lsLe…` | Duplicate of the developer's name; the *active* Natalie account is `nataliehamptonn` (6 posts, 8 friends). |
| `wallishampton` | `REPPv0tH…` | Fully dormant. |
| `nicoleahampton` | `W8y93k39…` | Dormant (had 1 friend edge). |

**Effect of removing them:** all three were dormant, so engagement totals (posts/likes/comments/
endorsements/saves) are **unchanged**. What moved: user count **31→28**, posting participation
**65%→71%**, friend edges **33→31** (two edges pointed to/from the test accounts, including one of
`jasonshin`'s, dropping his degree 9→8), and isolates **23→21**.

**Kept as real low-engagement users:** `caroline`, `vchow`, `twei`, `hannah`, `jen`, `davo`,
`kyleschmoyer` — zero/low activity but non-developer names; genuine classmates who signed up and
lurked (`kyleschmoyer` has 4 friends). These make up the "registered but dormant" tail.

---

## 8. Tags & places

**Tags** — three topics caught on across many authors; the rest are personal labels:

| Tag | Posts | Unique authors |
|---|---|---|
| `view` | 20 | 8 |
| `outdoors` | 15 | 6 |
| `free` | 14 | 6 |
| `event`, `restaurant` | 4 | 3 |
| `cafe`, `food`, `music`, `bar`, `hike` | 3 | 2–3 |
| `hidden gem`, `birding`, `date night` | 2–3 | **1** (single-author) |

`view`/`outdoors`/`free` are real shared vocabulary; the long tail (`birding`, `hidden gem`,
`date night`, `study spot`, `art`…) are one-person labels. Good axis for a "shared vs. personal
taxonomy" point.

**Places** — almost no co-location. **Every distinct location has exactly 1 post** (no two users
posted the same pin). Geographic spread is Stanford campus + SF Bay Area, plus travel posts
(Hawaii, Michigan, Greece, Taiwan, Edinburgh, NYC, Seattle). The highest engagement on any single
place tops out at **3 endorsements** (Chinatown, Japantown Peace Plaza, Lands End, Greece). The
"discover popular nearby spots" social-proof loop never really formed at this scale — the map is
breadth, not depth.

---

## 9. Data-hygiene notes (so numbers reconcile)

- **40 boards** = 35 default + 5 custom. There are 31 accounts total (28 real + 3 test), each with
  one default board = 31 defaults, so **~4 default boards are orphaned** — owned by UIDs not in the
  `users` collection, i.e. leftovers from deleted seed/demo accounts. This is why per-user
  `savesMade` sums to ~7 while the raw board total is 30 saves (the rest live in default or orphaned
  boards). Reconcile board ownership before attributing saves. (Board totals here are *not*
  de-duplicated against the 3 excluded test accounts, but those boards are empty, so totals hold.)
- **Demo/persona accounts** were reportedly removed from the live project before this snapshot, but
  the orphaned boards suggest some residue remains. Spot-check `boards[].ownerId` against `users[].id`.
- **No timestamps analyzed here.** State docs carry `createdAt`; this report didn't build a timeline.
  The event log's `serverTs` is the better basis for any time-window / retention work.

---

## 10. Open questions worth the deeper pass

1. **The behavioral layer (highest value).** Pull `analytics_events` and compute sessions,
   sessions-per-user (return-visit proxy), screen popularity, search usage, and filter usage. This
   roughly doubles the analyzable surface and is the only source for retention/navigation.
2. **Does friend count predict contribution?** (network effect on posting). Join symmetrized degree
   against `postsCreated`/engagement-received per user — `computeUserSummaries` already emits the join.
3. **Are endorsements a real social signal?** Cross endorsements (esp. the 12 with notes) against the
   friend graph — are people recommending friends' spots, or strangers'?
4. **Why 44 pending requests vs 31 accepted?** Timeline from the event log; is it deadline-bunching
   or real acceptance friction?
5. **Creator vs. consumer tiers.** Combine posting (state) with browsing (events) to define a proper
   participation pyramid.

---

## 11. How to reproduce / refresh the data

**State metrics (what this report uses):**
```bash
node app/scripts/pull-live-metrics.mjs      # → metrics-output/live-metrics.json
```
Self-contained; authenticates a throwaway account, reads the four state collections, runs the
same aggregations as [`app/src/data/metrics.ts`](../app/src/data/metrics.ts), and is deleted on
exit. Output was cross-checked against the real (unit-tested) `metrics.ts` functions — numbers match.

**Behavioral events (the missing layer)** — from an account with `trail-674d5` access:
```bash
gcloud firestore export gs://trail-674d5.firebasestorage.app/exports/$(date +%Y%m%d)
# then feed events to summarizeEvents() / computeUserSummaries() in app/src/data/metrics.ts
```
Or add an Admin SDK service-account key (bypasses client read rules), or temporarily publish
`allow read: if request.auth != null;` on `analytics_events`, read it, and revert. See
[`METRICS.md`](../METRICS.md) for the full catalog and workflow.

---

*Generated from a live snapshot. The compute logic is the project's own unit-tested
`app/src/data/metrics.ts`; aggregation script at `app/scripts/pull-live-metrics.mjs`.*
