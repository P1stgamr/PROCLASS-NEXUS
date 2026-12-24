import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { equalTo, get, orderByChild, query, ref, update } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { Chip, EmptyState, GlassCard, PrimaryButton } from '@/components/UI';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';

const CLASSES = ['6', '7', '8', '9', '10', 'SSC', 'HSC'];
const LOCKED_CLASSES = ['HSC'];

function Field({ label, ...props }: TextInputProps & { label: string }) {
  const colors = useColors();
  return (
    <View style={{ gap: 5 }}>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.mutedForeground}
        {...props}
        style={[styles.input, { backgroundColor: colors.input, color: colors.foreground }]}
      />
    </View>
  );
}

export default function EditProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const [form, setForm] = useState({ name: '', username: '', studentId: '', schoolName: '', grade: '' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const loaded = Boolean(userProfile?.role);

  // Fill the form once the saved profile arrives, without overwriting later typing.
  useEffect(() => {
    if (!userProfile?.role) return;
    setForm({
      name: userProfile.name || '',
      username: userProfile.username || '',
      studentId: userProfile.studentId || '',
      schoolName: userProfile.schoolName || '',
      grade: userProfile.grade || '',
    });
  }, [userProfile?.uid, loaded]);

  const page = { flex: 1, backgroundColor: colors.background };
  if (!currentUser) {
    return (
      <View style={[page, styles.center]}>
        <EmptyState icon="lock" title="আগে sign in করুন" actionLabel="Sign in" onAction={() => router.replace('/auth')} />
      </View>
    );
  }
  if (!loaded) {
    return (
      <View style={[page, styles.center]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const isTeacher = userProfile?.role === 'teacher';
  const isStudent = userProfile?.role === 'student';
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const save = async () => {
    const name = form.name.trim();
    const username = form.username.trim().toLowerCase();
    if (!name) return setMessage('নাম খালি রাখা যাবে না।');
    if (username && !/^[a-z0-9_]{3,30}$/.test(username)) {
      return setMessage('Username-এ ৩-৩০টি ইংরেজি অক্ষর, সংখ্যা বা _ দিন।');
    }
    setBusy(true);
    setMessage('');
    try {
      if (username && username !== userProfile?.username) {
        const taken = await get(query(ref(db, 'users'), orderByChild('username'), equalTo(username)));
        if (Object.keys(taken.val() || {}).some((uid) => uid !== currentUser.uid)) {
          return setMessage('এই username অন্য কেউ নিয়েছে।');
        }
      }
      const shared = {
        name,
        username: username || null,
        schoolName: form.schoolName.trim() || null,
        ...(isStudent ? { grade: form.grade || null } : {}),
      };
      await update(ref(db, `users/${currentUser.uid}`), {
        ...shared,
        ...(isStudent ? { studentId: form.studentId.trim() || null } : {}),
      });
      // The Student ID stays private, so it is not copied to the public profile.
      await update(ref(db, `publicProfiles/${currentUser.uid}`), shared).catch((error) =>
        console.warn('Could not update public profile:', error),
      );
      close();
    } catch {
      setMessage('Save করা যায়নি। Internet দেখে আবার চেষ্টা করুন।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAwareScrollViewCompat
      style={page}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 34 }]}
      keyboardShouldPersistTaps="handled"
      bottomOffset={30}
    >
      <Text style={[styles.title, { color: colors.foreground }]}>
        {isTeacher ? 'Teacher profile' : isStudent ? 'Student profile' : 'Profile'}
      </Text>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>সব ঘর পূরণ করা বাধ্যতামূলক নয়।</Text>
      <GlassCard style={{ gap: 12 }}>
        <Field label="নাম" value={form.name} onChangeText={(name) => setForm({ ...form, name })} />
        <Field label="Gmail / Email" value={currentUser.email || ''} editable={false} />
        <Field label="Username" value={form.username} autoCapitalize="none" onChangeText={(username) => setForm({ ...form, username })} />
        {isStudent ? (
          <Field label="Student ID (school-এর ID card, ঐচ্ছিক)" value={form.studentId} onChangeText={(studentId) => setForm({ ...form, studentId })} />
        ) : null}
        <Field label="School / Academy-র নাম" value={form.schoolName} onChangeText={(schoolName) => setForm({ ...form, schoolName })} />
        {isStudent ? (
          <View style={{ gap: 8 }}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>Class</Text>
            <View style={styles.chips}>
              {CLASSES.map((item) => {
                const locked = LOCKED_CLASSES.includes(item);
                const label = item === 'SSC' || item === 'HSC' ? item : `Class ${item}`;
                return (
                  <Chip
                    key={item}
                    label={locked ? `${label} 🔒` : label}
                    active={form.grade === item}
                    onPress={() => (locked ? setMessage('HSC এখনো চালু হয়নি।') : setForm({ ...form, grade: item }))}
                  />
                );
              })}
            </View>
          </View>
        ) : null}
      </GlassCard>
      {message ? <Text style={[styles.label, { color: colors.destructive }]}>{message}</Text> : null}
      <PrimaryButton testID="btn-save-profile" title="Save করুন" loading={busy} onPress={save} />
      <Text onPress={close} style={[styles.skip, { color: colors.mutedForeground }]}>
        পরে করব
      </Text>
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { padding: 18, gap: 12 },
  title: { fontFamily: 'AnekBangla_700Bold', fontSize: 22, lineHeight: 31 },
  label: { fontFamily: 'HindSiliguri_500Medium', fontSize: 13, lineHeight: 20 },
  input: { height: 48, borderRadius: 12, paddingHorizontal: 13, fontFamily: 'HindSiliguri_400Regular', fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  skip: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 15, lineHeight: 23, textAlign: 'center', padding: 10 },
});
