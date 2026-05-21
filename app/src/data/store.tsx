import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import type {
  Board,
  BoardVisibility,
  Comment,
  NotificationItem,
  Post,
  User,
} from "./types";
import { DEFAULT_TAGS, normalizeTag } from "./tags";

// Strip undefined values so Firestore doesn't reject the write
function clean<T extends object>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined)
  ) as T;
const STORAGE_KEY = "pixie.v1";

type Persisted = {
  users: User[];
  posts: Post[];
  comments: Comment[];
  boards: Board[];
  notificationsLastReadAt: Record<string, number>;
  currentUserId: string;
  customTags: string[];
};

function load(): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Persisted>;
      return {
        users: parsed.users ?? seedUsers,
        posts: (parsed.posts ?? seedPosts).map((p) => ({
          ...p,
          tags: p.tags ?? [],
        })),
        comments: parsed.comments ?? seedComments,
        boards: parsed.boards ?? seedBoards,
        notificationsLastReadAt: parsed.notificationsLastReadAt ?? {},
        currentUserId: parsed.currentUserId ?? "u1",
        customTags: parsed.customTags ?? [],
      };
    }
  } catch {
    // ignore
  }
  return {
    users: seedUsers,
    posts: seedPosts,
    comments: seedComments,
    boards: seedBoards,
    notificationsLastReadAt: {},
    currentUserId: "u1",
    customTags: [],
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
  boards: Board[];
  currentUser: User;
  currentUserId: string;
  visiblePosts: Post[];
  allTags: string[];
  customTags: string[];
  addCustomTag: (tag: string) => string | null;
  selectedTags: string[];
  toggleSelectedTag: (tag: string) => void;
  clearSelectedTags: () => void;
  getUser: (id: string) => User | undefined;
  getCommentsFor: (postId: string) => Comment[];
  addPost: (
    p: Omit<Post, "id" | "createdAt" | "likedBy" | "endorsedBy" | "authorId">
  ) => Promise<Post>;
  addComment: (postId: string, text: string) => void;
  toggleLike: (postId: string) => void;
  toggleEndorse: (postId: string, note?: string) => void;
  setEndorsementNote: (postId: string, note: string) => void;
  toggleFriend: (userId: string) => void;
  myBoards: Board[];
  boardsVisibleTo: (userId: string) => Board[];
  publicBoardsByUser: (userId: string) => Board[];
  getBoard: (boardId: string) => Board | undefined;
  createBoard: (
    name: string,
    visibility: BoardVisibility,
    description?: string
  ) => Promise<Board>;
  updateBoard: (
    boardId: string,
    partial: Partial<Pick<Board, "name" | "description" | "visibility">>
  ) => void;
  deleteBoard: (boardId: string) => void;
  togglePostInBoard: (boardId: string, postId: string) => void;
  isPostInBoard: (boardId: string, postId: string) => boolean;
  postIsSavedAnywhere: (postId: string) => boolean;
  toggleBoardCollaborator: (boardId: string, userId: string) => void;
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  notificationsLastReadAt: number;
  markNotificationsRead: () => void;
  resetData: () => void;
};

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({
  children,
  authUser,
}: {
  children: ReactNode;
  authUser: User;
}) {
  const [users, setUsers] = useState<User[]>([authUser]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [boards, setBoards] = useState<Board[]>([]);
  const [customTags, setCustomTags] = useState<string[]>([]);
  const [lastNotificationReadAt, setLastNotificationReadAt] = useState(0);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const [usersReady, setUsersReady] = useState(false);
  const [postsReady, setPostsReady] = useState(false);
  const [commentsReady, setCommentsReady] = useState(false);
  const [boardsReady, setBoardsReady] = useState(false);
  const ready = usersReady && postsReady && commentsReady && boardsReady;

  useEffect(() => {
    setUsersReady(false);
    setPostsReady(false);
    setCommentsReady(false);
    setBoardsReady(false);

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(collection(db, "users"), (snap) => {
        setUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() } as User)));
        const me = snap.docs.find((d) => d.id === authUser.id);
        if (me) {
          const data = me.data();
          setCustomTags(data.customTags ?? []);
          setLastNotificationReadAt(data.lastNotificationReadAt ?? 0);
        }
        setUsersReady(true);
      })
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, "posts"), orderBy("createdAt", "desc")),
        (snap) => {
          setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Post)));
          setPostsReady(true);
        }
      )
    );

    unsubs.push(
      onSnapshot(collection(db, "comments"), (snap) => {
        setComments(
          snap.docs.map((d) => ({ id: d.id, ...d.data() } as Comment))
        );
        setCommentsReady(true);
      })
    );

    unsubs.push(
      onSnapshot(collection(db, "boards"), (snap) => {
        const all = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Board));
        setBoards(all);
        // Create the default "Saved" board if this user has none
        const hasDefault = all.some(
          (b) => b.ownerId === authUser.id && b.isDefault
        );
        if (!hasDefault) {
          addDoc(collection(db, "boards"), {
            ownerId: authUser.id,
            name: "Saved",
            visibility: "private",
            collaboratorIds: [],
            postIds: [],
            postAddedAt: {},
            createdAt: Date.now(),
            isDefault: true,
          });
        }
        setBoardsReady(true);
      })
    );

    return () => unsubs.forEach((u) => u());
  }, [authUser.id]);

  const currentUser = useMemo(
    () => users.find((u) => u.id === authUser.id) ?? authUser,
    [users, authUser]
  );

  const visiblePosts = useMemo(() => {
    const friendSet = new Set([currentUser.id, ...currentUser.friends]);
    return posts.filter((p) => friendSet.has(p.authorId));
  }, [posts, currentUser]);

  const getUser = useCallback(
    (id: string) => users.find((u) => u.id === id),
    [users]
  );

  const getCommentsFor = useCallback(
    (postId: string) =>
      comments
        .filter((c) => c.postId === postId)
        .sort((a, b) => a.createdAt - b.createdAt),
    [comments]
  );

  const addPost = useCallback(
    async (
      p: Omit<Post, "id" | "createdAt" | "likedBy" | "endorsedBy" | "authorId">
    ): Promise<Post> => {
      const data = clean({
        ...p,
        authorId: authUser.id,
        createdAt: Date.now(),
        likedBy: [],
        endorsedBy: [],
      });
      const ref = await addDoc(collection(db, "posts"), data);
      return { id: ref.id, ...data } as Post;
    },
    [authUser.id]
  );

  const addComment = useCallback(
    (postId: string, text: string) => {
      addDoc(collection(db, "comments"), {
        postId,
        authorId: authUser.id,
        text,
        createdAt: Date.now(),
      });
    },
    [authUser.id]
  );

  const toggleLike = useCallback(
    (postId: string) => {
      const post = posts.find((p) => p.id === postId);
      if (!post) return;
      const has = post.likedBy.includes(authUser.id);
      updateDoc(doc(db, "posts", postId), {
        likedBy: has ? arrayRemove(authUser.id) : arrayUnion(authUser.id),
      });
    },
    [posts, authUser.id]
  );

  const toggleEndorse = useCallback(
    (postId: string, note?: string) => {
      const post = posts.find((p) => p.id === postId);
      if (!post) return;
      const has = post.endorsedBy.includes(authUser.id);
      if (has) {
        updateDoc(doc(db, "posts", postId), {
          endorsedBy: arrayRemove(authUser.id),
          [`endorsementMeta.${authUser.id}`]: deleteField(),
        });
      } else {
        const meta = clean({
          createdAt: Date.now(),
          ...(note?.trim() ? { note: note.trim() } : {}),
        });
        updateDoc(doc(db, "posts", postId), {
          endorsedBy: arrayUnion(authUser.id),
          [`endorsementMeta.${authUser.id}`]: meta,
        });
      }
    },
    [posts, authUser.id]
  );

  const setEndorsementNote = useCallback(
    (postId: string, note: string) => {
      const post = posts.find((p) => p.id === postId);
      if (!post || !post.endorsedBy.includes(authUser.id)) return;
      const existing = post.endorsementMeta?.[authUser.id];
      updateDoc(doc(db, "posts", postId), {
        [`endorsementMeta.${authUser.id}.note`]:
          note.trim() || deleteField(),
        [`endorsementMeta.${authUser.id}.createdAt`]:
          existing?.createdAt ?? Date.now(),
      });
    },
    [posts, authUser.id]
  );

  const toggleFriend = useCallback(
    (userId: string) => {
      if (userId === authUser.id) return;
      const has = currentUser.friends.includes(userId);
      updateDoc(doc(db, "users", authUser.id), {
        friends: has ? arrayRemove(userId) : arrayUnion(userId),
      });
    },
    [authUser.id, currentUser.friends]
  );

  const addCustomTag = useCallback(
    (raw: string): string | null => {
      const tag = normalizeTag(raw);
      if (!tag) return null;
      if (new Set([...DEFAULT_TAGS, ...customTags]).has(tag)) return tag;
      updateDoc(doc(db, "users", authUser.id), {
        customTags: arrayUnion(tag),
      });
      return tag;
    },
    [authUser.id, customTags]
  );

  const allTags = useMemo(() => {
    const fromPosts = new Set<string>();
    posts.forEach((p) => p.tags?.forEach((t) => fromPosts.add(t)));
    return Array.from(
      new Set([...DEFAULT_TAGS, ...customTags, ...fromPosts])
    ).sort();
  }, [customTags, posts]);

  const toggleSelectedTag = useCallback(
    (tag: string) =>
      setSelectedTags((prev) =>
        prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
      ),
    []
  );

  const clearSelectedTags = useCallback(() => setSelectedTags([]), []);

  // ─── Boards ───────────────────────────────────────────────────────────────

  const myBoards = useMemo(
    () =>
      boards
        .filter(
          (b) =>
            b.ownerId === currentUser.id ||
            b.collaboratorIds.includes(currentUser.id)
        )
        .sort((a, b) => {
          if (a.isDefault) return -1;
          if (b.isDefault) return 1;
          return b.createdAt - a.createdAt;
        }),
    [boards, currentUser.id]
  );

  const boardsVisibleTo = useCallback(
    (userId: string) =>
      boards.filter(
        (b) =>
          b.ownerId === userId ||
          b.collaboratorIds.includes(userId) ||
          b.visibility === "public"
      ),
    [boards]
  );

  const publicBoardsByUser = useCallback(
    (userId: string) =>
      boards
        .filter((b) => b.ownerId === userId && b.visibility === "public")
        .sort((a, b) => b.createdAt - a.createdAt),
    [boards]
  );

  const getBoard = useCallback(
    (boardId: string) => boards.find((b) => b.id === boardId),
    [boards]
  );

  const createBoard = useCallback(
    async (
      name: string,
      visibility: BoardVisibility,
      description?: string
    ): Promise<Board> => {
      const data = clean({
        ownerId: authUser.id,
        name: name.trim() || "New board",
        description: description?.trim() || undefined,
        visibility,
        collaboratorIds: [],
        postIds: [],
        postAddedAt: {},
        createdAt: Date.now(),
      });
      const ref = await addDoc(collection(db, "boards"), data);
      return { id: ref.id, ...data } as Board;
    },
    [authUser.id]
  );

  const updateBoard = useCallback(
    (
      boardId: string,
      partial: Partial<Pick<Board, "name" | "description" | "visibility">>
    ) => {
      const b = boards.find((b) => b.id === boardId);
      if (!b || b.ownerId !== authUser.id) return;
      updateDoc(doc(db, "boards", boardId), clean(partial));
    },
    [boards, authUser.id]
  );

  const deleteBoard = useCallback(
    (boardId: string) => {
      const b = boards.find((b) => b.id === boardId);
      if (!b || b.ownerId !== authUser.id || b.isDefault) return;
      deleteDoc(doc(db, "boards", boardId));
    },
    [boards, authUser.id]
  );

  const togglePostInBoard = useCallback(
    (boardId: string, postId: string) => {
      const b = boards.find((b) => b.id === boardId);
      if (!b) return;
      const canEdit =
        b.ownerId === authUser.id || b.collaboratorIds.includes(authUser.id);
      if (!canEdit) return;
      const has = b.postIds.includes(postId);
      if (has) {
        updateDoc(doc(db, "boards", boardId), {
          postIds: arrayRemove(postId),
          [`postAddedAt.${postId}`]: deleteField(),
        });
      } else {
        updateDoc(doc(db, "boards", boardId), {
          postIds: arrayUnion(postId),
          [`postAddedAt.${postId}`]: Date.now(),
        });
      }
    },
    [boards, authUser.id]
  );

  const isPostInBoard = useCallback(
    (boardId: string, postId: string) => {
      const b = boards.find((x) => x.id === boardId);
      return b ? b.postIds.includes(postId) : false;
    },
    [boards]
  );

  const postIsSavedAnywhere = useCallback(
    (postId: string) =>
      boards.some(
        (b) =>
          (b.ownerId === authUser.id ||
            b.collaboratorIds.includes(authUser.id)) &&
          b.postIds.includes(postId)
      ),
    [boards, authUser.id]
  );

  const toggleBoardCollaborator = useCallback(
    (boardId: string, userId: string) => {
      const b = boards.find((b) => b.id === boardId);
      if (!b || b.ownerId !== authUser.id) return;
      const has = b.collaboratorIds.includes(userId);
      updateDoc(doc(db, "boards", boardId), {
        collaboratorIds: has ? arrayRemove(userId) : arrayUnion(userId),
      });
    },
    [boards, authUser.id]
  );

  // ─── Notifications (derived) ──────────────────────────────────────────────

  const notifications = useMemo<NotificationItem[]>(() => {
    const me = authUser.id;
    const list: NotificationItem[] = [];

    for (const c of comments) {
      if (c.authorId === me) continue;
      const post = posts.find((p) => p.id === c.postId);
      if (!post || post.authorId !== me) continue;
      list.push({
        id: `n_c_${c.id}`,
        type: "comment",
        fromUserId: c.authorId,
        postId: c.postId,
        text: c.text,
        createdAt: c.createdAt,
      });
    }

    for (const post of posts) {
      if (post.authorId !== me) continue;
      for (const userId of post.endorsedBy) {
        if (userId === me) continue;
        const meta = post.endorsementMeta?.[userId];
        list.push({
          id: `n_r_${post.id}_${userId}`,
          type: "recommend",
          fromUserId: userId,
          postId: post.id,
          text: meta?.note,
          createdAt: meta?.createdAt ?? post.createdAt,
        });
      }
    }

    for (const post of posts) {
      if (post.authorId === me || !post.taggedUserIds.includes(me)) continue;
      list.push({
        id: `n_t_${post.id}`,
        type: "tag",
        fromUserId: post.authorId,
        postId: post.id,
        createdAt: post.createdAt,
      });
    }

    for (const board of boards) {
      if (board.visibility !== "public" || board.ownerId === me) continue;
      for (const postId of board.postIds) {
        const post = posts.find((p) => p.id === postId);
        if (!post || post.authorId !== me) continue;
        list.push({
          id: `n_s_${board.id}_${postId}`,
          type: "save",
          fromUserId: board.ownerId,
          postId,
          boardId: board.id,
          text: board.name,
          createdAt: board.postAddedAt[postId] ?? board.createdAt,
        });
      }
    }

    for (const board of boards) {
      if (!board.collaboratorIds.includes(me) || board.ownerId === me) continue;
      list.push({
        id: `n_collab_${board.id}`,
        type: "collab",
        fromUserId: board.ownerId,
        boardId: board.id,
        text: board.name,
        createdAt: board.createdAt,
      });
    }

    return list.sort((a, b) => b.createdAt - a.createdAt).slice(0, 50);
  }, [comments, posts, boards, authUser.id]);

  const unreadNotificationCount = useMemo(
    () =>
      notifications.filter((n) => n.createdAt > lastNotificationReadAt).length,
    [notifications, lastNotificationReadAt]
  );

  const markNotificationsRead = useCallback(() => {
    updateDoc(doc(db, "users", authUser.id), {
      lastNotificationReadAt: Date.now(),
    });
  }, [authUser.id]);

  const resetData = useCallback(() => {
    console.warn("Reset is not available with Firestore backend.");
  }, []);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream-50">
        <p className="text-sm text-ink-400">Loading…</p>
      </div>
    );
  }

  const value: StoreValue = {
    users,
    posts,
    comments,
    boards,
    currentUser,
    currentUserId: authUser.id,
    visiblePosts,
    allTags,
    customTags,
    addCustomTag,
    selectedTags,
    toggleSelectedTag,
    clearSelectedTags,
    getUser,
    getCommentsFor,
    addPost,
    addComment,
    toggleLike,
    toggleEndorse,
    setEndorsementNote,
    toggleFriend,
    myBoards,
    boardsVisibleTo,
    publicBoardsByUser,
    getBoard,
    createBoard,
    updateBoard,
    deleteBoard,
    togglePostInBoard,
    isPostInBoard,
    postIsSavedAnywhere,
    toggleBoardCollaborator,
    notifications,
    unreadNotificationCount,
    notificationsLastReadAt: lastNotificationReadAt,
    markNotificationsRead,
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
