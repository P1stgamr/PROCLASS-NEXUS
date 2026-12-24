import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Feather } from '@expo/vector-icons';
import { off, onValue, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { isMobileStudent } from '@/lib/roles';
import { EmptyState, GlassCard, SkeletonList, StackHeader } from '@/components/UI';

type GiftItem = { id: string; coins?: number; message?: string; sentAt?: number; claimed?: boolean };

export default function GiftsScreen() {
  const colors = useColors();
  const router = useRouter();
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
      <StackHeader
        title="My Gifts"
        subtitle={`${gifts.filter((gift) => !gift.claimed).length} unclaimed`}
        onBack={() => router.back()}
      />
      {loading ? <View style={styles.list}><SkeletonList rows={3} height={110} /></View> : error ? (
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
                <View style={styles.coinCount}>
                  <Text style={[styles.coins, { color: gift.claimed ? colors.mutedForeground : colors.primary }]}>{Number(gift.coins || 0).toLocaleString()}</Text>
                  <Text style={[styles.date, { color: colors.mutedForeground }]}>coins</Text>
                </View>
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
  loadingText: { fontFamily: 'HindSiliguri_500Medium', fontSize: 15, lineHeight: 23 },
  list: { padding: 16, gap: 12, paddingBottom: 44 },
  card: { gap: 13, borderRadius: 19 },
  giftRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  coinIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  message: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 16, lineHeight: 25 },
  date: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21 },
  coinCount: { alignItems: 'flex-end' },
  coins: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 25, lineHeight: 35 },
  claimedText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 14, lineHeight: 21, alignSelf: 'flex-end' },
  claimNote: { borderRadius: 13, padding: 11, gap: 9 },
  noteText: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21 },
  claimButton: { minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  claimText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 15, lineHeight: 23 },
});
