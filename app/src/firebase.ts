import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyDy79-kmTERtvVm9klca3arcVK_o0UnAzQ",
  authDomain: "trail-674d5.firebaseapp.com",
  projectId: "trail-674d5",
  storageBucket: "trail-674d5.firebasestorage.app",
  messagingSenderId: "1076279292702",
  appId: "1:1076279292702:web:8cef775980ce4673e0cf0f",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
