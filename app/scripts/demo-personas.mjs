// Shared persona list and password for the demo seed/cleanup scripts.
// Lives in its own file so both can import it without triggering the
// top-level side-effects in seed-demo.mjs.

export const SHARED_PASSWORD = "demopass123";

// `key` is the placeholder used inside seed data (u1..u5). The seed script
// maps each placeholder to the corresponding Firebase Auth UID at run time.
export const PERSONAS = [
  {
    key: "u1",
    email: "demo@pixie.test",
    username: "demo",
    name: "Demo Account",
    avatarColor: "#fde68a",
    avatarUrl: "https://i.pravatar.cc/200?img=47",
    description:
      "Shared CS 278 demo account — log in to see the app with friends and feed content already populated.",
    friendKeys: ["u2", "u3", "u4", "u5"],
  },
  {
    key: "u2",
    email: "sophie@pixie.test",
    username: "dog_mama",
    name: "Sophie Park",
    avatarColor: "#bbf7d0",
    avatarUrl: "https://i.pravatar.cc/200?img=49",
    description: "Trail runner · golden retriever mom · matcha enthusiast",
    friendKeys: ["u1", "u3", "u4"],
  },
  {
    key: "u3",
    email: "mia@pixie.test",
    username: "feline_friend",
    name: "Mia Chen",
    avatarColor: "#fbcfe8",
    avatarUrl: "https://i.pravatar.cc/200?img=32",
    description: "I review cafes for fun. Send me your hidden gems.",
    friendKeys: ["u1", "u2", "u5"],
  },
  {
    key: "u4",
    email: "jordan@pixie.test",
    username: "bird_baddie",
    name: "Jordan Reyes",
    avatarColor: "#bae6fd",
    description: "Birder · field naturalist · weekend warrior",
    friendKeys: ["u1", "u2"],
  },
  {
    key: "u5",
    email: "alex@pixie.test",
    username: "nyc_living",
    name: "Alex Kim",
    avatarColor: "#ddd6fe",
    avatarUrl: "https://i.pravatar.cc/200?img=12",
    description: "NYC ↔ Bay Area · food festivals are my love language",
    friendKeys: ["u1", "u3"],
  },
];

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDy79-kmTERtvVm9klca3arcVK_o0UnAzQ",
  authDomain: "trail-674d5.firebaseapp.com",
  projectId: "trail-674d5",
  storageBucket: "trail-674d5.firebasestorage.app",
  messagingSenderId: "1076279292702",
  appId: "1:1076279292702:web:8cef775980ce4673e0cf0f",
};
