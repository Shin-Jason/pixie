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
};
