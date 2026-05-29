#!/usr/bin/env node
/**
 * Probes the analytics_events Firestore collection to verify security rules.
 *
 * Tests run against the live project (trail-674d5). Run with:
 *   PROBE_EMAIL=you@example.com PROBE_PASSWORD=yourpass node app/scripts/probe-metrics.mjs
 *
 * Expected outcomes (assuming rules require auth + own uid):
 *   1. Unauthenticated write        → DENIED  (permission-denied)
 *   2. Signed-in, own uid           → ALLOWED
 *   3. Signed-in, spoofed uid       → DENIED  (if rules enforce uid == request.auth.uid)
 *   4. Signed-in, missing fields    → DENIED  (if rules enforce required fields)
 */

import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { getFirestore, collection, addDoc, deleteDoc } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDy79-kmTERtvVm9klca3arcVK_o0UnAzQ",
  authDomain: "trail-674d5.firebaseapp.com",
  projectId: "trail-674d5",
  storageBucket: "trail-674d5.firebasestorage.app",
  messagingSenderId: "1076279292702",
  appId: "1:1076279292702:web:8cef775980ce4673e0cf0f",
};

const COLLECTION = "analytics_events";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ── ANSI colours ──────────────────────────────────────────────────────────────
const GREEN = (s) => `\x1b[32m${s}\x1b[0m`;
const RED   = (s) => `\x1b[31m${s}\x1b[0m`;
const BOLD  = (s) => `\x1b[1m${s}\x1b[0m`;

let passed = 0;
let failed = 0;

function report(label, expectDenied, writeResult) {
  const wasAllowed = writeResult.ok;
  const ok = expectDenied ? !wasAllowed : wasAllowed;
  const tag = ok ? GREEN("PASS") : RED("FAIL");
  const detail = wasAllowed
    ? `allowed  docId=${writeResult.id}`
    : `denied   code=${writeResult.code}`;
  console.log(`  [${tag}] ${label} → ${detail}`);
  ok ? passed++ : failed++;
}

async function tryWrite(payload) {
  try {
    const ref = await addDoc(collection(db, COLLECTION), payload);
    // Best-effort cleanup so probe runs don't pollute the collection.
    deleteDoc(ref).catch(() => {});
    return { ok: true, id: ref.id };
  } catch (err) {
    return { ok: false, code: err.code ?? err.message };
  }
}

async function run() {
  console.log(BOLD(`\nProbing: ${COLLECTION}  (project: trail-674d5)\n`));

  // ── 1. Unauthenticated write ────────────────────────────────────────────────
  console.log("1. Unauthenticated writes (expect: denied)");
  await signOut(auth).catch(() => {});

  report(
    "write without auth",
    /* expectDenied */ true,
    await tryWrite({ event: "probe_unauth", ts: Date.now() })
  );

  // ── 2. Authenticated writes ─────────────────────────────────────────────────
  console.log("\n2. Authenticated writes (expect: allowed for own uid)");

  const email    = process.env.PROBE_EMAIL;
  const password = process.env.PROBE_PASSWORD;

  let uid;
  if (!email || !password) {
    console.log(
      `  ${RED("SKIP")} Set PROBE_EMAIL and PROBE_PASSWORD to test authenticated writes.\n` +
      "        e.g.  PROBE_EMAIL=you@example.com PROBE_PASSWORD=pass node app/scripts/probe-metrics.mjs"
    );
    uid = null;
  } else {
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      uid = cred.user.uid;
    } catch (err) {
      console.log(`  ${RED("ERROR")} sign-in failed: ${err.message}`);
      failed++;
      uid = null;
    }
  }

  if (uid) {
    // Valid write — all required fields present, uid matches the authed user
    report(
      "write with own uid + required fields",
      /* expectDenied */ false,
      await tryWrite({ event: "probe_valid", uid, ts: Date.now() })
    );

    // ── 3. Spoofed uid ─────────────────────────────────────────────────────────
    console.log("\n3. Spoofed uid (expect: denied if rules enforce uid ownership)");
    report(
      "write with a different user's uid",
      /* expectDenied */ true,
      await tryWrite({ event: "probe_spoof", uid: "not-my-uid-000", ts: Date.now() })
    );

    // ── 4. Missing required fields ──────────────────────────────────────────────
    console.log("\n4. Missing required fields (expect: denied if rules validate shape)");
    report(
      "write with no uid field",
      /* expectDenied */ true,
      await tryWrite({ event: "probe_no_uid", ts: Date.now() })
    );
    report(
      "write with no event field",
      /* expectDenied */ true,
      await tryWrite({ uid, ts: Date.now() })
    );
    report(
      "write with no ts field",
      /* expectDenied */ true,
      await tryWrite({ event: "probe_no_ts", uid })
    );
  }

  await signOut(auth).catch(() => {});

  // ── Summary ─────────────────────────────────────────────────────────────────
  const total = passed + failed;
  console.log(
    `\n${BOLD("Results:")} ${GREEN(`${passed} passed`)}, ${failed > 0 ? RED(`${failed} failed`) : `${failed} failed`} / ${total} total\n`
  );

  if (failed > 0) {
    console.log(
      "If writes that should be denied are being ALLOWED, check your Firestore\n" +
      "security rules for the analytics_events collection. Example rules:\n\n" +
      "  match /analytics_events/{docId} {\n" +
      "    allow read: if false;\n" +
      "    allow create: if request.auth != null\n" +
      "      && request.resource.data.uid == request.auth.uid\n" +
      "      && request.resource.data.keys().hasAll(['event', 'uid', 'ts'])\n" +
      "      && request.resource.data.ts is int;\n" +
      "  }\n"
    );
  }

  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error(RED("Unhandled error:"), err);
  process.exit(1);
});
