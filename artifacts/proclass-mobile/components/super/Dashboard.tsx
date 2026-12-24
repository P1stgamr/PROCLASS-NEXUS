import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useGetAdminOverview } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { apiErrorMessage } from '@/lib/apiError';
import { GlassCard, PrimaryButton, SectionHeader } from '@/components/UI';
import { styles } from './shared';

export function Dashboard() {
  const colors = useColors();
  const router = useRouter();
  const query = useGetAdminOverview();
  const text = { color: colors.foreground };
  const muted = { color: colors.mutedForeground };

  return (
    <View style={{ gap: 12 }}>
      {query.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {query.isError ? <Text style={[styles.label, { color: colors.destructive }]}>{apiErrorMessage(query.error)}</Text> : null}
      <View style={styles.wrap}>
        {query.data?.stats.map((stat) => (
          <GlassCard key={stat.label} style={{ width: '47%', flexGrow: 1 }}>
            <Text style={[styles.title, text]}>{stat.value}</Text>
            <Text style={[styles.meta, muted]}>{stat.label}</Text>
          </GlassCard>
        ))}
      </View>
      <PrimaryButton title="Exam পরিচালনা" icon="file-text" onPress={() => router.push('/exam-manage' as never)} />
      <PrimaryButton title="Ad ও Campaign" icon="gift" onPress={() => router.push('/ad-manage' as never)} />
      <PrimaryButton title="অন্য Academy-র course" icon="link" onPress={() => router.push('/partner-courses' as never)} />
      <SectionHeader title="সাম্প্রতিক কাজ" />
      {query.data?.logs.map((entry, index) => (
        <View key={index} style={styles.row}>
          <Text style={[styles.meta, text, { flex: 1 }]} numberOfLines={1}>
            {entry.action} · {entry.target}
          </Text>
          <Text style={[styles.meta, muted]}>{entry.date}</Text>
        </View>
      ))}
    </View>
  );
}
