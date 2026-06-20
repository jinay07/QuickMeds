import { initializeApp, getApps, getApp } from "firebase/app";
import { initializeAuth, getAuth, Auth } from "firebase/auth";
// @ts-ignore
import { getReactNativePersistence } from "firebase/auth";
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import { initializeFirestore, getFirestore, Firestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyCxJoD8Qied62BveFXcgVv4Ho_Tl_9uzS4",
  authDomain: "quickmeds57.firebaseapp.com",
  projectId: "quickmeds57",
  storageBucket: "quickmeds57.firebasestorage.app",
  messagingSenderId: "891553448642",
  appId: "1:891553448642:web:294edbf7ce1b784446315b",
  measurementId: "G-CR4BHDB0E9"
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

let auth: Auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(ReactNativeAsyncStorage)
  });
} catch (error) {
  // Parsing error or Auth already initialized
  auth = getAuth(app);
}

export { auth };
let db: Firestore;
try {
  db = initializeFirestore(app, {
    experimentalForceLongPolling: true,
  });
} catch (e) {
  // If already initialized (e.g., during Expo hot-reload)
  db = getFirestore(app);
}
export { db };

const storage = getStorage(app);
export { storage };
