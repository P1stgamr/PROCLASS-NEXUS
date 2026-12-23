import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { equalTo, off, onValue, orderByChild, query, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { EmptyState, GlassCard } from '@/components/UI';

export default function LeaderboardScreen() {
  const colors = useColors();
  const { currentUser } = useAuth();
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    const q = query(ref(db, 'publicProfiles'), orderByChild('role'), equalTo('student'));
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
      () => setLoading(false),
    );
    return () => {
      off(q);
      unsub();
    };
  }, [currentUser]);

  if (loading) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={students}
        keyExtractor={(item) => item.uid}
        scrollEnabled={students.length > 0}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState
            icon="bar-chart-2"
            title={currentUser ? 'No leaderboard entries yet' : 'Sign in to view rankings'}
          />
        }
        renderItem={({ item, index }) => (
          <GlassCard style={styles.rowCard}>
            <View style={styles.row}>
              <Text style={[styles.rank, { color: index < 3 ? colors.gold : colors.mutedForeground }]}>
                #{index + 1}
              </Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.foreground }]}>
                  {item.name || 'Student'}
                </Text>
                <Text style={[styles.sub, { color: colors.mutedForeground }]}>
                  {item.grade ? `Class ${item.grade}` : 'Student'}
                </Text>
              </View>
              <Text style={[styles.xp, { color: colors.primary }]}>
                {Number(item.xp || 0).toLocaleString()} XP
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
});
