import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';
import { useAuth, type SignupRole } from '@/context/AuthContext';
import { PrimaryButton, Segments } from '@/components/UI';
import { Wordmark } from '@/components/Kantha';
import { art } from '@/constants/art';

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
const GOOGLE_WEB_CLIENT_ID_DEBUG = `webClientId: ${
  GOOGLE_WEB_CLIENT_ID ? GOOGLE_WEB_CLIENT_ID.slice(0, 20) : 'EMPTY'
}`;
type GoogleSigninModule = typeof import('@react-native-google-signin/google-signin');
type NativeGoogleSignin = GoogleSigninModule['GoogleSignin'];

let configuredGoogleSignin: NativeGoogleSignin | null = null;

function formatGoogleAuthError(error: any): string | null {
  const code = error?.code as string | undefined;
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return null;
  }
  if (code === 'auth/unauthorized-domain') {
    const host =
      typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : 'এই প্রিভিউ ডোমেইন';
    return `Firebase-এ এই ডোমেইনটি (${host}) অনুমোদিত নয়। Firebase Console → Authentication → Settings → Authorized domains-এ এটি যোগ করুন।`;
  }
  if (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment'
  ) {
    return 'এই Preview browser Google popup আটকে দিয়েছে। পেজটি সাধারণ browser tab-এ খুলে চেষ্টা করুন, অথবা Android app-এ Google login দিন।';
  }
  if (code === 'auth/missing-initial-state') {
    return 'এই browser-এর session storage Google login-এর জন্য পাওয়া যাচ্ছে না। পেজটি সাধারণ browser tab-এ খুলে আবার চেষ্টা করুন।';
  }
  return error instanceof Error ? error.message : 'Google দিয়ে সাইন-ইন করা যায়নি।';
}

