import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { off, onValue, push, ref, set } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { isMobileStudent } from '@/lib/roles';
import { EmptyState } from '@/components/UI';

const CHANNELS = [
  { id: 'general', label: 'General', detail: 'Open conversation' },
  { id: 'study', label: 'Study Help', detail: 'Ask and answer questions' },
  { id: 'coding', label: 'Coding', detail: 'Programming discussions' },
  { id: 'contest', label: 'Contest', detail: 'Competition tips' },
] as const;

type ChatMessage = { id: string; uid: string; name: string; photoURL?: string; text: string; timestamp: number };

export default function CommunityChatScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const [channelId, setChannelId] = useState<(typeof CHANNELS)[number]['id']>('general');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isStudent = isMobileStudent(userProfile?.role);
  const channel = useMemo(() => CHANNELS.find((item) => item.id === channelId) || CHANNELS[0], [channelId]);

  useEffect(() => {
    if (!currentUser || !isStudent) {
      setLoading(false);
      setMessages([]);
      return;
    }
    setLoading(true);
    setError(null);
    const messagesRef = ref(db, `chats/${channelId}/messages`);
    const unsubscribe = onValue(
      messagesRef,
      (snapshot) => {
        const values = snapshot.val() || {};
        const latest = Object.entries(values)
          .map(([id, value]) => ({ id, ...(value as Omit<ChatMessage, 'id'>) }))
          .sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0))
          .slice(0, 50);
        setMessages(latest);
        setLoading(false);
      },
      (reason) => {
        setError(reason.message || 'This channel could not load.');
        setLoading(false);
      },
    );
    return () => {
      off(messagesRef);
      unsubscribe();
    };
  }, [currentUser, isStudent, channelId]);

  const send = async () => {
    const text = input.trim();
    if (!text || !currentUser || sending) return;
    setSending(true);
    setError(null);
    try {
      await set(push(ref(db, `chats/${channelId}/messages`)), {
        uid: currentUser.uid,
        name: userProfile?.name || 'Student',
        photoURL: userProfile?.photoURL || null,
        text,
        timestamp: Date.now(),
      });
      setInput('');
    } catch (reason: any) {
      setError(reason?.message || 'Message could not be sent. Please try again.');
    } finally {
      setSending(false);
    }
  };

  if (!currentUser) {
    return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon="lock" title="Sign in to join community chat" actionLabel="Sign in" onAction={() => router.push('/auth')} /></View>;
  }
  if (!isStudent) {
    return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><EmptyState icon="shield" title="Student accounts only" subtitle="Community chat is available to students. Teacher and community management tools are in Community Workspace." actionLabel="Open community workspace" onAction={() => router.push('/community' as never)} /></View>;
  }

  return (
    <KeyboardAvoidingView style={[styles.root, { backgroundColor: colors.background }]} behavior="padding" keyboardVerticalOffset={0}>
      <View style={[styles.header, { borderBottomColor: colors.borderSubtle, paddingTop: (Platform.OS === 'web' ? 67 : insets.top) + 8 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.back}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.foreground }]}>Community Chat</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{channel.detail}</Text>
        </View>
      </View>
      <FlatList
        accessibilityLabel={`${channel.label} conversation`}
        data={messages}
        inverted
        keyExtractor={(item) => item.id}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.messages}
        ListEmptyComponent={loading ? <View style={styles.center}><ActivityIndicator color={colors.primary} /></View> : <Text style={[styles.empty, { color: colors.mutedForeground }]}>No messages yet. Start the discussion.</Text>}
        renderItem={({ item }) => {
          const mine = item.uid === currentUser.uid;
          return (
            <View style={[styles.messageRow, mine && styles.messageMine]}>
              <View style={[styles.bubble, { backgroundColor: mine ? colors.primary : colors.card, borderColor: colors.borderSubtle }]}>
                {!mine ? <Text style={[styles.sender, { color: colors.secondary }]}>{item.name || 'Student'}</Text> : null}
                <Text style={[styles.messageText, { color: mine ? colors.primaryForeground : colors.foreground }]}>{item.text}</Text>
                <Text style={[styles.time, { color: mine ? colors.primaryForeground : colors.mutedForeground, opacity: mine ? 0.76 : 1 }]}>{item.timestamp ? new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</Text>
              </View>
            </View>
          );
        }}
      />
      {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
      <View style={[styles.composer, { borderTopColor: colors.borderSubtle, paddingBottom: Platform.OS === 'web' ? 92 : Math.max(insets.bottom, 10) + 62 }]}>
        <View style={styles.channelRow}>
          {CHANNELS.map((item) => (
            <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: channelId === item.id }} accessibilityLabel={`${item.label} channel`} onPress={() => setChannelId(item.id)} style={[styles.channelChip, { backgroundColor: channelId === item.id ? colors.primarySoft : colors.card, borderColor: channelId === item.id ? colors.primaryBorder : colors.borderSubtle }]}>
              <Text numberOfLines={1} style={[styles.channelText, { color: channelId === item.id ? colors.primary : colors.mutedForeground }]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.inputRow}>
          <TextInput
            testID="input-community-chat"
            value={input}
            onChangeText={setInput}
            accessibilityLabel="Message"
            accessibilityHint="Write a message to the selected channel"
            onSubmitEditing={send}
            returnKeyType="send"
            maxLength={2000}
            placeholder={`Message ${channel.label.toLowerCase()}…`}
            placeholderTextColor={colors.mutedForeground}
            style={[styles.input, { backgroundColor: colors.input, borderColor: colors.borderSubtle, color: colors.foreground }]}
          />
          <Pressable testID="btn-community-chat-send" accessibilityRole="button" accessibilityLabel="Send message" disabled={!input.trim() || sending} onPress={send} style={[styles.send, { backgroundColor: colors.primary, opacity: !input.trim() || sending ? 0.45 : 1 }]}>
            {sending ? <ActivityIndicator size="small" color={colors.primaryForeground} /> : <Feather name="send" size={17} color={colors.primaryForeground} />}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { minHeight: 82, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Inter_700Bold', fontSize: 18 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 2 },
  messages: { flexGrow: 1, paddingHorizontal: 16, paddingVertical: 18, gap: 10, justifyContent: 'flex-end' },
  messageRow: { flexDirection: 'row', justifyContent: 'flex-start' },
  messageMine: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '84%', borderRadius: 18, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 11, gap: 5 },
  sender: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  messageText: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 18 },
  time: { fontFamily: 'Inter_400Regular', fontSize: 9, alignSelf: 'flex-end' },
  empty: { fontFamily: 'Inter_400Regular', fontSize: 13, textAlign: 'center', marginTop: 28 },
  error: { paddingHorizontal: 14, paddingVertical: 5, fontFamily: 'Inter_500Medium', fontSize: 11 },
  composer: { borderTopWidth: 1, paddingHorizontal: 14, paddingTop: 11, gap: 9 },
  channelRow: { flexDirection: 'row', gap: 7 },
  channelChip: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 40, paddingHorizontal: 5, borderRadius: 999, borderWidth: 1 },
  channelText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, fontFamily: 'Inter_400Regular', fontSize: 13 },
  send: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
