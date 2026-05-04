import type { Comment, Post, User } from "./types";

export const seedUsers: User[] = [
  {
    id: "u1",
    username: "cat_lover",
    avatarColor: "#fde68a",
    friends: ["u2", "u3", "u4", "u5"],
  },
  {
    id: "u2",
    username: "dog_mama",
    avatarColor: "#bbf7d0",
    friends: ["u1", "u3", "u4"],
  },
  {
    id: "u3",
    username: "feline_friend",
    avatarColor: "#fbcfe8",
    friends: ["u1", "u2", "u5"],
  },
  {
    id: "u4",
    username: "bird_baddie",
    avatarColor: "#bae6fd",
    friends: ["u1", "u2"],
  },
  {
    id: "u5",
    username: "nyc_living",
    avatarColor: "#ddd6fe",
    friends: ["u1", "u3"],
  },
];

const now = Date.now();
const hours = (h: number) => now - h * 60 * 60 * 1000;
const days = (d: number) => now - d * 24 * 60 * 60 * 1000;

const placeholder = (seed: string, w = 600, h = 400) =>
  `https://picsum.photos/seed/${encodeURIComponent(seed)}/${w}/${h}`;

export const seedPosts: Post[] = [
  {
    id: "p1",
    authorId: "u1",
    title: "Tuesday Farmer's Market",
    locationName: "White Plaza",
    lat: 37.42539,
    lng: -122.16986,
    notes: "This was so fun! Got fresh strawberries and pizza. The line moved fast.",
    photos: [placeholder("market-pizza"), placeholder("market-fruit")],
    taggedUserIds: [],
    createdAt: hours(1),
    likedBy: ["u2", "u3"],
    endorsedBy: ["u3"],
  },
  {
    id: "p2",
    authorId: "u2",
    title: "Mt Tam Sunrise",
    locationName: "Mount Tamalpais",
    lat: 37.92353,
    lng: -122.5963,
    notes:
      "So beautiful! Hike took about 3 hours to get here and it was very worth it. Bring layers — it was freezing at the top.",
    photos: [placeholder("mt-tam-sunrise"), placeholder("mt-tam-trail")],
    taggedUserIds: ["u1"],
    createdAt: days(1),
    likedBy: ["u1", "u3", "u5"],
    endorsedBy: ["u1", "u5"],
  },
  {
    id: "p3",
    authorId: "u5",
    title: "Japanese Food Festival",
    locationName: "Japantown",
    lat: 37.78508,
    lng: -122.42952,
    notes: "Best taiyaki I've had in months. Go hungry!",
    photos: [placeholder("japan-fest"), placeholder("taiyaki")],
    taggedUserIds: [],
    createdAt: days(3),
    likedBy: ["u1", "u3"],
    endorsedBy: [],
  },
  {
    id: "p4",
    authorId: "u3",
    title: "Hidden Cafe Find",
    locationName: "Sausalito Waterfront",
    lat: 37.85893,
    lng: -122.4853,
    notes: "Tiny cafe with the best matcha latte. Window seats look out on the bay.",
    photos: [placeholder("cafe-matcha")],
    taggedUserIds: [],
    createdAt: days(2),
    likedBy: ["u1"],
    endorsedBy: ["u1"],
  },
  {
    id: "p5",
    authorId: "u4",
    title: "Bookstore Crawl",
    locationName: "Green Library",
    lat: 37.42665,
    lng: -122.16722,
    notes: "Found a whole section on bird migration patterns. Very excited.",
    photos: [placeholder("books-stack")],
    taggedUserIds: [],
    createdAt: days(4),
    likedBy: ["u1", "u2"],
    endorsedBy: [],
  },
  {
    id: "p6",
    authorId: "u2",
    title: "Alameda Beach Walk",
    locationName: "Crown Memorial Beach",
    lat: 37.7549,
    lng: -122.2711,
    notes: "Easy flat walk, dog-friendly. Took my pup here twice this week.",
    photos: [placeholder("alameda-beach")],
    taggedUserIds: [],
    createdAt: days(5),
    likedBy: ["u1"],
    endorsedBy: [],
  },
];

export const seedComments: Comment[] = [
  {
    id: "c1",
    postId: "p1",
    authorId: "u2",
    text: "so cute!",
    createdAt: hours(0.5),
  },
  {
    id: "c2",
    postId: "p1",
    authorId: "u3",
    text: "I want to check this out!",
    createdAt: hours(0.3),
  },
  {
    id: "c3",
    postId: "p2",
    authorId: "u1",
    text: "so pretty!",
    createdAt: days(0.9),
  },
  {
    id: "c4",
    postId: "p2",
    authorId: "u5",
    text: "Jealous! I want to go here!",
    createdAt: days(0.8),
  },
  {
    id: "c5",
    postId: "p2",
    authorId: "u2",
    text: "Let's do it next time you're in the bay!",
    createdAt: days(0.7),
  },
];
