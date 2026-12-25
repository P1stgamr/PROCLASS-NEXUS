import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as Google from 'expo-auth-session/providers/google';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
} from 'firebase/auth';
import { useDeleteOwnAccount } from '@workspace/api-client-react';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { PrimaryButton } from '@/components/UI';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { apiErrorMessage } from '@/lib/apiError';

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
const GOOGLE_ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim();
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();

export function AccountDeletionAction() {
  const colors = useColors();
  const router = useRouter();
  const { currentUser, signOut } = useAuth();
  const deletion = useDeleteOwnAccount();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [googleReauthenticated, setGoogleReauthenticated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handledResponse = useRef<object | null>(null);
  const hasGoogleProvider = currentUser?.providerData.some((item) => item.providerId === 'google.com') ?? false;
  const hasPasswordProvider = currentUser?.providerData.some((item) => item.providerId === 'password') ?? false;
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
      setError(response.error?.message || 'Google দিয়ে পরিচয় নিশ্চিত করা যায়নি।');
      return;
    }
    if (response.type !== 'success' || !currentUser) return;

    const idToken = response.authentication?.idToken || response.params.id_token;
    if (!idToken) {
      setBusy(false);
      setError('Google থেকে ID token পাওয়া যায়নি।');
      return;
    }
    reauthenticateWithCredential(currentUser, GoogleAuthProvider.credential(idToken)).then(() => {
      setGoogleReauthenticated(true);
      setError(null);
    }).catch((reason: any) => {
      setError(reason?.message || 'এই Google account দিয়ে পরিচয় নিশ্চিত করা যায়নি।');
    }).finally(() => setBusy(false));
  }, [currentUser, response]);

  if (!currentUser) return null;

  const close = () => {
    if (busy) return;
    setOpen(false);
    setPassword('');
    setConfirmation('');
    setGoogleReauthenticated(false);
    setError(null);
  };

  const reauthenticateGoogle = async () => {
    if (!currentUser) return;
    setBusy(true);
    setError(null);
    try {
      if (Platform.OS === 'web') {
        await reauthenticateWithPopup(currentUser, new GoogleAuthProvider());
        setGoogleReauthenticated(true);
      } else {
        if (!request) throw new Error('Google sign-in এখনো প্রস্তুত নয়।');
        await promptAsync();
      }
    } catch (reason: any) {
      setError(reason?.message || 'Google দিয়ে পরিচয় নিশ্চিত করা যায়নি।');
      setBusy(false);
    } finally {
      if (Platform.OS === 'web') setBusy(false);
    }
  };

  const submitDeletion = async () => {
    if (!currentUser || confirmation !== 'DELETE' || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (hasGoogleProvider) {
        if (!googleReauthenticated) throw new Error('আগে Google দিয়ে আবার sign in করুন।');
      } else if (hasPasswordProvider && currentUser.email && password) {
        await reauthenticateWithCredential(
          currentUser,
          EmailAuthProvider.credential(currentUser.email, password),
        );
      } else {
        throw new Error('এই account provider দিয়ে আবার sign in করে চেষ্টা করুন।');
      }
      await currentUser.getIdToken(true);
      await deletion.mutateAsync();
      await signOut();
      setOpen(false);
      setPassword('');
      setConfirmation('');
      setGoogleReauthenticated(false);
      router.replace('/auth');
      Alert.alert('Account deleted', 'আপনার account ও মুছে ফেলার আওতায় থাকা তথ্য মুছে ফেলা হয়েছে।');
    } catch (reason: any) {
      setError(reason?.data?.error || reason?.message || apiErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Pressable
        testID="btn-delete-account"
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.deleteRow,
          { backgroundColor: colors.card, borderColor: colors.destructive, opacity: pressed ? 0.82 : 1 },
        ]}
      >
        <View style={[styles.deleteIcon, { backgroundColor: colors.destructiveSoft }]}>
          <Feather name="trash-2" size={18} color={colors.destructive} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.deleteTitle, { color: colors.destructive }]}>Delete Account</Text>
          <Text style={[styles.deleteSubtitle, { color: colors.mutedForeground }]}>Account ও ব্যক্তিগত তথ্য স্থায়ীভাবে মুছুন</Text>
        </View>
        <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
          <KeyboardAwareScrollViewCompat
            contentContainerStyle={styles.modalScroll}
            keyboardShouldPersistTaps="handled"
            bottomOffset={72}
          >
            <View style={[styles.modal, { backgroundColor: colors.background, borderColor: colors.borderSubtle }]}>
              <View style={[styles.modalIcon, { backgroundColor: colors.destructiveSoft }]}>
                <Feather name="trash-2" size={23} color={colors.destructive} />
              </View>
              <Text accessibilityRole="header" style={[styles.title, { color: colors.foreground }]}>
                Account স্থায়ীভাবে মুছবেন?
              </Text>
              <Text style={[styles.copy, { color: colors.mutedForeground }]}>
                আপনার profile, personal request, result ও UID-তে রাখা file মুছে যাবে। অন্যদের ব্যবহৃত shared course ও community content থাকবে। কাজটি ফেরানো যাবে না।
              </Text>

              {hasGoogleProvider ? (
                <PrimaryButton
                  testID="btn-reauth-delete-google"
                  title={googleReauthenticated ? 'Google পরিচয় নিশ্চিত হয়েছে' : 'Google দিয়ে আবার sign in'}
                  icon={googleReauthenticated ? 'check' : 'shield'}
                  loading={busy && !googleReauthenticated}
                  disabled={busy || googleReauthenticated}
                  onPress={reauthenticateGoogle}
                  variant="quiet"
                />
              ) : hasPasswordProvider ? (
                <TextInput
                  testID="input-delete-account-password"
                  accessibilityLabel="বর্তমান password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="বর্তমান password"
                  placeholderTextColor={colors.mutedForeground}
                  secureTextEntry
                  autoComplete="current-password"
                  style={[styles.input, { color: colors.foreground, backgroundColor: colors.input, borderColor: colors.borderSubtle }]}
                />
              ) : (
                <Text style={[styles.copy, { color: colors.destructive }]}>
                  এই account provider দিয়ে পুনরায় পরিচয় নিশ্চিত করুন, তারপর আবার চেষ্টা করুন।
                </Text>
              )}

              <TextInput
                testID="input-delete-account-confirmation"
                accessibilityLabel="নিশ্চিত করতে DELETE লিখুন"
                value={confirmation}
                onChangeText={setConfirmation}
                placeholder="নিশ্চিত করতে DELETE লিখুন"
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="characters"
                style={[styles.input, { color: colors.foreground, backgroundColor: colors.input, borderColor: colors.borderSubtle }]}
              />

              {error ? <Text accessibilityLiveRegion="polite" style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}

              <PrimaryButton
                testID="btn-confirm-delete-account"
                title="স্থায়ীভাবে মুছুন"
                icon="trash-2"
                loading={busy}
                disabled={
                  busy ||
                  confirmation !== 'DELETE' ||
                  (hasGoogleProvider ? !googleReauthenticated : !hasPasswordProvider || !password)
                }
                onPress={submitDeletion}
                style={{ backgroundColor: colors.destructive }}
              />
              <Pressable
                testID="btn-cancel-delete-account"
                accessibilityRole="button"
                onPress={close}
                disabled={busy}
                style={styles.cancel}
              >
                <Text style={[styles.cancelText, { color: colors.mutedForeground }]}>বাতিল</Text>
              </Pressable>
              <Pressable
                accessibilityRole="link"
                testID="link-public-account-deletion"
                onPress={() => {
                  close();
                  router.push('/web/delete-account' as never);
                }}
              >
                <Text style={[styles.publicInfo, { color: colors.secondary }]}>
                  Sign in করতে সমস্যা হলে public account-deletion নির্দেশনা দেখুন
                </Text>
              </Pressable>
            </View>
          </KeyboardAwareScrollViewCompat>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  deleteRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 18, padding: 14 },
  deleteIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  deleteTitle: { fontFamily: 'AnekBangla_700Bold', fontSize: 15, lineHeight: 22 },
  deleteSubtitle: { fontFamily: 'HindSiliguri_400Regular', fontSize: 12, lineHeight: 18, marginTop: 1 },
  backdrop: { flex: 1, justifyContent: 'center', padding: 16 },
  modalScroll: { flexGrow: 1, justifyContent: 'center' },
  modal: { width: '100%', maxWidth: 480, alignSelf: 'center', borderRadius: 24, borderWidth: 1, padding: 22, gap: 14 },
  modalIcon: { width: 52, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'AnekBangla_700Bold', fontSize: 22, lineHeight: 31 },
  copy: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 22 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 13, paddingHorizontal: 14, fontFamily: 'HindSiliguri_400Regular', fontSize: 15 },
  error: { fontFamily: 'HindSiliguri_400Regular', fontSize: 13, lineHeight: 19 },
  cancel: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  cancelText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 14 },
  publicInfo: { fontFamily: 'HindSiliguri_400Regular', textAlign: 'center', fontSize: 12, lineHeight: 18 },
});
