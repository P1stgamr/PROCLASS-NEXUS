import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Google from 'expo-auth-session/providers/google';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';
import { useAuth, type SignupRole } from '@/context/AuthContext';
import { Chip, GlassCard, PrimaryButton } from '@/components/UI';

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
const GOOGLE_ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim();
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();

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
          backgroundColor: colors.card,
          borderColor: colors.borderSubtle,
          opacity: busy ? 0.65 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <Ionicons name="logo-google" size={19} color={colors.foreground} />
      <Text style={[styles.googleButtonText, { color: colors.foreground }]}>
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
  const handledResponse = useRef<object | null>(null);
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    androidClientId: GOOGLE_ANDROID_CLIENT_ID,
    iosClientId: GOOGLE_IOS_CLIENT_ID,
    selectAccount: true,
  });

  useEffect(() => {
    if (!response || handledResponse.current === response) return;
    handledResponse.current = response;

    if (response.type === 'cancel' || response.type === 'dismiss') {
      setBusy(false);
      return;
    }
    if (response.type === 'error') {
      setBusy(false);
      onError(response.error?.message || 'Google দিয়ে সাইন-ইন করা যায়নি।');
      return;
    }
    if (response.type !== 'success') return;

    const idToken = response.authentication?.idToken || response.params.id_token;
    if (!idToken) {
      setBusy(false);
      onError('Google থেকে ID token পাওয়া যায়নি। OAuth Client ID সেটিংস যাচাই করুন।');
      return;
    }

    onSignIn(idToken).catch((error) => {
      onError(error instanceof Error ? error.message : 'Google দিয়ে সাইন-ইন করা যায়নি।');
    }).finally(() => setBusy(false));
  }, [onError, onSignIn, response]);

  return (
    <Pressable
      testID="btn-google-signin"
      accessibilityRole="button"
      accessibilityLabel="Continue with Google"
      disabled={!request || busy}
      onPress={async () => {
        setBusy(true);
        try {
          const result = await promptAsync();
          if (result.type === 'cancel' || result.type === 'dismiss') setBusy(false);
          if (result.type === 'error') {
            setBusy(false);
            onError(result.error?.message || 'Google দিয়ে সাইন-ইন করা যায়নি।');
          }
        } catch (error) {
          setBusy(false);
          onError(error instanceof Error ? error.message : 'Google দিয়ে সাইন-ইন করা যায়নি।');
        }
      }}
      style={({ pressed }) => [
        styles.googleButton,
        {
          backgroundColor: colors.card,
          borderColor: colors.borderSubtle,
          opacity: busy ? 0.65 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <Ionicons name="logo-google" size={19} color={colors.foreground} />
      <Text style={[styles.googleButtonText, { color: colors.foreground }]}>
        {busy ? 'Google দিয়ে সাইন-ইন হচ্ছে…' : 'Continue with Google'}
      </Text>
    </Pressable>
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
      <View style={styles.brandCenter}>
        <LinearGradient
          colors={[colors.primary, colors.secondary]}
          style={styles.logo}
        >
          <Ionicons name="flash" size={28} color={colors.primaryForeground} />
        </LinearGradient>
        <Text style={[styles.title, { color: colors.foreground }]}>
          PROCLASS NEXUS
        </Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          {mode === 'login' ? 'আপনার অ্যাকাউন্টে সাইন ইন করুন' : 'নতুন অ্যাকাউন্ট খুলুন'}
        </Text>
      </View>

      <GlassCard style={{ gap: 12 }}>
        <Text style={[styles.roleHint, { color: colors.mutedForeground }]}>
          আপনি কে? (নতুন অ্যাকাউন্টের জন্য)
        </Text>
        <View style={styles.roleRow}>
          <Chip label="Student" active={role === 'student'} onPress={() => setRole('student')} />
          <Chip label="Teacher" active={role === 'teacher'} onPress={() => setRole('teacher')} />
        </View>

        {Platform.OS === 'web' ? (
          <WebGoogleSignInButton
            onPopupSignIn={handleGooglePopupSignIn}
            onError={handleGoogleError}
          />
        ) : GOOGLE_WEB_CLIENT_ID &&
          (Platform.OS !== 'android' || GOOGLE_ANDROID_CLIENT_ID) &&
          (Platform.OS !== 'ios' || GOOGLE_IOS_CLIENT_ID) ? (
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
          <Text style={[styles.switchText, { color: colors.secondary }]}>
            {mode === 'login'
              ? 'নতুন অ্যাকাউন্ট তৈরি করতে চান? Sign Up'
              : 'আগে থেকেই অ্যাকাউন্ট আছে? Sign In'}
          </Text>
        </Pressable>
      </GlassCard>
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 20, paddingTop: 32, gap: 24 },
  brandCenter: { alignItems: 'center', gap: 8 },
  logo: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: 'Inter_700Bold', fontSize: 22 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13 },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
  },
  roleRow: { flexDirection: 'row', gap: 8 },
  roleHint: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  errorText: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  switchBtn: { alignItems: 'center', paddingVertical: 8 },
  switchText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  googleButton: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
  },
  googleButtonText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  googleSetupNotice: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
  },
  googleSetupText: { fontFamily: 'Inter_500Medium', fontSize: 12, flexShrink: 1 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 2 },
  divider: { height: 1, flex: 1 },
  dividerText: { fontFamily: 'Inter_400Regular', fontSize: 11 },
});
