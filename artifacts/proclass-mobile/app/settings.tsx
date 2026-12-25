import React from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccountDeletionAction } from '@/components/AccountDeletionAction';
import { EmptyState, ListGroup, ListRow, SectionHeader, StackHeader } from '@/components/UI';
import { SignOutAction } from '@/components/SignOutAction';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { isMobileStudent } from '@/lib/roles';

const ROLE_LABELS: Record<string, string> = {
  student: 'শিক্ষার্থী',
  teacher: 'শিক্ষক',
  moderator: 'Moderator',
  admin: 'Admin',
  super_admin: 'Super Admin',
  owner: 'Owner',
};

export default function AccountSettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const isStudent = isMobileStudent(userProfile?.role);
  const role = String(userProfile?.role || '').toLowerCase().replace(/[\s-]+/g, '_');
  const topInset = Platform.OS === 'web' ? 67 : insets.top;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topInset + 18, paddingBottom: (Platform.OS === 'web' ? 34 : insets.bottom) + 28 },
      ]}
    >
      <StackHeader
        title="Profile ও Settings"
        subtitle="আপনার account ও নিরাপত্তা এক জায়গায়"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/more'))}
      />

      {!currentUser ? (
        <EmptyState
          icon="lock"
          title="Settings দেখতে sign in করুন"
          subtitle="Sign in করলে profile, privacy ও security options দেখা যাবে।"
          actionLabel="Sign in"
          onAction={() => router.push('/auth')}
        />
      ) : (
        <>
          <View style={[styles.identity, { backgroundColor: colors.card, borderColor: colors.borderSubtle }]}>
            <View style={[styles.avatar, { backgroundColor: colors.accentSoft }]}>
              <Text style={[styles.avatarText, { color: colors.accent }]}>
                {(userProfile?.name || currentUser.email || 'P').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={styles.identityCopy}>
              <Text numberOfLines={1} style={[styles.name, { color: colors.foreground }]}>
                {userProfile?.name || 'PROCLASS NEXUS account'}
              </Text>
              <Text numberOfLines={1} style={[styles.email, { color: colors.mutedForeground }]}>
                {userProfile?.email || currentUser.email || ''}
              </Text>
              {role ? (
                <Text style={[styles.role, { color: colors.secondary }]}>
                  {ROLE_LABELS[role] || role.replaceAll('_', ' ')}
                </Text>
              ) : null}
            </View>
          </View>

          <View>
            <SectionHeader title="Profile" />
            <ListGroup>
              <ListRow
                testID="settings-edit-profile"
                icon="edit-3"
                title="Profile সম্পাদনা"
                subtitle="নাম, username, school ও class"
                onPress={() => router.push('/edit-profile')}
              />
              {isStudent ? (
                <ListRow
                  testID="settings-wallet"
                  icon="credit-card"
                  title="Coin ও wallet"
                  subtitle="Balance, withdrawal ও আগের অনুরোধ"
                  onPress={() => router.push('/account')}
                />
              ) : null}
            </ListGroup>
          </View>

          <View>
            <SectionHeader title="Privacy ও নিরাপত্তা" />
            <ListGroup>
              <ListRow
                testID="settings-password"
                icon="key"
                title="Password ও sign-in"
                subtitle="বর্তমান নিরাপদ sign-in settings খুলুন"
                onPress={() => router.push('/web/settings' as never)}
              />
              <ListRow
                testID="settings-privacy"
                icon="shield"
                title="Privacy Policy"
                subtitle="আপনার তথ্য ব্যবহারের নিয়ম দেখুন"
                onPress={() => router.push('/web/privacy' as never)}
              />
            </ListGroup>
            <View style={styles.deleteAction}>
              <AccountDeletionAction />
            </View>
          </View>

          <View>
            <SectionHeader title="Account access" />
            <ListGroup>
              <SignOutAction />
            </ListGroup>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 18, gap: 24 },
  identity: { borderWidth: 1, borderRadius: 22, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 25, lineHeight: 36 },
  identityCopy: { flex: 1, gap: 3 },
  name: { fontFamily: 'AnekBangla_700Bold', fontSize: 18, lineHeight: 26 },
  email: { fontFamily: 'HindSiliguri_400Regular', fontSize: 13, lineHeight: 19 },
  role: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 12, lineHeight: 18, textTransform: 'capitalize' },
  deleteAction: { marginTop: 12 },
});
