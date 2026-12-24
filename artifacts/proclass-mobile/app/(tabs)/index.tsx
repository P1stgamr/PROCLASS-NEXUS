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
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { off, onValue, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { useExamMode } from '@/context/ExamModeContext';
import { isMobileAdmin, isMobileStudent } from '@/lib/roles';
import { GlassCard, PrimaryButton, SectionHeader, triggerHaptic } from '@/components/UI';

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
        setHomeError(error.message || 'Home recommendations could not load.');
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
        setHomeError(error.message || 'Upcoming exams could not load.');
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

  const quickActions = [
    ...(isStudent ? [
      {
        label: 'Courses',
        icon: 'book-open' as const,
        color: colors.secondary,
        bg: colors.secondarySoft,
        onPress: () => router.push('/(tabs)/courses'),
      },
      {
        label: 'Exams',
        icon: 'award' as const,
        color: colors.gold,
        bg: colors.goldSoft,
        onPress: () => router.push('/(tabs)/practice'),
      },
    ] : []),
    ...(isStudent && !activeExam
      ? [
          {
            label: 'AI Tutor',
            icon: 'cpu' as const,
            color: colors.primary,
            bg: colors.primarySoft,
            onPress: () => router.push('/(tabs)/ai'),
          },
        ]
      : []),
    ...(isStudent ? [{
      label: 'Ranks',
      icon: 'bar-chart-2' as const,
      color: colors.success,
      bg: colors.successSoft,
      onPress: () => router.push('/leaderboard'),
    }] : []),
    {
      label: 'Community',
      icon: 'users' as const,
      color: colors.secondary,
      bg: colors.secondarySoft,
      onPress: () => router.push('/community' as never),
    },
    ...(isStudent ? [{
      label: 'Chat',
      icon: 'message-circle' as const,
      color: colors.success,
      bg: colors.successSoft,
      onPress: () => router.push('/chat' as never),
    }, {
      label: 'Competitions',
      icon: 'award' as const,
      color: colors.gold,
      bg: colors.goldSoft,
      onPress: () => router.push('/competitions' as never),
    }] : []),
    ...(isAdmin ? [{
      label: 'Admin',
      icon: 'shield' as const,
      color: colors.destructive,
      bg: colors.destructiveSoft,
      onPress: () => router.push('/admin' as never),
    }] : []),
  ];

  if (currentUser && !isStudent) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: topInset + 14, paddingBottom: 112 }]}>
          <View style={styles.headerRow}>
            <View style={styles.brandRow}>
              <LinearGradient colors={[colors.primary, colors.secondary]} style={styles.logoMark}>
                <Ionicons name="flash" size={18} color={colors.primaryForeground} />
              </LinearGradient>
              <View>
                <Text style={[styles.brandName, { color: colors.foreground }]}>TaskMint Pro</Text>
                <Text style={[styles.brandSub, { color: colors.mutedForeground }]}>Welcome, {userProfile?.name || 'Member'}</Text>
              </View>
            </View>
            <Pressable
              testID="btn-home-notifications"
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              onPress={() => router.push('/notifications' as never)}
              style={[styles.iconAction, { backgroundColor: colors.card, borderColor: colors.borderSubtle }]}
            >
              <Feather name="bell" size={18} color={colors.primary} />
            </Pressable>
          </View>
          <LinearGradient
            colors={['rgba(124,58,237,0.30)', 'rgba(59,130,246,0.16)', colors.card]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.heroCard, { borderColor: colors.primaryBorder }]}
          >
            <Text style={[styles.guestTitle, { color: colors.foreground }]}>
              {isAdmin ? 'Administration and community tools' : 'Your community workspace'}
            </Text>
            <Text style={[styles.guestSub, { color: colors.mutedForeground }]}>
              {isAdmin
                ? 'Open the management panel or review your community workspace.'
                : 'Manage your community, review students, and connect with learners.'}
            </Text>
          </LinearGradient>
          <SectionHeader title="Your workspace" />
          <View style={styles.quickGrid}>
            {quickActions.map((item) => (
              <Pressable
                key={item.label}
                onPress={() => {
                  triggerHaptic();
                  item.onPress();
                }}
                style={({ pressed }) => [
                  styles.quickTile,
                  { backgroundColor: colors.card, borderColor: colors.borderSubtle, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <View style={[styles.quickIcon, { backgroundColor: item.bg }]}>
                  <Feather name={item.icon} size={20} color={item.color} />
                </View>
                <Text style={[styles.quickLabel, { color: colors.foreground }]}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topInset + 14, paddingBottom: 112 },
        ]}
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
        {/* Top Brand Bar */}
        <View style={styles.headerRow}>
          <View style={styles.brandRow}>
            <LinearGradient
              colors={[colors.primary, colors.secondary]}
              style={styles.logoMark}
            >
              <Ionicons name="flash" size={18} color={colors.primaryForeground} />
            </LinearGradient>
            <View>
              <Text style={[styles.brandName, { color: colors.foreground }]}>
                TaskMint Pro
              </Text>
              <Text style={[styles.brandSub, { color: colors.mutedForeground }]}>
                {currentUser
                  ? `স্বাগতম, ${userProfile?.name || 'Student'}`
                  : 'Learn. Code. Compete.'}
              </Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              testID="btn-home-notifications"
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              onPress={() => router.push(currentUser ? '/notifications' as never : '/auth')}
              style={[styles.iconAction, { backgroundColor: colors.card, borderColor: colors.borderSubtle }]}
            >
              <Feather name="bell" size={18} color={colors.primary} />
            </Pressable>
            {isStudent ? <Pressable
              testID="btn-home-leaderboard"
              accessibilityRole="button"
              accessibilityLabel="Leaderboard"
              onPress={() => {
                triggerHaptic();
                router.push('/leaderboard');
              }}
              style={[styles.iconAction, { backgroundColor: colors.card, borderColor: colors.borderSubtle }]}
            >
              <Feather name="award" size={18} color={colors.gold} />
            </Pressable> : null}
          </View>
        </View>

        {/* Active Exam Banner */}
        {activeExam ? (
          <GlassCard
            style={[
              styles.examBanner,
              { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder },
            ]}
            onPress={() =>
              router.push({
                pathname: '/exam/[id]',
                params: { id: activeExam.examId, kind: activeExam.kind ?? '' },
              })
            }
          >
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.bannerTitle, { color: colors.gold }]}>
                  পরীক্ষা চলছে — AI লক করা আছে
                </Text>
                <Text style={[styles.bannerSub, { color: colors.foreground }]}>
                  {activeExam.title} · ফিরে যেতে ট্যাপ করুন
                </Text>
              </View>
              <Feather name="arrow-right-circle" size={22} color={colors.gold} />
            </View>
          </GlassCard>
        ) : null}

        {homeError ? (
          <GlassCard style={{ borderColor: colors.destructiveSoft }}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardSub, { color: colors.destructive, flex: 1 }]}>{homeError}</Text>
              <Pressable accessibilityRole="button" onPress={() => setRefreshKey((key) => key + 1)}>
                <Text style={[styles.cardSub, { color: colors.secondary, marginLeft: 10 }]}>Retry</Text>
              </Pressable>
            </View>
          </GlassCard>
        ) : null}

        {/* Hero Status Card */}
        <LinearGradient
          colors={['rgba(124,58,237,0.30)', 'rgba(59,130,246,0.16)', '#111116']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.heroCard, { borderColor: colors.primaryBorder }]}
        >
          {currentUser ? (
            <>
              <View style={styles.rowBetween}>
                <View style={[styles.badgePill, { backgroundColor: colors.primarySoft }]}>
                  <Feather name="zap" size={12} color={colors.primary} />
                  <Text style={[styles.badgeText, { color: colors.foreground }]}>
                    Level {level}
                  </Text>
                </View>
                <View style={[styles.badgePill, { backgroundColor: colors.streakSoft }]}>
                  <Ionicons name="flame" size={13} color={colors.streak} />
                  <Text style={[styles.badgeText, { color: colors.streak }]}>
                    {streak}d Streak
                  </Text>
                </View>
              </View>

              <View style={styles.heroStatsRow}>
                <View>
                  <Text style={[styles.heroLabel, { color: colors.mutedForeground }]}>
                    Coin Balance
                  </Text>
                  <Text style={[styles.heroValue, { color: colors.foreground }]}>
                    {coins.toLocaleString()}
                  </Text>
                </View>
                <View style={styles.heroDivider} />
                <View>
                  <Text style={[styles.heroLabel, { color: colors.mutedForeground }]}>
                    Total XP
                  </Text>
                  <Text style={[styles.heroValue, { color: colors.foreground }]}>
                    {xp.toLocaleString()}
                  </Text>
                </View>
              </View>

              <View style={styles.progressWrap}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.progressText, { color: colors.mutedForeground }]}>
                    Next Level Progress
                  </Text>
                  <Text style={[styles.progressText, { color: colors.foreground }]}>
                    {xpInLevel} / 1000 XP
                  </Text>
                </View>
                <View style={[styles.progressTrack, { backgroundColor: colors.muted }]}>
                  <LinearGradient
                    colors={[colors.primary, colors.secondary]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.progressFill, { width: `${xpPercent}%` }]}
                  />
                </View>
              </View>
            </>
          ) : (
            <View style={{ gap: 12 }}>
              <Text style={[styles.guestTitle, { color: colors.foreground }]}>
                বাংলাদেশের স্মার্ট স্টুডেন্ট ইকোসিস্টেম
              </Text>
              <Text style={[styles.guestSub, { color: colors.mutedForeground }]}>
                কোর্স, মডেল টেস্ট, লাইভ কম্পিটিশন, AI টিউটর ও কয়েন ওয়ালেট — সব এক অ্যাপে।
              </Text>
              <PrimaryButton
                testID="btn-home-signin"
                title="Sign In / Create Account"
                icon="log-in"
                onPress={() => router.push('/auth')}
              />
            </View>
          )}
        </LinearGradient>

        {/* Quick Actions */}
        <SectionHeader title="Quick Access" />
        <View style={styles.quickGrid}>
          {quickActions.map((item) => (
            <Pressable
              key={item.label}
              onPress={() => {
                triggerHaptic();
                item.onPress();
              }}
              style={({ pressed }) => [
                styles.quickTile,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.borderSubtle,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <View style={[styles.quickIcon, { backgroundColor: item.bg }]}>
                <Feather name={item.icon} size={20} color={item.color} />
              </View>
              <Text style={[styles.quickLabel, { color: colors.foreground }]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Featured Courses */}
        <SectionHeader
          title="Popular Courses"
          actionLabel="See all"
          onAction={() => router.push('/(tabs)/courses')}
        />
        {featuredCourses.length > 0 ? (
          <View style={styles.stack}>
            {featuredCourses.map((course) => {
              const isFree = course.type === 'free' || Number(course.price || 0) <= 0;
              return (
                <GlassCard
                  key={course.id}
                  onPress={() =>
                    router.push({
                      pathname: '/course/[id]',
                      params: { id: course.id },
                    })
                  }
                >
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1, marginRight: 10 }}>
                      <Text
                        numberOfLines={1}
                        style={[styles.cardTitle, { color: colors.foreground }]}
                      >
                        {course.title}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[styles.cardSub, { color: colors.mutedForeground }]}
                      >
                        {course.communityName || course.instructor || 'TaskMint Academy'}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.priceBadge,
                        {
                          backgroundColor: isFree
                            ? colors.successSoft
                            : colors.goldSoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.priceText,
                          { color: isFree ? colors.success : colors.gold },
                        ]}
                      >
                        {isFree ? 'Free' : `৳${course.price}`}
                      </Text>
                    </View>
                  </View>
                </GlassCard>
              );
            })}
          </View>
        ) : (
          <GlassCard onPress={() => router.push(currentUser ? '/(tabs)/courses' : '/auth')}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                  {currentUser ? 'Explore Courses' : 'Sign in to view live courses'}
                </Text>
                <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                  SSC, HSC, Programming ও Olympiad কোর্সসমূহ
                </Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
            </View>
          </GlassCard>
        )}

        {/* Live Exams */}
        <View style={{ marginTop: 22 }}>
          <SectionHeader
            title="Live & Upcoming Exams"
            actionLabel="Practice"
            onAction={() => router.push('/(tabs)/practice')}
          />
          {liveExams.length > 0 ? (
            <View style={styles.stack}>
              {liveExams.map((exam) => (
                <GlassCard
                  key={exam.id}
                  onPress={() =>
                    router.push({
                      pathname: '/(tabs)/practice',
                      params: { filter: 'premium' },
                    })
                  }
                >
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                        {exam.title}
                      </Text>
                      <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                        {exam.duration || 30} min · Entry ৳{exam.entryFee || 0}
                      </Text>
                    </View>
                    <Feather name="play-circle" size={22} color={colors.primary} />
                  </View>
                </GlassCard>
              ))}
            </View>
          ) : (
            <GlassCard onPress={() => router.push('/(tabs)/practice')}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                    Timed Model Tests & Quizzes
                  </Text>
                  <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                    নিজের প্রস্তুতি যাচাই করুন টাইমড কুইজের মাধ্যমে
                  </Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
              </View>
            </GlassCard>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingHorizontal: 18 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logoMark: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontFamily: 'Inter_700Bold', fontSize: 16, letterSpacing: 0.4 },
  brandSub: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 1 },
  iconAction: {
    width: 40,
    height: 40,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  examBanner: { marginBottom: 14, padding: 14 },
  bannerTitle: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  bannerSub: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 2 },
  heroCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    marginBottom: 22,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  heroStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    marginTop: 18,
    marginBottom: 16,
  },
  heroLabel: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  heroValue: { fontFamily: 'Inter_700Bold', fontSize: 30, marginTop: 2 },
  heroDivider: {
    width: 1,
    height: 36,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  progressWrap: { gap: 6 },
  progressText: { fontFamily: 'Inter_500Medium', fontSize: 11 },
  progressTrack: { height: 7, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  guestTitle: { fontFamily: 'Inter_700Bold', fontSize: 20, lineHeight: 26 },
  guestSub: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19 },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 22,
  },
  quickTile: {
    flex: 1,
    minWidth: '22%',
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 8,
  },
  quickIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  stack: { gap: 10 },
  cardTitle: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  cardSub: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 3 },
  priceBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  priceText: { fontFamily: 'Inter_700Bold', fontSize: 12 },
});
