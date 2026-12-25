import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const ALLOWED_PATHS = new Set([
  'admin',
  'community',
  'settings',
  'programming',
  'study',
  'practice',
  'premium-exams',
  'upload',
  'privacy',
  'delete-account',
]);

const PAGE_COPY: Record<string, string> = {
  admin: 'The administrator workspace opens in your browser. The website may ask you to sign in again.',
  community: 'The full community workspace opens in your browser. The website may ask you to sign in again.',
  settings: 'Profile and account settings open in your browser. The website may ask you to sign in again.',
  programming: 'Coding practice opens in your browser. The website may ask you to sign in again.',
  study: 'Quizzes and model tests open in your browser. The website may ask you to sign in again.',
  practice: 'The full exam center opens in your browser. The website may ask you to sign in again.',
  'premium-exams': 'Paid exam access and results open in your browser. The website may ask you to sign in again.',
  upload: 'The assignment upload form opens in your browser. The website may ask you to sign in again.',
  privacy: 'Read the PROCLASS NEXUS Privacy Policy in your browser. This page does not require you to sign in.',
  'delete-account': 'Learn how to permanently delete your PROCLASS NEXUS account and personal data. This page does not require you to sign in.',
};

export default function WebsiteWorkspaceScreen() {
  const { path = '' } = useLocalSearchParams<{ path: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<'opening' | 'ready' | 'error'>('opening');
  const [message, setMessage] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const description = PAGE_COPY[String(path)] || 'This PROCLASS NEXUS website page opens in your browser. You may need to sign in again.';

  useEffect(() => {
    let active = true;
    setStatus('opening');
    setMessage('');
    setTargetUrl('');
    const safePath = String(path).replace(/^\/+|\/+$/g, '');
    const domain = process.env.EXPO_PUBLIC_DOMAIN?.replace(/^https?:\/\//, '').replace(/\/$/, '');
    if (!ALLOWED_PATHS.has(safePath) || !domain) {
      setStatus('error');
      setMessage(!domain ? 'The website connection is not configured in this build.' : 'This website page is not available from the mobile app.');
      return;
    }
    const url = `https://${domain}/${safePath}`;
    setTargetUrl(url);
    if (Platform.OS === 'web') {
      setStatus('ready');
      return;
    }
    WebBrowser.openBrowserAsync(url).then(
      () => {
        if (active) setStatus('ready');
      },
      (error: any) => {
        if (!active) return;
        setStatus('error');
        setMessage(error?.message || 'The website page could not be opened.');
      },
    );
    return () => { active = false; };
  }, [path]);

  const openWebsite = async () => {
    if (!targetUrl) return;
    try {
      if (Platform.OS === 'web') await Linking.openURL(targetUrl);
      else await WebBrowser.openBrowserAsync(targetUrl);
      setStatus('ready');
      setMessage('');
    } catch (error: any) {
      setStatus('error');
      setMessage(error?.message || 'The website page could not be opened.');
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 67 : insets.top + 18, paddingBottom: Platform.OS === 'web' ? 34 : insets.bottom + 18 }]}>
      <View style={[styles.panel, { borderColor: colors.borderSubtle, backgroundColor: colors.card }]}>
        <View style={[styles.mark, { backgroundColor: status === 'error' ? colors.destructiveSoft : colors.primarySoft }]}>
          {status === 'opening' ? <ActivityIndicator color={colors.primary} size="small" /> : <Feather name={status === 'ready' ? 'external-link' : 'alert-circle'} size={23} color={status === 'ready' ? colors.primary : colors.destructive} />}
        </View>
        <Text style={[styles.eyebrow, { color: colors.secondary }]}>PROCLASS NEXUS</Text>
        <Text accessibilityLiveRegion="polite" style={[styles.title, { color: colors.foreground }]}>
          {status === 'opening' ? 'Opening the website' : status === 'ready' ? 'Continue in your browser' : 'Could not open the website'}
        </Text>
        <Text style={[styles.detail, { color: colors.mutedForeground }]}>
        {message || (status === 'ready' ? description : 'Connecting to the PROCLASS NEXUS website.')}
        </Text>
        {status === 'ready' ? (
          <Pressable accessibilityRole="button" testID="btn-open-taskmint-web" onPress={openWebsite} style={[styles.button, { backgroundColor: colors.primary }]}>
            <Feather name="external-link" size={16} color={colors.primaryForeground} />
            <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Website খুলুন</Text>
          </Pressable>
        ) : status === 'error' && targetUrl ? (
          <Pressable accessibilityRole="button" onPress={openWebsite} style={[styles.button, { backgroundColor: colors.primary }]}>
            <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Try again</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  panel: { width: '100%', maxWidth: 430, alignItems: 'center', paddingHorizontal: 24, paddingVertical: 28, borderRadius: 24, borderWidth: 1, gap: 12 },
  mark: { width: 56, height: 56, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  eyebrow: { fontFamily: 'AnekBangla_700Bold', fontSize: 12, lineHeight: 18, letterSpacing: 1.6 },
  title: { fontFamily: 'AnekBangla_700Bold', fontSize: 20, lineHeight: 30, textAlign: 'center', },
  detail: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21, textAlign: 'center', maxWidth: 330 },
  button: { minHeight: 48, width: '100%', paddingHorizontal: 18, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 6 },
  buttonText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 14, lineHeight: 21 },
});
