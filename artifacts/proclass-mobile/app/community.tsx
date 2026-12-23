import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { equalTo, off, onValue, orderByChild, push, query, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { EmptyState, GlassCard, SectionHeader } from '@/components/UI';

type Community = { id: string; ownerUid?: string; name?: string; description?: string; logo?: string; status?: string; commissionRate?: number };
type CommunityRequest = { id?: string; name?: string; status?: string; createdAt?: number; description?: string };

export default function CommunityScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const [communities, setCommunities] = useState<Community[]>([]);
  const [myRequest, setMyRequest] = useState<CommunityRequest | null>(null);
  const [students, setStudents] = useState<Record<string, any>>({});
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const owner = communities.find((community) => community.ownerUid === currentUser?.uid && community.status === 'active') || null;

  useEffect(() => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const communitiesRef = ref(db, 'communities');
    const requestsRef = query(ref(db, 'communityRequests'), orderByChild('uid'), equalTo(currentUser.uid));
    const unsubCommunities = onValue(communitiesRef, (snapshot) => {
      const values = snapshot.val() || {};
      setCommunities(Object.entries(values).map(([id, value]) => ({ id, ...(value as Omit<Community, 'id'>) })).filter((item) => item.status === 'active'));
      setLoading(false);
    }, (reason) => {
      setError(reason.message || 'Communities could not load.');
      setLoading(false);
    });
    const unsubRequests = onValue(requestsRef, (snapshot) => {
      const values = snapshot.val() || {};
      const requests = Object.entries(values)
        .map(([id, value]) => ({ id, ...(value as Omit<CommunityRequest, 'id'>) }))
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
      setMyRequest(requests[0] || null);
    }, () => setError('Your community application could not load.'));
    return () => {
      off(communitiesRef);
      off(requestsRef);
      unsubCommunities();
      unsubRequests();
    };
  }, [currentUser, refreshKey]);

  useEffect(() => {
    if (!currentUser || !owner) {
      setStudents({});
      setBalance(0);
      return;
    }
    const studentsRef = ref(db, `communityStudents/${owner.id}`);
    const balanceRef = ref(db, `communityBalances/${owner.id}/balance`);
    const unsubStudents = onValue(studentsRef, (snapshot) => setStudents(snapshot.val() || {}), () => setError('Community students could not load.'));
    const unsubBalance = onValue(balanceRef, (snapshot) => setBalance(Number(snapshot.val() || 0)), () => setError('Community earnings could not load.'));
    return () => {
      off(studentsRef);
      off(balanceRef);
      unsubStudents();
      unsubBalance();
    };
  }, [currentUser, owner?.id]);

  const apply = async () => {
    if (!currentUser || submitting || !name.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await push(ref(db, 'communityRequests'), {
        uid: currentUser.uid,
        userName: userProfile?.name || 'User',
        userEmail: userProfile?.email || currentUser.email || '',
        name: name.trim(),
        description: description.trim(),
        logo: null,
        status: 'pending',
        createdAt: Date.now(),
      });
      setName('');
      setDescription('');
      setMyRequest({ name: name.trim(), status: 'pending', createdAt: Date.now() });
    } catch (reason: any) {
      setError(reason?.message || 'Application could not be submitted. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!currentUser) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon="lock" title="Sign in to join the community" actionLabel="Sign in" onAction={() => router.push('/auth')} /></View>;

  return (
    <KeyboardAwareScrollViewCompat
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingTop: (Platform.OS === 'web' ? 67 : insets.top) + 14, paddingBottom: (Platform.OS === 'web' ? 34 : insets.bottom) + 30 }]}
      keyboardShouldPersistTaps="handled"
      bottomOffset={56}
    >
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.back}><Feather name="arrow-left" size={20} color={colors.foreground} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.foreground }]}>Community</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>Study together and grow your academy.</Text>
        </View>
      </View>

      {error ? (
          <View accessibilityRole="alert" style={[styles.errorBox, { backgroundColor: colors.destructiveSoft }]}>
          <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
          <Pressable onPress={() => setRefreshKey((key) => key + 1)}><Text style={[styles.retry, { color: colors.primary }]}>Retry</Text></Pressable>
        </View>
      ) : null}
      {loading ? <ActivityIndicator color={colors.primary} style={{ marginVertical: 24 }} /> : null}

      {owner ? (
        <>
          <GlassCard style={styles.ownerCard}>
            <View style={styles.ownerHeading}>
              <View style={[styles.communityIcon, { backgroundColor: colors.primarySoft }]}><Feather name="users" size={20} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.communityName, { color: colors.foreground }]}>{owner.name || 'My community'}</Text>
                <Text style={[styles.detail, { color: colors.mutedForeground }]}>{owner.description || 'Community owner workspace'}</Text>
              </View>
            </View>
            <View style={styles.statsRow}>
               <View style={[styles.stat, { backgroundColor: colors.surfaceGlass }]}><Text style={[styles.statValue, { color: colors.foreground }]}>{Object.keys(students).length}</Text><Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Students</Text></View>
               <View style={[styles.stat, { backgroundColor: colors.surfaceGlass }]}><Text style={[styles.statValue, { color: colors.gold }]}>৳{balance.toLocaleString()}</Text><Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Available balance</Text></View>
            </View>
            <Text style={[styles.detail, { color: colors.mutedForeground }]}>Commission rate: {owner.commissionRate ?? 5}%</Text>
            <Pressable testID="btn-community-management" accessibilityRole="button" onPress={() => router.push('/web/community' as never)} style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
              <Feather name="external-link" size={15} color={colors.primaryForeground} />
              <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Open full course and earnings tools</Text>
            </Pressable>
          </GlassCard>
          <SectionHeader title={`Your students (${Object.keys(students).length})`} />
          {Object.keys(students).length === 0 ? <Text style={[styles.emptyLine, { color: colors.mutedForeground }]}>Students will appear here when they join your community.</Text> : Object.entries(students).slice(0, 20).map(([uid, student]) => (
            <GlassCard key={uid} style={styles.student}>
              <View style={[styles.studentAvatar, { backgroundColor: colors.secondarySoft }]}><Text style={[styles.avatarLetter, { color: colors.secondary }]}>{String(student?.name || 'S').charAt(0).toUpperCase()}</Text></View>
              <View style={{ flex: 1 }}><Text style={[styles.studentName, { color: colors.foreground }]}>{student?.name || 'Student'}</Text><Text style={[styles.detail, { color: colors.mutedForeground }]}>{student?.userNo || 'Student member'}</Text></View>
              <Text style={[styles.studentXP, { color: colors.primary }]}>{Number(student?.xp || 0).toLocaleString()} XP</Text>
            </GlassCard>
          ))}
        </>
      ) : (
        <>
          {myRequest?.status === 'pending' ? (
            <GlassCard style={styles.requestCard}>
              <View style={[styles.communityIcon, { backgroundColor: colors.goldSoft }]}><Feather name="clock" size={19} color={colors.gold} /></View>
              <View style={{ flex: 1 }}><Text style={[styles.communityName, { color: colors.foreground }]}>Application under review</Text><Text style={[styles.detail, { color: colors.mutedForeground }]}>{myRequest.name || 'Your community'} · sent {myRequest.createdAt ? new Date(myRequest.createdAt).toLocaleDateString() : 'recently'}</Text></View>
            </GlassCard>
          ) : myRequest?.status === 'rejected' ? (
            <Text style={[styles.detail, { color: colors.gold }]}>Your previous application was declined. You may submit a new one.</Text>
          ) : null}
          {!myRequest || myRequest.status !== 'pending' ? (
            <GlassCard style={styles.form}>
              <Text style={[styles.formTitle, { color: colors.foreground }]}>Apply to create a community</Text>
              <Text style={[styles.detail, { color: colors.mutedForeground }]}>Applications are reviewed before a community is activated.</Text>
              <TextInput value={name} onChangeText={setName} maxLength={120} placeholder="Academy or community name" placeholderTextColor={colors.mutedForeground} style={[styles.input, { backgroundColor: colors.input, borderColor: colors.borderSubtle, color: colors.foreground }]} />
              <TextInput value={description} onChangeText={setDescription} maxLength={500} multiline placeholder="Short description (optional)" placeholderTextColor={colors.mutedForeground} style={[styles.input, styles.multiline, { backgroundColor: colors.input, borderColor: colors.borderSubtle, color: colors.foreground }]} />
              <Pressable testID="btn-community-apply" accessibilityRole="button" disabled={!name.trim() || submitting} onPress={apply} style={[styles.primaryButton, { backgroundColor: colors.primary, opacity: !name.trim() || submitting ? 0.5 : 1 }]}>
                {submitting ? <ActivityIndicator size="small" color={colors.primaryForeground} /> : <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Submit application</Text>}
              </Pressable>
            </GlassCard>
          ) : null}
          <SectionHeader title="Active communities" />
          {communities.length === 0 ? <Text style={[styles.emptyLine, { color: colors.mutedForeground }]}>No active communities are listed yet.</Text> : communities.map((community) => (
            <GlassCard key={community.id} style={styles.communityCard}>
              <View style={[styles.communityIcon, { backgroundColor: colors.secondarySoft }]}><Feather name="home" size={18} color={colors.secondary} /></View>
              <View style={{ flex: 1 }}><Text style={[styles.communityName, { color: colors.foreground }]}>{community.name || 'Community'}</Text><Text style={[styles.detail, { color: colors.mutedForeground }]} numberOfLines={2}>{community.description || 'Learning community'}</Text></View>
              {community.ownerUid === currentUser.uid ? <Feather name="check-circle" size={18} color={colors.success} /> : null}
            </GlassCard>
          ))}
        </>
      )}
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 18, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Inter_700Bold', fontSize: 23 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 3 },
  errorBox: { padding: 12, borderRadius: 13, gap: 8 },
  errorText: { fontFamily: 'Inter_500Medium', fontSize: 11, lineHeight: 16 },
  retry: { fontFamily: 'Inter_600SemiBold', fontSize: 12, alignSelf: 'flex-start' },
  ownerCard: { gap: 15, borderRadius: 19 },
  ownerHeading: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  communityIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  communityName: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  detail: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, marginTop: 3 },
  statsRow: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, borderRadius: 14, padding: 12 },
  statValue: { fontFamily: 'Inter_700Bold', fontSize: 18 },
  statLabel: { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 2 },
  primaryButton: { minHeight: 48, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12 },
  buttonText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  student: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  studentAvatar: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  studentName: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  studentXP: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  emptyLine: { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'center', paddingVertical: 12 },
  requestCard: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  form: { gap: 10 },
  formTitle: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  input: { minHeight: 48, borderRadius: 13, borderWidth: 1, paddingHorizontal: 13, fontFamily: 'Inter_400Regular', fontSize: 14 },
  multiline: { minHeight: 74, textAlignVertical: 'top', paddingTop: 11 },
  communityCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
});
