import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { off, onValue, ref, set } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { isMobileStudent } from '@/lib/roles';
import { EmptyState, GlassCard } from '@/components/UI';
import { AdGate } from '@/components/Ads';

type Contest = { id: string; title?: string; description?: string; status?: string; startTime?: number; endTime?: number; prize?: number; participants?: Record<string, boolean> };
type Scope = 'active' | 'upcoming' | 'past';

function CompetitionsScreenContent() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentUser, userProfile } = useAuth();
  const [contests, setContests] = useState<Contest[]>([]);
  const [scope, setScope] = useState<Scope>('active');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [joining, setJoining] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const isStudent = isMobileStudent(userProfile?.role);

  useEffect(() => {
    if (!currentUser || !isStudent) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    const contestsRef = ref(db, 'contests');
    const unsubscribe = onValue(
      contestsRef,
      (snapshot) => {
        const values = snapshot.val() || {};
        setContests(Object.entries(values).map(([id, value]) => ({ id, ...(value as Omit<Contest, 'id'>) })));
        setLoading(false);
      },
      (error) => {
        setLoadError(error.message || 'Competitions could not load.');
        setLoading(false);
      },
    );
    return () => {
      off(contestsRef);
      unsubscribe();
    };
  }, [currentUser, isStudent, refreshKey]);

  const now = Date.now();
  const grouped = useMemo(() => ({
    active: contests.filter((item) => item.status === 'active' || (Number(item.startTime || 0) <= now && Number(item.endTime || 0) >= now)),
    upcoming: contests.filter((item) => item.status === 'upcoming' || Number(item.startTime || 0) > now),
    past: contests.filter((item) => item.status === 'past' || (Number(item.endTime || 0) > 0 && Number(item.endTime) < now)),
  }), [contests, now]);
  const shown = grouped[scope];

  const join = async (contest: Contest) => {
    if (!currentUser || !isStudent || joining) return;
    setJoining(contest.id);
    setFeedback(null);
    try {
      await set(ref(db, `contests/${contest.id}/participants/${currentUser.uid}`), true);
      setFeedback(`You joined ${contest.title || 'the competition'}.`);
    } catch (error: any) {
      setFeedback(error?.message || 'Could not join this competition. Try again.');
    } finally {
      setJoining(null);
    }
  };

  if (!currentUser) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon="lock" title="Sign in to view competitions" actionLabel="Sign in" onAction={() => router.push('/auth')} /></View>;
  if (!isStudent) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon="shield" title="Students only" subtitle="Competitions are available to student accounts." actionLabel="Back to community" onAction={() => router.push('/community' as never)} /></View>;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.borderSubtle, paddingTop: (Platform.OS === 'web' ? 67 : insets.top) + 8 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.back}><Feather name="arrow-left" size={20} color={colors.foreground} /></Pressable>
        <View>
          <Text style={[styles.title, { color: colors.foreground }]}>Competitions</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>Compete and climb the leaderboard.</Text>
        </View>
      </View>
      <View style={styles.tabs}>
        {(['active', 'upcoming', 'past'] as Scope[]).map((value) => (
          <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: scope === value }} onPress={() => setScope(value)} style={[styles.tab, { backgroundColor: scope === value ? colors.primarySoft : colors.card, borderColor: scope === value ? colors.primaryBorder : colors.borderSubtle }]}>
            <Text style={[styles.tabText, { color: scope === value ? colors.primary : colors.mutedForeground }]}>{value[0].toUpperCase() + value.slice(1)}</Text>
          </Pressable>
        ))}
      </View>
      {feedback ? <Text style={[styles.feedback, { color: colors.secondary }]}>{feedback}</Text> : null}
      {loading ? <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View> : loadError ? (
        <EmptyState icon="alert-circle" title="Competitions could not load" subtitle={loadError} actionLabel="Try again" onAction={() => setRefreshKey((key) => key + 1)} />
      ) : shown.length === 0 ? (
        <EmptyState icon="award" title={`No ${scope} competitions`} subtitle="New competitions will appear here when they are published." />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {shown.map((contest) => {
            const joined = contest.participants?.[currentUser.uid] === true;
            return (
              <GlassCard key={contest.id} style={styles.card}>
                <View style={styles.row}>
                  <View style={[styles.icon, { backgroundColor: colors.goldSoft }]}><Feather name="award" size={19} color={colors.gold} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.foreground }]}>{contest.title || 'Competition'}</Text>
                    <Text style={[styles.detail, { color: colors.mutedForeground }]}>{Object.keys(contest.participants || {}).length} participants · {Number(contest.prize || 0).toLocaleString()} coins</Text>
                  </View>
                </View>
                {contest.description ? <Text style={[styles.description, { color: colors.mutedForeground }]}>{contest.description}</Text> : null}
                {contest.endTime ? <Text style={[styles.detail, { color: colors.mutedForeground }]}>Ends {new Date(contest.endTime).toLocaleString()}</Text> : null}
                {scope !== 'past' ? (
                  <Pressable
                    testID={`btn-contest-join-${contest.id}`}
                    accessibilityRole="button"
                    disabled={joined || joining === contest.id}
                    onPress={() => join(contest)}
                    style={[styles.joinButton, { backgroundColor: joined ? colors.successSoft : colors.primary, opacity: joining === contest.id ? 0.55 : 1 }]}
                  >
                    {joining === contest.id ? <ActivityIndicator size="small" color={colors.primaryForeground} /> : <Text style={[styles.joinText, { color: joined ? colors.success : colors.primaryForeground }]}>{joined ? 'Joined' : 'Join competition'}</Text>}
                  </Pressable>
                ) : null}
              </GlassCard>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { minHeight: 82, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Inter_700Bold', fontSize: 19 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 3 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 14 },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1 },
  tabText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  feedback: { paddingHorizontal: 18, paddingTop: 12, fontFamily: 'Inter_500Medium', fontSize: 12 },
  list: { padding: 16, gap: 12, paddingBottom: 44 },
  card: { gap: 13, borderRadius: 19 },
  row: { flexDirection: 'row', gap: 11, alignItems: 'center' },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 15 },
  cardTitle: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  detail: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 3 },
  description: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  joinButton: { minHeight: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  joinText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
});

export default function CompetitionsScreen() {
  return (
    <AdGate section="competitions">
      <CompetitionsScreenContent />
    </AdGate>
  );
}
