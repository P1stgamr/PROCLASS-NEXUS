import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, TextInput, View, type TextInputProps } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getGetAdAdminQueryKey,
  saveAd,
  saveAdCampaign,
  saveAdGate,
  useGetAdAdmin,
  type AdCampaignItem,
  type AdItem,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { apiErrorMessage } from '@/lib/apiError';
import { Chip, EmptyState, GlassCard, PrimaryButton, SectionHeader } from '@/components/UI';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';

const SECTION_NAMES: Record<string, string> = {
  courses: 'Course তালিকা',
  course: 'Course-এর ভেতর',
  competitions: 'Competitions',
  ai: 'AI Assistant',
  leaderboard: 'Leaderboard',
};
const emptyAd = { id: 'new', title: '', imageUrl: '', linkUrl: '', seconds: '15' };
const emptyCampaign = { id: 'new', title: '', goalType: 'ads' as 'ads' | 'exams', goal: '5', rewardCoins: '10', days: '7' };
const whole = (value: string, min: number, max: number) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= min && number <= max ? number : null;
};

function Field({ label, ...props }: TextInputProps & { label: string }) {
  const colors = useColors();
  return (
    <View style={{ gap: 4 }}>
      <Text style={[styles.meta, { color: colors.mutedForeground }]}>{label}</Text>
      <TextInput {...props} style={[styles.input, { backgroundColor: colors.input, color: colors.foreground }]} />
    </View>
  );
}

