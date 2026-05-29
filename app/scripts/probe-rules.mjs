// Probe what the live Firestore rules allow for an authenticated client.
// Throwaway — used to design the seed script around what's actually allowed.

import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import {
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  collection,
  setDoc,
  updateDoc,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDy79-kmTERtvVm9klca3arcVK_o0UnAzQ",
  authDomain: "trail-674d5.firebaseapp.com",
  projectId: "trail-674d5",
  storageBucket: "trail-674d5.firebasestorage.app",
  messagingSenderId: "1076279292702",
  appId: "1:1076279292702:web:8cef775980ce4673e0cf0f",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const cred = await signInWithEmailAndPassword(auth, "demo@pixie.test", "demopass123");
const uid = cred.user.uid;
console.log(`signed in: ${uid}\n`);

async function probe(label, fn) {
  try {
    await fn();
    console.log(`OK   ${label}`);
  } catch (err) {
    console.log(`FAIL ${label}   (${err.code || err.message})`);
  }
}

// Try various operations on docs that already exist (created by the seed)

// 1. setDoc on own user doc (overwrite)
await probe("setDoc users/{my_uid} (overwrite)", () =>
  setDoc(doc(db, "users", uid), {
    username: "demo",
    name: "Demo Account",
    avatarColor: "#fde68a",
    friends: [],
  })
);

// 2. setDoc on own user doc with merge
await probe("setDoc users/{my_uid} (merge)", () =>
  setDoc(doc(db, "users", uid), { name: "Demo Account v2" }, { merge: true })
);

// 3. updateDoc on own user doc
await probe("updateDoc users/{my_uid} (name only)", () =>
  updateDoc(doc(db, "users", uid), { name: "Demo Account v3" })
);

// 4. updateDoc changing username
await probe("updateDoc users/{my_uid} (username change)", () =>
  updateDoc(doc(db, "users", uid), { username: "demo_probe" })
);

// 5. updateDoc changing friends
await probe("updateDoc users/{my_uid} (friends array)", () =>
  updateDoc(doc(db, "users", uid), { friends: ["fake_friend"] })
);

// 6. delete own user doc
await probe("deleteDoc users/{my_uid}", () =>
  deleteDoc(doc(db, "users", uid))
);

// 7. re-create after delete (should be allowed)
await probe("setDoc users/{my_uid} (after delete)", () =>
  setDoc(doc(db, "users", uid), {
    username: "demo",
    name: "Demo Account",
    avatarColor: "#fde68a",
    friends: [],
  })
);

// 8. setDoc on existing post (p1 owned by demo)
await probe("setDoc posts/p1 (overwrite, own post)", () =>
  setDoc(doc(db, "posts", "p1"), {
    authorId: uid,
    title: "Probed",
    locationName: "x",
    lat: 0,
    lng: 0,
    notes: "",
    photos: [],
    taggedUserIds: [],
    tags: [],
    createdAt: Date.now(),
    likedBy: [],
    endorsedBy: [],
  })
);

// 9. updateDoc on existing post
await probe("updateDoc posts/p1 (notes field only)", () =>
  updateDoc(doc(db, "posts", "p1"), { notes: "probe updated" })
);

// 10. delete own post
await probe("deleteDoc posts/p1", () =>
  deleteDoc(doc(db, "posts", "p1"))
);

process.exit(0);