function WebGoogleSignInButton({
  onPopupSignIn,
  onError,
}: {
  onPopupSignIn: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const colors = useColors();
  const [busy, setBusy] = useState(false);

  return (
    <Pressable
      testID="btn-google-signin"
      accessibilityRole="button"
      accessibilityLabel="Continue with Google"
      disabled={busy}
      onPress={async () => {
        setBusy(true);
        try {
          await onPopupSignIn();
        } catch (error) {
          const msg = formatGoogleAuthError(error);
          if (msg) onError(msg);
        } finally {
          setBusy(false);
        }
      }}
      style={({ pressed }) => [
        styles.googleButton,
        {
          backgroundColor: colors.paper,
          borderColor: colors.paper,
          opacity: busy ? 0.65 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <Ionicons name="logo-google" size={20} color={colors.paperForeground} />
      <Text style={[styles.googleButtonText, { color: colors.paperForeground }]}>
        {busy ? 'Google দিয়ে সাইন-ইন হচ্ছে…' : 'Continue with Google'}
      </Text>
    </Pressable>
  );
}

function NativeGoogleSignInButton({
  onSignIn,
  onError,
}: {
  onSignIn: (idToken: string) => Promise<void>;
  onError: (message: string) => void;
}) {
  const colors = useColors();
  const [busy, setBusy] = useState(false);
  const GoogleSignin = useMemo(() => {
    try {
      return (require('@react-native-google-signin/google-signin') as GoogleSigninModule)
        .GoogleSignin;
    } catch {
      return null;
    }
  }, []);

  if (!GoogleSignin) {
    return (
      <View
        style={[
          styles.googleSetupNotice,
          { backgroundColor: colors.card, borderColor: colors.borderSubtle },
        ]}
      >
        <Ionicons name="logo-google" size={18} color={colors.mutedForeground} />
        <Text style={[styles.googleSetupText, { color: colors.mutedForeground }]}>
          Expo Go-তে native Google Sign-In পাওয়া যায় না। ইনস্টল করা app build ব্যবহার করুন।
        </Text>
      </View>
    );
  }

  return (
    <View>
      <Pressable
        testID="btn-google-signin"
        accessibilityRole="button"
        accessibilityLabel="Continue with Google"
        disabled={busy}
        onPress={async () => {
          setBusy(true);
          try {
            if (!configuredGoogleSignin) {
              GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
              configuredGoogleSignin = GoogleSignin;
            }
            await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
            await GoogleSignin.signOut();
            const result = await GoogleSignin.signIn();

            if ('type' in result && result.type === 'cancelled') return;

            const resultData = (result as { data?: { idToken?: string | null } }).data;
            const legacyResult = result as { idToken?: string | null };
            const idToken = resultData?.idToken ?? legacyResult.idToken;
            if (!idToken) {
              onError('Google থেকে ID token পাওয়া যায়নি।');
              return;
            }

            await onSignIn(idToken);
          } catch (error) {
            const googleError = error as { code?: unknown; message?: unknown };
            const code = typeof googleError?.code === 'string' ? googleError.code : '';
            if (/SIGN_IN_CANCEL(?:LED|ED)|CANCELLED|CANCELED/i.test(code)) return;
            const message =
              typeof googleError?.message === 'string'
                ? googleError.message
                : error instanceof Error
                  ? error.message
                  : String(error);
            const currentError = code ? `${code}: ${message}` : message;
            onError(
              `${currentError}\ncode: ${code || 'unknown'}\nmessage: ${message}\n${GOOGLE_WEB_CLIENT_ID_DEBUG}`,
            );
          }
        }}
        style={({ pressed }) => [
          styles.googleButton,
          {
            backgroundColor: colors.paper,
            borderColor: colors.paper,
            opacity: busy ? 0.65 : pressed ? 0.8 : 1,
          },
        ]}
      >
        <Ionicons name="logo-google" size={20} color={colors.paperForeground} />
        <Text style={[styles.googleButtonText, { color: colors.paperForeground }]}>
          {busy ? 'Google দিয়ে সাইন-ইন হচ্ছে…' : 'Continue with Google'}
        </Text>
      </Pressable>
      {/* TEMP DEBUG - remove after Google login works */}
      <Text style={{ color: colors.mutedForeground, fontSize: 11, marginTop: 4 }}>
        debug: {GOOGLE_WEB_CLIENT_ID_DEBUG}
      </Text>
    </View>
  );
}

export default function AuthScreen() {
  const colors = useColors();
  const router = useRouter();
  const { currentUser, signIn, signInWithGoogle, signInWithGooglePopup, signUp } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<SignupRole>('student');
  // Set while this screen is signing in, so it can choose where to go next.
  const signingIn = useRef(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser && !signingIn.current) {
      router.replace('/(tabs)');
    }
  }, [currentUser, router]);

  const goNext = useCallback(
    (isNewAccount: boolean) => {
      router.replace('/(tabs)');
      // New accounts get the profile form; it can be skipped.
      if (isNewAccount) router.push('/edit-profile' as never);
    },
    [router],
  );

  const handleGoogleSignIn = useCallback(async (idToken: string) => {
    setError(null);
    setGoogleError(null);
    try {
      signingIn.current = true;
      goNext(await signInWithGoogle(idToken, role));
    } catch (err) {
      signingIn.current = false;
      setGoogleError(err instanceof Error ? err.message : 'Google দিয়ে সাইন-ইন করা যায়নি।');
      throw err;
    }
  }, [goNext, role, signInWithGoogle]);

  const handleGooglePopupSignIn = useCallback(async () => {
    setError(null);
    setGoogleError(null);
    signingIn.current = true;
    try {
      goNext(await signInWithGooglePopup(role));
    } catch (err) {
      signingIn.current = false;
      throw err;
    }
  }, [goNext, role, signInWithGooglePopup]);

  const handleGoogleError = useCallback((message: string) => {
    setGoogleError(message);
  }, []);

  const handleSubmit = async () => {
    if (!email.trim() || !password) {
      setError('ইমেইল ও পাসওয়ার্ড দিন।');
      return;
    }
    if (mode === 'signup' && !name.trim()) {
      setError('আপনার নাম লিখুন।');
      return;
    }
    setLoading(true);
    setError(null);
    signingIn.current = true;
    try {
      if (mode === 'login') {
        await signIn(email, password);
      } else {
        await signUp({ name, email, password, role });
      }
      goNext(mode === 'signup');
    } catch (err: any) {
      signingIn.current = false;
      setError(err?.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAwareScrollViewCompat
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      bottomOffset={30}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.scene}>
        <Image source={art.auth} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="center" accessible={false} />
        <LinearGradient
          colors={['rgba(10,33,37,0)', 'rgba(10,33,37,0)', 'rgba(10,33,37,1)']}
          locations={[0, 0.72, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <View style={styles.brandCenter}>
        <Wordmark size={31} />
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          {mode === 'login' ? 'আপনার অ্যাকাউন্টে সাইন ইন করুন' : 'নতুন অ্যাকাউন্ট খুলুন'}
        </Text>
      </View>

      <View style={styles.form}>
        <Text style={[styles.roleHint, { color: colors.foreground }]}>
          আপনি কে? (নতুন অ্যাকাউন্টের জন্য)
        </Text>
        <Segments
          options={[
            { value: 'student', label: 'Student' },
            { value: 'teacher', label: 'Teacher' },
          ]}
          value={role}
          onChange={setRole}
        />

        {Platform.OS === 'web' ? (
          <WebGoogleSignInButton
            onPopupSignIn={handleGooglePopupSignIn}
            onError={handleGoogleError}
          />
        ) : GOOGLE_WEB_CLIENT_ID ? (
          <NativeGoogleSignInButton
            onSignIn={handleGoogleSignIn}
            onError={handleGoogleError}
          />
        ) : (
          <View
            style={[
              styles.googleSetupNotice,
              { backgroundColor: colors.card, borderColor: colors.borderSubtle },
            ]}
          >
            <Ionicons name="logo-google" size={18} color={colors.mutedForeground} />
            <Text style={[styles.googleSetupText, { color: colors.mutedForeground }]}>
              Google sign-in চালু করতে OAuth Client ID সেট করতে হবে।
            </Text>
          </View>
        )}

        {googleError ? (
          <Text style={[styles.errorText, { color: colors.destructive }]}>
            {googleError}
          </Text>
        ) : null}

        <View style={styles.dividerRow}>
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
          <Text style={[styles.dividerText, { color: colors.mutedForeground }]}>
            অথবা ইমেইল দিয়ে
          </Text>
          <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />
        </View>

        {mode === 'signup' ? (
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="আপনার পূর্ণ নাম"
            placeholderTextColor={colors.mutedForeground}
            style={[
              styles.input,
              {
                backgroundColor: colors.input,
                borderColor: colors.borderSubtle,
                color: colors.foreground,
              },
            ]}
          />
        ) : null}

        <TextInput
          testID="input-auth-email"
          value={email}
          onChangeText={setEmail}
          placeholder="Email address"
          placeholderTextColor={colors.mutedForeground}
          autoCapitalize="none"
          keyboardType="email-address"
          style={[
            styles.input,
            {
              backgroundColor: colors.input,
              borderColor: colors.borderSubtle,
              color: colors.foreground,
            },
          ]}
        />

        <TextInput
          testID="input-auth-password"
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor={colors.mutedForeground}
          secureTextEntry
          style={[
            styles.input,
            {
              backgroundColor: colors.input,
              borderColor: colors.borderSubtle,
              color: colors.foreground,
            },
          ]}
        />

        {error ? (
          <Text style={[styles.errorText, { color: colors.destructive }]}>
            {error}
          </Text>
        ) : null}

        <PrimaryButton
          testID="btn-auth-submit"
          title={mode === 'login' ? 'Sign In' : 'Create Account'}
          loading={loading}
          onPress={handleSubmit}
        />

        <Pressable
          onPress={() => {
            setMode((m) => (m === 'login' ? 'signup' : 'login'));
            setError(null);
          }}
          style={styles.switchBtn}
        >
          <Text style={[styles.switchText, { color: colors.primary }]}>
            {mode === 'login'
              ? 'নতুন অ্যাকাউন্ট তৈরি করতে চান? Sign Up'
              : 'আগে থেকেই অ্যাকাউন্ট আছে? Sign In'}
          </Text>
        </Pressable>
      </View>
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: 40 },
  scene: { width: '100%', maxWidth: 520, height: 330, alignSelf: 'center', overflow: 'hidden' },
  form: { gap: 14, paddingHorizontal: 20, paddingTop: 24 },
  brandCenter: { alignItems: 'center', paddingHorizontal: 20, marginTop: -8 },
  subtitle: { fontFamily: 'HindSiliguri_400Regular', fontSize: 16, lineHeight: 25 },
  input: {
    height: 54,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: 'HindSiliguri_400Regular',
    fontSize: 16,
  },
  roleHint: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 15, lineHeight: 23 },
  errorText: { fontFamily: 'HindSiliguri_500Medium', fontSize: 14, lineHeight: 21 },
  switchBtn: { alignItems: 'center', paddingVertical: 8 },
  switchText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 14, lineHeight: 21 },
  googleButton: {
    minHeight: 54,
    borderWidth: 1,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
  },
  googleButtonText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 15, lineHeight: 23 },
  googleSetupNotice: {
    minHeight: 54,
    borderWidth: 1,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
  },
  googleSetupText: { fontFamily: 'HindSiliguri_500Medium', fontSize: 13, lineHeight: 20, flexShrink: 1 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 2 },
  divider: { height: 1, flex: 1 },
  dividerText: { fontFamily: 'HindSiliguri_400Regular', fontSize: 12, lineHeight: 18 },
});
