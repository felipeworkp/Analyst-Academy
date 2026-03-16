import { initializeApp } from "firebase/app";
import { getDatabase, ref, set, get, update, remove, push, onValue } from "firebase/database";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, updatePassword, fetchSignInMethodsForEmail } from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY || "AIzaSyBnRYHywMtgyXjceZBk6YEAeJdN_5rFBVs",
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || "analyst-academy-ad402.firebaseapp.com",
  databaseURL: process.env.VITE_FIREBASE_DATABASE_URL || "https://analyst-academy-ad402-default-rtdb.firebaseio.com",
  projectId: process.env.VITE_FIREBASE_PROJECT_ID || "analyst-academy-ad402",
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || "analyst-academy-ad402.firebasestorage.app",
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "38489823738",
  appId: process.env.VITE_FIREBASE_APP_ID || "1:38489823738:web:2e56bdbb44029a8e142c43",
  measurementId: process.env.VITE_FIREBASE_MEASUREMENT_ID || "G-NCKH0X31TK"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
export const logsDb = db; // Use the same database for logs to avoid hanging if the second DB is not created
export const auth = getAuth(app);
export { ref, set, get, update, remove, push, onValue };
