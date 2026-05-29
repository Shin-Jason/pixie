// Seed the shared demo account in Firestore.
//
// Creates 5 Firebase Auth users — `demo@pixie.test` plus four "phantom"
// friend personas (sophie/mia/jordan/alex @pixie.test) — and writes a full
// social graph: profiles, posts, boards, comments, endorsements. Whoever
// logs in as demo lands on a populated feed.
//
// Why phantom accounts: the live Firestore rules (see scripts/probe-rules.mjs)
// only allow each authenticated user to write docs it owns. So to seed
// Sophie's posts we have to actually sign in as Sophie. All 5 accounts use
// the same password and live on the pixie.test domain so they're easy to
// identify. Tear them down with `npm run cleanup:demo`.
//
// Why subprocess-per-persona: doing 5 sign-in/sign-out cycles inside a
// single Node process surfaced as async permission-denied on Firestore
// writes (Firebase JS's auth+firestore client state appears to share enough
// across multiple sign-ins to confuse the gRPC stream). Spawning a fresh
// Node process per persona sidesteps the issue entirely.
//
// Run from app/:   npm run seed:demo

import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { doc, getFirestore, setDoc } from "firebase/firestore";
import { FIREBASE_CONFIG, PERSONAS, SHARED_PASSWORD } from "./demo-personas.mjs";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PERSONA_SCRIPT = join(SCRIPT_DIR, "seed-persona.mjs");

async function ensureUid(auth, email, password) {
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return { uid: cred.user.uid, created: false };
  } catch (err) {
    const code = err?.code ?? "";
    if (
      code === "auth/user-not-found" ||
      code === "auth/invalid-credential" ||
      code === "auth/invalid-login-credentials"
    ) {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        return { uid: cred.user.uid, created: true };
      } catch (createErr) {
        if (createErr?.code === "auth/email-already-in-use") {
          throw new Error(
            `${email} already exists but the password was rejected. ` +
              `Reset it in the Firebase console or pick a different email.`
          );
        }
        throw createErr;
      }
    }
    throw err;
  }
}

async function seed() {
  // Phase 1: collect UIDs in this process (auth-only, no Firestore writes).
  const app = initializeApp(FIREBASE_CONFIG);
  const auth = getAuth(app);
  const uidByKey = {};
  console.log("Phase 1: resolving auth UIDs…");
  for (const p of PERSONAS) {
    const { uid, created } = await ensureUid(auth, p.email, SHARED_PASSWORD);
    uidByKey[p.key] = uid;
    console.log(`  ${created ? "created" : "signed in"}  ${p.email}  →  ${uid}`);
  }

  // Persist UIDs to a temp file so subprocesses can read them.
  const tmpDir = mkdtempSync(join(tmpdir(), "pixie-seed-"));
  const uidsPath = join(tmpDir, "uids.json");
  writeFileSync(uidsPath, JSON.stringify(uidByKey));

  // Phase 2: spawn a fresh Node process per persona to write its data.
  // Order: phantoms first, then demo last. If any rule checks that friends/
  // collaborator references resolve to existing user docs, writing demo
  // first would fail because its friends list points at users we haven't
  // created yet.
  console.log("\nPhase 2: writing data…");
  const ordered = [
    ...PERSONAS.filter((p) => p.key !== "u1"),
    PERSONAS.find((p) => p.key === "u1"),
  ];
  for (const p of ordered) {
    console.log(`\n${p.email}`);
    const result = spawnSync(
      process.execPath,
      [PERSONA_SCRIPT],
      {
        stdio: "inherit",
        env: {
          ...process.env,
          PIXIE_KEY: p.key,
          PIXIE_UIDS_JSON: uidsPath,
        },
      }
    );
    if (result.status !== 0) {
      throw new Error(
        `Persona ${p.email} exited with status ${result.status}. See output above.`
      );
    }
  }

  // Phase 3: now that every user doc exists, sign in as each persona once
  // more to fill in their `friends` array. Done in subprocess for the same
  // isolation reasons as phase 2.
  console.log("\nPhase 3: linking friendships…");
  for (const p of PERSONAS) {
    const result = spawnSync(
      process.execPath,
      ["-e", `
        import("firebase/app").then(async ({initializeApp}) => {
          const {getAuth, signInWithEmailAndPassword} = await import("firebase/auth");
          const {doc, getFirestore, updateDoc} = await import("firebase/firestore");
          const cfg = ${JSON.stringify(FIREBASE_CONFIG)};
          const uids = ${JSON.stringify(uidByKey)};
          const app = initializeApp(cfg);
          const auth = getAuth(app);
          const db = getFirestore(app);
          await signInWithEmailAndPassword(auth, "${p.email}", "${SHARED_PASSWORD}");
          await updateDoc(doc(db, "users", "${uidByKey[p.key]}"), {
            friends: ${JSON.stringify(p.friendKeys.map((k) => uidByKey[k]))},
          });
          await new Promise(r => setTimeout(r, 500));
          process.exit(0);
        }).catch(e => { console.error(e.code || e.message); process.exit(1); });
      `],
      { stdio: "inherit" }
    );
    if (result.status !== 0) {
      throw new Error(`Friend-linking for ${p.email} failed.`);
    }
    console.log(`  linked  ${p.email}`);
  }

  console.log("\nDone.");
  console.log("\nLog in with:");
  console.log(`  email:    demo@pixie.test`);
  console.log(`  password: ${SHARED_PASSWORD}`);
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("\nSeed failed:", err.message ?? err);
    process.exit(1);
  });
