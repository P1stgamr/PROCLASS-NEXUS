import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  claimAdCampaign,
  getListAdCampaignsQueryKey,
  useListAdCampaigns,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { apiErrorMessage } from '@/lib/apiError';
import { EmptyState, GlassCard, PrimaryButton, SkeletonList } from '@/components/UI';
import { ArtPatch } from '@/components/Kantha';
import { art } from '@/constants/art';
import { WatchAdButton } from '@/components/Ads';

export default function CampaignsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser } = useAuth();
  const query = useListAdCampaigns({
    query: { queryKey: [...getListAdCampaignsQueryKey(), currentUser?.uid], enabled: Boolean(currentUser) },
  });
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const campaigns = query.data?.campaigns ?? [];

  const claim = async (id: string) => {
    setBusy(id);
    setMessage('');
    try {
      await claimAdCampaign(id);
      setMessage('পুরস্কার আপনার account-এ যোগ হয়েছে।');
      await query.refetch();
    } catch (error) {
      setMessage(apiErrorMessage(error));
    } finally {
      setBusy('');
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 34 }]}
    >
      <ArtPatch source={art.trophy}>
        <Text style={[styles.banner, { color: colors.foreground }]}>লক্ষ্য পূরণ করুন, coin জিতুন</Text>
      </ArtPatch>
      {message ? <Text style={[styles.meta, { color: colors.gold }]}>{message}</Text> : null}
      {!currentUser ? (
        <EmptyState icon="lock" title="Campaign দেখতে sign in করুন" actionLabel="Sign in" onAction={() => router.push('/auth')} />
      ) : query.isLoading ? (
        <SkeletonList rows={3} height={150} />
      ) : query.isError ? (
        <EmptyState icon="wifi-off" title={apiErrorMessage(query.error)} actionLabel="আবার চেষ্টা" onAction={() => query.refetch()} />
      ) : campaigns.length === 0 ? (
        <EmptyState icon="gift" title="এখন কোনো campaign নেই" />
      ) : (
        campaigns.map((item) => {
          const complete = item.progress >= item.goal;
          return (
            <GlassCard key={item.id} style={styles.card}>
              <Text style={[styles.title, { color: colors.foreground }]}>{item.title}</Text>
              <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                {item.goal}টি {item.goalType === 'ads' ? 'ad দেখুন' : 'পরীক্ষা দিন'} · পুরস্কার {item.rewardCoins} coin
                {item.endsAt ? ` · শেষ ${new Date(item.endsAt).toLocaleDateString('bn-BD')}` : ''}
              </Text>
              <View style={[styles.track, { backgroundColor: colors.muted }]}>
                <View style={{ height: 8, width: `${(item.progress / item.goal) * 100}%`, backgroundColor: colors.success }} />
              </View>
              <Text style={[styles.progress, { color: colors.foreground }]}>
                {item.progress}/{item.goal}
              </Text>
              {item.claimed ? (
                <Text style={[styles.meta, { color: colors.success }]}>পুরস্কার নেওয়া হয়েছে</Text>
              ) : complete ? (
                <PrimaryButton title="পুরস্কার নিন" loading={busy === item.id} onPress={() => claim(item.id)} />
              ) : item.goalType === 'ads' ? (
                <WatchAdButton placement={`campaign:${item.id}`} title="Ad দেখুন" onWatched={() => query.refetch()} />
              ) : (
                <PrimaryButton title="পরীক্ষা দিন" onPress={() => router.push('/(tabs)/practice')} />
              )}
            </GlassCard>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, gap: 12 },
  banner: { width: '54%', minHeight: 126, paddingTop: 20, fontFamily: 'AnekBangla_800ExtraBold', fontSize: 25, lineHeight: 36 },
  progress: { fontFamily: 'AnekBangla_700Bold', fontSize: 18, lineHeight: 27 },
  card: { gap: 10 },
  title: { fontFamily: 'AnekBangla_700Bold', fontSize: 17, lineHeight: 26 },
  meta: { fontFamily: 'HindSiliguri_400Regular', fontSize: 16, lineHeight: 25 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
});
