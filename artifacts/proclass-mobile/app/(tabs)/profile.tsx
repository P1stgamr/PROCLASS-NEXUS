import React, { useEffect, useState } from 'react';
import {
  Alert,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { equalTo, off, onValue, orderByChild, push, query, ref } from 'firebase/database';
import { db, DEFAULT_COIN_TO_TAKA_RATE } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { isMobileStudent } from '@/lib/roles';
import { EmptyState, GlassCard, PrimaryButton, SectionHeader } from '@/components/UI';

export default function ProfileWalletScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser, userProfile, signOut } = useAuth();
  const isStudent = isMobileStudent(userProfile?.role);
  const [coinToTakaRate, setCoinToTakaRate] = useState(DEFAULT_COIN_TO_TAKA_RATE);
  const [withdrawRequests, setWithdrawRequests] = useState<any[]>([]);
  const [bkashNumber, setBkashNumber] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    const settingsRef = ref(db, 'settings/coinToTakaRate');
    const unsubRate = onValue(
      settingsRef,
      (snap) => {
        const val = Number(snap.val());
        setCoinToTakaRate(Number.isFinite(val) && val > 0 ? val : DEFAULT_COIN_TO_TAKA_RATE);
      },
      () => undefined,
    );

    const wdRef = query(
      ref(db, 'withdrawRequests'),
      orderByChild('uid'),
      equalTo(currentUser.uid),
    );
    const unsubWd = onValue(
      wdRef,
      (snap) => {
        const val = snap.val() || {};
        const arr = Object.entries(val)
          .map(([id, item]: [string, any]) => ({ id, ...item }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setWithdrawRequests(arr);
      },
      () => undefined,
    );

    return () => {
      off(settingsRef);
      off(wdRef);
      unsubRate();
      unsubWd();
    };
  }, [currentUser]);

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const coins = Number(userProfile?.coins || 0);
  const totalEarned = Number(userProfile?.totalEarnedCoins || 0);

  const submitWithdraw = async () => {
    if (!currentUser) return;
    const amount = Number(withdrawAmount);
    if (!bkashNumber.trim() || !Number.isInteger(amount) || amount < 100) {
      setFeedback('ন্যূনতম ১০০ coins এবং সঠিক বিকাশ নম্বর দিন।');
      return;
    }
    if (amount > coins) {
      setFeedback('পর্যাপ্ত কয়েন ব্যালেন্স নেই।');
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await push(ref(db, 'withdrawRequests'), {
        uid: currentUser.uid,
        userName: userProfile?.name || 'Student',
        bkashNumber: bkashNumber.trim(),
        amount,
        coinToTakaRate,
        takaAmount: Number((amount / coinToTakaRate).toFixed(2)),
        status: 'pending',
        createdAt: Date.now(),
      });
      setBkashNumber('');
      setWithdrawAmount('');
      setFeedback('Withdrawal request পাঠানো হয়েছে।');
    } catch (err: any) {
      setFeedback(err?.message || 'Request পাঠানো যায়নি।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <KeyboardAwareScrollViewCompat
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingTop: topInset + 14, paddingBottom: 112 },
        ]}
        keyboardShouldPersistTaps="handled"
        bottomOffset={64}
      >
        <View style={styles.heading}>
          <Text style={[styles.eyebrow, { color: colors.secondary }]}>YOUR ACCOUNT</Text>
          <Text style={[styles.title, { color: colors.foreground }]}>Wallet & Profile</Text>
        </View>

        {!currentUser ? (
          <EmptyState
            icon="user"
            title="Sign in to access your wallet"
            subtitle="আপনার কয়েন, প্রোফাইল ও উইথড্রয়াল দেখতে সাইন ইন করুন।"
            actionLabel="Sign In / Sign Up"
            onAction={() => router.push('/auth')}
          />
        ) : !isStudent ? (
          <EmptyState
            icon="shield"
            title="Student wallet only"
            subtitle="Wallet balances and withdrawal requests are available to student accounts."
            actionLabel="Open community workspace"
            onAction={() => router.push('/community' as never)}
          />
        ) : (
          <View style={styles.stack}>
            {/* Profile Card */}
            <GlassCard>
              <View style={styles.profileRow}>
                <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
                  <Text style={[styles.avatarText, { color: colors.primary }]}>
                    {(userProfile?.name || 'S').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: colors.foreground }]}>
                    {userProfile?.name || 'Student'}
                  </Text>
                  <Text style={[styles.email, { color: colors.mutedForeground }]}>
                    {userProfile?.email || currentUser.email}
                  </Text>
                  <Text style={[styles.meta, { color: colors.secondary }]}>
                    {userProfile?.grade ? `Class ${userProfile.grade}` : 'Student'}
                    {userProfile?.userNo ? ` · ${userProfile.userNo}` : ''}
                  </Text>
                </View>
              </View>
            </GlassCard>

            {/* Wallet Summary */}
            <GlassCard style={{ borderColor: colors.primaryBorder }}>
              <Text style={[styles.walletLabel, { color: colors.mutedForeground }]}>
                AVAILABLE BALANCE
              </Text>
              <Text style={[styles.walletValue, { color: colors.foreground }]}>
                {coins.toLocaleString()} coins
              </Text>
              <Text style={[styles.walletSub, { color: colors.success }]}>
                ≈ ৳{(coins / coinToTakaRate).toFixed(2)} ({coinToTakaRate} coin = ৳1) · Total earned: {totalEarned.toLocaleString()}
              </Text>
            </GlassCard>

            {/* bKash Withdrawal Form */}
            <SectionHeader title="bKash Withdrawal" />
            <GlassCard style={{ gap: 10 }}>
              <TextInput
                accessibilityLabel="bKash phone number"
                value={bkashNumber}
                onChangeText={setBkashNumber}
                placeholder="আপনার বিকাশ নম্বর (01XXXXXXXXX)"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="phone-pad"
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.input,
                    borderColor: colors.borderSubtle,
                    color: colors.foreground,
                  },
                ]}
              />
              <TextInput
                accessibilityLabel="Withdrawal amount in coins"
                value={withdrawAmount}
                onChangeText={setWithdrawAmount}
                placeholder="পরিমাণ (ন্যূনতম 100 coins)"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="number-pad"
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.input,
                    borderColor: colors.borderSubtle,
                    color: colors.foreground,
                  },
                ]}
              />
              {withdrawAmount ? (
                <Text style={[styles.rateHint, { color: colors.secondary }]}>
                  ≈ ৳{((Number(withdrawAmount) || 0) / coinToTakaRate).toFixed(2)} ({coinToTakaRate} coin = ৳1)
                </Text>
              ) : null}
              {feedback ? (
                <Text style={[styles.rateHint, { color: colors.gold }]}>{feedback}</Text>
              ) : null}
              <PrimaryButton
                title="Request পাঠান"
                icon="arrow-up-right"
                loading={submitting}
                onPress={submitWithdraw}
              />
            </GlassCard>

            {/* Recent Withdrawals */}
            {withdrawRequests.length > 0 ? (
              <View style={{ marginTop: 6 }}>
                <SectionHeader title="Recent Withdrawals" />
                <View style={styles.stack}>
                  {withdrawRequests.slice(0, 5).map((item) => {
                    const reqRate = Number(item.coinToTakaRate) > 0 ? Number(item.coinToTakaRate) : coinToTakaRate;
                    return (
                      <GlassCard key={item.id} style={{ padding: 13 }}>
                        <View style={styles.rowBetween}>
                          <View>
                            <Text style={[styles.wdNum, { color: colors.foreground }]}>
                              {item.bkashNumber}
                            </Text>
                            <Text style={[styles.wdSub, { color: colors.mutedForeground }]}>
                              {item.amount} coins · ৳{(Number(item.amount || 0) / reqRate).toFixed(2)}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.statusPill,
                              {
                                backgroundColor:
                                  item.status === 'approved'
                                    ? colors.successSoft
                                    : item.status === 'rejected'
                                      ? colors.destructiveSoft
                                      : colors.goldSoft,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusText,
                                {
                                  color:
                                    item.status === 'approved'
                                      ? colors.success
                                      : item.status === 'rejected'
                                        ? colors.destructive
                                        : colors.gold,
                                },
                              ]}
                            >
                              {item.status}
                            </Text>
                          </View>
                        </View>
                      </GlassCard>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Sign Out */}
            <GlassCard
              onPress={() => {
                if (Platform.OS === 'web') {
                  signOut();
                } else {
                  Alert.alert('Sign Out', 'আপনি কি সাইন আউট করতে চান?', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Sign Out', style: 'destructive', onPress: () => signOut() },
                  ]);
                }
              }}
              style={{ borderColor: colors.destructiveSoft, marginTop: 8 }}
            >
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Feather name="log-out" size={18} color={colors.destructive} />
                  <Text style={[styles.signOutText, { color: colors.destructive }]}>
                    Sign Out
                  </Text>
                </View>
                <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
              </View>
            </GlassCard>
          </View>
        )}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 18 },
  heading: { marginBottom: 4 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.5, marginBottom: 5 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 24, letterSpacing: -0.45, marginBottom: 16 },
  stack: { gap: 12 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: 'Inter_700Bold', fontSize: 24 },
  name: { fontFamily: 'Inter_700Bold', fontSize: 17 },
  email: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 2 },
  meta: { fontFamily: 'Inter_600SemiBold', fontSize: 12, marginTop: 4 },
  walletLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 11, letterSpacing: 0.8 },
  walletValue: { fontFamily: 'Inter_700Bold', fontSize: 34, marginTop: 5, letterSpacing: -0.7 },
  walletSub: { fontFamily: 'Inter_500Medium', fontSize: 12, marginTop: 4 },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
  },
  rateHint: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wdNum: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  wdSub: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 2 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusText: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  signOutText: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
});
