import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Feather } from '@expo/vector-icons';
import {
  completeAdView,
  getGetAdGateQueryKey,
  startAdView,
  useGetAdGate,
  type AdView,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { apiErrorMessage } from '@/lib/apiError';
import { PrimaryButton } from '@/components/UI';

/** A button that plays one ad and reports it to the server once the timer ends. */
export function WatchAdButton({
  placement,
  title,
  onWatched,
}: {
  placement: string;
  title: string;
  onWatched: () => unknown;
}) {
  const colors = useColors();
  const [ad, setAd] = useState<AdView | null>(null);
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ad) return;
    const deadline = Date.now() + ad.seconds * 1000;
    setLeft(ad.seconds);
    const timer = setInterval(() => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 500);
    return () => clearInterval(timer);
  }, [ad]);

  const openLink = (url: string) => WebBrowser.openBrowserAsync(url).catch(() => setError('Link খোলা যায়নি।'));

  const start = async () => {
    setBusy(true);
    setError('');
    try {
      const next = await startAdView({ placement });
      setAd(next);
      if (!next.imageUrl && next.linkUrl) openLink(next.linkUrl);
    } catch (reason) {
      setError(apiErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    if (!ad) return;
    setBusy(true);
    setError('');
    try {
      await completeAdView(ad.viewId);
      setAd(null);
      onWatched();
    } catch (reason) {
      setError(apiErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.stretch}>
      <PrimaryButton testID="btn-watch-ad" icon="play" title={title} loading={busy && !ad} onPress={start} />
      {error && !ad ? <Text style={[styles.meta, { color: colors.destructive }]}>{error}</Text> : null}
      <Modal visible={Boolean(ad)} animationType="fade" onRequestClose={() => setAd(null)}>
        <View style={[styles.full, { backgroundColor: colors.background }]}>
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>বিজ্ঞাপন</Text>
          <Text style={[styles.title, { color: colors.foreground }]}>{ad?.title}</Text>
          {ad?.imageUrl ? <Image source={{ uri: ad.imageUrl }} style={styles.image} contentFit="contain" /> : null}
          {ad?.linkUrl ? (
            <PrimaryButton title="বিস্তারিত দেখুন" icon="external-link" onPress={() => openLink(ad.linkUrl)} style={styles.stretch} />
          ) : null}
          <PrimaryButton
            testID="btn-finish-ad"
            title={left > 0 ? `${left} সেকেন্ড বাকি` : 'সম্পন্ন করুন'}
            disabled={left > 0}
            loading={busy}
            onPress={finish}
            style={styles.stretch}
          />
          <Text onPress={() => setAd(null)} style={[styles.close, { color: colors.mutedForeground }]}>
            বন্ধ করুন
          </Text>
          {error ? <Text style={[styles.meta, { color: colors.destructive }]}>{error}</Text> : null}
        </View>
      </Modal>
    </View>
  );
}

export function useAdGate(placement: string) {
  const { currentUser } = useAuth();
  const gate = useGetAdGate(
    { placement },
    {
      query: {
        queryKey: [...getGetAdGateQueryKey({ placement }), currentUser?.uid],
        enabled: Boolean(currentUser),
      },
    },
  );
  const { refetch } = gate;
  useFocusEffect(
    useCallback(() => {
      if (currentUser) void refetch();
    }, [currentUser, refetch]),
  );
  return gate;
}

/** Locks a section of the app until the Super Admin's ad count has been watched. */
export function AdGate({ section, children }: { section: string; children: React.ReactNode }) {
  const colors = useColors();
  const { currentUser } = useAuth();
  const placement = `section:${section}`;
  const gate = useAdGate(placement);

  if (currentUser && gate.isLoading) {
    return (
      <View style={[styles.full, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  // If the status cannot be loaded, the section stays usable.
  if (!gate.data || gate.data.unlocked) return <>{children}</>;
  return (
    <View style={[styles.full, { backgroundColor: colors.background }]}>
      <Feather name="lock" size={34} color={colors.gold} />
      <Text style={[styles.title, { color: colors.foreground }]}>এই অংশটি খুলতে ad দেখুন</Text>
      <WatchAdButton
        placement={placement}
        title={`Ad দেখুন (${gate.data.watched}/${gate.data.required})`}
        onWatched={() => gate.refetch()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  stretch: { alignSelf: 'stretch', gap: 8 },
  title: { fontFamily: 'AnekBangla_700Bold', fontSize: 19, lineHeight: 29, textAlign: 'center' },
  meta: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21, textAlign: 'center' },
  image: { alignSelf: 'stretch', height: 320 },
  close: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 15, lineHeight: 23, padding: 10 },
});
