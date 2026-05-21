import { useState } from "react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { auth } from "../firebase";

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (e: unknown) {
      setError(e instanceof Error ? friendlyError(e.message) : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const handleEmail = () =>
    run(() =>
      mode === "up"
        ? createUserWithEmailAndPassword(auth, email, password)
        : signInWithEmailAndPassword(auth, email, password)
    );

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream-50 px-6">
      <div className="w-full max-w-sm">
        <div className="mb-10 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-moss-600">
            Welcome to
          </p>
          <h1 className="display text-5xl font-semibold text-ink-900">Trail</h1>
          <p className="mt-2 text-sm text-ink-500">
            Share and discover spots with friends
          </p>
        </div>

        <button
          onClick={() => run(() => signInWithPopup(auth, new GoogleAuthProvider()))}
          disabled={busy}
          className="flex w-full items-center justify-center gap-3 rounded-2xl border border-cream-300 bg-white px-4 py-3 text-sm font-semibold text-ink-900 shadow-soft transition hover:bg-cream-50 disabled:opacity-50"
        >
          <GoogleIcon />
          Continue with Google
        </button>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-cream-300" />
          <span className="text-xs text-ink-400">or</span>
          <div className="h-px flex-1 bg-cream-300" />
        </div>

        <div className="space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="w-full rounded-full border border-cream-300 bg-white px-4 py-2.5 text-sm placeholder-ink-400 focus:border-moss-500 focus:outline-none"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            onKeyDown={(e) => e.key === "Enter" && handleEmail()}
            className="w-full rounded-full border border-cream-300 bg-white px-4 py-2.5 text-sm placeholder-ink-400 focus:border-moss-500 focus:outline-none"
          />
          {error && <p className="text-xs text-clay-600">{error}</p>}
          <button
            onClick={handleEmail}
            disabled={busy || !email || !password}
            className="w-full rounded-full bg-moss-700 px-4 py-2.5 text-sm font-semibold text-cream-50 shadow-soft transition hover:bg-moss-800 disabled:opacity-40"
          >
            {mode === "up" ? "Create account" : "Sign in"}
          </button>
        </div>

        <p className="mt-5 text-center text-xs text-ink-500">
          {mode === "in" ? "No account? " : "Already have one? "}
          <button
            onClick={() => { setMode(mode === "in" ? "up" : "in"); setError(""); }}
            className="font-semibold text-moss-700 hover:underline"
          >
            {mode === "in" ? "Sign up" : "Sign in"}
          </button>
        </p>
      </div>
    </div>
  );
}

function friendlyError(msg: string): string {
  if (msg.includes("user-not-found") || msg.includes("wrong-password") || msg.includes("invalid-credential"))
    return "Incorrect email or password.";
  if (msg.includes("email-already-in-use")) return "An account with that email already exists.";
  if (msg.includes("weak-password")) return "Password must be at least 6 characters.";
  if (msg.includes("invalid-email")) return "Please enter a valid email.";
  return msg;
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20H24v8h11.3C33.6 32.9 29.2 36 24 36a12 12 0 0 1 0-24c3.1 0 5.9 1.2 8 3.1l5.7-5.7A20 20 0 1 0 44 24c0-1.4-.1-2.7-.4-4z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8A12 12 0 0 1 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7A20 20 0 0 0 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44a20 20 0 0 0 13.5-5.3l-6.2-5.2A12 12 0 0 1 12.8 27l-6.5 5A20 20 0 0 0 24 44z" />
      <path fill="#1976D2" d="M43.6 20H24v8h11.3a12.1 12.1 0 0 1-4.1 5.5l6.2 5.2C40.8 35.2 44 30 44 24c0-1.4-.1-2.7-.4-4z" />
    </svg>
  );
}
