import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { SUPER_ADMIN_UID } from '@/lib/roles';
import { Chip, EmptyState } from '@/components/UI';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Dashboard } from '@/components/super/Dashboard';
import { Users } from '@/components/super/Users';
import { Requests } from '@/components/super/Requests';
import { Content } from '@/components/super/Content';
import { Notify } from '@/components/super/Notify';
import { styles } from '@/components/super/shared';

const TABS = [
  { id: 'dashboard', label: 'Dashboard', View: Dashboard },
  { id: 'users', label: 'User', View: Users },
  { id: 'requests', label: 'অনুরোধ', View: Requests },
  { id: 'content', label: 'Content', View: Content },
  { id: 'notify', label: 'Notification', View: Notify },
];

export default function SuperAdminScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser } = useAuth();
  const [tab, setTab] = useState('dashboard');
  const page = { flex: 1, backgroundColor: colors.background };

  // The server enforces this too; this only avoids showing an empty panel.
  if (currentUser?.uid !== SUPER_ADMIN_UID) {
    return (
      <View style={[page, { alignItems: 'center', justifyContent: 'center' }]}>
        <EmptyState icon="shield" title="শুধু Super Admin-এর জন্য" actionLabel="ফিরে যান" onAction={() => router.replace('/(tabs)')} />
      </View>
    );
  }
  const Active = TABS.find((item) => item.id === tab)!.View;
  return (
    <KeyboardAwareScrollViewCompat
      style={page}
      contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: insets.bottom + 34 }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={30}
    >
      <View style={styles.wrap}>
        {TABS.map((item) => (
          <Chip key={item.id} label={item.label} active={tab === item.id} onPress={() => setTab(item.id)} />
        ))}
      </View>
      <Active />
    </KeyboardAwareScrollViewCompat>
  );
}
