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
import { EmptyState, StackHeader } from '@/components/UI';
import { StitchedEdge } from '@/components/Kantha';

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
      <StackHeader inset={false} title="Membership" subtitle={`Current plan: ${userProfile?.membership || 'free'}`} onBack={() => router.back()} />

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
              style={[styles.plan, { backgroundColor: isSelected ? colors.paper : colors.card }]}
            >
              {isSelected ? <StitchedEdge radius={17} color={colors.paperForeground} /> : null}
              <View style={styles.planTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.planName, { color: isSelected ? colors.paperForeground : colors.foreground }]}>{plan.name}{isCurrent ? ' · Current' : ''}</Text>
                  </View>
                <Text style={[styles.price, { color: isSelected ? colors.paperForeground : colors.primary }]}>{plan.price ? `৳${plan.price}/month` : 'Free'}</Text>
                <Feather name={isSelected ? 'check-circle' : 'circle'} size={22} color={isSelected ? colors.paperForeground : colors.mutedForeground} />
              </View>
              <Text style={[styles.planDescription, { color: isSelected ? colors.paperForeground : colors.mutedForeground }]}>{plan.summary}</Text>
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
  notice: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 12, borderRadius: 14, borderWidth: 1 },
  noticeText: { flex: 1, fontFamily: 'HindSiliguri_500Medium', fontSize: 15, lineHeight: 23 },
  planList: { gap: 10 },
  plan: { padding: 20, borderRadius: 23, gap: 6, minHeight: 106 },
  planTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  planName: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 22, lineHeight: 31, textTransform: 'capitalize' },
  price: { fontFamily: 'AnekBangla_700Bold', fontSize: 18, lineHeight: 27 },
  planDescription: { fontFamily: 'HindSiliguri_400Regular', fontSize: 15, lineHeight: 23 },
  paymentBox: { padding: 15, borderRadius: 17, borderWidth: 1, gap: 10, marginTop: 4 },
  paymentTitle: { fontFamily: 'AnekBangla_700Bold', fontSize: 16, lineHeight: 24 },
  instructions: { fontFamily: 'HindSiliguri_400Regular', fontSize: 15, lineHeight: 23 },
  input: { minHeight: 48, borderRadius: 13, borderWidth: 1, paddingHorizontal: 14, fontFamily: 'HindSiliguri_400Regular', fontSize: 15 },
  error: { fontFamily: 'HindSiliguri_500Medium', fontSize: 14, lineHeight: 21 },
  submit: { minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  submitText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 16, lineHeight: 25 },
});
