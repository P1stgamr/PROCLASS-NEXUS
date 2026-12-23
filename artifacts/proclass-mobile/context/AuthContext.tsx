import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { get, off, onValue, ref, set, update } from 'firebase/database';
import { auth, db } from '@/lib/firebase';

export interface UserProfile {
  uid: string;
  name?: string;
  email?: string;
  photoURL?: string;
  role?: string;
  grade?: string;
  userNo?: string;
  xp?: number;
  coins?: number;
  totalEarnedCoins?: number;
  streak?: number;
  membership?: string;
  membershipExpiry?: number;
  motivationUnlocked?: boolean;
  communityId?: string;
  communityName?: string;
  communityLogo?: string;
  profileComplete?: boolean;
}

interface AuthContextValue {
  currentUser: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: (idToken: string) => Promise<void>;
  signInWithGooglePopup: () => Promise<void>;
  signUp: (params: {
    name: string;
    email: string;
    password: string;
    grade: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function generateStudentNo(): string {
  const part = Math.floor(100000 + Math.random() * 900000);
  return `TM-${part}`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let profileUnsub: (() => void) | null = null;
    let profileRefPath: ReturnType<typeof ref> | null = null;

    const authUnsub = onAuthStateChanged(auth, (user) => {
      if (profileRefPath) {
        off(profileRefPath);
        profileRefPath = null;
      }
      if (profileUnsub) {
        profileUnsub();
        profileUnsub = null;
      }

      setCurrentUser(user);
      if (!user) {
        setUserProfile(null);
        setLoading(false);
        return;
      }

      const userRef = ref(db, `users/${user.uid}`);
      profileRefPath = userRef;
      profileUnsub = onValue(
        userRef,
        (snapshot) => {
          const val = snapshot.val();
          setUserProfile(val ? { uid: user.uid, ...val } : { uid: user.uid, email: user.email || '' });
          setLoading(false);
        },
        () => {
          setUserProfile({ uid: user.uid, email: user.email || '' });
          setLoading(false);
        },
      );
    });

    return () => {
      authUnsub();
      if (profileRefPath) off(profileRefPath);
      if (profileUnsub) profileUnsub();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const completeGoogleSignIn = useCallback(async (user: User) => {
    const userRef = ref(db, `users/${user.uid}`);
    const userSnapshot = await get(userRef);
    const now = Date.now();
    let profile: Record<string, any>;

    if (!userSnapshot.exists()) {
      profile = {
        uid: user.uid,
        userNo: generateStudentNo(),
        name: user.displayName || user.email?.split('@')[0] || 'Student',
        email: user.email || '',
        photoURL: user.photoURL || null,
        role: 'student',
        grade: 'SSC',
        coins: 0,
        totalEarnedCoins: 0,
        xp: 0,
        streak: 1,
        motivationUnlocked: false,
        profileComplete: true,
        createdAt: now,
        lastLogin: now,
      };
      await set(userRef, profile);
    } else {
      const existingProfile = userSnapshot.val() || {};
      const updates: Record<string, unknown> = { lastLogin: now };
      if (!existingProfile.userNo) updates.userNo = generateStudentNo();
      await update(userRef, updates);
      profile = { uid: user.uid, ...existingProfile, ...updates };
    }

    const publicProfile = {
      uid: user.uid,
      name: profile.name || user.displayName || user.email?.split('@')[0] || 'Student',
      role: profile.role || 'student',
      grade: profile.grade || 'SSC',
      userNo: profile.userNo || generateStudentNo(),
      xp: Number(profile.xp || 0),
      coins: Number(profile.coins || 0),
      streak: Number(profile.streak || 1),
      profileComplete: profile.profileComplete === true,
      createdAt: Number(profile.createdAt || now),
    };
    try {
      const publicProfileRef = ref(db, `publicProfiles/${user.uid}`);
      await update(publicProfileRef, publicProfile);
    } catch (error) {
      console.warn('Could not sync Google public profile:', error);
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    getRedirectResult(auth)
      .then((result) => {
        if (result?.user) {
          return completeGoogleSignIn(result.user);
        }
      })
      .catch((error) => {
        console.warn('Google redirect sign-in failed:', error);
      });
  }, [completeGoogleSignIn]);

  const signInWithGoogle = async (idToken: string) => {
    const credential = await signInWithCredential(
      auth,
      GoogleAuthProvider.credential(idToken),
    );
    await completeGoogleSignIn(credential.user);
  };

  const signInWithGooglePopup = async () => {
    const googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      await completeGoogleSignIn(credential.user);
    } catch (error: any) {
      if (
        error?.code === 'auth/popup-blocked' ||
        error?.code === 'auth/operation-not-supported-in-this-environment'
      ) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      throw error;
    }
  };

  const signUp = async ({
    name,
    email,
    password,
    grade,
  }: {
    name: string;
    email: string;
    password: string;
    grade: string;
  }) => {
    const credential = await createUserWithEmailAndPassword(
      auth,
      email.trim(),
      password,
    );
    const uid = credential.user.uid;
    const profile = {
      uid,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role: 'student',
      grade: grade.trim() || 'SSC',
      userNo: generateStudentNo(),
      coins: 0,
      totalEarnedCoins: 0,
      xp: 0,
      streak: 1,
      motivationUnlocked: false,
      profileComplete: true,
      createdAt: Date.now(),
    };
    await set(ref(db, `users/${uid}`), profile);
    const publicProfile = {
      uid: profile.uid,
      name: profile.name,
      role: profile.role,
      grade: profile.grade,
      userNo: profile.userNo,
      xp: profile.xp,
      coins: profile.coins,
      streak: profile.streak,
      profileComplete: profile.profileComplete,
      createdAt: profile.createdAt,
    };
    try {
      await set(ref(db, `publicProfiles/${uid}`), publicProfile);
    } catch (error) {
      console.warn('Could not create public profile:', error);
    }
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        loading,
        signIn,
        signInWithGoogle,
        signInWithGooglePopup,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
