// Self-contained, self-cleaning check: can an authenticated user upload to
// Firebase Storage? Creates a throwaway auth account, attempts an upload,
// then deletes the account + uploaded object so nothing lingers.
import { initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  signInWithEmailAndPassword,
} from "firebase/auth";
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytes,
} from "firebase/storage";
import { FIREBASE_CONFIG, SHARED_PASSWORD } from "./demo-personas.mjs";

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const storage = getStorage(app);

const email = `stortest-${Date.now().toString(36)}@pixie.test`;
let cred;
try {
  cred = await createUserWithEmailAndPassword(auth, email, SHARED_PASSWORD);
} catch {
  cred = await signInWithEmailAndPassword(auth, email, SHARED_PASSWORD);
}
const uid = cred.user.uid;
console.log("temp uid:", uid);

const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
const path = `posts/${uid}/probe-${Date.now()}/test.png`;
const r = ref(storage, path);

let uploadWorks = false;
try {
  await Promise.race([
    uploadBytes(r, bytes),
    new Promise((_, rej) => setTimeout(() => rej(new Error("TIMEOUT")), 15000)),
  ]);
  const url = await getDownloadURL(r);
  uploadWorks = true;
  console.log("UPLOAD OK →", url.slice(0, 80) + "…");
} catch (e) {
  console.log("UPLOAD FAIL:", e.code || e.message);
}

// Clean up the uploaded object and the throwaway account.
try {
  if (uploadWorks) await deleteObject(r);
} catch {}
try {
  await deleteUser(cred.user);
  console.log("cleaned up temp account");
} catch (e) {
  console.log("could not delete temp account:", e.code || e.message);
}

console.log(uploadWorks ? "\nRESULT: Storage uploads WORK ✅" : "\nRESULT: Storage still BLOCKED ❌");
process.exit(0);
