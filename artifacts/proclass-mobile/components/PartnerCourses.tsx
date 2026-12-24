import React from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import {
  getListPartnerCoursesQueryKey,
  useListPartnerCourses,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { GlassCard, SectionHeader } from '@/components/UI';

export function PartnerCourses() {
  const colors = useColors();
  const { currentUser } = useAuth();
  const query = useListPartnerCourses({
    query: { queryKey: [...getListPartnerCoursesQueryKey(), currentUser?.uid], enabled: Boolean(currentUser) },
  });
  const courses = (query.data?.courses ?? []).filter((course) => course.active);
  if (!courses.length) return null;

  // openURL lets the academy's own app take the link when it is installed.
  const open = (url: string) =>
    Linking.openURL(url).catch(() => Alert.alert('Link খোলা যায়নি'));

  return (
    <View style={styles.list}>
      <SectionHeader title="অন্যান্য Academy-র course" />
      {courses.map((course) => (
        <GlassCard key={course.id} testID={`partner-course-${course.id}`} style={styles.card} onPress={() => open(course.linkUrl)}>
          {course.imageUrl ? <Image source={{ uri: course.imageUrl }} style={styles.image} contentFit="cover" /> : null}
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[styles.title, { color: colors.foreground }]}>{course.title}</Text>
              <Text style={[styles.meta, { color: colors.mutedForeground }]}>{course.academy} থেকে কিনুন</Text>
            </View>
            <Feather name="external-link" size={18} color={colors.secondary} />
          </View>
        </GlassCard>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10, marginBottom: 16 },
  card: { gap: 10 },
  image: { width: '100%', aspectRatio: 16 / 9, borderRadius: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 16, lineHeight: 24 },
  meta: { fontFamily: 'HindSiliguri_400Regular', fontSize: 13, lineHeight: 20 },
});
