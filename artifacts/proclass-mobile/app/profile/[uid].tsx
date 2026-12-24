import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { off, onValue, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState, GlassCard, SectionHeader } from '@/components/UI';

type PublicProfile = {
  name?: string;
  role?: string;
  grade?: string;
  xp?: number;
  coins?: number;
  streak?: number;
  membership?: string;
  communityName?: string;
  bio?: string;
  userNo?: string;
  username?: string;
  schoolName?: string;
  photoURL?: string;
};

export default function PublicProfileScreen() {
  const { uid = '' } = useLocalSearchParams<{ uid: string }>();
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentUser } = useAuth();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser || !uid) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const profileRef = ref(db, `publicProfiles/${uid}`);
    const unsubscribe = onValue(
      profileRef,
      (snapshot) => {
        setProfile(snapshot.exists() ? snapshot.val() : null);
        setLoading(false);
      },
      (reason) => {
        setError(reason.message || 'This profile could not load.');
        setLoading(false);
      },
    );
    return () => {
      off(profileRef);
      unsubscribe();
    };
  }, [currentUser, uid]);

  if (!currentUser) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon="lock" title="Sign in to view profiles" actionLabel="Sign in" onAction={() => router.push('/auth')} /></View>;
  if (loading) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><ActivityIndicator size="large" color={colors.primary} /></View>;
  if (error || !profile) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon={error ? 'alert-circle' : 'user'} title={error ? 'Profile could not load' : 'Profile not found'} subtitle={error || undefined} actionLabel={error ? 'Go back' : undefined} onAction={error ? () => router.back() : undefined} /></View>;

  const initials = (profile.name || 'Student').trim().charAt(0).toUpperCase();
  const xp = Number(profile.xp || 0);
  const level = Math.floor(xp / 1000) + 1;

  return (
    <ScrollView style={[styles.root, { backgroundColor: colors.background }]} contentContainerStyle={[styles.content, { paddingTop: Platform.OS === 'web' ? 67 : insets.top + 12 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}>
        <Feather name="arrow-left" size={19} color={colors.foreground} />
      </Pressable>
      <View style={[styles.hero, { borderColor: colors.primaryBorder, backgroundColor: colors.surfaceGlass }]}>
        <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
          {profile.photoURL ? <Image source={{ uri: profile.photoURL }} style={styles.avatarImage} contentFit="cover" /> : <Text style={[styles.avatarInitial, { color: colors.primary }]}>{initials}</Text>}
        </View>
        <Text style={[styles.name, { color: colors.foreground }]}>{profile.name || 'Student'}</Text>
        {profile.username ? <Text style={[styles.username, { color: colors.primary }]}>@{profile.username}</Text> : null}
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          {profile.role === 'teacher' ? 'Teacher' : profile.grade ? `Class ${profile.grade}` : profile.role || 'Student'}
          {profile.schoolName ? ` · ${profile.schoolName}` : ''}
          {profile.userNo ? ` · ${profile.userNo}` : ''}
        </Text>
        <View style={styles.badges}>
          <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}><Text style={[styles.badgeText, { color: colors.primary }]}>Level {level}</Text></View>
          {profile.membership && profile.membership !== 'free' ? <View style={[styles.badge, { backgroundColor: colors.goldSoft }]}><Text style={[styles.badgeText, { color: colors.gold }]}>{profile.membership}</Text></View> : null}
        </View>
        {profile.bio ? <Text style={[styles.bio, { color: colors.mutedForeground }]}>{profile.bio}</Text> : null}
      </View>

      <SectionHeader title="Learning stats" />
      <View style={styles.stats}>
        <GlassCard style={styles.stat}><Feather name="zap" size={17} color={colors.primary} /><Text style={[styles.statValue, { color: colors.foreground }]}>{xp.toLocaleString()}</Text><Text style={[styles.statLabel, { color: colors.mutedForeground }]}>XP</Text></GlassCard>
        <GlassCard style={styles.stat}><Feather name="activity" size={17} color={colors.streak} /><Text style={[styles.statValue, { color: colors.foreground }]}>{Number(profile.streak || 0)} days</Text><Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Streak</Text></GlassCard>
        <GlassCard style={styles.stat}><Feather name="circle" size={17} color={colors.gold} /><Text style={[styles.statValue, { color: colors.foreground }]}>{Number(profile.coins || 0).toLocaleString()}</Text><Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Coins</Text></GlassCard>
      </View>
      {profile.communityName ? <GlassCard style={styles.community}><Feather name="users" size={17} color={colors.secondary} /><Text style={[styles.communityText, { color: colors.foreground }]}>{profile.communityName}</Text></GlassCard> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 18, gap: 14, paddingBottom: 40 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginBottom: -4 },
  hero: { alignItems: 'center', padding: 22, borderRadius: 22, borderWidth: 1 },
  avatar: { width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 11 },
  avatarImage: { width: 72, height: 72, borderRadius: 24 },
  avatarInitial: { fontFamily: 'AnekBangla_700Bold', fontSize: 30, lineHeight: 42 },
  name: { fontFamily: 'AnekBangla_700Bold', fontSize: 21, lineHeight: 32, textAlign: 'center' },
  username: { fontFamily: 'HindSiliguri_500Medium', fontSize: 15, lineHeight: 23, marginTop: 3 },
  meta: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21, marginTop: 5, textTransform: 'capitalize' },
  badges: { flexDirection: 'row', gap: 7, marginTop: 11 },
  badge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999 },
  badgeText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 14, lineHeight: 21, textTransform: 'capitalize' },
  bio: { fontFamily: 'HindSiliguri_400Regular', fontSize: 15, lineHeight: 23, textAlign: 'center', marginTop: 10 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, minHeight: 102, alignItems: 'center', justifyContent: 'center', padding: 9, gap: 6 },
  statValue: { fontFamily: 'AnekBangla_700Bold', fontSize: 16, lineHeight: 25 },
  statLabel: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21 },
  community: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  communityText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 16, lineHeight: 25 },
});
