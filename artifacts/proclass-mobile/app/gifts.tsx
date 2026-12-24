import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { off, onValue, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { isMobileStudent } from '@/lib/roles';
import { EmptyState, GlassCard } from '@/components/UI';

type GiftItem = { id: string; coins?: number; message?: string; sentAt?: number; claimed?: boolean };

export default function GiftsScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentUser, userProfile } = useAuth();
  const [gifts, setGifts] = useState<GiftItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const student = isMobileStudent(userProfile?.role);

  useEffect(() => {
    if (!currentUser || !student) {
      setGifts([]);
      setLoading(false);
      return;
    }
    const giftsRef = ref(db, `gifts/${currentUser.uid}`);
    const unsubscribe = onValue(
      giftsRef,
      (snapshot) => {
        const values = snapshot.val() || {};
        setGifts(Object.entries(values)
          .map(([id, value]) => ({ id, ...(value as Omit<GiftItem, 'id'>) }))
          .sort((a, b) => Number(b.sentAt || 0) - Number(a.sentAt || 0)));
        setLoading(false);
      },
      (reason) => {
        setError(reason.message || 'Gifts could not load.');
        setLoading(false);
      },
    );
    return () => {
      off(giftsRef);
      unsubscribe();
    };
  }, [currentUser, student]);

  const openClaimPage = async () => {
    const domain = process.env.EXPO_PUBLIC_DOMAIN?.replace(/^https?:\/\//, '').replace(/\/$/, '');
    if (!domain) {
      setError('Gift claiming needs the website connection, which is not configured in this build.');
      return;
    }
    setOpening(true);
    try {
      await WebBrowser.openBrowserAsync(`https://${domain}/gifts`);
    } catch (reason: any) {
      setError(reason?.message || 'The gift claim page could not be opened.');
    } finally {
      setOpening(false);
    }
  };

  if (!currentUser) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon="lock" title="Sign in to view your gifts" actionLabel="Sign in" onAction={() => router.push('/auth')} /></View>;
  if (!student) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon="shield" title="Student accounts only" subtitle="Gifts are available to student accounts." /></View>;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.borderSubtle, paddingTop: (Platform.OS === 'web' ? 67 : insets.top) + 8 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.back}><Feather name="arrow-left" size={20} color={colors.foreground} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.foreground }]}>My Gifts</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{gifts.filter((gift) => !gift.claimed).length} unclaimed</Text>
        </View>
        <View style={[styles.giftIcon, { backgroundColor: colors.primarySoft }]}><Feather name="gift" size={18} color={colors.primary} /></View>
      </View>
      {loading ? <View style={styles.center}><View style={[styles.loadingMark, { backgroundColor: colors.primarySoft }]}><ActivityIndicator color={colors.primary} /></View><Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Checking your gifts</Text></View> : error ? (
        <EmptyState icon="alert-circle" title="Gifts could not load" subtitle={error} />
      ) : gifts.length === 0 ? (
        <EmptyState icon="gift" title="No gifts yet" subtitle="Any gifts sent to your account will appear here." />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {gifts.map((gift) => (
            <GlassCard key={gift.id} style={styles.card}>
              <View style={styles.giftRow}>
                <View style={[styles.coinIcon, { backgroundColor: gift.claimed ? colors.muted : colors.goldSoft }]}>
                  <Feather name={gift.claimed ? 'check-circle' : 'gift'} size={19} color={gift.claimed ? colors.success : colors.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.message, { color: colors.foreground }]}>{gift.message || 'A gift from PROCLASS NEXUS'}</Text>
                  <Text style={[styles.date, { color: colors.mutedForeground }]}>{gift.sentAt ? new Date(gift.sentAt).toLocaleDateString() : 'Recently sent'}</Text>
                </View>
                <Text style={[styles.coins, { color: colors.gold }]}>{Number(gift.coins || 0).toLocaleString()} coins</Text>
              </View>
              {gift.claimed ? (
                <Text style={[styles.claimedText, { color: colors.success }]}>Already claimed</Text>
              ) : (
                <View style={[styles.claimNote, { backgroundColor: colors.goldSoft }]}>
                  <Text style={[styles.noteText, { color: colors.foreground }]}>Claiming uses a verified rewarded-ad flow that is currently available on the website.</Text>
              <Pressable testID={`btn-gift-claim-${gift.id}`} accessibilityRole="button" accessibilityLabel="Open gift claim page" disabled={opening} onPress={openClaimPage} style={[styles.claimButton, { backgroundColor: colors.primary, opacity: opening ? 0.6 : 1 }]}>
                    {opening ? <ActivityIndicator size="small" color={colors.primaryForeground} /> : <Text style={[styles.claimText, { color: colors.primaryForeground }]}>Open claim page</Text>}
                  </Pressable>
                </View>
              )}
            </GlassCard>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingMark: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  loadingText: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  header: { minHeight: 82, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Inter_700Bold', fontSize: 19 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 2 },
  giftIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 16, gap: 12, paddingBottom: 44 },
  card: { gap: 13, borderRadius: 19 },
  giftRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  coinIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  message: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  date: { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 3 },
  coins: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  claimedText: { fontFamily: 'Inter_600SemiBold', fontSize: 11, alignSelf: 'flex-end' },
  claimNote: { borderRadius: 13, padding: 11, gap: 9 },
  noteText: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
  claimButton: { minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  claimText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
});
