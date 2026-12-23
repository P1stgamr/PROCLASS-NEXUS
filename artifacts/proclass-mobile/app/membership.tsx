import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { onValue, ref, set } from 'firebase/database';
import { db, BKASH_NUMBER } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { isMobileStudent } from '@/lib/roles';
import { EmptyState } from '@/components/UI';

const PLANS = [
  { id: 'free', name: 'Free', price: 0, summary: 'Free courses, study resources, and leaderboard.' },
  { id: 'silver', name: 'Silver', price: 99, summary: 'Adds selected premium courses and a Silver badge.' },
  { id: 'gold', name: 'Gold', price: 199, summary: 'Unlocks premium courses, exams, and expanded AI access.' },
  { id: 'platinum', name: 'Platinum', price: 499, summary: 'All courses, premium exams, and priority learning benefits.' },
];

type RequestStatus = { status?: string; plan?: string; requestedAt?: number; txnId?: string };

export default function MembershipScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const [selectedPlanId, setSelectedPlanId] = useState('gold');
  const [txnId, setTxnId] = useState('');
  const [request, setRequest] = useState<RequestStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isStudent = isMobileStudent(userProfile?.role);
  const selectedPlan = useMemo(() => PLANS.find((plan) => plan.id === selectedPlanId) || PLANS[2], [selectedPlanId]);

  useEffect(() => {
    if (!currentUser || !isStudent) {
      setLoading(false);
      return;
    }
    const requestRef = ref(db, `membershipRequests/${currentUser.uid}`);
    const unsubscribe = onValue(
      requestRef,
      (snapshot) => {
        setRequest(snapshot.exists() ? snapshot.val() : null);
        setLoading(false);
      },
      () => {
        setError('Membership request status could not load.');
        setLoading(false);
      },
    );
    return unsubscribe;
  }, [currentUser, isStudent]);

  const submit = async () => {
    if (!currentUser || selectedPlan.id === 'free' || submitting) return;
    if (txnId.trim().length < 6) {
      setError('Enter a valid bKash transaction ID (at least 6 characters).');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await set(ref(db, `membershipRequests/${currentUser.uid}`), {
        uid: currentUser.uid,
        plan: selectedPlan.id,
        price: selectedPlan.price,
        txnId: txnId.trim(),
        status: 'pending',
        requestedAt: Date.now(),
        name: userProfile?.name || 'Student',
        email: userProfile?.email || currentUser.email || '',
      });
      setTxnId('');
      setRequest({ status: 'pending', plan: selectedPlan.id, requestedAt: Date.now() });
    } catch (reason: any) {
      setError(reason?.message || 'Membership request could not be sent.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!currentUser) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon="lock" title="Sign in to view plans" actionLabel="Sign in" onAction={() => router.push('/auth')} /></View>;
  if (!isStudent) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon="shield" title="Student plans only" subtitle="Membership purchases are restricted to student accounts." actionLabel="Back" onAction={() => router.back()} /></View>;

  return (
    <KeyboardAwareScrollViewCompat
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingTop: (Platform.OS === 'web' ? 67 : insets.top) + 12, paddingBottom: (Platform.OS === 'web' ? 34 : insets.bottom) + 28 }]}
      keyboardShouldPersistTaps="handled"
      bottomOffset={64}
    >
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.back}><Feather name="arrow-left" size={20} color={colors.foreground} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.foreground }]}>Membership</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>Current plan: {userProfile?.membership || 'free'}</Text>
        </View>
        <View style={[styles.crown, { backgroundColor: colors.goldSoft }]}><Feather name="star" size={18} color={colors.gold} /></View>
      </View>

      {loading ? <ActivityIndicator color={colors.primary} style={{ marginVertical: 26 }} /> : null}
      {request?.status === 'pending' ? (
        <View style={[styles.notice, { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder }]}>
          <Feather name="clock" size={16} color={colors.gold} />
          <Text style={[styles.noticeText, { color: colors.foreground }]}>Your {request.plan || 'membership'} request is awaiting admin review.</Text>
        </View>
      ) : null}
      {request?.status === 'rejected' ? (
        <View style={[styles.notice, { backgroundColor: colors.destructiveSoft, borderColor: colors.destructive }]}>
          <Feather name="alert-circle" size={16} color={colors.destructive} />
          <Text style={[styles.noticeText, { color: colors.foreground }]}>Your last request was declined. You can submit a new request below.</Text>
        </View>
      ) : null}

      <View style={styles.planList}>
        {PLANS.map((plan) => {
          const isSelected = selectedPlanId === plan.id;
          const isCurrent = (userProfile?.membership || 'free') === plan.id;
          return (
            <Pressable
              key={plan.id}
              testID={`membership-plan-${plan.id}`}
              onPress={() => setSelectedPlanId(plan.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              style={[styles.plan, { backgroundColor: colors.card, borderColor: isSelected ? colors.primary : colors.borderSubtle }]}
            >
              <View style={styles.planTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.planName, { color: colors.foreground }]}>{plan.name}{isCurrent ? ' · Current' : ''}</Text>
                  <Text style={[styles.price, { color: colors.primary }]}>{plan.price ? `৳${plan.price}/month` : 'Free'}</Text>
                </View>
                <Feather name={isSelected ? 'check-circle' : 'circle'} size={20} color={isSelected ? colors.primary : colors.mutedForeground} />
              </View>
              <Text style={[styles.planDescription, { color: colors.mutedForeground }]}>{plan.summary}</Text>
            </Pressable>
          );
        })}
      </View>

      {selectedPlan.id !== 'free' ? (
        <View style={[styles.paymentBox, { borderColor: colors.borderSubtle, backgroundColor: colors.card }]}>
          <Text style={[styles.paymentTitle, { color: colors.foreground }]}>Request a plan upgrade</Text>
          <Text style={[styles.instructions, { color: colors.mutedForeground }]}>Send ৳{selectedPlan.price} to bKash {BKASH_NUMBER}, then enter the transaction ID. Admin approval is required before your plan changes.</Text>
          <TextInput value={txnId} onChangeText={setTxnId} autoCapitalize="characters" maxLength={80} placeholder="bKash transaction ID" placeholderTextColor={colors.mutedForeground} style={[styles.input, { backgroundColor: colors.input, borderColor: colors.borderSubtle, color: colors.foreground }]} />
          {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
          <Pressable testID="btn-membership-submit" disabled={submitting || request?.status === 'pending'} onPress={submit} style={[styles.submit, { backgroundColor: colors.primary, opacity: submitting || request?.status === 'pending' ? 0.5 : 1 }]}>
            {submitting ? <ActivityIndicator color={colors.primaryForeground} /> : <Text style={[styles.submitText, { color: colors.primaryForeground }]}>{request?.status === 'pending' ? 'Request pending' : 'Submit payment request'}</Text>}
          </Pressable>
        </View>
      ) : null}
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 18, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8, minHeight: 54 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Inter_700Bold', fontSize: 24, letterSpacing: -0.4 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 3, textTransform: 'capitalize' },
  crown: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 12, borderRadius: 14, borderWidth: 1 },
  noticeText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 12, lineHeight: 17 },
  planList: { gap: 10 },
  plan: { padding: 16, borderRadius: 18, borderWidth: 1.5, gap: 9, minHeight: 106 },
  planTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  planName: { fontFamily: 'Inter_700Bold', fontSize: 15, textTransform: 'capitalize' },
  price: { fontFamily: 'Inter_700Bold', fontSize: 13, marginTop: 3 },
  planDescription: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  paymentBox: { padding: 15, borderRadius: 17, borderWidth: 1, gap: 10, marginTop: 4 },
  paymentTitle: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  instructions: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  input: { minHeight: 48, borderRadius: 13, borderWidth: 1, paddingHorizontal: 14, fontFamily: 'Inter_400Regular', fontSize: 14 },
  error: { fontFamily: 'Inter_500Medium', fontSize: 11, lineHeight: 16 },
  submit: { minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  submitText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
});
