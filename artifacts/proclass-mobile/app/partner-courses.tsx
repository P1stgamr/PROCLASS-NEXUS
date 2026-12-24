import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, TextInput, View, type TextInputProps } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getListPartnerCoursesQueryKey,
  savePartnerCourse,
  useListPartnerCourses,
  type PartnerCourse,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { apiErrorMessage } from '@/lib/apiError';
import { EmptyState, GlassCard, PrimaryButton } from '@/components/UI';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';

const empty = { id: 'new', title: '', academy: '', imageUrl: '', linkUrl: '', active: true };

function Field({ label, ...props }: TextInputProps & { label: string }) {
  const colors = useColors();
  return (
    <View style={{ gap: 4 }}>
      <Text style={[styles.meta, { color: colors.mutedForeground }]}>{label}</Text>
      <TextInput {...props} style={[styles.input, { backgroundColor: colors.input, color: colors.foreground }]} />
    </View>
  );
}

export default function PartnerCourseManageScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { currentUser } = useAuth();
  const query = useListPartnerCourses({
    query: { queryKey: [...getListPartnerCoursesQueryKey(), currentUser?.uid], enabled: Boolean(currentUser) },
  });
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const page = { flex: 1, backgroundColor: colors.background };
  const text = { color: colors.foreground };

  const save = async ({ id, ...body }: PartnerCourse) => {
    setBusy(true);
    setMessage('');
    try {
      await savePartnerCourse(id, body);
      setMessage('Save হয়েছে।');
      await query.refetch();
      return true;
    } catch (error) {
      setMessage(apiErrorMessage(error));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    const course = {
      ...form,
      title: form.title.trim(),
      academy: form.academy.trim(),
      imageUrl: form.imageUrl.trim(),
      linkUrl: form.linkUrl.trim(),
    };
    if (!course.title || !course.academy || !course.linkUrl) return setMessage('নাম, academy ও link দিন।');
    if (await save(course)) setForm(empty);
  };

  if (!query.data?.canManage) {
    return (
      <View style={[page, styles.center]}>
        {query.isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <EmptyState
            icon="shield"
            title={query.isError ? apiErrorMessage(query.error) : 'শুধু Super Admin এটি করতে পারেন'}
          />
        )}
      </View>
    );
  }

  return (
    <KeyboardAwareScrollViewCompat
      style={page}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 34 }]}
      keyboardShouldPersistTaps="handled"
      bottomOffset={30}
    >
      {message ? <Text style={[styles.label, { color: colors.gold }]}>{message}</Text> : null}
      <GlassCard style={{ gap: 10 }}>
        <Text style={[styles.label, text]}>{form.id === 'new' ? 'নতুন course link' : 'Course সম্পাদনা'}</Text>
        <Field label="Course-এর নাম" value={form.title} onChangeText={(title) => setForm({ ...form, title })} />
        <Field label="Academy-র নাম" value={form.academy} onChangeText={(academy) => setForm({ ...form, academy })} />
        <Field label="ছবির link (https)" value={form.imageUrl} autoCapitalize="none" onChangeText={(imageUrl) => setForm({ ...form, imageUrl })} />
        <Field label="Course-এর official link (https)" value={form.linkUrl} autoCapitalize="none" onChangeText={(linkUrl) => setForm({ ...form, linkUrl })} />
        <PrimaryButton title="Save করুন" loading={busy} onPress={submit} />
      </GlassCard>
      {query.data.courses.map((course) => (
        <GlassCard key={course.id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, text]}>{course.title}</Text>
            <Text style={[styles.meta, { color: colors.mutedForeground }]}>{course.academy}</Text>
          </View>
          <Pressable accessibilityLabel="সম্পাদনা" style={styles.iconButton} onPress={() => setForm(course)}>
            <Feather name="edit-2" size={17} color={colors.secondary} />
          </Pressable>
          <Switch disabled={busy} value={course.active} onValueChange={(active) => void save({ ...course, active })} />
        </GlassCard>
      ))}
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { padding: 18, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { minHeight: 46, borderRadius: 12, paddingHorizontal: 13, fontFamily: 'HindSiliguri_400Regular', fontSize: 15 },
  label: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 16, lineHeight: 25 },
  meta: { fontFamily: 'HindSiliguri_400Regular', fontSize: 15, lineHeight: 23 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
