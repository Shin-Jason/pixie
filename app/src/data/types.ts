export type User = {
  id: string;
  username: string;
  name: string;
  avatarColor: string;
  avatarUrl?: string;
  description?: string;
  friends: string[];
  // UIDs of people I've sent a friend request to. Stored on the sender's
  // own user doc because the Firestore rules only let me write my own.
  // An entry is "live" until either the target accepts (becomes a friend)
  // or I cancel it (remove from this array).
  outgoingRequests?: string[];
  // UIDs of senders whose incoming request I've explicitly declined.
  // Filtered out of my "incoming requests" view so I don't see them again.
  // Doesn't notify the sender — to them the request still appears pending.
  declinedRequests?: string[];
  // UIDs of people I've removed from my friends list. Used to break the
  // symmetric-friendship check on the *removing* side: if either side has
  // the other in `removedFriends`, the pair is not considered friends even
  // if the other side still lists them under `friends`. Without this, the
  // symmetric model would treat removal as a no-op until both sides remove.
  removedFriends?: string[];
};

export type Comment = {
  id: string;
  postId: string;
  authorId: string;
  text: string;
  createdAt: number;
  // When set, this comment is a reply to the comment with this id. Replies
  // are single-level only — a reply's own parentId always points at a
  // top-level comment, never at another reply.
  parentId?: string;
};

export type EndorsementMeta = {
  note?: string;
  createdAt: number;
};

// Who can see a post:
//   "friends" — only the author's network (self + friends). Current default.
//   "public"  — anyone can discover it (e.g. on the map "Everyone" scope).
// Stored as an optional field; a missing value is treated as "friends" so
// posts created before this feature stay private to their author's network.
export type PostVisibility = "public" | "friends";

export type Post = {
  id: string;
  authorId: string;
  title: string;
  locationName: string;
  lat: number;
  lng: number;
  notes: string;
  photos: string[];
  taggedUserIds: string[];
  tags: string[];
  createdAt: number;
  likedBy: string[];
  endorsedBy: string[];
  endorsementMeta?: Record<string, EndorsementMeta>;
  visibility?: PostVisibility;
};

export type BoardVisibility = "private" | "shared" | "public";

export type Board = {
  id: string;
  ownerId: string;
  name: string;
  description?: string;
  visibility: BoardVisibility;
  collaboratorIds: string[];
  postIds: string[];
  postAddedAt: Record<string, number>;
  createdAt: number;
  isDefault?: boolean;
};

export type NotificationItem = {
  id: string;
  type: "comment" | "recommend" | "tag" | "save" | "collab" | "friend_request";
  fromUserId: string;
  postId?: string;
  boardId?: string;
  text?: string;
  createdAt: number;
};

export const ENDORSEMENT_NOTE_MAX = 80;