export default function AdManageScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { currentUser } = useAuth();
  const query = useGetAdAdmin({
    query: { queryKey: [...getGetAdAdminQueryKey(), currentUser?.uid], enabled: Boolean(currentUser), retry: false },
  });
  const [ad, setAd] = useState(emptyAd);
  const [campaign, setCampaign] = useState(emptyCampaign);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const text = { color: colors.foreground };
  const page = { flex: 1, backgroundColor: colors.background };

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setMessage('');
    try {
      await action();
      setMessage('Save হয়েছে।');
      await query.refetch();
      return true;
    } catch (error) {
      setMessage(apiErrorMessage(error));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const submitAd = async () => {
    const seconds = whole(ad.seconds, 5, 120);
    if (!ad.title.trim() || seconds === null) return setMessage('নাম দিন; সময় ৫ থেকে ১২০ সেকেন্ড।');
    const saved = await run(() =>
      saveAd(ad.id, {
        title: ad.title.trim(),
        imageUrl: ad.imageUrl.trim(),
        linkUrl: ad.linkUrl.trim(),
        seconds,
        active: ad.id === 'new' || (query.data?.ads.find((item) => item.id === ad.id)?.active ?? true),
      }),
    );
    if (saved) setAd(emptyAd);
  };

  const submitCampaign = async () => {
    const goal = whole(campaign.goal, 1, 1000);
    const rewardCoins = whole(campaign.rewardCoins, 1, 10000);
    const days = whole(campaign.days, 0, 365);
    if (!campaign.title.trim() || goal === null || rewardCoins === null || days === null) {
      return setMessage('নাম, target (১-১০০০), coin (১-১০০০০) ও দিন (০-৩৬৫) ঠিক করে দিন।');
    }
    const saved = await run(() =>
      saveAdCampaign(campaign.id, {
        title: campaign.title.trim(),
        goalType: campaign.goalType,
        goal,
        rewardCoins,
        endsAt: days ? Date.now() + days * 86_400_000 : 0,
        active: true,
      }),
    );
    if (saved) setCampaign(emptyCampaign);
  };

  const toggleAd = ({ id, ...item }: AdItem, active: boolean) => void run(() => saveAd(id, { ...item, active }));
  const toggleCampaign = ({ id, ...item }: AdCampaignItem, active: boolean) =>
    void run(() => saveAdCampaign(id, { ...item, active }));

  if (!query.data) {
    return (
      <View style={[page, styles.center]}>
        {query.isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <EmptyState icon="shield" title={query.isError ? apiErrorMessage(query.error) : 'Sign in করুন'} />
        )}
      </View>
    );
  }

  return (
    <KeyboardAwareScrollViewCompat
      style={page}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 34 }]}
      keyboardShouldPersistTaps="handled"
      bottomOffset={30}
    >
      {message ? <Text style={[styles.label, { color: colors.gold }]}>{message}</Text> : null}

      <SectionHeader title="কোথায় কয়টা ad" />
      {query.data.gates.map((gate) => {
        const save = (required: number, unlockHours: number) =>
          run(() => saveAdGate(gate.section, { required, unlockHours }));
        return (
          <GlassCard key={gate.section} style={styles.stack}>
            <View style={styles.row}>
              <Text style={[styles.label, text, { flex: 1 }]}>{SECTION_NAMES[gate.section] ?? gate.section}</Text>
              <Pressable accessibilityLabel="Ad কমান" disabled={busy || gate.required === 0} style={styles.iconButton} onPress={() => save(gate.required - 1, gate.unlockHours)}>
                <Feather name="minus" size={18} color={colors.foreground} />
              </Pressable>
              <Text style={[styles.label, text]}>{gate.required}</Text>
              <Pressable accessibilityLabel="Ad বাড়ান" disabled={busy || gate.required === 10} style={styles.iconButton} onPress={() => save(gate.required + 1, gate.unlockHours)}>
                <Feather name="plus" size={18} color={colors.foreground} />
              </Pressable>
            </View>
            {gate.required > 0 ? (
              <View style={styles.chips}>
                {[1, 6, 24, 168].map((hours) => (
                  <Chip key={hours} label={hours === 168 ? '৭ দিন খোলা' : `${hours} ঘণ্টা খোলা`} active={gate.unlockHours === hours} onPress={() => void save(gate.required, hours)} />
                ))}
              </View>
            ) : null}
          </GlassCard>
        );
      })}
      <Text style={[styles.meta, { color: colors.mutedForeground }]}>
        পরীক্ষার ad সংখ্যা “Exam পরিচালনা” থেকে ঠিক করুন। কোনো ad চালু না থাকলে সব তালা খোলা থাকবে।
      </Text>

      <SectionHeader title={ad.id === 'new' ? 'নতুন ad' : 'Ad সম্পাদনা'} />
      <GlassCard style={styles.stack}>
        <Field label="নাম" value={ad.title} onChangeText={(title) => setAd({ ...ad, title })} />
        <Field label="ছবির link (https)" value={ad.imageUrl} autoCapitalize="none" onChangeText={(imageUrl) => setAd({ ...ad, imageUrl })} />
        <Field label="অন্য site-এর link (ঐচ্ছিক)" value={ad.linkUrl} autoCapitalize="none" onChangeText={(linkUrl) => setAd({ ...ad, linkUrl })} />
        <Field label="কত সেকেন্ড" value={ad.seconds} keyboardType="number-pad" onChangeText={(seconds) => setAd({ ...ad, seconds })} />
        <PrimaryButton title="Ad save করুন" loading={busy} onPress={submitAd} />
      </GlassCard>
      {query.data.ads.map((item) => (
        <GlassCard key={item.id} style={styles.row}>
          <Text style={[styles.label, text, { flex: 1 }]}>{item.title}</Text>
          <Pressable accessibilityLabel="সম্পাদনা" style={styles.iconButton} onPress={() => setAd({ ...item, seconds: String(item.seconds) })}>
            <Feather name="edit-2" size={17} color={colors.secondary} />
          </Pressable>
          <Switch disabled={busy} value={item.active} onValueChange={(on) => toggleAd(item, on)} />
        </GlassCard>
      ))}

      <SectionHeader title={campaign.id === 'new' ? 'নতুন campaign' : 'Campaign সম্পাদনা'} />
      <GlassCard style={styles.stack}>
        <Field label="নাম" value={campaign.title} onChangeText={(title) => setCampaign({ ...campaign, title })} />
        <View style={styles.chips}>
          <Chip label="Ad দেখার target" active={campaign.goalType === 'ads'} onPress={() => setCampaign({ ...campaign, goalType: 'ads' })} />
          <Chip label="পরীক্ষা দেওয়ার task" active={campaign.goalType === 'exams'} onPress={() => setCampaign({ ...campaign, goalType: 'exams' })} />
        </View>
        <Field label="কতটি" value={campaign.goal} keyboardType="number-pad" onChangeText={(goal) => setCampaign({ ...campaign, goal })} />
        <Field label="পুরস্কার (coin)" value={campaign.rewardCoins} keyboardType="number-pad" onChangeText={(rewardCoins) => setCampaign({ ...campaign, rewardCoins })} />
        <Field label="আজ থেকে কত দিন (০ = শেষ নেই)" value={campaign.days} keyboardType="number-pad" onChangeText={(days) => setCampaign({ ...campaign, days })} />
        <PrimaryButton title="Campaign save করুন" loading={busy} onPress={submitCampaign} />
      </GlassCard>
      {query.data.campaigns.map((item) => (
        <GlassCard key={item.id} style={styles.row}>
          <Text style={[styles.label, text, { flex: 1 }]}>{item.title}</Text>
          <Pressable
            accessibilityLabel="সম্পাদনা"
            style={styles.iconButton}
            onPress={() =>
              setCampaign({
                id: item.id,
                title: item.title,
                goalType: item.goalType,
                goal: String(item.goal),
                rewardCoins: String(item.rewardCoins),
                days: item.endsAt ? String(Math.max(0, Math.ceil((item.endsAt - Date.now()) / 86_400_000))) : '0',
              })
            }
          >
            <Feather name="edit-2" size={17} color={colors.secondary} />
          </Pressable>
          <Switch disabled={busy} value={item.active} onValueChange={(on) => toggleCampaign(item, on)} />
        </GlassCard>
      ))}
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { padding: 18, gap: 12 },
  stack: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { minHeight: 46, borderRadius: 12, paddingHorizontal: 13, fontFamily: 'HindSiliguri_400Regular', fontSize: 15 },
  label: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 14, lineHeight: 21 },
  meta: { fontFamily: 'HindSiliguri_400Regular', fontSize: 13, lineHeight: 20 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
