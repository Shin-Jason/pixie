import { addDoc, collection } from "firebase/firestore";
import { auth, db } from "../firebase";

export function logEvent(event: string, extras?: Record<string, unknown>) {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  addDoc(collection(db, "analytics_events"), {
    event,
    uid,
    ts: Date.now(),
    ...extras,
  }).catch(() => {}); // fire-and-forget, never blocks the UI
}
