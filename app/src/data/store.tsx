import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
import { DEFAULT_TAGS } from "./tags";
import { logEvent } from "./metrics";

// Strip undefined values so Firestore doesn't reject the write
function clean<T extends object>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined)
  ) as T;
}

type StoreValue = {
  users: User[];
  posts: Post[];
  comments: Comment[];
  boards: Board[];
  currentUser: User;
  currentUserId: string;
  visiblePosts: Post[];
  discoverablePosts: Post[];
  allTags: readonly string[];
  selectedTags: string[];
  toggleSelectedTag: (tag: string) => void;
  clearSelectedTags: () => void;
  getUser: (id: string) => User | undefined;
  getCommentsFor: (postId: string) => Comment[];
  addPost: (
    p: Omit<Post, "id" | "createdAt" | "likedBy" | "endorsedBy" | "authorId">
  ) => Promise<Post>;
  updatePost: (
    postId: string,
    partial: Partial<
      Pick<
        Post,
        | "title"
        | "locationName"
        | "lat"
        | "lng"
        | "notes"
        | "photos"
        | "tags"
        | "taggedUserIds"
        | "visibility"
      >
    >
  ) => void;
  deletePost: (postId: string) => void;
  addComment: (postId: string, text: string, parentId?: string) => void;
  toggleLike: (postId: string) => void;
  toggleEndorse: (postId: string, note?: string) => void;
  setEndorsementNote: (postId: string, note: string) => void;
  // ─── Friends & requests ──────────────────────────────────────────────
  // Friendship is *symmetric*: A and B are friends if either has the other
  // in their `friends` array. This is forced by the Firestore rules — each
  // user can only write their own doc, so a single "accept" can only update
  // the accepter's friends array. Display logic everywhere should go through
  // `areFriends` / `friendIdsOf` rather than reading `friends` directly.
  friendStatus: (userId: string) =>
    | "self"
    | "friends"
    | "outgoing_pending"
    | "incoming_pending"
    | "none";
  areFriends: (a: string, b: string) => boolean;
  friendIdsOf: (userId: string) => string[];
  mutualCountWith: (userId: string) => number;
  incomingFriendRequests: User[];
  outgoingFriendRequests: User[];
  friendSuggestions: User[];
  sendFriendRequest: (userId: string) => void;
  cancelFriendRequest: (userId: string) => void;
  acceptFriendRequest: (fromUserId: string) => void;
  declineFriendRequest: (fromUserId: string) => void;
  removeFriend: (userId: string) => void;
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

  // Authors in my network: me + symmetric friends. Used to scope the feed.
  const networkAuthorIds = useMemo(() => {
    const meId = currentUser.id;
    const ids = new Set<string>([meId, ...(currentUser.friends ?? [])]);
    for (const u of users) {
      if (u.id !== meId && (u.friends ?? []).includes(meId)) ids.add(u.id);
    }
    return ids;
  }, [currentUser, users]);

  // "My network" scope: posts authored by me or a friend, regardless of the
  // post's own visibility (friends see each other's friends-only posts).
  const visiblePosts = useMemo(
    () => posts.filter((p) => networkAuthorIds.has(p.authorId)),
    [posts, networkAuthorIds]
  );

  // "Everyone" / discover scope: my network's posts PLUS every public post
  // from anyone. A post with no `visibility` set counts as "friends", so it
  // only appears here if its author is in my network.
  const discoverablePosts = useMemo(
    () =>
      posts.filter(
        (p) => networkAuthorIds.has(p.authorId) || p.visibility === "public"
      ),
    [posts, networkAuthorIds]
  );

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
      logEvent("post_create", {
        postId: ref.id,
        tagCount: p.tags?.length ?? 0,
        photoCount: p.photos?.length ?? 0,
        taggedUserCount: p.taggedUserIds?.length ?? 0,
        hasNotes: !!p.notes?.trim(),
      });
      return { id: ref.id, ...data } as Post;
    },
    [authUser.id]
  );

  const updatePost = useCallback(
    (
      postId: string,
      partial: Partial<
        Pick<
          Post,
          | "title"
          | "locationName"
          | "lat"
          | "lng"
          | "notes"
          | "photos"
          | "tags"
          | "taggedUserIds"
          | "visibility"
        >
      >
    ) => {
      const post = posts.find((p) => p.id === postId);
      if (!post || post.authorId !== authUser.id) return;
      updateDoc(doc(db, "posts", postId), clean(partial));
      logEvent("post_update", {
        postId,
        fields: Object.keys(partial).join(","),
      });
    },
    [posts, authUser.id]
  );

  const deletePost = useCallback(
    (postId: string) => {
      const post = posts.find((p) => p.id === postId);
      if (!post || post.authorId !== authUser.id) return;
      // Delete the post, then its comments. Comment docs are author-owned;
      // only the comment's own author can delete a comment under the rules,
      // so we can only remove comments WE authored here. Orphaned comments
      // by others are filtered out in the UI (their post no longer exists).
      deleteDoc(doc(db, "posts", postId));
      for (const c of comments) {
        if (c.postId === postId && c.authorId === authUser.id) {
          deleteDoc(doc(db, "comments", c.id));
        }
      }
      // Remove the post from any board I own/collaborate on.
      for (const b of boards) {
        if (
          b.postIds.includes(postId) &&
          (b.ownerId === authUser.id || b.collaboratorIds.includes(authUser.id))
        ) {
          updateDoc(doc(db, "boards", b.id), {
            postIds: arrayRemove(postId),
            [`postAddedAt.${postId}`]: deleteField(),
          });
        }
      }
      logEvent("post_delete", { postId });
    },
    [posts, comments, boards, authUser.id]
  );

  const addComment = useCallback(
    (postId: string, text: string, parentId?: string) => {
      addDoc(
        collection(db, "comments"),
        clean({
          postId,
          authorId: authUser.id,
          text,
          parentId,
          createdAt: Date.now(),
        })
      );
      const post = posts.find((p) => p.id === postId);
      logEvent("comment_create", {
        postId,
        postAuthorId: post?.authorId ?? null,
        length: text.length,
        isReply: !!parentId,
      });
    },
    [authUser.id, posts]
  );

  const toggleLike = useCallback(
    (postId: string) => {
      const post = posts.find((p) => p.id === postId);
      if (!post) return;
      const has = post.likedBy.includes(authUser.id);
      updateDoc(doc(db, "posts", postId), {
        likedBy: has ? arrayRemove(authUser.id) : arrayUnion(authUser.id),
      });
      logEvent(has ? "post_unlike" : "post_like", {
        postId,
        postAuthorId: post.authorId,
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
        logEvent("post_unendorse", {
          postId,
          postAuthorId: post.authorId,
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
        logEvent("post_endorse", {
          postId,
          postAuthorId: post.authorId,
          hasNote: !!note?.trim(),
          noteLength: note?.trim().length ?? 0,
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

  // ─── Friendships & friend requests ────────────────────────────────────
  //
  // Firestore rules only let each user write their own user doc, so we
  // can't atomically "make A and B friends" from one side. Instead:
  //   - friendships are derived as symmetric: A and B are friends if
  //     either has the other in their `friends` array.
  //   - sending a request just adds the target to my own outgoingRequests.
  //   - accepting a request adds the sender to my own friends array; the
  //     sender's outgoingRequests entry becomes stale-but-harmless (we
  //     never display it as pending once they're friends).
  //   - declining adds the sender to my own declinedRequests; the sender
  //     still sees their request as pending. Avoids spam without surfacing
  //     a "you were rejected" signal.
  //   - removing a friend only updates my side. They may still see me as a
  //     friend until they remove me too. Acceptable trade-off given the
  //     rule constraints; flagged in DEMO_ACCOUNT.md.

  const usersById = useMemo(() => {
    const m = new Map<string, User>();
    for (const u of users) m.set(u.id, u);
    return m;
  }, [users]);

  // Symmetric friend index: for each userId, the union of friends they list
  // PLUS people who list them, MINUS anyone either side has removed. Built
  // once per `users` change so individual friendship checks are O(1) and
  // mutual-count computations are O(k) on the smaller friend set.
  //
  // The "minus removed" step is what gives `removeFriend` real effect under
  // the symmetric model: without it, A removing B would have no visible
  // outcome until B also removed A (because B still lists A in friends).
  const friendsByUserId = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const u of users) m.set(u.id, new Set(u.friends ?? []));
    for (const u of users) {
      for (const fid of u.friends ?? []) {
        const set = m.get(fid);
        if (set) set.add(u.id);
      }
    }
    // Apply removals from BOTH sides.
    for (const u of users) {
      const myRemoved = u.removedFriends ?? [];
      if (myRemoved.length === 0) continue;
      const mySet = m.get(u.id);
      for (const removedId of myRemoved) {
        mySet?.delete(removedId);
        m.get(removedId)?.delete(u.id);
      }
    }
    return m;
  }, [users]);

  /**
   * Whether two users are friends, per the symmetric model.
   *
   * Returns `false` for `a === b` (a user is not their own friend in this
   * domain — callers that need "is this me?" should check identity directly).
   * Returns `false` if either side has the other in `removedFriends`.
   */
  const areFriends = useCallback(
    (a: string, b: string): boolean => {
      if (a === b) return false;
      return friendsByUserId.get(a)?.has(b) ?? false;
    },
    [friendsByUserId]
  );

  const friendIdsOf = useCallback(
    (userId: string): string[] =>
      Array.from(friendsByUserId.get(userId) ?? []),
    [friendsByUserId]
  );

  const mutualCountWith = useCallback(
    (otherId: string): number => {
      if (otherId === currentUser.id) return 0;
      const mine = friendsByUserId.get(currentUser.id);
      const theirs = friendsByUserId.get(otherId);
      if (!mine || !theirs) return 0;
      // Iterate the smaller set for O(min(|mine|, |theirs|)).
      const [a, b] = mine.size <= theirs.size ? [mine, theirs] : [theirs, mine];
      let n = 0;
      for (const id of a) if (b.has(id)) n++;
      return n;
    },
    [currentUser.id, friendsByUserId]
  );

  const friendStatus = useCallback(
    (userId: string) => {
      if (userId === currentUser.id) return "self" as const;
      if (areFriends(currentUser.id, userId)) return "friends" as const;
      const mineOutgoing = currentUser.outgoingRequests ?? [];
      if (mineOutgoing.includes(userId)) return "outgoing_pending" as const;
      const other = usersById.get(userId);
      const theirOutgoing = other?.outgoingRequests ?? [];
      const myDeclined = currentUser.declinedRequests ?? [];
      if (theirOutgoing.includes(currentUser.id) && !myDeclined.includes(userId)) {
        return "incoming_pending" as const;
      }
      return "none" as const;
    },
    [currentUser, usersById, areFriends]
  );

  const incomingFriendRequests = useMemo<User[]>(() => {
    const myDeclined = new Set(currentUser.declinedRequests ?? []);
    const meId = currentUser.id;
    return users.filter(
      (u) =>
        u.id !== meId &&
        (u.outgoingRequests ?? []).includes(meId) &&
        !myDeclined.has(u.id) &&
        !areFriends(meId, u.id)
    );
  }, [users, currentUser, areFriends]);

  const outgoingFriendRequests = useMemo<User[]>(() => {
    const mineOutgoing = currentUser.outgoingRequests ?? [];
    return mineOutgoing
      .map((id) => usersById.get(id))
      .filter((u): u is User => !!u && !areFriends(currentUser.id, u.id));
  }, [currentUser, usersById, areFriends]);

  const friendSuggestions = useMemo<User[]>(() => {
    const meId = currentUser.id;
    const mineOutgoing = new Set(currentUser.outgoingRequests ?? []);
    return users
      .filter((u) => {
        if (u.id === meId) return false;
        if (areFriends(meId, u.id)) return false;
        if (mineOutgoing.has(u.id)) return false;
        // Incoming requests are shown in their own section, not as suggestions.
        if ((u.outgoingRequests ?? []).includes(meId)) return false;
        return true;
      })
      .map((u) => ({ user: u, mutual: mutualCountWith(u.id) }))
      .sort((a, b) => {
        if (b.mutual !== a.mutual) return b.mutual - a.mutual;
        return a.user.name.localeCompare(b.user.name);
      })
      .map(({ user }) => user);
  }, [users, currentUser, areFriends, mutualCountWith]);

  const sendFriendRequest = useCallback(
    (userId: string) => {
      if (userId === authUser.id) return;
      if (areFriends(authUser.id, userId)) return;
      const mineOutgoing = currentUser.outgoingRequests ?? [];
      if (mineOutgoing.includes(userId)) return;
      // If they've already sent me a request, "Add friend" should just
      // accept rather than create a confusing both-pending state.
      const other = usersById.get(userId);
      const theyAlreadyAsked = (other?.outgoingRequests ?? []).includes(
        authUser.id
      );
      if (theyAlreadyAsked) {
        updateDoc(doc(db, "users", authUser.id), {
          friends: arrayUnion(userId),
          declinedRequests: arrayRemove(userId),
          removedFriends: arrayRemove(userId),
        });
        logEvent("friend_add", {
          targetUserId: userId,
          action: "request_accepted",
        });
        return;
      }
      // Clear any prior removal so reconnecting actually re-establishes.
      updateDoc(doc(db, "users", authUser.id), {
        outgoingRequests: arrayUnion(userId),
        removedFriends: arrayRemove(userId),
      });
      logEvent("friend_add", { targetUserId: userId, action: "request_sent" });
    },
    [authUser.id, currentUser.outgoingRequests, areFriends, usersById]
  );

  const cancelFriendRequest = useCallback(
    (userId: string) => {
      const mineOutgoing = currentUser.outgoingRequests ?? [];
      if (!mineOutgoing.includes(userId)) return;
      updateDoc(doc(db, "users", authUser.id), {
        outgoingRequests: arrayRemove(userId),
      });
      logEvent("friend_remove", {
        targetUserId: userId,
        action: "request_cancelled",
      });
    },
    [authUser.id, currentUser.outgoingRequests]
  );

  const acceptFriendRequest = useCallback(
    (fromUserId: string) => {
      if (fromUserId === authUser.id) return;
      // Add to my friends (their outgoingRequests entry becomes stale-OK).
      // Clear from declinedRequests / removedFriends if either was set, so
      // a previous decline or removal doesn't keep us un-friended forever.
      updateDoc(doc(db, "users", authUser.id), {
        friends: arrayUnion(fromUserId),
        declinedRequests: arrayRemove(fromUserId),
        removedFriends: arrayRemove(fromUserId),
      });
      logEvent("friend_add", {
        targetUserId: fromUserId,
        action: "request_accepted",
      });
    },
    [authUser.id]
  );

  const declineFriendRequest = useCallback(
    (fromUserId: string) => {
      if (fromUserId === authUser.id) return;
      updateDoc(doc(db, "users", authUser.id), {
        declinedRequests: arrayUnion(fromUserId),
      });
      logEvent("friend_remove", {
        targetUserId: fromUserId,
        action: "request_declined",
      });
    },
    [authUser.id]
  );

  const removeFriend = useCallback(
    (userId: string) => {
      if (userId === authUser.id) return;
      // Remove from my own friends AND record the removal so the symmetric
      // check stops treating us as friends even if the other side still
      // lists me. Re-sending a friend request later clears the removed
      // entry (see sendFriendRequest).
      updateDoc(doc(db, "users", authUser.id), {
        friends: arrayRemove(userId),
        removedFriends: arrayUnion(userId),
      });
      logEvent("friend_remove", { targetUserId: userId, action: "removed" });
    },
    [authUser.id]
  );

  const allTags = DEFAULT_TAGS;

  const toggleSelectedTag = useCallback(
    (tag: string) => {
      // Compute outside setSelectedTags so the side-effect (logEvent) does
      // not run twice under React StrictMode, which intentionally invokes
      // updater callbacks twice in development.
      const has = selectedTags.includes(tag);
      const next = has
        ? selectedTags.filter((t) => t !== tag)
        : [...selectedTags, tag];
      setSelectedTags(next);
      logEvent("filter_apply", {
        tag,
        added: !has,
        totalSelected: next.length,
      });
    },
    [selectedTags]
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
      logEvent("board_create", {
        boardId: ref.id,
        visibility,
        hasDescription: !!description?.trim(),
      });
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
      const post = posts.find((p) => p.id === postId);
      if (has) {
        updateDoc(doc(db, "boards", boardId), {
          postIds: arrayRemove(postId),
          [`postAddedAt.${postId}`]: deleteField(),
        });
        logEvent("board_unsave", {
          boardId,
          postId,
          postAuthorId: post?.authorId ?? null,
          boardVisibility: b.visibility,
        });
      } else {
        updateDoc(doc(db, "boards", boardId), {
          postIds: arrayUnion(postId),
          [`postAddedAt.${postId}`]: Date.now(),
        });
        logEvent("board_save", {
          boardId,
          postId,
          postAuthorId: post?.authorId ?? null,
          boardVisibility: b.visibility,
        });
      }
    },
    [boards, posts, authUser.id]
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
      logEvent(has ? "board_collab_remove" : "board_collab_add", {
        boardId,
        targetUserId: userId,
        boardVisibility: b.visibility,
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

    // Incoming friend requests. No per-request timestamp in the data
    // model (outgoingRequests is a plain array), so we use 0 as a sentinel
    // and special-case the rendering: friend_request rows hide the
    // timestamp and are sort-bumped to the top via the comparator below.
    // The 0 sentinel also keeps the unread-count code below from
    // perma-marking pending requests as unread on every memo re-eval.
    for (const u of incomingFriendRequests) {
      list.push({
        id: `n_fr_${u.id}`,
        type: "friend_request",
        fromUserId: u.id,
        createdAt: 0,
      });
    }

    return list
      .sort((a, b) => {
        // friend_request notifications always rank first — they're
        // actionable and shouldn't get buried under old activity.
        const aFR = a.type === "friend_request" ? 1 : 0;
        const bFR = b.type === "friend_request" ? 1 : 0;
        if (aFR !== bFR) return bFR - aFR;
        return b.createdAt - a.createdAt;
      })
      .slice(0, 50);
  }, [comments, posts, boards, incomingFriendRequests, authUser.id]);

  const unreadNotificationCount = useMemo(
    () =>
      notifications.filter((n) =>
        // Friend requests are always "unread" until acted on — they live
        // in the badge until accepted or declined, regardless of when the
        // user last opened Activity. Other notification types follow the
        // usual lastNotificationReadAt comparison.
        n.type === "friend_request"
          ? true
          : n.createdAt > lastNotificationReadAt
      ).length,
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

  // Self-heal stale request-state entries that the cross-user nature of
  // the model can leave behind:
  //   - `outgoingRequests` entries for people who are already my friends
  //     (the recipient accepted; my outgoingRequest is now redundant).
  //   - `declinedRequests` entries for senders who no longer have me in
  //     their outgoingRequests (they cancelled or were accepted elsewhere).
  //     Without this, if they re-send later my decline still suppresses
  //     the new request silently — looks like a bug to the user.
  //
  // Only the owner can write their own doc, so cleanup must run on each
  // user's own client. We do it once per relevant change.
  //
  // In-flight guard: the snapshot listener re-fires after our updateDoc,
  // re-entering this effect with fresh array references. Without the ref
  // guard we'd queue duplicate writes (also bad under React StrictMode,
  // which intentionally double-invokes effects in dev).
  const cleanupInFlight = useRef(false);
  useEffect(() => {
    if (cleanupInFlight.current) return;
    const meId = currentUser.id;

    const staleOutgoing = (currentUser.outgoingRequests ?? []).filter((uid) =>
      areFriends(meId, uid)
    );
    const staleDeclined = (currentUser.declinedRequests ?? []).filter((uid) => {
      const sender = usersById.get(uid);
      return !(sender?.outgoingRequests ?? []).includes(meId);
    });

    if (staleOutgoing.length === 0 && staleDeclined.length === 0) return;

    const patch: Record<string, unknown> = {};
    if (staleOutgoing.length > 0) {
      patch.outgoingRequests = arrayRemove(...staleOutgoing);
    }
    if (staleDeclined.length > 0) {
      patch.declinedRequests = arrayRemove(...staleDeclined);
    }
    cleanupInFlight.current = true;
    updateDoc(doc(db, "users", authUser.id), patch).finally(() => {
      cleanupInFlight.current = false;
    });
  }, [
    currentUser.id,
    currentUser.outgoingRequests,
    currentUser.declinedRequests,
    usersById,
    areFriends,
    authUser.id,
  ]);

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
    discoverablePosts,
    allTags,
    selectedTags,
    toggleSelectedTag,
    clearSelectedTags,
    getUser,
    getCommentsFor,
    addPost,
    updatePost,
    deletePost,
    addComment,
    toggleLike,
    toggleEndorse,
    setEndorsementNote,
    friendStatus,
    areFriends,
    friendIdsOf,
    mutualCountWith,
    incomingFriendRequests,
    outgoingFriendRequests,
    friendSuggestions,
    sendFriendRequest,
    cancelFriendRequest,
    acceptFriendRequest,
    declineFriendRequest,
    removeFriend,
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
