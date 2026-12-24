import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth, getApiBaseUrl } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { isMobileStudent } from '@/lib/roles';
import { useExamMode } from '@/context/ExamModeContext';
import { EmptyState, GlassCard, PrimaryButton, triggerHaptic } from '@/components/UI';
import { ArtPatch, NexusMark } from '@/components/Kantha';
import { art } from '@/constants/art';
import { AdGate } from '@/components/Ads';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const PROMPTS = [
  'নিউটনের গতির ৩টি সূত্র সহজভাবে বুঝিয়ে দাও',
  'HSC Physics: তরঙ্গ ও দশা পার্থক্য ব্যাখ্যা করো',
  'Python-এ recursion কীভাবে কাজ করে?',
];

function AITutorScreenContent() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const isStudent = isMobileStudent(userProfile?.role);
  const { activeExam } = useExamMode();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const topInset = Platform.OS === 'web' ? 67 : insets.top;

  if (activeExam) {
    return (
      <View
        style={[
          styles.root,
          styles.centered,
          { backgroundColor: colors.background, paddingTop: topInset },
        ]}
      >
        <GlassCard style={{ width: '90%', alignItems: 'center', gap: 10 }}>
          <View style={[styles.lockCircle, { backgroundColor: colors.goldSoft }]}>
            <Feather name="shield-off" size={28} color={colors.gold} />
          </View>
          <Text style={[styles.lockTitle, { color: colors.foreground }]}>
            পরীক্ষা চলাকালীন AI Assistant ব্যবহার করা যাবে না
          </Text>
          <Text style={[styles.lockSub, { color: colors.mutedForeground }]}>
            পরীক্ষা জমা দেওয়ার পর আবার AI টিউটর ব্যবহার করতে পারবেন।
          </Text>
          <PrimaryButton
            title="পরীক্ষায় ফিরে যান"
            icon="arrow-left"
            onPress={() =>
              router.push({
                pathname: '/exam/[id]',
                params: { id: activeExam.examId, kind: activeExam.kind ?? '' },
              })
            }
            style={{ width: '100%', marginTop: 6 }}
          />
        </GlassCard>
      </View>
    );
  }

  if (currentUser && !isStudent) {
    return (
      <View style={[styles.root, styles.centered, { backgroundColor: colors.background, paddingTop: topInset }]}>
        <EmptyState
          icon="shield"
          title="Student accounts only"
          subtitle="The AI tutor is part of the student learning experience."
          actionLabel="Open community workspace"
          onAction={() => router.push('/community' as never)}
        />
      </View>
    );
  }

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    if (!currentUser) {
      router.push('/auth');
      return;
    }

    setErrorText(null);
    triggerHaptic();
    const userMsg: ChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: 'user',
      content: text,
    };
    const historySnapshot = [...messages].reverse().map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [userMsg, ...prev]);
    setInput('');
    setSending(true);

    try {
      const token = await auth.currentUser?.getIdToken();
      const response = await fetch(`${getApiBaseUrl()}/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ history: historySnapshot, userText: text }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'AI service unavailable');
      }
      const reply: ChatMessage = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: 'assistant',
        content: String(data.text || 'কোনো উত্তর পাওয়া যায়নি।'),
      };
      setMessages((prev) => [reply, ...prev]);
    } catch (err: any) {
      setErrorText(err?.message || 'AI response failed. Try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <View
        style={[
          styles.header,
          { paddingTop: topInset + 12 },
        ]}
      >
        <NexusMark size={42} />
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.foreground }]}>PROCLASS AI</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            SSC, HSC ও Programming স্টাডি পার্টনার
          </Text>
        </View>
      </View>

      {!currentUser ? (
        <EmptyState
          icon="cpu"
          image={art.ai}
          title="Sign in to use AI Tutor"
          subtitle="যেকোনো বিষয়ের প্রশ্ন ও ধাপে ধাপে সমাধান পেতে সাইন ইন করুন।"
          actionLabel="Sign In"
          onAction={() => router.push('/auth')}
        />
      ) : (
        <>
          <FlatList
            data={messages}
            inverted
            keyExtractor={(item) => item.id}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            scrollEnabled
            contentContainerStyle={styles.chatList}
            ListHeaderComponent={
              sending ? (
                <View style={[styles.bubble, styles.aiBubble, { backgroundColor: colors.card }]}>
                  <ActivityIndicator size="small" color={colors.primary} />
                </View>
              ) : undefined
            }
            ListEmptyComponent={
              <View style={styles.promptWrap}>
                <ArtPatch source={art.ai} position={{ right: -44, top: '55%' }}>
                  <Text style={[styles.promptHeading, { color: colors.foreground }]}>
                    আজ কী শিখতে চান?
                  </Text>
                </ArtPatch>
                {PROMPTS.map((p) => (
                  <Pressable
                    key={p}
                    onPress={() => sendMessage(p)}
                    style={[
                      styles.promptCard,
                      { backgroundColor: colors.card, borderColor: colors.card },
                    ]}
                  >
                    <Text style={[styles.promptText, { color: colors.foreground }]}>
                      {p}
                    </Text>
                    <Feather name="arrow-up-right" size={16} color={colors.primary} />
                  </Pressable>
                ))}
              </View>
            }
            renderItem={({ item }) => {
              const isUser = item.role === 'user';
              return (
                <View
                  style={[
                    styles.bubble,
                    isUser
                      ? [styles.userBubble, { backgroundColor: colors.primary }]
                      : [
                          styles.aiBubble,
                          {
                            backgroundColor: colors.card,
                            borderColor: colors.borderSubtle,
                            borderWidth: 1,
                          },
                        ],
                  ]}
                >
                  <Text
                    style={[
                      styles.bubbleText,
                      {
                        color: isUser
                          ? colors.primaryForeground
                          : colors.foreground,
                      },
                    ]}
                  >
                    {item.content}
                  </Text>
                </View>
              );
            }}
          />

          {errorText ? (
            <Text style={[styles.errorBanner, { color: colors.destructive }]}>
              {errorText}
            </Text>
          ) : null}

          <View
            style={[
              styles.inputBar,
              {
                borderTopColor: colors.borderSubtle,
                backgroundColor: colors.background,
                paddingBottom: Platform.OS === 'web' ? 92 : Math.max(insets.bottom, 12) + 64,
              },
            ]}
          >
            <TextInput
              testID="input-ai-chat"
              value={input}
              onChangeText={setInput}
              placeholder="আপনার প্রশ্ন লিখুন..."
              placeholderTextColor={colors.mutedForeground}
              multiline
              style={[
                styles.input,
                {
                  backgroundColor: colors.input,
                  borderColor: colors.borderSubtle,
                  color: colors.foreground,
                },
              ]}
            />
            <Pressable
              testID="btn-ai-send"
              disabled={!input.trim() || sending}
              onPress={() => sendMessage()}
              style={[
                styles.sendBtn,
                {
                  backgroundColor: colors.primary,
                  opacity: !input.trim() || sending ? 0.45 : 1,
                },
              ]}
            >
              <Feather name="send" size={18} color={colors.primaryForeground} />
            </Pressable>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center', padding: 18 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingBottom: 12 },
  title: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 24, lineHeight: 34 },
  subtitle: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21 },
  lockCircle: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockTitle: { fontFamily: 'AnekBangla_700Bold', fontSize: 17, lineHeight: 26, textAlign: 'center' },
  lockSub: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21, textAlign: 'center' },
  chatList: { padding: 16, gap: 10 },
  bubble: { maxWidth: '84%', padding: 13, borderRadius: 18 },
  userBubble: { alignSelf: 'flex-end', borderBottomRightRadius: 5 },
  aiBubble: { alignSelf: 'flex-start', borderBottomLeftRadius: 5 },
  bubbleText: { fontFamily: 'HindSiliguri_400Regular', fontSize: 16, lineHeight: 26 },
  promptWrap: { gap: 10, paddingVertical: 20 },
  promptHeading: { width: '48%', minHeight: 126, textAlignVertical: 'center', paddingTop: 14, fontFamily: 'AnekBangla_800ExtraBold', fontSize: 28, lineHeight: 40 },
  promptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  promptText: { flex: 1, fontFamily: 'HindSiliguri_500Medium', fontSize: 16, lineHeight: 25 },
  errorBanner: {
    fontFamily: 'HindSiliguri_500Medium',
    fontSize: 13, lineHeight: 20,
    paddingHorizontal: 18,
    paddingVertical: 6,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 120,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: 'HindSiliguri_400Regular',
    fontSize: 16,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default function AITutorScreen() {
  return (
    <AdGate section="ai">
      <AITutorScreenContent />
    </AdGate>
  );
}
