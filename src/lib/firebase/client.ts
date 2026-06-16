import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "dummy-api-key-for-preview",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "androidbilling-f801b.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "androidbilling-f801b",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "androidbilling-f801b.appspot.com",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "0000000000",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:000000000:web:0000000000",
};

// Initialize Firebase only once
let app;
if (!getApps().length) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApp();
}

export const clientAuth = getAuth(app);
