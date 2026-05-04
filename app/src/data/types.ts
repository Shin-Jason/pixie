export type User = {
  id: string;
  username: string;
  avatarColor: string;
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
  createdAt: number;
  likedBy: string[];
  endorsedBy: string[];
};
