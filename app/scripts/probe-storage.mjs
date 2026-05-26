// Quick check: can an authenticated user write to Firebase Storage?
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { FIREBASE_CONFIG, SHARED_PASSWORD } from "./demo-personas.mjs";

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const storage = getStorage(app);

const cred = await signInWithEmailAndPassword(auth, "demo@pixie.test", SHARED_PASSWORD);
console.log("signed in as demo, uid:", cred.user.uid);

const testBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]); // PNG header bytes
const path = `posts/${cred.user.uid}/probe-${Date.now()}/test.png`;
const r = ref(storage, path);

console.log(`attempting upload to ${path}…`);
try {
  const result = await Promise.race([
    uploadBytes(r, testBytes),
    new Promise((_, reject) => setTimeout(() => reject(new Error("TIMEOUT after 15s")), 15000)),
  ]);
  console.log("upload OK, metadata:", result.metadata?.name);
  const url = await getDownloadURL(r);
  console.log("download URL:", url);
} catch (e) {
  console.log("FAIL:", e.code || e.message);
}
process.exit(0);
