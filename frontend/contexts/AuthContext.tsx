import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithCredential,
  User
} from 'firebase/auth';
import { doc, setDoc, getDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../services/firebase';

export interface AuthContextType {
  currentUser: User | null;
  userData: any;
  login: (email: string, password: string) => Promise<{ success: boolean; user?: User; error?: string; code?: string }>;
  signup: (email: string, password: string, name: string, mobile?: string) => Promise<{ success: boolean; user?: User; error?: string }>;
  signOutUser: () => Promise<boolean>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  loginWithGoogle: (idToken: string) => Promise<{ success: boolean; user?: User; error?: string }>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);

  async function signup(email: string, password: string, name: string, mobile?: string) {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Create a user document in Firestore
      await setDoc(doc(db, "customers", user.uid), {
        name: name,
        email: email,
        mobile: mobile || '',
        role: "customer",
        userId: user.uid,
        isDeleted: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      return { success: true, user };
    } catch (error: any) {
      // Handle specific error codes
      let errorMessage = error.message;
      if (errorMessage.startsWith('Firebase: ')) {
        errorMessage = errorMessage.replace('Firebase: ', '').split(' (auth/')[0];
      }
      if (error.code === 'auth/email-already-in-use') {
        errorMessage = 'This email is already registered. Please use a different email or login.';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Invalid email address format.';
      } else if (error.code === 'auth/weak-password') {
        errorMessage = 'Password is too weak. Please use a stronger password.';
      } else if (error.code === 'auth/network-request-failed') {
        errorMessage = 'Network error. Please check your internet connection.';
      } else if (error.code === 'auth/invalid-credential') {
        errorMessage = 'Invalid credentials provided.';
      }
      return { success: false, error: errorMessage };
    }
  }

  async function login(email: string, password: string) {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      return { success: true, user: userCredential.user };
    } catch (error: any) {
      // Handle specific error codes
      let errorMessage = error.message;
      if (errorMessage.startsWith('Firebase: ')) {
        errorMessage = errorMessage.replace('Firebase: ', '').split(' (auth/')[0];
      }
      const errorCode = error.code;
      if (errorCode === 'auth/user-not-found') {
        errorMessage = 'Account not found. Please sign up first.';
      } else if (errorCode === 'auth/wrong-password') {
        errorMessage = 'Incorrect password. Please try again.';
      } else if (errorCode === 'auth/invalid-credential') {
        errorMessage = 'Account not found or invalid credentials. Please sign up first if you do not have an account.';
      } else if (errorCode === 'auth/invalid-email') {
        errorMessage = 'Invalid email address format.';
      } else if (errorCode === 'auth/too-many-requests') {
        errorMessage = 'Too many failed login attempts. Please try again later.';
      } else if (errorCode === 'auth/network-request-failed') {
        errorMessage = 'Network error. Please check your internet connection.';
      }
      return { success: false, error: errorMessage, code: errorCode };
    }
  }

  async function loginWithGoogle(idToken: string) {
    try {
      const credential = GoogleAuthProvider.credential(idToken);
      const userCredential = await signInWithCredential(auth, credential);
      const user = userCredential.user;

      // Check if user document exists, if not create one
      const docRef = doc(db, "customers", user.uid);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        await setDoc(doc(db, "customers", user.uid), {
          name: user.displayName || 'User',
          email: user.email,
          role: "customer",
          userId: user.uid,
          isDeleted: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
          // Add default fields as needed
        });
      }

      return { success: true, user };
    } catch (error: any) {
      console.error("Google login error", error);
      return { success: false, error: error.message };
    }
  }

  async function signOutUser() {
    try {
      await signOut(auth);
      return true;
    } catch (error) {
      console.error("Sign out error:", error);
      return false;
    }
  }

  async function resetPassword(email: string) {
    try {
      await sendPasswordResetEmail(auth, email);
      return { success: true };
    } catch (error: any) {
      let errorMessage = error.message;
      if (errorMessage.startsWith('Firebase: ')) {
        errorMessage = errorMessage.replace('Firebase: ', '').split(' (auth/')[0];
      }
      if (error.code === 'auth/user-not-found') {
        errorMessage = 'No user found with this email address.';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Invalid email address format.';
      }
      return { success: false, error: errorMessage };
    }
  }

  useEffect(() => {
    let isMounted = true;
    let unsubSnapshot: any = null;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!isMounted) return;

      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }

      setCurrentUser(user);
      if (user) {
        try {
          const docRef = doc(db, "customers", user.uid);
          
          let isInitialLoad = true;
          unsubSnapshot = onSnapshot(docRef, (docSnap) => {
            if (docSnap.exists()) {
              setUserData(docSnap.data());
            } else {
              setUserData(null);
            }
            if (isInitialLoad) {
              setLoading(false);
              isInitialLoad = false;
            }
          });

        } catch (err) {
          console.error("Error setting up snapshot", err);
          setLoading(false);
        }
      } else {
        setUserData(null);
        setLoading(false);
      }
    });

    return () => {
      isMounted = false;
      if (unsubSnapshot) unsubSnapshot();
      unsubscribe();
    };
  }, []);

  const value = {
    currentUser,
    userData,
    login,
    signup,
    signOutUser,
    resetPassword,
    loginWithGoogle,
    loading
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
