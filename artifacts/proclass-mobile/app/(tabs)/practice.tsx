import React, { useCallback, useState } from 'react';
import { Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getGetExamCatalogQueryKey, useGetExamCatalog, type ExamSummary } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { isMobileStudent } from '@/lib/roles';
import { apiErrorMessage } from '@/lib/apiError';
import { EmptyState, GlassCard, ListGroup, ListRow, Segments, SkeletonList } from '@/components/UI';
import { ArtPatch } from '@/components/Kantha';
import { art } from '@/constants/art';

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
      <ArtPatch source={art.exam}>
        <View style={styles.bannerCopy}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.foreground }]}>পরীক্ষা</Text>
          <Text style={[styles.lead, { color: colors.foreground }]}>অনুশীলন করুন, নিজের প্রস্তুতি যাচাই করুন</Text>
        </View>
      </ArtPatch>

      {catalog.data?.canCreate ? (
        <ListRow testID="btn-manage-exams" icon="sliders" title="Exam পরিচালনা" onPress={() => router.push('/exam-manage' as never)} />
      ) : null}

      {!currentUser ? (
        <EmptyState icon="lock" title="পরীক্ষা দিতে sign in করুন" actionLabel="Sign in" onAction={() => router.push('/auth')} />
      ) : !isStudent ? (
        <EmptyState icon="shield" title="পরীক্ষা শুধু student account-এর জন্য" />
      ) : (
        <>
          <ListGroup>
            <ListRow testID="btn-campaigns" icon="gift" tone="coral" title="Campaign ও পুরস্কার" onPress={() => router.push('/campaigns' as never)} />
          </ListGroup>
          <Segments
            options={FILTERS.map((item) => ({ value: item.id, label: item.label }))}
            value={filter}
            onChange={setFilter}
            style={styles.segments}
          />
          {catalog.isLoading ? (
            <SkeletonList rows={4} height={96} />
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
                  <View style={[styles.duration, { borderRightColor: colors.borderSubtle }]}>
                    <Text style={[styles.minutes, { color: colors.primary }]}>{exam.durationMinutes}</Text>
                    <Text style={[styles.unit, { color: colors.mutedForeground }]}>মিনিট</Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.cardTitle, { color: colors.foreground }]}>{exam.title}</Text>
                    <View style={styles.examFoot}>
                      <Text style={[styles.meta, { color: colors.mutedForeground, flex: 1 }]}>{exam.questionCount} প্রশ্ন</Text>
                      {exam.locked ? <Feather name="lock" size={14} color={colors.gold} /> : null}
                      <Text style={[styles.status, { color: status.open ? colors.secondary : colors.gold }]}>
                        {status.label}
                      </Text>
                    </View>
                  </View>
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
  bannerCopy: { width: '58%', minHeight: 122, justifyContent: 'center' },
  title: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 36, lineHeight: 51 },
  lead: { fontFamily: 'HindSiliguri_400Regular', fontSize: 15, lineHeight: 23 },
  meta: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21 },
  segments: { marginVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingLeft: 8 },
  dim: { opacity: 0.62 },
  duration: { width: 68, alignItems: 'center', borderRightWidth: 1 },
  minutes: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 28, lineHeight: 40 },
  unit: { fontFamily: 'HindSiliguri_400Regular', fontSize: 13, lineHeight: 20 },
  examFoot: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 17, lineHeight: 26 },
  status: { fontFamily: 'HindSiliguri_700Bold', fontSize: 14, lineHeight: 21 },
});
