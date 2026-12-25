import React from 'react';
import { Alert, Platform } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { ListRow } from '@/components/UI';

export function SignOutAction() {
  const { currentUser, signOut } = useAuth();
  if (!currentUser) return null;

  const showError = () => {
    const message = 'Sign out করা যায়নি। আবার চেষ্টা করুন।';
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.alert(message);
    } else {
      Alert.alert('Sign out', message);
    }
  };

  const finishSignOut = async () => {
    try {
      await signOut();
    } catch {
      showError();
    }
  };

  const confirmSignOut = () => {
    const message = 'আপনি কি এই account থেকে sign out করতে চান?';
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(message)) {
        void finishSignOut();
      }
      return;
    }

    Alert.alert('Sign out', message, [
      { text: 'না', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void finishSignOut() },
    ]);
  };

  return (
    <ListRow
      testID="btn-sign-out"
      destructive
      icon="log-out"
      title="Sign out"
      subtitle="এই device থেকে account নিরাপদে বন্ধ করুন"
      onPress={confirmSignOut}
    />
  );
}
