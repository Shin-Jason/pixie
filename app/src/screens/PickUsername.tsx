import { useState } from "react";
import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth, db } from "../firebase";
import { useAuth } from "../data/AuthProvider";
import type { User } from "../data/types";

const AVATAR_COLORS = ["#fde68a", "#bbf7d0", "#fbcfe8", "#bae6fd", "#ddd6fe"];

export default function PickUsername() {
  const { firebaseUser, setPixieUser } = useAuth();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState(firebaseUser?.displayName ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    const trimmed = username.trim();
    if (!trimmed) return;
    setBusy(true);
    setError("");

    try {
      const snap = await getDocs(
        query(collection(db, "users"), where("username", "==", trimmed))
      );
      if (!snap.empty) {
        setError("Username is already taken.");
        return;
      }

      const userData: Omit<User, "id"> = {
        username: trimmed,
        name: displayName.trim() || trimmed,
        avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
        ...(firebaseUser?.photoURL ? { avatarUrl: firebaseUser.photoURL } : {}),
        friends: [],
      };

      await setDoc(doc(db, "users", firebaseUser!.uid), userData);
      setPixieUser({ id: firebaseUser!.uid, ...userData });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to save. Check Firestore rules.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream-50 px-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-600">
            Pixie
          </p>
          <h1 className="display text-4xl font-semibold text-ink-900">
            One more thing
          </h1>
          <p className="mt-2 text-sm text-ink-500">
            Pick a username so friends can find you
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-500">
              Display name
            </label>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-full border border-cream-300 bg-white px-4 py-2.5 text-sm placeholder-ink-400 focus:border-moss-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-500">
              Username
            </label>
            <div className="flex items-center rounded-full border border-cream-300 bg-white px-4 py-2.5 focus-within:border-moss-500">
              <span className="select-none text-sm text-ink-400">@</span>
              <input
                value={username}
                onChange={(e) => {
                  setError("");
                  setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""));
                }}
                onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
                placeholder="username"
                maxLength={20}
                className="flex-1 bg-transparent text-sm placeholder-ink-400 focus:outline-none"
              />
            </div>
            {error && <p className="mt-1 text-xs text-clay-600">{error}</p>}
          </div>

          <button
            onClick={handleSubmit}
            disabled={busy || !username.trim() || !displayName.trim()}
            className="w-full rounded-full bg-moss-700 px-4 py-2.5 text-sm font-semibold text-cream-50 shadow-soft transition hover:bg-moss-800 disabled:opacity-40"
          >
            {busy ? "Setting up…" : "Get started"}
          </button>
        </div>

        <p className="mt-8 text-center">
          <button
            onClick={() => signOut(auth)}
            className="text-xs text-ink-400 hover:text-ink-600"
          >
            Use a different account
          </button>
        </p>
      </div>
    </div>
  );
}
