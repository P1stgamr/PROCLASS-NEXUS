import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { off, onValue, ref, set } from 'firebase/database';
import { auth, db } from '@/lib/firebase';

export interface UserProfile {
  uid: string;
  name?: string;
  email?: string;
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
    await set(ref(db, `publicProfiles/${uid}`), {
      uid: profile.uid,
      name: profile.name,
      role: profile.role,
      grade: profile.grade,
      userNo: profile.userNo,
      xp: profile.xp,
      coins: profile.coins,
      streak: profile.streak,
      membership: profile.membership,
      communityId: profile.communityId,
      communityName: profile.communityName,
      communityLogo: profile.communityLogo,
      profileComplete: profile.profileComplete,
      createdAt: profile.createdAt,
    });
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{ currentUser, userProfile, loading, signIn, signUp, signOut }}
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
