
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCxJoD8Qied62BveFXcgVv4Ho_Tl_9uzS4",
  authDomain: "quickmeds57.firebaseapp.com",
  projectId: "quickmeds57",
  storageBucket: "quickmeds57.firebasestorage.app",
  messagingSenderId: "891553448642",
  appId: "1:891553448642:web:294edbf7ce1b784446315b",
  measurementId: "G-CR4BHDB0E9"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);