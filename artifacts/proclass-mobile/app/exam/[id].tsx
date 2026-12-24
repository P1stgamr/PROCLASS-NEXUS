import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { startExamAttempt, submitExamAttempt, type ExamAttempt, type ExamGrade } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { useExamMode } from '@/context/ExamModeContext';
import { apiErrorMessage } from '@/lib/apiError';
import { EmptyState, GlassCard, PrimaryButton, triggerHaptic } from '@/components/UI';
import { useAdGate, WatchAdButton } from '@/components/Ads';

const LETTERS = ['ক', 'খ', 'গ', 'ঘ'];
const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function ExamRunnerScreen() {
  const { id = '', kind = '' } = useLocalSearchParams<{ id: string; kind?: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser } = useAuth();
  const { startExam, endExam } = useExamMode();
  const adPlacement = `exam:${kind}:${id}`;
  const gate = useAdGate(adPlacement);

  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [result, setResult] = useState<ExamGrade | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [index, setIndex] = useState(0);
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const deadline = useRef(0);
  const answersRef = useRef(answers);
  const submitting = useRef(false);
  answersRef.current = answers;
  const storageKey = attempt ? `proclass:attempt:${attempt.attemptId}` : '';

  const start = async () => {
    setBusy(true);
    setError('');
    try {
      const next = await startExamAttempt(kind, id);
      const saved = await AsyncStorage.getItem(`proclass:attempt:${next.attemptId}`).catch(() => null);
      setAnswers(saved ? JSON.parse(saved) : {});
      deadline.current = Date.now() + next.remainingSeconds * 1000;
      setLeft(next.remainingSeconds);
      setAttempt(next);
      void gate.refetch();
      await startExam(id, next.title, next.remainingSeconds * 1000, kind);
    } catch (reason) {
      setError(apiErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const submit = useCallback(async () => {
    if (!attempt || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setConfirming(false);
    setError('');
    try {
      const graded = await submitExamAttempt(attempt.attemptId, { answers: answersRef.current });
      setResult(graded);
      await AsyncStorage.removeItem(`proclass:attempt:${attempt.attemptId}`).catch(() => undefined);
      await endExam(id);
    } catch (reason) {
      setError(apiErrorMessage(reason));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }, [attempt, endExam, id]);

  useEffect(() => {
    if (!attempt || result) return;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.round((deadline.current - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) {
        clearInterval(timer);
        submit();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [attempt, result, submit]);

  const choose = (questionId: string, option: number) => {
    if (left === 0) return;
    triggerHaptic();
    const next = { ...answersRef.current, [questionId]: option };
    setAnswers(next);
    AsyncStorage.setItem(storageKey, JSON.stringify(next)).catch(() => undefined);
  };

  const page = { flex: 1, backgroundColor: colors.background };
  const content = [styles.content, { paddingBottom: insets.bottom + 34 }];
  const text = { color: colors.foreground };
  const muted = { color: colors.mutedForeground };

  if (!currentUser) {
    return (
      <View style={[page, styles.center]}>
        <EmptyState icon="lock" title="পরীক্ষা দিতে sign in করুন" actionLabel="Sign in" onAction={() => router.push('/auth')} />
      </View>
    );
  }

  if (!kind) {
    return (
      <View style={[page, styles.center]}>
        <EmptyState
          icon="file-text"
          title="পরীক্ষার তালিকা থেকে খুলুন"
          actionLabel="তালিকায় যান"
          onAction={() => router.replace('/(tabs)/practice')}
        />
      </View>
    );
  }

  if (result) {
    return (
      <ScrollView style={page} contentContainerStyle={content}>
        <GlassCard style={styles.summary}>
          <Text style={[styles.meta, muted]}>আপনার score</Text>
          <Text style={[styles.score, { color: colors.primary }]}>
            {result.score} / {result.totalPossible}
          </Text>
          <View style={styles.stats}>
            {[
              ['সঠিক', result.correctCount, colors.success],
              ['ভুল', result.wrongCount, colors.destructive],
              ['বাদ', result.unanswered, colors.gold],
            ].map(([label, value, color]) => (
              <View key={label} style={styles.stat}>
                <Text style={[styles.statValue, { color: String(color) }]}>{value}</Text>
                <Text style={[styles.meta, muted]}>{label}</Text>
              </View>
            ))}
          </View>
        </GlassCard>
        <Text style={[styles.heading, text]}>উত্তর পর্যালোচনা</Text>
        {result.review.map((item, number) => (
          <GlassCard key={item.id} style={{ gap: 8 }}>
            <Text style={[styles.option, text]}>
              {number + 1}. {item.question}
            </Text>
            {item.options.map((option, i) => {
              const right = i === item.correct;
              const wrong = i === item.selected && !right;
              return (
                <View key={i} style={styles.reviewRow}>
                  <Feather
                    name={right ? 'check-circle' : wrong ? 'x-circle' : 'circle'}
                    size={16}
                    color={right ? colors.success : wrong ? colors.destructive : colors.mutedForeground}
                  />
                  <Text style={[styles.meta, right || wrong ? text : muted, { flex: 1 }]}>{option}</Text>
                </View>
              );
            })}
            {item.explanation ? <Text style={[styles.meta, muted]}>ব্যাখ্যা: {item.explanation}</Text> : null}
          </GlassCard>
        ))}
        <PrimaryButton title="পরীক্ষার তালিকায় ফিরুন" onPress={() => router.back()} />
      </ScrollView>
    );
  }

  if (!attempt) {
    return (
      <ScrollView style={page} contentContainerStyle={content}>
        <GlassCard style={{ gap: 14 }}>
          <Text style={[styles.heading, text]}>শুরু করার আগে</Text>
          {[
            'শুরু করলেই সময় গণনা হবে, app বন্ধ করলেও থামবে না।',
            'Screen খোলা থাকলে সময় শেষে উত্তর নিজে জমা হবে। সময়ের মধ্যে জমা না দিলে উত্তর গণনা নাও হতে পারে।',
            'পরীক্ষা চলাকালে AI Assistant বন্ধ থাকবে।',
          ].map((line) => (
            <View key={line} style={styles.reviewRow}>
              <Feather name="info" size={15} color={colors.secondary} />
              <Text style={[styles.meta, text, { flex: 1 }]}>{line}</Text>
            </View>
          ))}
        </GlassCard>
        {error ? <Text style={[styles.meta, { color: colors.destructive }]}>{error}</Text> : null}
        {gate.data && !gate.data.unlocked ? (
          <WatchAdButton
            placement={adPlacement}
            title={`Ad দেখুন (${gate.data.watched}/${gate.data.required})`}
            onWatched={() => gate.refetch()}
          />
        ) : null}
        <PrimaryButton testID="btn-start-exam" title="পরীক্ষা শুরু করুন" loading={busy} onPress={start} />
      </ScrollView>
    );
  }

  const question = attempt.questions[index];
  const total = attempt.questions.length;
  const answered = Object.keys(answers).length;

  return (
    <ScrollView style={page} contentContainerStyle={content}>
      <View style={styles.between}>
        <Text style={[styles.option, muted]}>
          প্রশ্ন {index + 1}/{total}
        </Text>
        <View style={[styles.timer, { backgroundColor: left < 60 ? colors.destructiveSoft : colors.goldSoft }]}>
          <Feather name="clock" size={14} color={left < 60 ? colors.destructive : colors.gold} />
          <Text style={[styles.option, { color: left < 60 ? colors.destructive : colors.gold }]}>{clock(left)}</Text>
        </View>
      </View>
      <View style={[styles.track, { backgroundColor: colors.muted }]}>
        <View style={[styles.fill, { backgroundColor: colors.primary, width: `${(answered / total) * 100}%` }]} />
      </View>

      <Text style={[styles.question, text]}>{question.question}</Text>
      {attempt.negativeMarkValue > 0 ? (
        <Text style={[styles.meta, muted]}>প্রতি ভুল উত্তরে {attempt.negativeMarkValue} নম্বর কাটা যাবে</Text>
      ) : null}
      {question.options.map((option, i) => {
        const active = answers[question.id] === i;
        return (
          <Pressable
            key={i}
            testID={`option-${i}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            onPress={() => choose(question.id, i)}
            style={[
              styles.choice,
              {
                backgroundColor: active ? colors.primarySoft : colors.card,
                borderColor: active ? colors.primary : colors.borderSubtle,
              },
            ]}
          >
            <View style={[styles.letter, { backgroundColor: active ? colors.primary : colors.muted }]}>
              <Text style={[styles.option, { color: active ? colors.primaryForeground : colors.foreground }]}>{LETTERS[i] ?? i + 1}</Text>
            </View>
            <Text style={[styles.choiceText, text, { flex: 1 }]}>{option}</Text>
          </Pressable>
        );
      })}

      <View style={styles.between}>
        <Pressable disabled={index === 0} onPress={() => setIndex(index - 1)} style={[styles.arrow, index === 0 && { opacity: 0.3 }]} accessibilityLabel="আগের প্রশ্ন">
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
        <Pressable disabled={index === total - 1} onPress={() => setIndex(index + 1)} style={[styles.arrow, index === total - 1 && { opacity: 0.3 }]} accessibilityLabel="পরের প্রশ্ন">
          <Feather name="arrow-right" size={22} color={colors.foreground} />
        </Pressable>
      </View>

      <View style={styles.grid}>
        {attempt.questions.map((item, i) => (
          <Pressable
            key={item.id}
            onPress={() => setIndex(i)}
            style={[
              styles.cell,
              {
                backgroundColor: answers[item.id] !== undefined ? colors.primary : colors.card,
                borderColor: i === index ? colors.foreground : colors.borderSubtle,
              },
            ]}
          >
            <Text style={[styles.meta, { color: answers[item.id] !== undefined ? colors.primaryForeground : colors.foreground }]}>{i + 1}</Text>
          </Pressable>
        ))}
      </View>

      {error ? <Text style={[styles.meta, { color: colors.destructive }]}>{error}</Text> : null}
      {confirming ? (
        <GlassCard style={{ gap: 10 }}>
          <Text style={[styles.option, text]}>
            {total - answered > 0 ? `${total - answered}টি প্রশ্ন বাকি আছে। ` : ''}জমা দেবেন?
          </Text>
          <PrimaryButton testID="btn-confirm-submit" title="হ্যাঁ, জমা দিন" loading={busy} onPress={submit} />
          <Pressable onPress={() => setConfirming(false)} style={styles.cancel}>
            <Text style={[styles.option, muted]}>পরীক্ষায় ফিরুন</Text>
          </Pressable>
        </GlassCard>
      ) : (
        <PrimaryButton testID="btn-submit-exam" title="উত্তর জমা দিন" loading={busy} onPress={left === 0 ? submit : () => setConfirming(true)} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { padding: 18, gap: 14 },
  summary: { alignItems: 'center', gap: 8 },
  score: { fontFamily: 'AnekBangla_700Bold', fontSize: 40, lineHeight: 56 },
  stats: { flexDirection: 'row', alignSelf: 'stretch' },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: 'AnekBangla_700Bold', fontSize: 20, lineHeight: 30 },
  heading: { fontFamily: 'AnekBangla_700Bold', fontSize: 18, lineHeight: 27 },
  meta: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21 },
  option: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 15, lineHeight: 23 },
  question: { fontFamily: 'AnekBangla_700Bold', fontSize: 22, lineHeight: 33 },
  choiceText: { fontFamily: 'HindSiliguri_500Medium', fontSize: 17, lineHeight: 26 },
  reviewRow: { flexDirection: 'row', gap: 9, alignItems: 'flex-start' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1 },
  letter: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  arrow: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: 38, height: 38, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  cancel: { alignItems: 'center', padding: 10 },
});
