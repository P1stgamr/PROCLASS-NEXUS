import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { get, ref, set } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { isMobileStudent } from '@/lib/roles';
import { EmptyState } from '@/components/UI';
import { useExamMode } from '@/context/ExamModeContext';
import { GlassCard, PrimaryButton, triggerHaptic } from '@/components/UI';

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correct: number;
}

const FALLBACK_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    question: 'নিউটনের দ্বিতীয় সূত্র অনুযায়ী বল (F) সমান কী?',
    options: ['m + a', 'm × a', 'm / a', 'a / m'],
    correct: 1,
  },
  {
    id: 'q2',
    question: 'Binary সংখ্যা 1010-এর Decimal মান কত?',
    options: ['8', '10', '12', '14'],
    correct: 1,
  },
  {
    id: 'q3',
    question: 'পানির রাসায়নিক সংকেত কোনটি?',
    options: ['CO2', 'H2O', 'NaCl', 'O2'],
    correct: 1,
  },
];

export default function ExamRunnerScreen() {
  const { id = 'practice', subject = 'math', title = 'Timed Quiz' } =
    useLocalSearchParams<{ id: string; subject?: string; title?: string }>();
  const colors = useColors();
  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const isStudent = isMobileStudent(userProfile?.role);
  const isNativePractice =
    ['math', 'physics', 'chemistry', 'programming'].includes(subject) &&
    id === `practice-${subject}`;
  const { startExam, endExam } = useExamMode();

  const [questions, setQuestions] = useState<QuizQuestion[]>(FALLBACK_QUESTIONS);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [timeLeft, setTimeLeft] = useState(600);
  const [submitted, setSubmitted] = useState(false);
  const [questionsLoading, setQuestionsLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);
  const [questionLoadError, setQuestionLoadError] = useState<string | null>(null);
  const [resultSaveError, setResultSaveError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadQuestions() {
      if (currentUser && isStudent && isNativePractice && subject) {
        setQuestionsLoading(true);
        setQuestionLoadError(null);
        try {
          const snap = await get(ref(db, `questionBank/${subject}`));
          if (snap.exists() && active) {
            const parsed = Object.entries(snap.val())
              .map(([qid, raw]: [string, any]) => ({
                id: qid,
                question: String(raw?.question || raw?.q || ''),
                options: Array.isArray(raw?.options) ? raw.options : [],
                correct: Number(raw?.correct ?? raw?.correctAnswer ?? 0),
              }))
              .filter((q) => q.question && q.options.length >= 2)
              .slice(0, 10);
            if (parsed.length > 0) {
              setQuestions(parsed);
              setUsingFallback(false);
            } else {
              setUsingFallback(true);
              setQuestionLoadError('No subject questions are published yet. Showing the offline practice set.');
            }
          } else if (active) {
            setUsingFallback(true);
            setQuestionLoadError('No subject questions are published yet. Showing the offline practice set.');
          }
        } catch (reason: any) {
          if (active) {
            setUsingFallback(true);
            setQuestionLoadError(reason?.message || 'Subject questions could not load. Showing the offline practice set.');
          }
        } finally {
          if (active) setQuestionsLoading(false);
        }
      } else {
        setQuestionsLoading(false);
      }
      if (active && currentUser && isStudent && isNativePractice) {
        await startExam(id, title, 10 * 60 * 1000);
      }
    }
    loadQuestions();
    return () => {
      active = false;
    };
  }, [id, subject, title, currentUser, isStudent, isNativePractice, startExam]);

  useEffect(() => {
    if (!currentUser || !isStudent || !isNativePractice || questionsLoading || submitted) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [currentUser, isStudent, isNativePractice, questionsLoading, submitted]);

  const handleSubmit = async () => {
    if (submitted) return;
    setSubmitted(true);
    await endExam(id);
    if (currentUser) {
      const score = questions.reduce(
        (sum, q) => sum + (answers[q.id] === q.correct ? 1 : 0),
        0,
      );
      try {
        await set(ref(db, `examResults/${id}/${currentUser.uid}`), {
          uid: currentUser.uid,
          name: userProfile?.name || 'Student',
          score,
          totalPossible: questions.length,
          submittedAt: Date.now(),
        });
      } catch (reason: any) {
        setResultSaveError(reason?.message || 'Your score could not be saved.');
      }
    }
  };

  const formatClock = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  if (currentUser && !isStudent) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="shield"
          title="Student accounts only"
          subtitle="Exams and quizzes are not available for this account role."
          actionLabel="Go back"
          onAction={() => router.back()}
        />
      </View>
    );
  }
  if (!currentUser) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}>
        <EmptyState icon="lock" title="Sign in to take this exam" actionLabel="Sign in" onAction={() => router.push('/auth')} />
      </View>
    );
  }
  if (!isNativePractice) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="shield"
          title="Continue through the exam center"
          subtitle="Model and paid exams use the website's access checks and payment flow. Open the exam center to continue."
          actionLabel="Open exam center"
          onAction={() => router.push('/web/premium-exams' as never)}
        />
      </View>
    );
  }
  if (questionsLoading) {
    return <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}><Text style={[styles.progress, { color: colors.mutedForeground }]}>Loading practice questions…</Text></View>;
  }

  if (submitted) {
    const correctCount = questions.reduce(
      (sum, q) => sum + (answers[q.id] === q.correct ? 1 : 0),
      0,
    );
    return (
      <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}>
        <GlassCard style={{ width: '90%', alignItems: 'center', gap: 10 }}>
          <View style={[styles.resultIcon, { backgroundColor: colors.successSoft }]}>
            <Feather name="check-circle" size={30} color={colors.success} />
          </View>
          <Text style={[styles.resultTitle, { color: colors.foreground }]}>
            পরীক্ষা সম্পন্ন হয়েছে!
          </Text>
          <Text style={[styles.resultScore, { color: colors.primary }]}>
            {correctCount} / {questions.length}
          </Text>
          <Text style={[styles.resultSub, { color: colors.mutedForeground }]}>
            AI Assistant আবার আনলক করা হয়েছে।
          </Text>
          {usingFallback || resultSaveError ? (
            <Text style={[styles.resultSub, { color: colors.gold, textAlign: 'center' }]}>
              {resultSaveError || questionLoadError}
            </Text>
          ) : null}
          <PrimaryButton
            title="হোমে ফিরে যান"
            onPress={() => router.replace('/(tabs)')}
            style={{ width: '100%', marginTop: 8 }}
          />
        </GlassCard>
      </View>
    );
  }

  const question = questions[currentIdx];
  const selectedOption = answers[question.id];

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <View style={styles.topRow}>
        <Text style={[styles.progress, { color: colors.secondary }]}>
          প্রশ্ন {currentIdx + 1} / {questions.length}
        </Text>
        <View style={[styles.timerPill, { backgroundColor: colors.goldSoft }]}>
          <Feather name="clock" size={14} color={colors.gold} />
          <Text style={[styles.timerText, { color: colors.gold }]}>
            {formatClock(timeLeft)}
          </Text>
        </View>
      </View>

      {usingFallback ? (
        <View style={[styles.fallbackNotice, { backgroundColor: colors.goldSoft }]}>
          <Feather name="info" size={15} color={colors.gold} />
          <Text style={[styles.resultSub, { color: colors.foreground, flex: 1 }]}>{questionLoadError}</Text>
        </View>
      ) : null}

      <GlassCard style={{ gap: 14 }}>
        <Text style={[styles.qText, { color: colors.foreground }]}>
          {question.question}
        </Text>
        <View style={{ gap: 10 }}>
          {question.options.map((opt, idx) => {
            const active = selectedOption === idx;
            return (
              <Pressable
                key={`${question.id}-${idx}`}
                onPress={() => {
                  triggerHaptic();
                  setAnswers((prev) => ({ ...prev, [question.id]: idx }));
                }}
                style={[
                  styles.optionBtn,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.input,
                    borderColor: active ? colors.primary : colors.borderSubtle,
                  },
                ]}
              >
                <Text style={[styles.optionText, { color: colors.foreground }]}>
                  {opt}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </GlassCard>

      <View style={styles.navRow}>
        {currentIdx > 0 ? (
          <PrimaryButton
            title="আগের প্রশ্ন"
            onPress={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            style={{ flex: 1 }}
          />
        ) : null}
        <PrimaryButton
          title={currentIdx === questions.length - 1 ? 'Submit করুন' : 'পরের প্রশ্ন'}
          onPress={() => {
            if (currentIdx === questions.length - 1) {
              handleSubmit();
            } else {
              setCurrentIdx((i) => i + 1);
            }
          }}
          style={{ flex: 1 }}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', padding: 18 },
  content: { padding: 18, gap: 16 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progress: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  timerText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  qText: { fontFamily: 'Inter_700Bold', fontSize: 17, lineHeight: 25 },
  optionBtn: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  optionText: { fontFamily: 'Inter_500Medium', fontSize: 14 },
  navRow: { flexDirection: 'row', gap: 10 },
  fallbackNotice: { borderRadius: 12, padding: 11, flexDirection: 'row', alignItems: 'center', gap: 8 },
  resultIcon: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTitle: { fontFamily: 'Inter_700Bold', fontSize: 20 },
  resultScore: { fontFamily: 'Inter_700Bold', fontSize: 38 },
  resultSub: { fontFamily: 'Inter_400Regular', fontSize: 13 },
});
