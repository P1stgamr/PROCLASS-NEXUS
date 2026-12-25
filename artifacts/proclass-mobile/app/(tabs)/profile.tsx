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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { equalTo, off, onValue, orderByChild, push, query, ref } from 'firebase/database';
import { db, DEFAULT_COIN_TO_TAKA_RATE } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { isMobileStudent } from '@/lib/roles';
import { ArtPatch } from '@/components/Kantha';
import { art } from '@/constants/art';
import { EmptyState, GlassCard, ListRow, PrimaryButton, ScreenHeader, SectionHeader } from '@/components/UI';
import { AccountDeletionAction } from '@/components/AccountDeletionAction';

const WITHDRAW_STATUS: Record<string, string> = {
  pending: 'অপেক্ষমাণ',
  approved: 'অনুমোদিত',
  rejected: 'বাতিল',
};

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
      setFeedback('ন্যূনতম ১০০ coin এবং সঠিক বিকাশ নম্বর দিন।');
      return;
    }
    if (amount > coins) {
      setFeedback('পর্যাপ্ত coin balance নেই।');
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
      setFeedback('Withdrawal-এর অনুরোধ পাঠানো হয়েছে।');
    } catch (err: any) {
      setFeedback(err?.message || 'অনুরোধ পাঠানো যায়নি।');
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
          { paddingTop: topInset + 16, paddingBottom: 116 },
        ]}
        keyboardShouldPersistTaps="handled"
        bottomOffset={64}
      >
        <ScreenHeader title="প্রোফাইল ও ওয়ালেট" subtitle="আপনার তথ্য, coin balance ও withdrawal" />

        {!currentUser ? (
          <EmptyState
            icon="user"
            image={art.wallet}
            title="ওয়ালেট দেখতে sign in করুন"
            subtitle="আপনার coin, প্রোফাইল ও withdrawal এক জায়গায়।"
            actionLabel="Sign in"
            onAction={() => router.push('/auth')}
          />
        ) : !isStudent ? (
          <EmptyState
            icon="shield"
            title="ওয়ালেট শুধু student account-এর জন্য"
                        actionLabel="কমিউনিটিতে যান"
            onAction={() => router.push('/community' as never)}
          />
        ) : (
          <View style={styles.stack}>
            {/* Profile Card */}
            <View style={styles.identity}>
              <View style={styles.profileRow}>
                <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
                  <Text style={[styles.avatarText, { color: colors.accentForeground }]}>
                    {(userProfile?.name || 'S').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: colors.foreground }]}>
                    {userProfile?.name || 'শিক্ষার্থী'}
                  </Text>
                  <Text style={[styles.email, { color: colors.mutedForeground }]}>
                    {userProfile?.email || currentUser.email}
                  </Text>
                  <Text style={[styles.meta, { color: colors.secondary }]}>
                    {userProfile?.grade ? `Class ${userProfile.grade}` : 'শিক্ষার্থী'}
                    {userProfile?.userNo ? ` · ${userProfile.userNo}` : ''}
                  </Text>
                </View>
              </View>
            </View>

            {/* Wallet Summary */}
            <ArtPatch source={art.wallet} style={styles.wallet}>
              <View style={styles.walletCopy}>
                <Text style={[styles.walletLabel, { color: colors.foreground }]}>বর্তমান balance</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.walletValue, { color: colors.primary }]}>
                  {coins.toLocaleString()}
                </Text>
                <Text style={[styles.walletTaka, { color: colors.foreground }]}>
                  coin ≈ ৳{(coins / coinToTakaRate).toFixed(2)}
                </Text>
                <Text style={[styles.walletSub, { color: colors.foreground }]}>
                  {coinToTakaRate} coin = ৳1{'\n'}মোট আয়: {totalEarned.toLocaleString()}
                </Text>
              </View>
            </ArtPatch>

            {/* bKash Withdrawal Form */}
            <SectionHeader title="বিকাশে withdrawal" />
            <GlassCard style={{ gap: 10 }}>
              <TextInput
                accessibilityLabel="বিকাশ নম্বর"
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
                accessibilityLabel="Coin-এর পরিমাণ"
                value={withdrawAmount}
                onChangeText={setWithdrawAmount}
                placeholder="পরিমাণ (ন্যূনতম 100 coin)"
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
                title="অনুরোধ পাঠান"
                icon="arrow-up-right"
                loading={submitting}
                onPress={submitWithdraw}
              />
            </GlassCard>

            {/* Recent Withdrawals */}
            {withdrawRequests.length > 0 ? (
              <View style={{ marginTop: 6 }}>
                <SectionHeader title="সাম্প্রতিক withdrawal" />
                <View style={styles.stack}>
                  {withdrawRequests.slice(0, 5).map((item) => {
                    const reqRate = Number(item.coinToTakaRate) > 0 ? Number(item.coinToTakaRate) : coinToTakaRate;
                    const statusColor =
                      item.status === 'approved'
                        ? colors.success
                        : item.status === 'rejected'
                          ? colors.destructive
                          : colors.gold;
                    return (
                      <ListRow
                        key={item.id}
                        icon="arrow-up-right"
                        title={String(item.bkashNumber ?? '')}
                        subtitle={`${item.amount} coin · ৳${(Number(item.amount || 0) / reqRate).toFixed(2)}`}
                        trailing={
                          <Text style={[styles.statusText, { color: statusColor }]}>
                            {WITHDRAW_STATUS[item.status] ?? item.status}
                          </Text>
                        }
                      />
                    );
                  })}
                </View>
              </View>
            ) : null}

            <ListRow
              destructive
              icon="log-out"
              title="Sign out"
              onPress={() => {
                if (Platform.OS === 'web') {
                  signOut();
                } else {
                  Alert.alert('Sign out', 'আপনি কি sign out করতে চান?', [
                    { text: 'না', style: 'cancel' },
                    { text: 'Sign out', style: 'destructive', onPress: () => signOut() },
                  ]);
                }
              }}
            />
          </View>
        )}
        {currentUser ? <AccountDeletionAction /> : null}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 18, gap: 18 },
  stack: { gap: 14 },
  identity: { paddingVertical: 4 },
  wallet: { marginBottom: 14 },
  walletCopy: { width: '56%' },
  walletTaka: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 17, lineHeight: 26 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 30, lineHeight: 42 },
  name: { fontFamily: 'AnekBangla_700Bold', fontSize: 23, lineHeight: 34 },
  email: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21, marginTop: 2 },
  meta: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 13, lineHeight: 20, marginTop: 4 },
  walletLabel: { fontFamily: 'HindSiliguri_500Medium', fontSize: 15, lineHeight: 23 },
  walletValue: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 46, lineHeight: 64 },
  walletSub: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 22, marginTop: 8 },
  input: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: 'HindSiliguri_400Regular',
    fontSize: 15,
  },
  rateHint: { fontFamily: 'HindSiliguri_500Medium', fontSize: 13, lineHeight: 20 },
  statusText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 13, lineHeight: 20 },
});
