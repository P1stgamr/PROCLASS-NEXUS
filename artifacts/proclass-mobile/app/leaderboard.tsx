import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { equalTo, off, onValue, orderByChild, query, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { isMobileStudent } from '@/lib/roles';
import { EmptyState, GlassCard, Segments, SkeletonList } from '@/components/UI';
import { art } from '@/constants/art';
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
          image={!currentUser ? art.trophy : undefined}
          title={!currentUser ? 'Sign in to view rankings' : 'Student accounts only'}
          actionLabel={!currentUser ? 'Sign in' : undefined}
          onAction={!currentUser ? () => router.push('/auth') : undefined}
        />
      </View>
    );
  }
  if (loading) {
    return (
      <View style={[styles.root, styles.list, { backgroundColor: colors.background }]}>
        <SkeletonList rows={7} height={78} />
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
          <Segments
            options={[
              { value: 'students', label: 'Students' },
              { value: 'communities', label: 'Communities' },
            ]}
            value={scope}
            onChange={setScope}
            style={styles.tabs}
          />
        }
        ListEmptyComponent={
          <EmptyState
            icon={scope === 'students' ? 'bar-chart-2' : 'users'}
            title={scope === 'students' ? 'No leaderboard entries yet' : 'No community rankings yet'}
          />
        }
        renderItem={({ item, index }) => (
          <GlassCard
            style={[styles.rowCard, index === 0 && { backgroundColor: colors.primary, borderColor: colors.primary, paddingVertical: 20 }]}
            onPress={scope === 'students' ? () => router.push({ pathname: '/profile/[uid]', params: { uid: item.uid } } as never) : undefined}
          >
            <View style={styles.row}>
              <View style={[styles.medal, { backgroundColor: index === 0 ? colors.primaryForeground : index === 1 ? colors.paper : index === 2 ? colors.accent : colors.muted }]}>
                <Text style={[styles.rank, { color: index === 0 ? colors.primary : index < 3 ? colors.paperForeground : colors.foreground }]}>
                  {index + 1}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: index === 0 ? colors.primaryForeground : colors.foreground }]}>
                  {item.name || (scope === 'students' ? 'Student' : 'Community')}
                </Text>
                <Text style={[styles.sub, { color: index === 0 ? colors.primaryForeground : colors.mutedForeground }]}>
                  {scope === 'students' ? (item.grade ? `Class ${item.grade}` : 'Student') : `${Number(item.studentCount || 0)} students · ${Number(item.totalCoins || 0).toLocaleString()} coins`}
                </Text>
              </View>
              <Text style={[styles.xp, { color: index === 0 ? colors.primaryForeground : colors.primary }]}>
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
  medal: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  rank: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 18, lineHeight: 27 },
  name: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 17, lineHeight: 26 },
  sub: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21 },
  xp: { fontFamily: 'AnekBangla_700Bold', fontSize: 18, lineHeight: 27 },
  tabs: { marginBottom: 8 },
  errorBox: { margin: 12, padding: 11, borderRadius: 12, gap: 5 },
  errorText: { fontFamily: 'HindSiliguri_500Medium', fontSize: 12, lineHeight: 18 },
  retry: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 13, lineHeight: 20 },
});

export default function LeaderboardScreen() {
  return (
    <AdGate section="leaderboard">
      <LeaderboardScreenContent />
    </AdGate>
  );
}
