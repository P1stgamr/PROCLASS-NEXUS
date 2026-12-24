import React from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { GlassCard, SectionHeader } from '@/components/UI';

type Destination = {
  title: string;
  detail: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  route: string;
  roles?: string[];
};

const DESTINATIONS: Destination[] = [
  { title: 'My account & wallet', detail: 'Profile, balance, and withdrawals', icon: 'user', route: '/account' },
  { title: 'Community chat', detail: 'Study and coding channels', icon: 'message-circle', route: '/chat', roles: ['student'] },
  { title: 'Competitions', detail: 'Join current and upcoming events', icon: 'award', route: '/competitions', roles: ['student'] },
  { title: 'Study hub and quizzes', detail: 'Open the full quiz and model-test library', icon: 'book-open', route: '/web/study', roles: ['student'] },
  { title: 'Submit learning work', detail: 'Open the assignment upload flow', icon: 'upload', route: '/web/upload', roles: ['student'] },
  { title: 'Programming practice', detail: 'Coding problems, editor, and hints', icon: 'code', route: '/web/programming', roles: ['student'] },
  { title: 'Premium exams', detail: 'Payments, exam access, and results', icon: 'award', route: '/web/premium-exams', roles: ['student'] },
  { title: 'Membership plans', detail: 'Compare plans and request an upgrade', icon: 'star', route: '/membership', roles: ['student'] },
  { title: 'Gifts', detail: 'View coins gifted to your account', icon: 'gift', route: '/gifts', roles: ['student'] },
  { title: 'Notifications', detail: 'Read account and contest updates', icon: 'bell', route: '/notifications' },
  { title: 'Privacy Policy', detail: 'Review how account and learning data are handled', icon: 'shield', route: '/web/privacy' },
  { title: 'Community workspace', detail: 'Teacher applications and community tools', icon: 'users', route: '/community' },
  { title: 'Admin management', detail: 'Role-restricted administration', icon: 'shield', route: '/admin', roles: ['admin', 'super_admin', 'owner'] },
  { title: 'Website profile & security', detail: 'Edit profile details and password', icon: 'settings', route: '/web/settings' },
];

export default function MoreScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { userProfile } = useAuth();
  const role = String(userProfile?.role || 'student').toLowerCase().replace(/[\s-]+/g, '_');
  const visible = DESTINATIONS.filter((item) => !item.roles || item.roles.includes(role));
  const topInset = Platform.OS === 'web' ? 67 : insets.top;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingTop: topInset + 18, paddingBottom: 116 }]}
    >
      <View style={styles.heading}>
        <Text style={[styles.eyebrow, { color: colors.secondary }]}>TASKMINT PRO</Text>
        <Text style={[styles.title, { color: colors.foreground }]}>Explore TaskMint</Text>
      </View>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        More learning, community, and account tools in one place.
      </Text>
        <View style={[styles.rolePill, { backgroundColor: colors.primarySoft }]}>
        <Feather name="shield" size={13} color={colors.secondary} />
        <Text style={[styles.roleText, { color: colors.secondary }]}>{role.replaceAll('_', ' ')}</Text>
      </View>

      <SectionHeader title="Your tools" />
      <View style={styles.list}>
        {visible.map((item) => (
          <GlassCard
            key={item.route}
            testID={`more-${item.route.replaceAll('/', '-')}`}
            onPress={() => router.push(item.route as never)}
            style={styles.item}
          >
            <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
              <Feather name={item.icon} size={18} color={colors.primary} />
            </View>
            <View style={styles.itemCopy}>
              <Text style={[styles.itemTitle, { color: colors.foreground }]}>{item.title}</Text>
              <Text style={[styles.itemDetail, { color: colors.mutedForeground }]}>{item.detail}</Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
          </GlassCard>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 18 },
  heading: { marginBottom: 2 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.5, marginBottom: 5 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 25, letterSpacing: -0.5 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19, marginTop: 5, marginBottom: 14 },
  rolePill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999, marginBottom: 24 },
  roleText: { fontFamily: 'Inter_600SemiBold', fontSize: 11, textTransform: 'capitalize' },
  list: { gap: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 76, borderRadius: 18 },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  itemCopy: { flex: 1, gap: 3 },
  itemTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  itemDetail: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
});
