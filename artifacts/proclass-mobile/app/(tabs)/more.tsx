import React from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { ListGroup, ListRow, ScreenHeader, SectionHeader, type Tone } from '@/components/UI';
import { SignOutAction } from '@/components/SignOutAction';

type Destination = {
  title: string;
  detail: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  route: string;
  roles?: string[];
};
import { isConfiguredSuperAdmin } from '@/lib/roles';

const SECTIONS: { title: string; items: Destination[] }[] = [
  {
    title: 'পড়াশোনা',
    items: [
      { title: 'Study Hub ও Quiz', detail: 'সব quiz ও Model Test এক জায়গায়', icon: 'book-open', route: '/web/study', roles: ['student'] },
      { title: 'Premium পরীক্ষা', detail: 'Payment, পরীক্ষায় প্রবেশ ও ফলাফল', icon: 'award', route: '/web/premium-exams', roles: ['student'] },
      { title: 'Programming অনুশীলন', detail: 'Coding problem, editor ও hint', icon: 'code', route: '/web/programming', roles: ['student'] },
      { title: 'Assignment জমা', detail: 'আপনার কাজ upload করুন', icon: 'upload', route: '/web/upload', roles: ['student'] },
    ],
  },
  {
    title: 'কমিউনিটি',
    items: [
      { title: 'কমিউনিটি', detail: 'Teacher আবেদন ও কমিউনিটি tools', icon: 'users', route: '/community' },
      { title: 'কমিউনিটি চ্যাট', detail: 'পড়াশোনা ও coding channel', icon: 'message-circle', route: '/chat', roles: ['student'] },
      { title: 'প্রতিযোগিতা', detail: 'চলমান ও আসন্ন আয়োজনে যোগ দিন', icon: 'flag', route: '/competitions', roles: ['student'] },
    ],
  },
  {
    title: 'অ্যাকাউন্ট',
    items: [
      { title: 'প্রোফাইল ও ওয়ালেট', detail: 'Coin balance ও withdrawal', icon: 'user', route: '/account' },
      { title: 'Membership plan', detail: 'Plan দেখুন ও upgrade-এর অনুরোধ করুন', icon: 'star', route: '/membership', roles: ['student'] },
      { title: 'উপহার', detail: 'উপহার পাওয়া coin দেখুন', icon: 'gift', route: '/gifts', roles: ['student'] },
      { title: 'নোটিফিকেশন', detail: 'Account ও প্রতিযোগিতার update', icon: 'bell', route: '/notifications' },
      { title: 'Profile ও Settings', detail: 'Profile, privacy ও account security', icon: 'settings', route: '/settings' },
      { title: 'Privacy Policy', detail: 'আপনার তথ্য কীভাবে ব্যবহার হয়', icon: 'lock', route: '/web/privacy' },
      { title: 'Account deletion request', detail: 'Account ও ব্যক্তিগত তথ্য মুছতে নির্দেশনা', icon: 'trash-2', route: '/web/delete-account' },
      { title: 'Super Admin panel', detail: 'App-এর সব কিছু নিয়ন্ত্রণ', icon: 'sliders', route: '/super-admin' },
      { title: 'Admin পরিচালনা', detail: 'শুধু অনুমোদিত admin-এর জন্য', icon: 'shield', route: '/admin', roles: ['admin', 'super_admin', 'owner'] },
    ],
  },
];

const SECTION_TONES: Tone[] = ['marigold', 'coral', 'jade'];

const ROLE_LABELS: Record<string, string> = {
  student: 'শিক্ষার্থী',
  teacher: 'শিক্ষক',
  moderator: 'Moderator',
  admin: 'Admin',
  super_admin: 'Super Admin',
  owner: 'Owner',
};

export default function MoreScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { userProfile, currentUser } = useAuth();
  const isSuperAdmin = isConfiguredSuperAdmin(currentUser?.uid);
  const role = String(userProfile?.role || 'student').toLowerCase().replace(/[\s-]+/g, '_');
  const sections = SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => {
      if (item.route === '/super-admin' || item.route === '/admin') return isSuperAdmin;
      return !item.roles || item.roles.includes(role);
    }),
  })).filter((section) => section.items.length > 0);
  const topInset = Platform.OS === 'web' ? 67 : insets.top;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, { paddingTop: topInset + 16, paddingBottom: 116 }]}
    >
      <ScreenHeader title="আরও" subtitle="পড়াশোনা, কমিউনিটি ও account-এর সব tools" />
      {userProfile ? (
        <View style={[styles.rolePill, { backgroundColor: colors.paper }]}>
          <Feather name="user-check" size={15} color={colors.paperForeground} />
          <Text style={[styles.roleText, { color: colors.paperForeground }]}>
            {ROLE_LABELS[role] ?? role.replaceAll('_', ' ')}
          </Text>
        </View>
      ) : null}
      {currentUser ? (
        <View style={styles.accountAccess}>
          <SectionHeader title="Account access" />
          <ListGroup>
            <SignOutAction />
          </ListGroup>
        </View>
      ) : null}

      {sections.map((section) => (
        <View key={section.title}>
          <SectionHeader title={section.title} />
          <ListGroup>
            {section.items.map((item) => (
              <ListRow
                key={item.route}
                testID={`more-${item.route.replaceAll('/', '-')}`}
                icon={item.icon}
                tone={SECTION_TONES[SECTIONS.findIndex((entry) => entry.title === section.title)]}
                title={item.title}
                subtitle={item.detail}
                onPress={() => router.push(item.route as never)}
              />
            ))}
          </ListGroup>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 18, gap: 26 },
  accountAccess: { gap: 4 },
  rolePill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  roleText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 13, lineHeight: 20, textTransform: 'capitalize' },
});
