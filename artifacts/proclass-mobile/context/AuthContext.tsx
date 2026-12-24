import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { get, off, onValue, ref, set, update } from 'firebase/database';
import { auth, db } from '@/lib/firebase';

export type SignupRole = 'student' | 'teacher';

export interface UserProfile {
  username?: string;
  schoolName?: string;
  studentId?: string;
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
  /** Both resolve to true when the sign-in created a new account. */
  signInWithGoogle: (idToken: string, role: SignupRole) => Promise<boolean>;
  signInWithGooglePopup: (role: SignupRole) => Promise<boolean>;
  signUp: (params: {
    name: string;
    email: string;
    password: string;
    role: SignupRole;
  }) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** The rules only create students; a teacher is switched while the profile is still open. */
async function becomeTeacher(uid: string): Promise<boolean> {
  try {
    await update(ref(db, `users/${uid}`), { role: 'teacher', grade: null, profileComplete: true });
    return true;
  } catch (error) {
    console.warn('Could not set the teacher role:', error);
    return false;
  }
}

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

  const completeGoogleSignIn = useCallback(async (user: User, role: SignupRole) => {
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
        coins: 0,
        totalEarnedCoins: 0,
        xp: 0,
        streak: 1,
        motivationUnlocked: false,
        profileComplete: role !== 'teacher',
        createdAt: now,
        lastLogin: now,
      };
      await set(userRef, profile);
      if (role === 'teacher' && (await becomeTeacher(user.uid))) {
        profile = { ...profile, role: 'teacher', profileComplete: true };
      }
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
      ...(profile.grade ? { grade: profile.grade } : {}),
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
    return !userSnapshot.exists();
  }, []);

  const signInWithGoogle = async (idToken: string, role: SignupRole) => {
    const credential = await signInWithCredential(
      auth,
      GoogleAuthProvider.credential(idToken),
    );
    return completeGoogleSignIn(credential.user, role);
  };

  const signInWithGooglePopup = async (role: SignupRole) => {
    const googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });
    const credential = await signInWithPopup(auth, googleProvider);
    return completeGoogleSignIn(credential.user, role);
  };

  const signUp = async ({
    name,
    email,
    password,
    role,
  }: {
    name: string;
    email: string;
    password: string;
    role: SignupRole;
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
      userNo: generateStudentNo(),
      coins: 0,
      totalEarnedCoins: 0,
      xp: 0,
      streak: 1,
      motivationUnlocked: false,
      profileComplete: role !== 'teacher',
      createdAt: Date.now(),
    };
    await set(ref(db, `users/${uid}`), profile);
    const isTeacher = role === 'teacher' && (await becomeTeacher(uid));
    const publicProfile = {
      uid: profile.uid,
      name: profile.name,
      role: isTeacher ? 'teacher' : profile.role,
      userNo: profile.userNo,
      xp: profile.xp,
      coins: profile.coins,
      streak: profile.streak,
      profileComplete: isTeacher || profile.profileComplete,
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
