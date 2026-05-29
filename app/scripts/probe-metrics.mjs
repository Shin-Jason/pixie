// Health check for analytics. Creates a throwaway account, tests whether an
// analytics_events write is accepted, reads back the whole collection, and
// rolls it up (count by type, unique users/sessions, date range). Cleans up
// the throwaway account afterward. Self-contained; leaves no demo accounts.
import { initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  signInWithEmailAndPassword,
} from "firebase/auth";
import {
  addDoc,
  collection,
  getDocs,
  getFirestore,
  serverTimestamp,
} from "firebase/firestore";

// Public client config (same as src/firebase.ts). Inlined so this diagnostic
// stays runnable even if the demo seed tooling is removed.
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDy79-kmTERtvVm9klca3arcVK_o0UnAzQ",
  authDomain: "trail-674d5.firebaseapp.com",
  projectId: "trail-674d5",
  storageBucket: "trail-674d5.firebasestorage.app",
  messagingSenderId: "1076279292702",
  appId: "1:1076279292702:web:8cef775980ce4673e0cf0f",
};
const SHARED_PASSWORD = "probe-pass-123";

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

const email = `mtest-${Date.now().toString(36)}@pixie.test`;
let cred;
try {
  cred = await createUserWithEmailAndPassword(auth, email, SHARED_PASSWORD);
} catch {
  cred = await signInWithEmailAndPassword(auth, email, SHARED_PASSWORD);
}
console.log("temp uid:", cred.user.uid, "\n");

// 1. Can we WRITE an analytics_event? (this was failing earlier)
let writeOk = false;
try {
  await addDoc(collection(db, "analytics_events"), {
    type: "screen_view",
    userId: cred.user.uid,
    sessionId: "probe",
    props: { path: "/__probe__" },
    clientTs: Date.now(),
    serverTs: serverTimestamp(),
  });
  writeOk = true;
  console.log("WRITE analytics_events: OK ✅");
} catch (e) {
  console.log("WRITE analytics_events: FAIL ❌", e.code || e.message);
}

// 2. Can we READ the collection, and what's in it?
try {
  const snap = await getDocs(collection(db, "analytics_events"));
  const byType = {};
  const users = new Set();
  const sessions = new Set();
  let min = Infinity;
  let max = -Infinity;
  let withServerTs = 0;
  snap.forEach((d) => {
    const e = d.data();
    byType[e.type] = (byType[e.type] ?? 0) + 1;
    if (e.userId) users.add(e.userId);
    if (e.sessionId) sessions.add(e.sessionId);
    if (typeof e.clientTs === "number") {
      min = Math.min(min, e.clientTs);
      max = Math.max(max, e.clientTs);
    }
    if (e.serverTs) withServerTs++;
  });
  console.log(`\nREAD analytics_events: OK — ${snap.size} total events`);
  console.log(`  unique users:    ${users.size}`);
  console.log(`  unique sessions: ${sessions.size}`);
  console.log(`  with serverTs:   ${withServerTs}/${snap.size}`);
  if (min !== Infinity) {
    console.log(`  date range:      ${new Date(min).toISOString().slice(0, 10)} → ${new Date(max).toISOString().slice(0, 10)}`);
  }
  console.log(`  by type:`);
  Object.entries(byType)
    .sort((a, b) => b[1] - a[1])
    .forEach(([t, n]) => console.log(`    ${t.padEnd(20)} ${n}`));
} catch (e) {
  console.log("READ analytics_events: FAIL ❌", e.code || e.message);
}

// 3. Clean up the throwaway account.
try {
  await deleteUser(cred.user);
  console.log("\ncleaned up temp account");
} catch (e) {
  console.log("\ncould not delete temp account:", e.code || e.message);
}
process.exit(0);
