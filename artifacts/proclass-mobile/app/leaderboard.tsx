import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { equalTo, off, onValue, orderByChild, query, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { isMobileStudent } from '@/lib/roles';
import { EmptyState, GlassCard } from '@/components/UI';
import { AdGate } from '@/components/Ads';

function LeaderboardScreenContent() {
  const colors = useColors();
  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const isStudent = isMobileStudent(userProfile?.role);
  const [students, setStudents] = useState<any[]>([]);
  const [communities, setCommunities] = useState<any[]>([]);
  const [communityStats, setCommunityStats] = useState<Record<string, any>>({});
  const [scope, setScope] = useState<'students' | 'communities'>('students');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!currentUser || !isStudent) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const q = query(ref(db, 'publicProfiles'), orderByChild('role'), equalTo('student'));
    const communityRef = ref(db, 'communities');
    const statsRef = ref(db, 'communityStats');
    const unsub = onValue(
      q,
      (snap) => {
        const val = snap.val() || {};
        const arr = Object.entries(val)
          .map(([uid, item]: [string, any]) => ({ uid, ...item }))
          .sort((a, b) => Number(b.xp || 0) - Number(a.xp || 0))
          .slice(0, 25);
        setStudents(arr);
        setLoading(false);
      },
      (reason) => {
        setError(reason.message || 'Student rankings could not load.');
        setLoading(false);
      },
    );
    const unsubCommunities = onValue(
      communityRef,
      (snap) => {
        setCommunities(Object.entries(snap.val() || {}).map(([id, item]: [string, any]) => ({ id, ...item })).filter((item) => item.status === 'active'));
      },
      () => setError('Community rankings could not load.'),
    );
    const unsubStats = onValue(
      statsRef,
      (snap) => setCommunityStats(snap.val() || {}),
      () => setError('Community rankings could not load.'),
    );
    return () => {
      off(q);
      off(communityRef);
      off(statsRef);
      unsub();
      unsubCommunities();
      unsubStats();
    };
  }, [currentUser, isStudent, refreshKey]);

  const rankedCommunities = useMemo(() => communities.map((community) => ({
    ...community,
    ...(communityStats[community.id] || {}),
  })).sort((a, b) => Number(b.totalXp || 0) - Number(a.totalXp || 0)), [communities, communityStats]);

  if (!currentUser || !isStudent) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}>
        <EmptyState
          icon={!currentUser ? 'lock' : 'shield'}
          title={!currentUser ? 'Sign in to view rankings' : 'Student accounts only'}
          actionLabel={!currentUser ? 'Sign in' : undefined}
          onAction={!currentUser ? () => router.push('/auth') : undefined}
        />
      </View>
    );
  }
  if (loading) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const rows = scope === 'students' ? students : rankedCommunities;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {error ? (
        <View style={[styles.errorBox, { backgroundColor: colors.destructiveSoft }]}>
          <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
          <Pressable onPress={() => setRefreshKey((key) => key + 1)}><Text style={[styles.retry, { color: colors.primary }]}>Retry</Text></Pressable>
        </View>
      ) : null}
      <FlatList
        data={rows}
        keyExtractor={(item) => scope === 'students' ? item.uid : item.id}
        scrollEnabled={rows.length > 0}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.tabs}>
            {(['students', 'communities'] as const).map((value) => (
              <Pressable key={value} onPress={() => setScope(value)} style={[styles.tab, { backgroundColor: scope === value ? colors.primarySoft : colors.card, borderColor: scope === value ? colors.primaryBorder : colors.borderSubtle }]}>
                <Text style={[styles.tabText, { color: scope === value ? colors.primary : colors.mutedForeground }]}>{value === 'students' ? 'Students' : 'Communities'}</Text>
              </Pressable>
            ))}
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon={scope === 'students' ? 'bar-chart-2' : 'users'}
            title={scope === 'students' ? 'No leaderboard entries yet' : 'No community rankings yet'}
          />
        }
        renderItem={({ item, index }) => (
          <GlassCard
            style={styles.rowCard}
            onPress={scope === 'students' ? () => router.push({ pathname: '/profile/[uid]', params: { uid: item.uid } } as never) : undefined}
          >
            <View style={styles.row}>
              <Text style={[styles.rank, { color: index < 3 ? colors.gold : colors.mutedForeground }]}>
                #{index + 1}
              </Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.foreground }]}>
                  {item.name || (scope === 'students' ? 'Student' : 'Community')}
                </Text>
                <Text style={[styles.sub, { color: colors.mutedForeground }]}>
                  {scope === 'students' ? (item.grade ? `Class ${item.grade}` : 'Student') : `${Number(item.studentCount || 0)} students · ${Number(item.totalCoins || 0).toLocaleString()} coins`}
                </Text>
              </View>
              <Text style={[styles.xp, { color: colors.primary }]}>
                {Number(scope === 'students' ? item.xp || 0 : item.totalXp || 0).toLocaleString()} XP
              </Text>
            </View>
          </GlassCard>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  list: { padding: 18, gap: 10, paddingBottom: 40 },
  rowCard: { padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rank: { fontFamily: 'Inter_700Bold', fontSize: 16, width: 32 },
  name: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  sub: { fontFamily: 'Inter_400Regular', fontSize: 12 },
  xp: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tab: { flex: 1, minHeight: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  errorBox: { margin: 12, padding: 11, borderRadius: 12, gap: 5 },
  errorText: { fontFamily: 'Inter_500Medium', fontSize: 11, lineHeight: 16 },
  retry: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
});

export default function LeaderboardScreen() {
  return (
    <AdGate section="leaderboard">
      <LeaderboardScreenContent />
    </AdGate>
  );
}
