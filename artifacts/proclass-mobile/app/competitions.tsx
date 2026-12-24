import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { off, onValue, ref, set } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { isMobileStudent } from '@/lib/roles';
import { EmptyState, GlassCard, Segments, SkeletonList, StackHeader } from '@/components/UI';
import { art } from '@/constants/art';
import { AdGate } from '@/components/Ads';

type Contest = { id: string; title?: string; description?: string; status?: string; startTime?: number; endTime?: number; prize?: number; participants?: Record<string, boolean> };
type Scope = 'active' | 'upcoming' | 'past';

function CompetitionsScreenContent() {
  const colors = useColors();
  const router = useRouter();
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

  if (!currentUser) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon="lock" image={art.trophy} title="Sign in to view competitions" actionLabel="Sign in" onAction={() => router.push('/auth')} /></View>;
  if (!isStudent) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon="shield" title="Students only" subtitle="Competitions are available to student accounts." actionLabel="Back to community" onAction={() => router.push('/community' as never)} /></View>;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StackHeader title="Competitions" subtitle="Compete and climb the leaderboard." onBack={() => router.back()} />
      <Segments
        options={(['active', 'upcoming', 'past'] as Scope[]).map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }))}
        value={scope}
        onChange={setScope}
        style={styles.tabs}
      />
      {feedback ? <Text style={[styles.feedback, { color: colors.secondary }]}>{feedback}</Text> : null}
      {loading ? <View style={styles.list}><SkeletonList rows={3} height={150} /></View> : loadError ? (
        <EmptyState icon="alert-circle" title="Competitions could not load" subtitle={loadError} actionLabel="Try again" onAction={() => setRefreshKey((key) => key + 1)} />
      ) : shown.length === 0 ? (
        <EmptyState icon="award" image={art.trophy} title={`No ${scope} competitions`} subtitle="New competitions will appear here when they are published." />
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
                    <Text style={[styles.detail, { color: colors.mutedForeground }]}>{Object.keys(contest.participants || {}).length} participants</Text>
                  </View>
                  <View style={styles.prize}>
                    <Text style={[styles.prizeValue, { color: colors.primary }]}>{Number(contest.prize || 0).toLocaleString()}</Text>
                    <Text style={[styles.detail, { color: colors.mutedForeground }]}>coins</Text>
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
  tabs: { marginHorizontal: 18, marginTop: 4 },
  prize: { alignItems: 'flex-end' },
  prizeValue: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 24, lineHeight: 34 },
  feedback: { paddingHorizontal: 18, paddingTop: 12, fontFamily: 'HindSiliguri_500Medium', fontSize: 15, lineHeight: 23 },
  list: { padding: 16, gap: 12, paddingBottom: 44 },
  card: { gap: 13, borderRadius: 19 },
  row: { flexDirection: 'row', gap: 11, alignItems: 'center' },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 15 },
  cardTitle: { fontFamily: 'AnekBangla_700Bold', fontSize: 16, lineHeight: 24 },
  detail: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21 },
  description: { fontFamily: 'HindSiliguri_400Regular', fontSize: 15, lineHeight: 23 },
  joinButton: { minHeight: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  joinText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 16, lineHeight: 25 },
});

export default function CompetitionsScreen() {
  return (
    <AdGate section="competitions">
      <CompetitionsScreenContent />
    </AdGate>
  );
}
