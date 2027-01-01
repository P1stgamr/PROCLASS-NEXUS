import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, initializeAuth } from 'firebase/auth';
// @ts-expect-error Firebase v12 exposes this for React Native at runtime, but its web declarations omit it.
import { getReactNativePersistence } from 'firebase/auth';
import { getDatabase } from 'firebase/database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { setAuthTokenGetter } from '@workspace/api-client-react';

const firebaseConfig = {
  apiKey: 'AIzaSyDEJ74wHklDp-7r0DvHDm4-Ea-pXty1fk4',
  authDomain: 'taskmitpro.firebaseapp.com',
  databaseURL:
    'https://taskmitpro-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'taskmitpro',
  storageBucket: 'taskmitpro.firebasestorage.app',
  messagingSenderId: '887447967195',
  appId: '1:887447967195:web:5f88f687398d89bae943fe',
  measurementId: 'G-RDSEQVJ7T3',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth =
  Platform.OS === 'web'
    ? getAuth(app)
    : (() => {
        try {
          return initializeAuth(app, {
            persistence: getReactNativePersistence(AsyncStorage),
          });
        } catch {
          return getAuth(app);
        }
      })();
export const db = getDatabase(app);

setAuthTokenGetter(async () => {
  try {
    return (await auth.currentUser?.getIdToken()) ?? null;
  } catch {
    return null;
  }
});

export function getApiBaseUrl(): string {
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (domain && domain.trim().length > 0) {
    const clean = domain.replace(/^https?:\/\//, '').replace(/\/$/, '');
    return `https://${clean}/api`;
  }
  return '/api';
}

export const BKASH_NUMBER = '01757098701';
export const DEFAULT_COIN_TO_TAKA_RATE = 1000;

export default app;
