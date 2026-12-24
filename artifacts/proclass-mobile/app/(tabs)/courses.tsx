import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { off, onValue, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { isMobileStudent } from '@/lib/roles';
import { Chip, EmptyState, GlassCard } from '@/components/UI';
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
        style={[
          styles.header,
          {
            paddingTop: topInset + 12,
            borderBottomColor: colors.borderSubtle,
          },
        ]}
      >
        <Text style={[styles.title, { color: colors.foreground }]}>Courses</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          {courses.length} courses available
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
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
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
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
                <View style={styles.courseRow}>
                  {item.thumbnail ? (
                    <Image
                      source={{ uri: item.thumbnail }}
                      style={styles.thumb}
                      contentFit="cover"
                    />
                  ) : (
                    <View
                      style={[
                        styles.thumbPlaceholder,
                        { backgroundColor: colors.primarySoft },
                      ]}
                    >
                      <Feather name="book-open" size={22} color={colors.primary} />
                    </View>
                  )}

                  <View style={styles.courseMeta}>
                    <View style={styles.titleRow}>
                      <Text
                        numberOfLines={1}
                        style={[styles.courseTitle, { color: colors.foreground }]}
                      >
                        {item.title}
                      </Text>
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: isFree
                              ? colors.successSoft
                              : colors.goldSoft,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.badgeText,
                            { color: isFree ? colors.success : colors.gold },
                          ]}
                        >
                          {isFree ? 'Free' : `৳${item.price}`}
                        </Text>
                      </View>
                    </View>

                    <Text
                      numberOfLines={2}
                      style={[styles.courseDesc, { color: colors.mutedForeground }]}
                    >
                      {item.desc || item.description || 'Structured course lessons'}
                    </Text>

                    <View style={styles.authorRow}>
                      <Feather
                        name={isCommunity ? 'users' : 'shield'}
                        size={12}
                        color={isCommunity ? colors.secondary : colors.primary}
                      />
                      <Text
                        numberOfLines={1}
                        style={[styles.authorText, { color: colors.mutedForeground }]}
                      >
                        {isCommunity
                          ? item.communityName || item.instructor || 'Academy course'
                          : 'Platform course'}
                        {item.lessons ? ` · ${item.lessons} lessons` : ''}
                      </Text>
                    </View>
                  </View>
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
  header: {
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  title: { fontFamily: 'Inter_700Bold', fontSize: 24 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 2 },
  filterRow: { gap: 8, paddingTop: 12, paddingBottom: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 18, gap: 12, paddingBottom: 112 },
  courseCard: { padding: 14 },
  courseRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  thumb: { width: 68, height: 68, borderRadius: 14 },
  thumbPlaceholder: {
    width: 68,
    height: 68,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  courseMeta: { flex: 1, gap: 4 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  courseTitle: { fontFamily: 'Inter_700Bold', fontSize: 15, flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  courseDesc: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  authorText: { fontFamily: 'Inter_500Medium', fontSize: 11, flex: 1 },
});

export default function CoursesScreen() {
  return (
    <AdGate section="courses">
      <CoursesScreenContent />
    </AdGate>
  );
}
