export type User = {
  id: string;
  username: string;
  name: string;
  avatarColor: string;
  avatarUrl?: string;
  description?: string;
  friends: string[];
};

export type Comment = {
  id: string;
  postId: string;
  authorId: string;
  text: string;
  createdAt: number;
};

export type EndorsementMeta = {
  note?: string;
  createdAt: number;
};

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
  type: "comment" | "recommend" | "tag" | "save" | "collab";
  fromUserId: string;
  postId?: string;
  boardId?: string;
  text?: string;
  createdAt: number;
};

export const ENDORSEMENT_NOTE_MAX = 80;
