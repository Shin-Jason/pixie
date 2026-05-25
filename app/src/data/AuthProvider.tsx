import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import type { User } from "./types";
import { logSessionStartOnce, setMetricsUser } from "./metrics";

type AuthContextValue = {
  firebaseUser: FirebaseUser | null;
  pixieUser: User | null;
  loading: boolean;
  setPixieUser: (u: User) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [pixieUser, setPixieUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        const snap = await getDoc(doc(db, "users", fbUser.uid));
        setPixieUser(
          snap.exists()
            ? { id: fbUser.uid, ...(snap.data() as Omit<User, "id">) }
            : null
        );
        setMetricsUser(fbUser.uid);
        logSessionStartOnce(fbUser.uid);
      } else {
        setPixieUser(null);
        setMetricsUser(null);
      }
      setLoading(false);
    });
  }, []);

  return (
    <AuthContext.Provider value={{ firebaseUser, pixieUser, loading, setPixieUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
