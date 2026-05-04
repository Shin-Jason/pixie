import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Comment, Post, User } from "./types";
import { seedComments, seedPosts, seedUsers } from "./seed";

const STORAGE_KEY = "geofeed.v1";

type Persisted = {
  users: User[];
  posts: Post[];
  comments: Comment[];
  currentUserId: string;
};

function load(): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Persisted;
  } catch {
    // ignore
  }
  return {
    users: seedUsers,
    posts: seedPosts,
    comments: seedComments,
    currentUserId: "u1",
  };
}

function save(state: Persisted) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

type StoreValue = {
  users: User[];
  posts: Post[];
  comments: Comment[];
  currentUser: User;
  currentUserId: string;
  setCurrentUserId: (id: string) => void;
  visiblePosts: Post[];
  getUser: (id: string) => User | undefined;
  getCommentsFor: (postId: string) => Comment[];
  addPost: (
    p: Omit<Post, "id" | "createdAt" | "likedBy" | "endorsedBy" | "authorId">
  ) => Post;
  addComment: (postId: string, text: string) => void;
  toggleLike: (postId: string) => void;
  toggleEndorse: (postId: string) => void;
  toggleFriend: (userId: string) => void;
  resetData: () => void;
};

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(() => load());

  useEffect(() => {
    save(state);
  }, [state]);

  const currentUser = useMemo(
    () =>
      state.users.find((u) => u.id === state.currentUserId) ?? state.users[0],
    [state.users, state.currentUserId]
  );

  const visiblePosts = useMemo(() => {
    const friendSet = new Set([currentUser.id, ...currentUser.friends]);
    return state.posts
      .filter((p) => friendSet.has(p.authorId))
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [state.posts, currentUser]);

  const getUser = useCallback(
    (id: string) => state.users.find((u) => u.id === id),
    [state.users]
  );

  const getCommentsFor = useCallback(
    (postId: string) =>
      state.comments
        .filter((c) => c.postId === postId)
        .sort((a, b) => a.createdAt - b.createdAt),
    [state.comments]
  );

  const addPost: StoreValue["addPost"] = useCallback(
    (p) => {
      const post: Post = {
        ...p,
        id: `p_${Date.now()}`,
        authorId: currentUser.id,
        createdAt: Date.now(),
        likedBy: [],
        endorsedBy: [],
      };
      setState((s) => ({ ...s, posts: [post, ...s.posts] }));
      return post;
    },
    [currentUser.id]
  );

  const addComment = useCallback(
    (postId: string, text: string) => {
      const comment: Comment = {
        id: `c_${Date.now()}`,
        postId,
        authorId: currentUser.id,
        text,
        createdAt: Date.now(),
      };
      setState((s) => ({ ...s, comments: [...s.comments, comment] }));
    },
    [currentUser.id]
  );

  const toggleLike = useCallback(
    (postId: string) => {
      setState((s) => ({
        ...s,
        posts: s.posts.map((p) => {
          if (p.id !== postId) return p;
          const has = p.likedBy.includes(currentUser.id);
          return {
            ...p,
            likedBy: has
              ? p.likedBy.filter((id) => id !== currentUser.id)
              : [...p.likedBy, currentUser.id],
          };
        }),
      }));
    },
    [currentUser.id]
  );

  const toggleEndorse = useCallback(
    (postId: string) => {
      setState((s) => ({
        ...s,
        posts: s.posts.map((p) => {
          if (p.id !== postId) return p;
          const has = p.endorsedBy.includes(currentUser.id);
          return {
            ...p,
            endorsedBy: has
              ? p.endorsedBy.filter((id) => id !== currentUser.id)
              : [...p.endorsedBy, currentUser.id],
          };
        }),
      }));
    },
    [currentUser.id]
  );

  const toggleFriend = useCallback(
    (userId: string) => {
      if (userId === currentUser.id) return;
      setState((s) => ({
        ...s,
        users: s.users.map((u) => {
          if (u.id !== currentUser.id) return u;
          const has = u.friends.includes(userId);
          return {
            ...u,
            friends: has
              ? u.friends.filter((id) => id !== userId)
              : [...u.friends, userId],
          };
        }),
      }));
    },
    [currentUser.id]
  );

  const setCurrentUserId = useCallback((id: string) => {
    setState((s) => ({ ...s, currentUserId: id }));
  }, []);

  const resetData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState({
      users: seedUsers,
      posts: seedPosts,
      comments: seedComments,
      currentUserId: "u1",
    });
  }, []);

  const value: StoreValue = {
    users: state.users,
    posts: state.posts,
    comments: state.comments,
    currentUser,
    currentUserId: state.currentUserId,
    setCurrentUserId,
    visiblePosts,
    getUser,
    getCommentsFor,
    addPost,
    addComment,
    toggleLike,
    toggleEndorse,
    toggleFriend,
    resetData,
  };

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}
