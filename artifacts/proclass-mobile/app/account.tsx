import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/UI';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import ProfileScreen from './(tabs)/profile';

export default function AccountScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { currentUser } = useAuth();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1 }}>
        <ProfileScreen />
      </View>
      {currentUser ? (
        <PrimaryButton
          testID="btn-edit-profile"
          title="Profile সম্পাদনা করুন"
          icon="edit-2"
          onPress={() => router.push('/edit-profile' as never)}
          style={{ marginHorizontal: 18, marginTop: 8, marginBottom: insets.bottom + 12 }}
        />
      ) : null}
    </View>
  );
}
