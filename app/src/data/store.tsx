import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  Board,
  BoardVisibility,
  Comment,
  NotificationItem,
  Post,
  User,
} from "./types";
import {
  seedBoards,
  seedComments,
  seedPosts,
  seedUsers,
} from "./seed";
import { DEFAULT_TAGS, normalizeTag } from "./tags";

const STORAGE_KEY = "geofeed.v5";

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
  setCurrentUserId: (id: string) => void;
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
  ) => Post;
  addComment: (postId: string, text: string) => void;
  toggleLike: (postId: string) => void;
  toggleEndorse: (postId: string, note?: string) => void;
  setEndorsementNote: (postId: string, note: string) => void;
  toggleFriend: (userId: string) => void;
  // Boards
  myBoards: Board[];
  boardsVisibleTo: (userId: string) => Board[];
  publicBoardsByUser: (userId: string) => Board[];
  getBoard: (boardId: string) => Board | undefined;
  createBoard: (name: string, visibility: BoardVisibility, description?: string) => Board;
  updateBoard: (boardId: string, partial: Partial<Pick<Board, "name" | "description" | "visibility">>) => void;
  deleteBoard: (boardId: string) => void;
  togglePostInBoard: (boardId: string, postId: string) => void;
  isPostInBoard: (boardId: string, postId: string) => boolean;
  postIsSavedAnywhere: (postId: string) => boolean;
  toggleBoardCollaborator: (boardId: string, userId: string) => void;
  // Notifications
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  notificationsLastReadAt: number;
  markNotificationsRead: () => void;
  resetData: () => void;
};

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(() => load());
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  useEffect(() => {
    save(state);
  }, [state]);

  const toggleSelectedTag = useCallback((tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }, []);

  const clearSelectedTags = useCallback(() => setSelectedTags([]), []);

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
    (postId: string, note?: string) => {
      setState((s) => ({
        ...s,
        posts: s.posts.map((p) => {
          if (p.id !== postId) return p;
          const has = p.endorsedBy.includes(currentUser.id);
          if (has) {
            const meta = { ...(p.endorsementMeta ?? {}) };
            delete meta[currentUser.id];
            return {
              ...p,
              endorsedBy: p.endorsedBy.filter((id) => id !== currentUser.id),
              endorsementMeta: meta,
            };
          } else {
            const meta = { ...(p.endorsementMeta ?? {}) };
            meta[currentUser.id] = {
              note: note?.trim() || undefined,
              createdAt: Date.now(),
            };
            return {
              ...p,
              endorsedBy: [...p.endorsedBy, currentUser.id],
              endorsementMeta: meta,
            };
          }
        }),
      }));
    },
    [currentUser.id]
  );

  const setEndorsementNote = useCallback(
    (postId: string, note: string) => {
      setState((s) => ({
        ...s,
        posts: s.posts.map((p) => {
          if (p.id !== postId) return p;
          if (!p.endorsedBy.includes(currentUser.id)) return p;
          const meta = { ...(p.endorsementMeta ?? {}) };
          const trimmed = note.trim();
          meta[currentUser.id] = {
            note: trimmed || undefined,
            createdAt: meta[currentUser.id]?.createdAt ?? Date.now(),
          };
          return { ...p, endorsementMeta: meta };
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
      boards: seedBoards,
      notificationsLastReadAt: {},
      currentUserId: "u1",
      customTags: [],
    });
  }, []);

  const allTags = useMemo(() => {
    const fromPosts = new Set<string>();
    state.posts.forEach((p) => p.tags?.forEach((t) => fromPosts.add(t)));
    const all = new Set<string>([
      ...DEFAULT_TAGS,
      ...state.customTags,
      ...fromPosts,
    ]);
    return Array.from(all).sort();
  }, [state.customTags, state.posts]);

  const addCustomTag = useCallback((raw: string): string | null => {
    const tag = normalizeTag(raw);
    if (!tag) return null;
    setState((s) => {
      const existing = new Set<string>([
        ...DEFAULT_TAGS,
        ...s.customTags,
      ]);
      if (existing.has(tag)) return s;
      return { ...s, customTags: [...s.customTags, tag] };
    });
    return tag;
  }, []);

  // ─── Boards ─────────────────────────────────────────────────────────────
  const myBoards = useMemo(() => {
    return state.boards
      .filter(
        (b) =>
          b.ownerId === currentUser.id ||
          b.collaboratorIds.includes(currentUser.id)
      )
      .sort((a, b) => {
        if (a.isDefault) return -1;
        if (b.isDefault) return 1;
        return b.createdAt - a.createdAt;
      });
  }, [state.boards, currentUser.id]);

  const boardsVisibleTo = useCallback(
    (userId: string) => {
      return state.boards.filter((b) => {
        if (b.ownerId === userId) return true;
        if (b.collaboratorIds.includes(userId)) return true;
        if (b.visibility === "public") return true;
        return false;
      });
    },
    [state.boards]
  );

  const publicBoardsByUser = useCallback(
    (userId: string) =>
      state.boards
        .filter((b) => b.ownerId === userId && b.visibility === "public")
        .sort((a, b) => b.createdAt - a.createdAt),
    [state.boards]
  );

  const getBoard = useCallback(
    (boardId: string) => state.boards.find((b) => b.id === boardId),
    [state.boards]
  );

  const createBoard = useCallback<StoreValue["createBoard"]>(
    (name, visibility, description) => {
      const board: Board = {
        id: `b_${Date.now()}`,
        ownerId: currentUser.id,
        name: name.trim() || "New board",
        description: description?.trim() || undefined,
        visibility,
        collaboratorIds: [],
        postIds: [],
        postAddedAt: {},
        createdAt: Date.now(),
      };
      setState((s) => ({ ...s, boards: [board, ...s.boards] }));
      return board;
    },
    [currentUser.id]
  );

  const updateBoard = useCallback<StoreValue["updateBoard"]>(
    (boardId, partial) => {
      setState((s) => ({
        ...s,
        boards: s.boards.map((b) =>
          b.id === boardId && b.ownerId === currentUser.id
            ? { ...b, ...partial, name: partial.name ?? b.name }
            : b
        ),
      }));
    },
    [currentUser.id]
  );

  const deleteBoard = useCallback(
    (boardId: string) => {
      setState((s) => ({
        ...s,
        boards: s.boards.filter(
          (b) =>
            !(
              b.id === boardId &&
              b.ownerId === currentUser.id &&
              !b.isDefault
            )
        ),
      }));
    },
    [currentUser.id]
  );

  const togglePostInBoard = useCallback(
    (boardId: string, postId: string) => {
      setState((s) => ({
        ...s,
        boards: s.boards.map((b) => {
          if (b.id !== boardId) return b;
          // Owner OR collaborator can save/unsave
          const canEdit =
            b.ownerId === currentUser.id ||
            b.collaboratorIds.includes(currentUser.id);
          if (!canEdit) return b;
          const has = b.postIds.includes(postId);
          if (has) {
            const { [postId]: _removed, ...rest } = b.postAddedAt;
            void _removed;
            return {
              ...b,
              postIds: b.postIds.filter((id) => id !== postId),
              postAddedAt: rest,
            };
          }
          return {
            ...b,
            postIds: [postId, ...b.postIds],
            postAddedAt: { ...b.postAddedAt, [postId]: Date.now() },
          };
        }),
      }));
    },
    [currentUser.id]
  );

  const isPostInBoard = useCallback(
    (boardId: string, postId: string) => {
      const b = state.boards.find((x) => x.id === boardId);
      return b ? b.postIds.includes(postId) : false;
    },
    [state.boards]
  );

  const postIsSavedAnywhere = useCallback(
    (postId: string) => {
      return state.boards.some(
        (b) =>
          (b.ownerId === currentUser.id ||
            b.collaboratorIds.includes(currentUser.id)) &&
          b.postIds.includes(postId)
      );
    },
    [state.boards, currentUser.id]
  );

  const toggleBoardCollaborator = useCallback(
    (boardId: string, userId: string) => {
      setState((s) => ({
        ...s,
        boards: s.boards.map((b) => {
          if (b.id !== boardId || b.ownerId !== currentUser.id) return b;
          const has = b.collaboratorIds.includes(userId);
          return {
            ...b,
            collaboratorIds: has
              ? b.collaboratorIds.filter((id) => id !== userId)
              : [...b.collaboratorIds, userId],
          };
        }),
      }));
    },
    [currentUser.id]
  );

  // ─── Notifications (derived) ────────────────────────────────────────────
  const notifications = useMemo<NotificationItem[]>(() => {
    const me = currentUser.id;
    const list: NotificationItem[] = [];

    // Comments on my posts
    for (const c of state.comments) {
      if (c.authorId === me) continue;
      const post = state.posts.find((p) => p.id === c.postId);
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

    // Recommendations on my posts (with notes/timestamps if available)
    for (const post of state.posts) {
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

    // Tag mentions on me
    for (const post of state.posts) {
      if (post.authorId === me) continue;
      if (!post.taggedUserIds.includes(me)) continue;
      list.push({
        id: `n_t_${post.id}`,
        type: "tag",
        fromUserId: post.authorId,
        postId: post.id,
        createdAt: post.createdAt,
      });
    }

    // Saves of my posts to public boards
    for (const board of state.boards) {
      if (board.visibility !== "public") continue;
      if (board.ownerId === me) continue;
      for (const postId of board.postIds) {
        const post = state.posts.find((p) => p.id === postId);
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

    // Collaborator additions to me
    for (const board of state.boards) {
      if (!board.collaboratorIds.includes(me)) continue;
      if (board.ownerId === me) continue;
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
  }, [state.comments, state.posts, state.boards, currentUser.id]);

  const unreadNotificationCount = useMemo(() => {
    const lastRead = state.notificationsLastReadAt[currentUser.id] ?? 0;
    return notifications.filter((n) => n.createdAt > lastRead).length;
  }, [notifications, state.notificationsLastReadAt, currentUser.id]);

  const markNotificationsRead = useCallback(() => {
    setState((s) => ({
      ...s,
      notificationsLastReadAt: {
        ...s.notificationsLastReadAt,
        [currentUser.id]: Date.now(),
      },
    }));
  }, [currentUser.id]);

  const value: StoreValue = {
    users: state.users,
    posts: state.posts,
    comments: state.comments,
    boards: state.boards,
    currentUser,
    currentUserId: state.currentUserId,
    setCurrentUserId,
    visiblePosts,
    allTags,
    customTags: state.customTags,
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
    notificationsLastReadAt:
      state.notificationsLastReadAt[currentUser.id] ?? 0,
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
