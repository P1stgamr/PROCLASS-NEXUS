import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { off, onValue, ref, update } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { EmptyState, GlassCard } from '@/components/UI';

type Notice = { id: string; type?: string; message?: string; timestamp?: number; read?: boolean };

export default function NotificationsScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentUser } = useAuth();
  const [items, setItems] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!currentUser) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const noticesRef = ref(db, `notifications/${currentUser.uid}`);
    const unsubscribe = onValue(
      noticesRef,
      (snapshot) => {
        const values = snapshot.val() || {};
        setItems(Object.entries(values)
          .map(([id, value]) => ({ id, ...(value as Omit<Notice, 'id'>) }))
          .sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0)));
        setLoading(false);
      },
      (reason) => {
        setError(reason.message || 'Notifications could not load.');
        setLoading(false);
      },
    );
    return () => {
      off(noticesRef);
      unsubscribe();
    };
  }, [currentUser, refreshKey]);

  const unreadCount = items.filter((item) => !item.read).length;

  const markRead = async (id: string) => {
    if (!currentUser) return;
    const original = items;
    setItems((current) => current.map((item) => item.id === id ? { ...item, read: true } : item));
    try {
      await update(ref(db, `notifications/${currentUser.uid}/${id}`), { read: true });
    } catch {
      setItems(original);
      setError('Could not mark this notification as read. Try again.');
    }
  };

  const markAllRead = async () => {
    if (!currentUser || saving) return;
    setSaving(true);
    const original = items;
    setItems((current) => current.map((item) => ({ ...item, read: true })));
    try {
      const updates: Record<string, boolean> = {};
      items.filter((item) => !item.read).forEach((item) => {
        updates[`${item.id}/read`] = true;
      });
      if (Object.keys(updates).length) {
        await update(ref(db, `notifications/${currentUser.uid}`), updates);
      }
    } catch {
      setItems(original);
      setError('Could not mark all notifications as read. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.borderSubtle, paddingTop: (Platform.OS === 'web' ? 67 : insets.top) + 8 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.back}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.foreground }]}>Notifications</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{unreadCount} unread</Text>
        </View>
        {unreadCount > 0 ? (
          <Pressable testID="btn-notifications-mark-all" onPress={markAllRead} disabled={saving} accessibilityRole="button" accessibilityLabel="Mark all notifications as read" style={styles.markAllButton}>
            <Text style={[styles.markAll, { color: colors.secondary }]}>{saving ? 'Saving…' : 'Mark all read'}</Text>
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.center}>
          <View style={[styles.loadingMark, { backgroundColor: colors.primarySoft }]}><ActivityIndicator color={colors.primary} /></View>
          <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Gathering your updates</Text>
        </View>
      ) : error ? (
        <EmptyState
          icon="alert-circle"
          title="Notifications could not load"
          subtitle={error}
          actionLabel="Try again"
          onAction={() => setRefreshKey((value) => value + 1)}
        />
      ) : !currentUser ? (
        <EmptyState icon="lock" title="Sign in to view notifications" actionLabel="Sign in" onAction={() => router.push('/auth')} />
      ) : items.length === 0 ? (
        <EmptyState icon="bell" title="You’re all caught up" subtitle="New account and contest updates will appear here." />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {items.map((item) => (
            <GlassCard
              key={item.id}
              testID={`notification-${item.id}`}
              onPress={() => !item.read && markRead(item.id)}
              style={[styles.notice, !item.read && { borderColor: colors.primaryBorder }]}
            >
              <View style={[styles.noticeIcon, { backgroundColor: item.read ? colors.muted : colors.primarySoft }]}>
                <Feather name={item.type === 'gift' ? 'gift' : item.type === 'contest' ? 'award' : 'bell'} size={17} color={item.read ? colors.mutedForeground : colors.primary} />
              </View>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={[styles.message, { color: colors.foreground }]}>{item.message || 'You have a new update.'}</Text>
                <Text style={[styles.timestamp, { color: colors.mutedForeground }]}>{item.timestamp ? new Date(item.timestamp).toLocaleString() : 'Recently'}</Text>
              </View>
              {!item.read ? <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} /> : null}
            </GlassCard>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { minHeight: 72, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Inter_700Bold', fontSize: 19 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 2 },
  markAllButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  markAll: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingMark: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  loadingText: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  list: { padding: 16, gap: 11, paddingBottom: 40 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 15, borderRadius: 18 },
  noticeIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  message: { fontFamily: 'Inter_500Medium', fontSize: 13, lineHeight: 19 },
  timestamp: { fontFamily: 'Inter_400Regular', fontSize: 11 },
  unreadDot: { width: 8, height: 8, borderRadius: 9, marginTop: 6 },
});
