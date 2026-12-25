import React, { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { off, onValue, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { useExamMode } from '@/context/ExamModeContext';
import { isConfiguredSuperAdmin, isMobileStudent } from '@/lib/roles';
import { GlassCard, ListGroup, ListRow, PrimaryButton, SectionHeader, triggerHaptic, type Tone } from '@/components/UI';
import { BigTile, HomeScene, LevelCard, SmallAction, StudySteps } from '@/components/Home';
import { CourseCover, NexusMark, Wordmark } from '@/components/Kantha';

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const isStudent = isMobileStudent(userProfile?.role);
  const isAdmin = isConfiguredSuperAdmin(currentUser?.uid);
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
  const { width } = useWindowDimensions();
  // Leaves room for the scene below the header, whatever the phone width.
  const sceneHeight = Math.max(240, Math.min(width, 520) - 60);

  const quickActions: {
    label: string;
    icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
    tone: Tone;
    onPress: () => void;
  }[] = [
    ...(isStudent ? [
      { label: 'কোর্স', icon: 'book-open-page-variant' as const, tone: 'marigold' as const, onPress: () => router.push('/(tabs)/courses') },
      { label: 'পরীক্ষা', icon: 'timer-outline' as const, tone: 'coral' as const, onPress: () => router.push('/(tabs)/practice') },
    ] : []),
    ...(isStudent && !activeExam
      ? [{ label: 'AI Tutor', icon: 'creation' as const, tone: 'marigold' as const, onPress: () => router.push('/(tabs)/ai') }]
      : []),
    ...(isStudent ? [
      { label: 'Ranking', icon: 'podium-gold' as const, tone: 'cream' as const, onPress: () => router.push('/leaderboard') },
    ] : []),
    { label: 'কমিউনিটি', icon: 'account-group' as const, tone: 'jade' as const, onPress: () => router.push('/community' as never) },
    ...(isStudent ? [
      { label: 'চ্যাট', icon: 'chat-processing' as const, tone: 'cream' as const, onPress: () => router.push('/chat' as never) },
      { label: 'প্রতিযোগিতা', icon: 'trophy-variant' as const, tone: 'coral' as const, onPress: () => router.push('/competitions' as never) },
    ] : []),
    ...(isAdmin ? [
      { label: 'Admin', icon: 'shield-crown' as const, tone: 'marigold' as const, onPress: () => router.push('/admin' as never) },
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
      style={[styles.iconAction, { backgroundColor: colors.card }]}
    >
      <Feather name={icon} size={18} color={colors.foreground} />
    </Pressable>
  );

  const header = (
    <View style={styles.headerRow}>
      <NexusMark size={44} />
      <View style={{ flex: 1 }}>
        <Wordmark size={21} />
      </View>
      {iconButton('btn-home-notifications', 'নোটিফিকেশন', 'bell', () =>
        router.push(currentUser ? '/notifications' as never : '/auth'),
      )}
      {isStudent
        ? iconButton('btn-home-leaderboard', 'Ranking', 'bar-chart-2', () => router.push('/leaderboard'))
        : null}
    </View>
  );

  const greeting = (
    <View style={styles.greeting}>
      <Text style={[styles.lead, { color: colors.mutedForeground }]}>স্বাগতম,</Text>
      <Text numberOfLines={3} style={[styles.name, { color: colors.foreground }]}>
        {userProfile?.name || 'বন্ধু'}
      </Text>
    </View>
  );

  const contentStyle = [styles.content, { paddingTop: topInset + 12, paddingBottom: 116 }];

  if (currentUser && !isStudent) {
    return (
      <ScrollView style={[styles.root, { backgroundColor: colors.background }]} contentContainerStyle={contentStyle}>
        <HomeScene top={topInset + 46} compact />
        {header}
        {greeting}
        <View>
          <Text style={[styles.heading, { color: colors.foreground }]}>
            {isAdmin ? 'পরিচালনা ও কমিউনিটি' : 'আপনার কমিউনিটি'}
          </Text>
          <Text style={[styles.body, { color: colors.mutedForeground }]}>
            {isAdmin
              ? 'Management panel খুলুন বা কমিউনিটি দেখুন।'
              : 'কমিউনিটি পরিচালনা করুন, শিক্ষার্থীদের দেখুন ও যোগাযোগ রাখুন।'}
          </Text>
        </View>
        <View>
          <SectionHeader title="আপনার tools" />
          {quickActions.length > 1 ? (
            <View style={styles.tiles}>
              {quickActions.map((item, index) => (
                <BigTile
                  key={item.label}
                  label={item.label}
                  icon={item.icon}
                  tone={index % 2 ? 'coral' : 'marigold'}
                  onPress={item.onPress}
                />
              ))}
            </View>
          ) : (
            quickActions.map((item) => (
              <ListRow key={item.label} icon="users" tone={item.tone} title={item.label} onPress={item.onPress} />
            ))
          )}
        </View>
      </ScrollView>
    );
  }

  const examNotice = activeExam ? (
    <GlassCard
      style={[styles.row, { backgroundColor: colors.paper, borderColor: colors.paper }]}
      onPress={() =>
        router.push({
          pathname: '/exam/[id]',
          params: { id: activeExam.examId, kind: activeExam.kind ?? '' },
        })
      }
    >
      <MaterialCommunityIcons name="timer-sand" size={28} color={colors.paperForeground} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.strong, { color: colors.paperForeground }]}>পরীক্ষা চলছে, AI বন্ধ আছে</Text>
        <Text style={[styles.meta, { color: colors.paperForeground }]}>
          {activeExam.title} · ফিরে যেতে ট্যাপ করুন
        </Text>
      </View>
      <Feather name="arrow-right" size={22} color={colors.paperForeground} />
    </GlassCard>
  ) : null;

  if (!currentUser) {
    return (
      <ScrollView
        style={[styles.root, { backgroundColor: colors.background }]}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={contentStyle}
      >
        <HomeScene top={topInset + 44} />
        {header}
        {examNotice}
        <View style={{ height: sceneHeight }}>
          <Text accessibilityRole="header" style={[styles.headline, { color: colors.foreground }]}>
            পড়াশোনা, অনুশীলন, <Text style={{ color: colors.primary }}>পরীক্ষার প্রস্তুতি</Text>
          </Text>
        </View>
        <View style={{ gap: 16 }}>
          <Text style={[styles.body, { color: colors.foreground }]}>
            কোর্স, Model Test, প্রতিযোগিতা, AI Tutor ও Coin ওয়ালেট। পড়াশোনার সবকিছু এক অ্যাপে।
          </Text>
          <PrimaryButton
            testID="btn-home-signin"
            title="Sign in / Account খুলুন"
            icon="log-in"
            onPress={() => router.push('/auth')}
          />
        </View>

        <View style={{ marginTop: 14 }}>
          <SectionHeader title="শিখুন, অনুশীলন করুন, এগিয়ে যান" />
          <StudySteps
            stops={[
              { title: 'কোর্স', detail: 'SSC, HSC, Programming ও Olympiad কোর্স', icon: 'book-open-page-variant', tone: 'marigold', onPress: () => router.push('/(tabs)/courses') },
              { title: 'Model Test ও অনুশীলন', detail: 'সময় ধরে পরীক্ষা দিয়ে প্রস্তুতি যাচাই করুন', icon: 'timer-outline', tone: 'coral', onPress: () => router.push('/(tabs)/practice') },
              { title: 'AI Tutor', detail: 'যেকোনো বিষয়ের প্রশ্ন ও ধাপে ধাপে সমাধান', icon: 'creation', tone: 'jade', onPress: () => router.push('/(tabs)/ai') },
              { title: 'প্রতিযোগিতা', detail: 'চলমান ও আসন্ন আয়োজনে যোগ দিন', icon: 'trophy-variant', tone: 'cream', onPress: () => router.push('/competitions' as never) },
              { title: 'কমিউনিটি', detail: 'একসাথে পড়ুন, একসাথে এগিয়ে যান', icon: 'account-group', tone: 'coral', onPress: () => router.push('/community' as never) },
              { title: 'Coin ওয়ালেট', detail: 'আপনার coin, প্রোফাইল ও withdrawal এক জায়গায়', icon: 'wallet', tone: 'marigold', onPress: () => router.push('/account' as never) },
            ]}
          />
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
      <HomeScene top={topInset + 46} compact />
      {header}
      {greeting}
      {examNotice}

      {homeError ? (
        <GlassCard style={[styles.row, { borderColor: colors.destructive }]}>
          <Text style={[styles.meta, { color: colors.destructive, flex: 1 }]}>{homeError}</Text>
          <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setRefreshKey((key) => key + 1)}>
            <Text style={[styles.strong, { color: colors.primary }]}>আবার চেষ্টা</Text>
          </Pressable>
        </GlassCard>
      ) : null}

      <LevelCard
        level={level}
        xpInLevel={xpInLevel}
        percent={xpPercent}
        stats={[
          { label: 'Coin', value: coins.toLocaleString(), icon: 'hand-coin', tone: 'marigold' },
          { label: 'XP', value: xp.toLocaleString(), icon: 'star-four-points', tone: 'cream' },
          { label: 'Streak', value: `${streak} দিন`, icon: 'fire', tone: 'coral' },
        ]}
      />

      <View style={{ gap: 18 }}>
        <View style={styles.tiles}>
          {quickActions.slice(0, 2).map((item, index) => (
            <BigTile
              key={item.label}
              label={item.label}
              icon={item.icon}
              tone={index ? 'coral' : 'marigold'}
              onPress={item.onPress}
            />
          ))}
        </View>
        <View style={styles.smallRow}>
          {quickActions.slice(2).map((item) => (
            <SmallAction key={item.label} label={item.label} icon={item.icon} tone={item.tone} onPress={item.onPress} />
          ))}
        </View>
      </View>

      <View>
        <SectionHeader
          title="জনপ্রিয় কোর্স"
          actionLabel="সব দেখুন"
          onAction={() => router.push('/(tabs)/courses')}
        />
        {featuredCourses.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.shelf}
            contentContainerStyle={styles.shelfContent}
          >
            {featuredCourses.map((course) => {
              const isFree = course.type === 'free' || Number(course.price || 0) <= 0;
              return (
                <Pressable
                  key={course.id}
                  accessibilityRole="button"
                  onPress={() => {
                    triggerHaptic();
                    router.push({ pathname: '/course/[id]', params: { id: course.id } });
                  }}
                  style={({ pressed }) => [styles.book, { opacity: pressed ? 0.8 : 1 }]}
                >
                  <CourseCover id={course.id} title={course.title} thumbnail={course.thumbnail} style={styles.bookCover} />
                  <Text numberOfLines={2} style={[styles.strong, { color: colors.foreground }]}>{course.title}</Text>
                  <Text numberOfLines={1} style={[styles.meta, { color: colors.mutedForeground }]}>
                    {course.communityName || course.instructor || 'PROCLASS NEXUS'}
                  </Text>
                  <Text style={[styles.strong, { color: isFree ? colors.success : colors.gold }]}>
                    {isFree ? 'ফ্রি' : `৳${course.price}`}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : (
          <ListRow
            icon="book-open"
            title="কোর্স দেখুন"
            subtitle="SSC, HSC, Programming ও Olympiad কোর্স"
            onPress={() => router.push('/(tabs)/courses')}
          />
        )}
      </View>

      <View>
        <SectionHeader
          title="চলমান ও আসন্ন পরীক্ষা"
          actionLabel="সব দেখুন"
          onAction={() => router.push('/(tabs)/practice')}
        />
        <ListGroup>
          {liveExams.length > 0 ? (
            liveExams.map((exam) => (
              <ListRow
                key={exam.id}
                icon="clock"
                tone="coral"
                title={exam.title}
                subtitle={`${exam.duration || 30} মিনিট · Entry fee ৳${exam.entryFee || 0}`}
                onPress={() => router.push({ pathname: '/(tabs)/practice', params: { filter: 'premium' } })}
              />
            ))
          ) : (
            <ListRow
              icon="clock"
              tone="coral"
              title="Model Test ও অনুশীলন"
              subtitle="সময় ধরে পরীক্ষা দিয়ে প্রস্তুতি যাচাই করুন"
              onPress={() => router.push('/(tabs)/practice')}
            />
          )}
        </ListGroup>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 18, gap: 24 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconAction: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  headline: { width: '58%', fontFamily: 'AnekBangla_800ExtraBold', fontSize: 36, lineHeight: 50 },
  greeting: { width: '56%', minHeight: 168, justifyContent: 'center' },
  lead: { fontFamily: 'HindSiliguri_400Regular', fontSize: 17, lineHeight: 26 },
  name: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 30, lineHeight: 43 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heading: { fontFamily: 'AnekBangla_700Bold', fontSize: 24, lineHeight: 35 },
  strong: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 15, lineHeight: 23 },
  body: { fontFamily: 'HindSiliguri_400Regular', fontSize: 17, lineHeight: 27 },
  meta: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21 },
  tiles: { flexDirection: 'row', gap: 12 },
  smallRow: { flexDirection: 'row', gap: 6 },
  shelf: { marginHorizontal: -18 },
  shelfContent: { paddingHorizontal: 18, gap: 14 },
  book: { width: 148 },
  bookCover: { width: 148, height: 176, marginBottom: 9 },
});
