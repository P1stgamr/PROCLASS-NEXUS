import React from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { isMobileAdmin, isMobileSuperAdmin, normalizeMobileRole } from '@/lib/roles';
import { EmptyState, GlassCard } from '@/components/UI';

const SECTIONS = [
  { label: 'Dashboard', detail: 'Operational overview and pending items', icon: 'grid' as const },
  { label: 'Courses and exams', detail: 'Publish courses and manage exam content', icon: 'book-open' as const },
  { label: 'Tasks and question bank', detail: 'Manage learning activities and MCQs', icon: 'check-square' as const },
  { label: 'Community applications', detail: 'Review community and payout requests', icon: 'users' as const },
  { label: 'Notifications', detail: 'Send announcements to users', icon: 'bell' as const },
  { label: 'User management', detail: 'Review accounts and access roles', icon: 'user-check' as const, superOnly: true },
  { label: 'Membership and payments', detail: 'Manage plans, requests, and withdrawals', icon: 'credit-card' as const, superOnly: true },
  { label: 'Gifts and rewards', detail: 'Issue student gifts and XP', icon: 'gift' as const, superOnly: true },
  { label: 'Analytics and audit logs', detail: 'Review platform activity and history', icon: 'bar-chart-2' as const, superOnly: true },
  { label: 'Platform settings and ads', detail: 'Configure site-wide controls', icon: 'sliders' as const, superOnly: true },
];

export default function AdminScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser, userProfile, loading } = useAuth();
  const role = normalizeMobileRole(userProfile?.role);
  const allowed = isMobileAdmin(role);
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  if (loading) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><ActivityIndicator size="large" color={colors.primary} /></View>;
  if (!currentUser) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon="lock" title="Sign in required" actionLabel="Sign in" onAction={() => router.push('/auth')} /></View>;
  if (!allowed) return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon="shield" title="Access denied" subtitle="Your account does not have administrator access." actionLabel="Go back" onAction={() => router.back()} /></View>;
  const superAdmin = isMobileSuperAdmin(role);

  return (
    <ScrollView style={[styles.root, { backgroundColor: colors.background }]} contentContainerStyle={[styles.content, { paddingTop: topInset + 14, paddingBottom: (Platform.OS === 'web' ? 34 : insets.bottom) + 24 }]}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.back}><Feather name="arrow-left" size={20} color={colors.foreground} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.foreground }]}>Admin workspace</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{role.replaceAll('_', ' ')}</Text>
        </View>
        <View style={[styles.shield, { backgroundColor: colors.destructiveSoft }]}><Feather name="shield" size={18} color={colors.destructive} /></View>
      </View>

      {superAdmin ? (
        <GlassCard testID="btn-super-admin" style={styles.sectionItem} onPress={() => router.push('/super-admin' as never)}>
          <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}><Feather name="sliders" size={16} color={colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.itemTitle, { color: colors.foreground }]}>Super Admin panel</Text>
            <Text style={[styles.itemDetail, { color: colors.mutedForeground }]}>App-এর ভেতর থেকেই পরিচালনা করুন</Text>
          </View>
          <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
        </GlassCard>
      ) : null}

      <GlassCard style={styles.webNotice}>
        <Text style={[styles.noticeTitle, { color: colors.foreground }]}>Full management tools</Text>
        <Text style={[styles.noticeText, { color: colors.mutedForeground }]}>The website provides the complete administration workspace. It opens in a secure browser and may ask you to sign in again.</Text>
        <Pressable testID="btn-admin-open-web" onPress={() => router.push('/web/admin' as never)} style={[styles.openButton, { backgroundColor: colors.primary }]}>
          <Feather name="external-link" size={15} color={colors.primaryForeground} />
          <Text style={[styles.openButtonText, { color: colors.primaryForeground }]}>Open full admin panel</Text>
        </Pressable>
      </GlassCard>

      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Available management areas</Text>
      <View style={styles.sectionList}>
        {SECTIONS.filter((section) => !section.superOnly || superAdmin).map((section) => (
          <GlassCard key={section.label} style={styles.sectionItem} onPress={() => router.push('/web/admin' as never)}>
            <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}><Feather name={section.icon} size={16} color={colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.itemTitle, { color: colors.foreground }]}>{section.label}</Text>
              <Text style={[styles.itemDetail, { color: colors.mutedForeground }]}>{section.detail}</Text>
            </View>
            <Feather name="external-link" size={13} color={colors.mutedForeground} />
          </GlassCard>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 18, gap: 13 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 5, minHeight: 54 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'AnekBangla_700Bold', fontSize: 22, lineHeight: 31 },
  subtitle: { fontFamily: 'HindSiliguri_400Regular', fontSize: 12, lineHeight: 18, marginTop: 3, textTransform: 'capitalize' },
  shield: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  webNotice: { gap: 11, borderRadius: 19 },
  noticeTitle: { fontFamily: 'AnekBangla_700Bold', fontSize: 16, lineHeight: 24 },
  noticeText: { fontFamily: 'HindSiliguri_400Regular', fontSize: 13, lineHeight: 20 },
  openButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14 },
  openButtonText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 13, lineHeight: 20 },
  sectionTitle: { fontFamily: 'AnekBangla_700Bold', fontSize: 16, lineHeight: 24, marginTop: 7 },
  sectionList: { gap: 10 },
  sectionItem: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 11, padding: 13, borderRadius: 17 },
  icon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 13, lineHeight: 20 },
  itemDetail: { fontFamily: 'HindSiliguri_400Regular', fontSize: 12, lineHeight: 18, marginTop: 3 },
});
