# Pixie · Shared demo account

> **Status: removed.** The shared demo account and its four phantom friend
> personas were deleted from the live project once real users started signing
> up — the app now runs on real accounts only. The login below **no longer
> works**. The seed tooling (`app/scripts/seed-demo.mjs`, `cleanup-demo.mjs`,
> `seed-persona.mjs`, `demo-personas.mjs`) is still in the repo and can
> **recreate** the demo accounts with `cd app && npm run seed:demo` if you ever
> need a populated sandbox again. If you're sure you won't, it's safe to delete
> those scripts and this file. Everything below describes the demo setup as it
> *was*, for reference.

A pre-populated login that lets anyone on the team open Pixie and immediately
see a real-looking feed, boards, notifications, and friend graph — without
having to sign up, befriend each other, and post things by hand.

## Log in

```
URL:       http://localhost:5173 (after `cd app && npm run dev`)
Email:     demo@pixie.test
Password:  demopass123
```

That's it. The demo account has 4 friends, ~10 posts in the feed, a couple
of boards (including a `Saved` and a public `SF Day Trip`), comments,
endorsements with notes, and incoming notifications.

## What's pre-loaded

| | |
|---|---|
| **You (demo)** | username `demo`, 4 friends |
| **Friends** | Sophie · Mia · Jordan · Alex |
| **Posts** | 10 total (2 per persona), spread across the last week |
| **Boards** | 6 — every persona has a default `Saved`; demo also owns a public `SF Day Trip` board |
| **Comments** | 4, on the most-recent posts |
| **Endorsements** | Several posts have them, with notes — useful for testing the recommend-with-note UI |

The friend personas exist as real auth users too:

| Persona | Email | Username |
|---|---|---|
| Sophie Park | `sophie@pixie.test` | `dog_mama` |
| Mia Chen | `mia@pixie.test` | `feline_friend` |
| Jordan Reyes | `jordan@pixie.test` | `bird_baddie` |
| Alex Kim | `alex@pixie.test` | `nyc_living` |

All five accounts use the password `demopass123`. Logging in as a friend is
handy for testing two-sided flows (does Sophie see my new post in her feed?
does she get a notification when I comment on hers?). Sign out and back in
with the other email.

## Known limitation: photo uploads need a Storage rule fix

Firebase **Storage** rules in this project currently block all uploads, so
clicking Post on a new spot will surface a clear error message but the
photo never actually saves. Fix (project owner only — Firebase Console →
Storage → Rules):

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /posts/{userId}/{rest=**} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

Until this is fixed, the existing seed posts (Unsplash URLs) still
display fine; you just can't create new ones with photos.

## Caveats — please read

- **Friend requests are one-sided in the data model.** Firestore rules only
  let each user write their own user doc, so a "friendship" is recorded as
  the accepter adding the sender to *their* friends array. Display logic
  treats friendship as symmetric (A and B are friends if either side has
  the other in their friends array). Practical consequence: removing a
  friend only updates your side — they may still see you as a friend until
  they remove you too.
- **The Firestore data is shared.** When you like, comment, or create a
  board while logged in as `demo`, everyone else logged in as `demo` will
  see those changes. Treat the demo state like a shared whiteboard.
- **Anything goes into production.** This points at the real `trail-674d5`
  Firebase project. Don't post anything you wouldn't want to live there.
- **Don't reset the password** from inside the app. If someone changes it,
  the seed/cleanup scripts break for everyone until it's reset.
- **If you want isolated data**, sign up with your own email. You'll start
  with an empty feed; search for `dog_mama`, `feline_friend`, etc. and add
  them as friends to populate it.

## Resetting the demo data

The dataset is intentionally small (~10 posts) so it's quick to re-seed if
someone breaks it. To wipe and recreate:

```bash
cd app
npm run cleanup:demo   # deletes all 5 demo personas' data + auth accounts
npm run seed:demo      # recreates them from scratch
```

`cleanup:demo` only removes docs owned by the 5 demo personas — it leaves
the rest of Firestore alone, including your own non-demo account if you
have one.

`seed:demo` is *not* fully idempotent (Firestore rules quirks around
re-creating boards and posts in-place), so the canonical re-seed is always
"cleanup, then seed".

## How it works (1-minute version)

The seed orchestrator ([app/scripts/seed-demo.mjs](app/scripts/seed-demo.mjs))
runs in three phases:

1. **Resolve UIDs**: create (or sign in to) all 5 Firebase Auth accounts in
   the parent process. Write the UID mapping to a temp JSON file.
2. **Write owned data**: spawn one Node subprocess per persona
   ([app/scripts/seed-persona.mjs](app/scripts/seed-persona.mjs)). Each
   signs in as its persona and writes its own user / posts / boards /
   comments. Subprocesses guarantee a clean Firebase auth + Firestore state
   per persona; sharing one process across 5 sign-ins surfaced as
   permission-denied errors from gRPC stream state.
3. **Link friendships**: spawn one more subprocess per persona to fill in
   their `friends` array (deferred so every persona's user doc exists
   before any friend references are written).

Why the multi-account dance at all? The live Firestore rules only allow
each authenticated user to write docs it owns (you can confirm with
[app/scripts/probe-rules.mjs](app/scripts/probe-rules.mjs)). Seeding posts
authored by Sophie therefore requires actually signing in as Sophie. The
4 phantom accounts are cleaned up by `npm run cleanup:demo`.

## Verifying changes you're working on

Examples of what you can test with the demo account:

- **Feed UI** — 10 posts, multiple authors, photos from Unsplash, varied
  timestamps, posts with/without endorsement notes.
- **Boards UI** — open `SF Day Trip` (public, 2 posts) or the default
  `Saved` board (private, 2 posts).
- **Notifications** — friends have commented, endorsed, saved, and tagged
  the demo account's posts, so the notifications screen has content.
- **Friend graph** — toggle a friend off/on and watch the feed change.
- **Cross-account flows** — log in as Sophie, do something, log back in as
  demo to see how it landed.

If the demo state drifts too far for your test, run
`npm run cleanup:demo && npm run seed:demo` to reset (~20 seconds).
