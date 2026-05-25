// Tear down the demo data and auth accounts created by seed-demo.mjs.
//
// For each persona (demo + sophie/mia/jordan/alex):
//   1. Sign in
//   2. Delete every post / board / comment owned by them
//   3. Delete their users/{uid} doc
//   4. Delete the Firebase Auth account itself
//
// After this runs, the only trace of the demo setup is the local script
// files. Re-run `npm run seed:demo` any time to recreate everything.
//
// Run from app/:   npm run cleanup:demo
//
// Heads up: this also wipes any posts/boards/comments that someone created
// while logged in as the demo account (e.g. test posts you made while
// developing). That's the point — cleanup restores a blank slate.

import { initializeApp } from "firebase/app";
import {
  deleteUser,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  query,
  where,
} from "firebase/firestore";
import { FIREBASE_CONFIG, PERSONAS, SHARED_PASSWORD } from "./demo-personas.mjs";

async function deleteOwnedDocs(db, uid) {
  const totals = { posts: 0, boards: 0, comments: 0 };

  // Posts authored by this user
  const posts = await getDocs(
    query(collection(db, "posts"), where("authorId", "==", uid))
  );
  for (const d of posts.docs) {
    await deleteDoc(d.ref);
    totals.posts++;
  }

  // Boards owned by this user
  const boards = await getDocs(
    query(collection(db, "boards"), where("ownerId", "==", uid))
  );
  for (const d of boards.docs) {
    await deleteDoc(d.ref);
    totals.boards++;
  }

  // Comments authored by this user
  const comments = await getDocs(
    query(collection(db, "comments"), where("authorId", "==", uid))
  );
  for (const d of comments.docs) {
    await deleteDoc(d.ref);
    totals.comments++;
  }

  // The user profile doc itself
  await deleteDoc(doc(db, "users", uid));

  return totals;
}

async function cleanup() {
  const app = initializeApp(FIREBASE_CONFIG);
  const auth = getAuth(app);
  const db = getFirestore(app);

  const grand = { users: 0, posts: 0, boards: 0, comments: 0 };

  for (const p of PERSONAS) {
    process.stdout.write(`${p.email}… `);
    try {
      const cred = await signInWithEmailAndPassword(auth, p.email, SHARED_PASSWORD);
      const uid = cred.user.uid;

      const totals = await deleteOwnedDocs(db, uid);
      grand.users++;
      grand.posts += totals.posts;
      grand.boards += totals.boards;
      grand.comments += totals.comments;

      // Drop the auth account last. After this call we're signed out.
      await deleteUser(cred.user);

      console.log(
        `deleted ${totals.posts} posts, ${totals.boards} boards, ` +
          `${totals.comments} comments, user doc, auth account`
      );
    } catch (err) {
      if (
        err?.code === "auth/user-not-found" ||
        err?.code === "auth/invalid-credential" ||
        err?.code === "auth/invalid-login-credentials"
      ) {
        console.log("already gone, skipping");
      } else {
        console.log(`failed (${err.code || err.message})`);
        throw err;
      }
    } finally {
      try { await signOut(auth); } catch {}
    }
  }

  console.log(
    `\nCleanup complete. Removed ${grand.users} users, ${grand.posts} posts, ` +
      `${grand.boards} boards, ${grand.comments} comments.`
  );
}

cleanup()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("\nCleanup failed:", err);
    process.exit(1);
  });
