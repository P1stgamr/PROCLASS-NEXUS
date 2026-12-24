import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getGetExamCatalogQueryKey, useGetExamCatalog, type ExamSummary } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { isMobileStudent } from '@/lib/roles';
import { apiErrorMessage } from '@/lib/apiError';
import { Chip, EmptyState, GlassCard } from '@/components/UI';

const FILTERS = [
  { id: 'practice', label: 'বিষয়ভিত্তিক', kinds: ['practice'] },
  { id: 'model', label: 'Model Test', kinds: ['model', 'daily', 'mobile'] },
  { id: 'premium', label: 'Premium', kinds: ['premium'] },
];

function statusOf(exam: ExamSummary) {
  const now = Date.now();
  if (exam.hidden) return { label: 'বন্ধ রাখা', open: false };
  if (exam.endTime && exam.endTime < now) return { label: 'শেষ', open: false };
  if (exam.startTime && exam.startTime > now) return { label: 'শীঘ্রই', open: false };
  if (exam.locked) return { label: `৳${exam.entryFee}`, open: true };
  if (exam.requiredAds > 0) return { label: `Ad ×${exam.requiredAds}`, open: true };
  return { label: 'শুরু করুন', open: true };
}

export default function PracticeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const isStudent = isMobileStudent(userProfile?.role);
  const params = useLocalSearchParams<{ filter?: string }>();
  const [filter, setFilter] = useState('practice');
  const catalog = useGetExamCatalog({
    query: { queryKey: [...getGetExamCatalogQueryKey(), currentUser?.uid], enabled: Boolean(currentUser) },
  });
  const { refetch } = catalog;

  useFocusEffect(
    useCallback(() => {
      if (params.filter && FILTERS.some((item) => item.id === params.filter)) {
        setFilter(params.filter);
        router.setParams({ filter: '' });
      }
      if (currentUser) refetch();
    }, [currentUser, refetch, params.filter, router]),
  );

  const kinds = FILTERS.find((item) => item.id === filter)!.kinds;
  const exams = (catalog.data?.exams ?? []).filter((exam) => kinds.includes(exam.kind));
  const topInset = Platform.OS === 'web' ? 67 : insets.top;

  const open = (exam: ExamSummary) => {
    if (exam.locked) router.push('/web/premium-exams' as never);
    else router.push({ pathname: '/exam/[id]', params: { id: exam.id, kind: exam.kind } });
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingTop: topInset + 16, paddingBottom: 116 }]}
      refreshControl={
        <RefreshControl refreshing={catalog.isRefetching} onRefresh={() => void refetch()} tintColor={colors.primary} />
      }
    >
      <View>
        <Text style={[styles.title, { color: colors.foreground }]}>পরীক্ষা</Text>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>অনুশীলন করুন, নিজের প্রস্তুতি যাচাই করুন</Text>
      </View>

      {catalog.data?.canCreate ? (
        <GlassCard testID="btn-manage-exams" style={styles.row} onPress={() => router.push('/exam-manage' as never)}>
          <View style={[styles.icon, { backgroundColor: colors.goldSoft }]}>
            <Feather name="sliders" size={18} color={colors.gold} />
          </View>
          <Text style={[styles.cardTitle, { color: colors.foreground, flex: 1 }]}>Exam পরিচালনা</Text>
          <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
        </GlassCard>
      ) : null}

      {!currentUser ? (
        <EmptyState icon="lock" title="পরীক্ষা দিতে sign in করুন" actionLabel="Sign in" onAction={() => router.push('/auth')} />
      ) : !isStudent ? (
        <EmptyState icon="shield" title="পরীক্ষা শুধু student account-এর জন্য" />
      ) : (
        <>
          <GlassCard testID="btn-campaigns" style={styles.row} onPress={() => router.push('/campaigns' as never)}>
            <View style={[styles.icon, { backgroundColor: colors.successSoft }]}>
              <Feather name="gift" size={18} color={colors.success} />
            </View>
            <Text style={[styles.cardTitle, { color: colors.foreground, flex: 1 }]}>Campaign ও পুরস্কার</Text>
            <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
          </GlassCard>
          <View style={styles.chips}>
            {FILTERS.map((item) => (
              <Chip key={item.id} label={item.label} active={filter === item.id} onPress={() => setFilter(item.id)} />
            ))}
          </View>
          {catalog.isLoading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
          ) : catalog.isError ? (
            <EmptyState
              icon="wifi-off"
              title="পরীক্ষার তালিকা আনা যায়নি"
              subtitle={apiErrorMessage(catalog.error)}
              actionLabel="আবার চেষ্টা"
              onAction={() => refetch()}
            />
          ) : exams.length === 0 ? (
            <EmptyState icon="inbox" title="এখনো কোনো পরীক্ষা নেই" />
          ) : (
            exams.map((exam) => {
              const status = statusOf(exam);
              return (
                <GlassCard
                  key={`${exam.kind}-${exam.id}`}
                  testID={`exam-${exam.kind}-${exam.id}`}
                  style={[styles.row, !status.open && styles.dim]}
                  onPress={status.open ? () => open(exam) : undefined}
                >
                  <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
                    <Feather name={exam.locked ? 'lock' : 'file-text'} size={18} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={[styles.cardTitle, { color: colors.foreground }]}>{exam.title}</Text>
                    <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                      {exam.questionCount} প্রশ্ন · {exam.durationMinutes} মিনিট
                    </Text>
                  </View>
                  <Text style={[styles.status, { color: status.open ? colors.secondary : colors.gold }]}>
                    {status.label}
                  </Text>
                </GlassCard>
              );
            })
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 18, gap: 12 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 28 },
  meta: { fontFamily: 'Inter_400Regular', fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dim: { opacity: 0.6 },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  status: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
});
