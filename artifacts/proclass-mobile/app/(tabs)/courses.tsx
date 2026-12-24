import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { off, onValue, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { isMobileStudent } from '@/lib/roles';
import { Chip, EmptyState, GlassCard, ScreenHeader, SkeletonList } from '@/components/UI';
import { CourseCover } from '@/components/Kantha';
import { AdGate } from '@/components/Ads';
import { PartnerCourses } from '@/components/PartnerCourses';

const FILTERS = [
  { id: 'all', label: 'সব' },
  { id: 'free', label: 'Free' },
  { id: 'premium', label: 'Paid' },
  { id: 'ssc', label: 'SSC' },
  { id: 'hsc', label: 'HSC' },
  { id: 'programming', label: 'Programming' },
  { id: 'olympiad', label: 'Olympiad' },
];

function CoursesScreenContent() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const isStudent = isMobileStudent(userProfile?.role);
  const [courses, setCourses] = useState<any[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!currentUser || !isStudent) {
      setCourses([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    const coursesRef = ref(db, 'courses');
    const unsub = onValue(
      coursesRef,
      (snap) => {
        const val = snap.val() || {};
        const list = Object.entries(val)
          .map(([id, item]: [string, any]) => ({ id, ...item }))
          .filter(
            (c) =>
              !(c.sellerType === 'community' || c.communityId) ||
              c.status === 'published',
          );
        setCourses(list);
        setLoading(false);
        setRefreshing(false);
      },
      (error) => {
        setLoadError(error.message || 'Courses could not load.');
        setLoading(false);
        setRefreshing(false);
      },
    );
    return () => {
      off(coursesRef);
      unsub();
    };
  }, [currentUser, isStudent, refreshKey]);

  const filtered = useMemo(() => {
    return courses.filter((c) => {
      if (filter === 'all') return true;
      const isFree = c.type === 'free' || Number(c.price || 0) <= 0;
      if (filter === 'free') return isFree;
      if (filter === 'premium') return !isFree;
      const tag = String(c.category || c.tag || c.grade || '').toLowerCase();
      return tag.includes(filter);
    });
  }, [courses, filter]);

  const topInset = Platform.OS === 'web' ? 67 : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View
        style={[styles.header, { paddingTop: topInset + 12 }]}
      >
        <ScreenHeader title="কোর্স" subtitle={courses.length > 0 ? `${courses.length} courses available` : 'SSC, HSC, Programming ও Olympiad কোর্স'} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filters}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map((f) => (
            <Chip
              key={f.id}
              label={f.label}
              active={filter === f.id}
              onPress={() => setFilter(f.id)}
            />
          ))}
        </ScrollView>
      </View>

      {!currentUser ? (
        <EmptyState
          icon="lock"
          title="Sign in to browse courses"
          subtitle="আপনার PROCLASS NEXUS অ্যাকাউন্ট দিয়ে সাইন ইন করলে সব course দেখতে পারবেন।"
          actionLabel="Sign In"
          onAction={() => router.push('/auth')}
        />
      ) : !isStudent ? (
        <EmptyState
          icon="shield"
          title="Student accounts only"
          subtitle="Course enrollment is available to students."
          actionLabel="Open community workspace"
          onAction={() => router.push('/community' as never)}
        />
      ) : loadError ? (
        <EmptyState
          icon="alert-circle"
          title="Courses could not load"
          subtitle={loadError}
          actionLabel="Try again"
          onAction={() => setRefreshKey((key) => key + 1)}
        />
      ) : loading ? (
        <View style={styles.listContent}>
          <SkeletonList rows={4} height={132} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.primary}
              onRefresh={() => {
                setRefreshing(true);
                setRefreshKey((key) => key + 1);
              }}
            />
          }
          ListHeaderComponent={<PartnerCourses />}
          ListEmptyComponent={
            <EmptyState
              icon="book-open"
              title="কোনো কোর্স পাওয়া যায়নি"
              subtitle="এই ক্যাটাগরিতে এখনো কোনো কোর্স নেই।"
            />
          }
          renderItem={({ item }) => {
            const isFree = item.type === 'free' || Number(item.price || 0) <= 0;
            const isCommunity = Boolean(
              item.sellerType === 'community' || item.communityId,
            );
            return (
              <GlassCard
                testID={`course-card-${item.id}`}
                style={styles.courseCard}
                onPress={() =>
                  router.push({
                    pathname: '/course/[id]',
                    params: { id: item.id },
                  })
                }
              >
                <CourseCover id={item.id} title={item.title} thumbnail={item.thumbnail} style={styles.cover} />
                <View style={styles.courseMeta}>
                  <Text numberOfLines={2} style={[styles.courseTitle, { color: colors.foreground }]}>
                    {item.title}
                  </Text>
                  <Text numberOfLines={2} style={[styles.courseDesc, { color: colors.mutedForeground }]}>
                    {item.desc || item.description || 'Structured course lessons'}
                  </Text>
                  <View style={styles.authorRow}>
                    <Feather
                      name={isCommunity ? 'users' : 'shield'}
                      size={14}
                      color={isCommunity ? colors.secondary : colors.primary}
                    />
                    <Text numberOfLines={1} style={[styles.authorText, { color: colors.mutedForeground }]}>
                      {isCommunity
                        ? item.communityName || item.instructor || 'Academy course'
                        : 'Platform course'}
                      {item.lessons ? ` · ${item.lessons} lessons` : ''}
                    </Text>
                  </View>
                  <Text style={[styles.price, { color: isFree ? colors.success : colors.gold }]}>
                    {isFree ? 'Free' : `৳${item.price}`}
                  </Text>
                </View>
              </GlassCard>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: 18, paddingBottom: 6 },
  filters: { marginHorizontal: -18 },
  filterRow: { gap: 8, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 8 },
  listContent: { padding: 18, paddingTop: 10, gap: 12, paddingBottom: 112 },
  courseCard: { flexDirection: 'row', gap: 16, padding: 12 },
  cover: { width: 104, minHeight: 132 },
  courseMeta: { flex: 1, gap: 3, paddingVertical: 4 },
  courseTitle: { fontFamily: 'AnekBangla_700Bold', fontSize: 18, lineHeight: 26 },
  courseDesc: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  authorText: { flex: 1, fontFamily: 'HindSiliguri_500Medium', fontSize: 13, lineHeight: 20 },
  price: { fontFamily: 'AnekBangla_700Bold', fontSize: 18, lineHeight: 27 },
});

export default function CoursesScreen() {
  return (
    <AdGate section="courses">
      <CoursesScreenContent />
    </AdGate>
  );
}
