import React, { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { off, onValue, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { useExamMode } from '@/context/ExamModeContext';
import { isMobileAdmin, isMobileStudent } from '@/lib/roles';
import { GlassCard, ListRow, PrimaryButton, SectionHeader, triggerHaptic } from '@/components/UI';

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const isStudent = isMobileStudent(userProfile?.role);
  const isAdmin = isMobileAdmin(userProfile?.role);
  const { activeExam } = useExamMode();
  const [featuredCourses, setFeaturedCourses] = useState<any[]>([]);
  const [liveExams, setLiveExams] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [homeError, setHomeError] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser || !isStudent) {
      setFeaturedCourses([]);
      setLiveExams([]);
      setRefreshing(false);
      return;
    }
    setHomeError(null);
    const coursesRef = ref(db, 'courses');
    const examsRef = ref(db, 'premiumExams');

    const unsubCourses = onValue(
      coursesRef,
      (snap) => {
        const val = snap.val() || {};
        const list = Object.entries(val)
          .map(([id, item]: [string, any]) => ({ id, ...item }))
          .filter(
            (c) =>
              !(c.sellerType === 'community' || c.communityId) ||
              c.status === 'published',
          )
          .slice(0, 4);
        setFeaturedCourses(list);
        setRefreshing(false);
      },
      (error) => {
        setHomeError(error.message || 'কোর্সের তালিকা আনা যায়নি');
        setRefreshing(false);
      },
    );

    const unsubExams = onValue(
      examsRef,
      (snap) => {
        const val = snap.val() || {};
        const now = Date.now();
        const list = Object.entries(val)
          .map(([id, item]: [string, any]) => ({ id, ...item }))
          .filter((e) => !e.endTime || e.endTime > now)
          .slice(0, 3);
        setLiveExams(list);
        setRefreshing(false);
      },
      (error) => {
        setHomeError(error.message || 'পরীক্ষার তালিকা আনা যায়নি');
        setRefreshing(false);
      },
    );

    return () => {
      off(coursesRef);
      off(examsRef);
      unsubCourses();
      unsubExams();
    };
  }, [currentUser, isStudent, refreshKey]);

  const xp = Number(userProfile?.xp || 0);
  const level = Math.floor(xp / 1000) + 1;
  const xpInLevel = xp % 1000;
  const xpPercent = Math.min(100, Math.round((xpInLevel / 1000) * 100));
  const coins = Number(userProfile?.coins || 0);
  const streak = Number(userProfile?.streak || 1);
  const topInset = Platform.OS === 'web' ? 67 : insets.top;

  const quickActions: {
    label: string;
    icon: React.ComponentProps<typeof Feather>['name'];
    onPress: () => void;
  }[] = [
    ...(isStudent ? [
      { label: 'কোর্স', icon: 'book-open' as const, onPress: () => router.push('/(tabs)/courses') },
      { label: 'পরীক্ষা', icon: 'file-text' as const, onPress: () => router.push('/(tabs)/practice') },
    ] : []),
    ...(isStudent && !activeExam
      ? [{ label: 'AI Tutor', icon: 'cpu' as const, onPress: () => router.push('/(tabs)/ai') }]
      : []),
    ...(isStudent ? [
      { label: 'Ranking', icon: 'bar-chart-2' as const, onPress: () => router.push('/leaderboard') },
    ] : []),
    { label: 'কমিউনিটি', icon: 'users' as const, onPress: () => router.push('/community' as never) },
    ...(isStudent ? [
      { label: 'চ্যাট', icon: 'message-circle' as const, onPress: () => router.push('/chat' as never) },
      { label: 'প্রতিযোগিতা', icon: 'award' as const, onPress: () => router.push('/competitions' as never) },
    ] : []),
    ...(isAdmin ? [
      { label: 'Admin', icon: 'shield' as const, onPress: () => router.push('/admin' as never) },
    ] : []),
  ];

  const iconButton = (
    testID: string,
    label: string,
    icon: React.ComponentProps<typeof Feather>['name'],
    onPress: () => void,
  ) => (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        triggerHaptic();
        onPress();
      }}
      style={[styles.iconAction, { backgroundColor: colors.card, borderColor: colors.borderSubtle }]}
    >
      <Feather name={icon} size={18} color={colors.foreground} />
    </Pressable>
  );

  const header = (
    <View style={styles.headerRow}>
      <View style={styles.brandRow}>
        <View style={[styles.logoMark, { backgroundColor: colors.primary }]}>
          <Ionicons name="flash" size={20} color={colors.primaryForeground} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.brandName, { color: colors.foreground }]}>TaskMint Pro</Text>
          <Text numberOfLines={1} style={[styles.meta, { color: colors.mutedForeground }]}>
            {currentUser ? `স্বাগতম, ${userProfile?.name || 'বন্ধু'}` : 'শিখুন, অনুশীলন করুন, এগিয়ে যান'}
          </Text>
        </View>
      </View>
      {iconButton('btn-home-notifications', 'নোটিফিকেশন', 'bell', () =>
        router.push(currentUser ? '/notifications' as never : '/auth'),
      )}
      {isStudent
        ? iconButton('btn-home-leaderboard', 'Ranking', 'bar-chart-2', () => router.push('/leaderboard'))
        : null}
    </View>
  );

  const quickGrid = quickActions.length === 1 ? (
    <ListRow icon={quickActions[0].icon} title={quickActions[0].label} onPress={quickActions[0].onPress} />
  ) : (
    <View style={styles.quickGrid}>
      {quickActions.map((item) => (
        <View key={item.label} style={styles.quickCell}>
          <GlassCard
            style={styles.quickTile}
            onPress={item.onPress}
          >
            <View style={[styles.quickIcon, { backgroundColor: colors.primarySoft }]}>
              <Feather name={item.icon} size={18} color={colors.primary} />
            </View>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.quickLabel, { color: colors.foreground }]}>
              {item.label}
            </Text>
          </GlassCard>
        </View>
      ))}
    </View>
  );

  const contentStyle = [styles.content, { paddingTop: topInset + 16, paddingBottom: 116 }];

  if (currentUser && !isStudent) {
    return (
      <ScrollView style={[styles.root, { backgroundColor: colors.background }]} contentContainerStyle={contentStyle}>
        {header}
        <GlassCard style={{ gap: 6 }}>
          <Text style={[styles.heading, { color: colors.foreground }]}>
            {isAdmin ? 'পরিচালনা ও কমিউনিটি' : 'আপনার কমিউনিটি'}
          </Text>
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>
            {isAdmin
              ? 'Management panel খুলুন বা কমিউনিটি দেখুন।'
              : 'কমিউনিটি পরিচালনা করুন, শিক্ষার্থীদের দেখুন ও যোগাযোগ রাখুন।'}
          </Text>
        </GlassCard>
        <View>
          <SectionHeader title="আপনার tools" />
          {quickGrid}
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={contentStyle}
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
    >
      {header}

      {activeExam ? (
        <GlassCard
          style={[styles.row, { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder }]}
          onPress={() =>
            router.push({
              pathname: '/exam/[id]',
              params: { id: activeExam.examId, kind: activeExam.kind ?? '' },
            })
          }
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.strong, { color: colors.gold }]}>পরীক্ষা চলছে — AI বন্ধ আছে</Text>
            <Text style={[styles.meta, { color: colors.foreground }]}>
              {activeExam.title} · ফিরে যেতে ট্যাপ করুন
            </Text>
          </View>
          <Feather name="arrow-right-circle" size={22} color={colors.gold} />
        </GlassCard>
      ) : null}

      {homeError ? (
        <GlassCard style={[styles.row, { borderColor: colors.destructiveSoft }]}>
          <Text style={[styles.meta, { color: colors.destructive, flex: 1 }]}>{homeError}</Text>
          <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setRefreshKey((key) => key + 1)}>
            <Text style={[styles.strong, { color: colors.secondary }]}>আবার চেষ্টা</Text>
          </Pressable>
        </GlassCard>
      ) : null}

      {currentUser ? (
        <GlassCard style={{ gap: 14 }}>
          <View style={styles.row}>
            {[
              ['Coin', coins.toLocaleString()],
              ['XP', xp.toLocaleString()],
              ['Streak', `${streak} দিন`],
            ].map(([label, value]) => (
              <View key={label} style={styles.stat}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.statValue, { color: colors.foreground }]}>
                  {value}
                </Text>
                <Text style={[styles.meta, { color: colors.mutedForeground }]}>{label}</Text>
              </View>
            ))}
          </View>
          <View style={{ gap: 6 }}>
            <View style={styles.between}>
              <Text style={[styles.meta, { color: colors.foreground }]}>Level {level}</Text>
              <Text style={[styles.meta, { color: colors.mutedForeground }]}>{xpInLevel} / 1000 XP</Text>
            </View>
            <View style={[styles.track, { backgroundColor: colors.muted }]}>
              <View style={[styles.fill, { backgroundColor: colors.primary, width: `${xpPercent}%` }]} />
            </View>
          </View>
        </GlassCard>
      ) : (
        <GlassCard style={{ gap: 12 }}>
          <Text style={[styles.heading, { color: colors.foreground }]}>
            পড়াশোনার সবকিছু এক অ্যাপে
          </Text>
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>
            কোর্স, Model Test, প্রতিযোগিতা, AI Tutor ও Coin ওয়ালেট।
          </Text>
          <PrimaryButton
            testID="btn-home-signin"
            title="Sign in / Account খুলুন"
            icon="log-in"
            onPress={() => router.push('/auth')}
          />
        </GlassCard>
      )}

      <View>
        <SectionHeader title="দ্রুত যান" />
        {quickGrid}
      </View>

      <View>
        <SectionHeader
          title="জনপ্রিয় কোর্স"
          actionLabel="সব দেখুন"
          onAction={() => router.push('/(tabs)/courses')}
        />
        <View style={styles.stack}>
          {featuredCourses.length > 0 ? (
            featuredCourses.map((course) => {
              const isFree = course.type === 'free' || Number(course.price || 0) <= 0;
              return (
                <ListRow
                  key={course.id}
                  icon="book-open"
                  title={course.title}
                  subtitle={course.communityName || course.instructor || 'TaskMint Academy'}
                  trailing={
                    <Text style={[styles.strong, { color: isFree ? colors.success : colors.gold }]}>
                      {isFree ? 'ফ্রি' : `৳${course.price}`}
                    </Text>
                  }
                  onPress={() => router.push({ pathname: '/course/[id]', params: { id: course.id } })}
                />
              );
            })
          ) : (
            <ListRow
              icon="book-open"
              title={currentUser ? 'কোর্স দেখুন' : 'কোর্স দেখতে sign in করুন'}
              subtitle="SSC, HSC, Programming ও Olympiad কোর্স"
              onPress={() => router.push(currentUser ? '/(tabs)/courses' : '/auth')}
            />
          )}
        </View>
      </View>

      <View>
        <SectionHeader
          title="চলমান ও আসন্ন পরীক্ষা"
          actionLabel="সব দেখুন"
          onAction={() => router.push('/(tabs)/practice')}
        />
        <View style={styles.stack}>
          {liveExams.length > 0 ? (
            liveExams.map((exam) => (
              <ListRow
                key={exam.id}
                icon="file-text"
                title={exam.title}
                subtitle={`${exam.duration || 30} মিনিট · Entry fee ৳${exam.entryFee || 0}`}
                onPress={() => router.push({ pathname: '/(tabs)/practice', params: { filter: 'premium' } })}
              />
            ))
          ) : (
            <ListRow
              icon="file-text"
              title="Model Test ও অনুশীলন"
              subtitle="সময় ধরে পরীক্ষা দিয়ে প্রস্তুতি যাচাই করুন"
              onPress={() => router.push('/(tabs)/practice')}
            />
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 18, gap: 18 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  logoMark: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontFamily: 'Inter_700Bold', fontSize: 20 },
  iconAction: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { fontFamily: 'Inter_700Bold', fontSize: 18, lineHeight: 26 },
  strong: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  meta: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19 },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: 'Inter_700Bold', fontSize: 22 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', margin: -4 },
  quickCell: { width: '25%', padding: 4 },
  quickTile: { alignItems: 'center', gap: 8, paddingHorizontal: 4, paddingVertical: 12 },
  quickIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  stack: { gap: 10 },
});
