import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  createExam,
  getGetExamCatalogQueryKey,
  getListExamCreatorsQueryKey,
  setExamControls,
  setExamCreator,
  useGetExamCatalog,
  useListExamCreators,
  type ExamSummary,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { apiErrorMessage } from '@/lib/apiError';
import { Chip, EmptyState, GlassCard, PrimaryButton, SectionHeader } from '@/components/UI';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';

const SUBJECTS = [
  ['math', 'গণিত'],
  ['physics', 'পদার্থ'],
  ['chemistry', 'রসায়ন'],
  ['biology', 'জীববিজ্ঞান'],
  ['english', 'English'],
  ['bangla_1st', 'বাংলা'],
  ['ict', 'ICT'],
  ['gk', 'সাধারণ জ্ঞান'],
];
const emptyQuestion = () => ({ question: '', options: ['', '', '', ''], correct: 0, explanation: '' });

function Field(props: TextInputProps) {
  const colors = useColors();
  return (
    <TextInput
      placeholderTextColor={colors.mutedForeground}
      {...props}
      style={[styles.input, { backgroundColor: colors.input, color: colors.foreground }]}
    />
  );
}

export default function ExamManageScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { currentUser } = useAuth();
  const router = useRouter();
  const catalog = useGetExamCatalog({
    query: { queryKey: [...getGetExamCatalogQueryKey(), currentUser?.uid], enabled: Boolean(currentUser) },
  });
  const isSuper = catalog.data?.isSuperAdmin === true;
  const creators = useListExamCreators({
    query: { queryKey: [...getListExamCreatorsQueryKey(), currentUser?.uid], enabled: isSuper },
  });

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('math');
  const [minutes, setMinutes] = useState('20');
  const [negative, setNegative] = useState(false);
  const [questions, setQuestions] = useState([emptyQuestion()]);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setMessage('');
    try {
      await action();
      setMessage(done);
      await Promise.all([catalog.refetch(), isSuper ? creators.refetch() : null]);
      return true;
    } catch (error) {
      setMessage(apiErrorMessage(error));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const edit = (index: number, patch: Partial<ReturnType<typeof emptyQuestion>>) =>
    setQuestions((all) => all.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const publish = async () => {
    // Blank third and fourth options are dropped; the first two are required.
    const prepared = questions.map((item) => {
      const kept = item.options.map((text, i) => ({ text: text.trim(), i })).filter((o) => o.text);
      return {
        question: item.question.trim(),
        options: kept.map((o) => o.text),
        correct: kept.findIndex((o) => o.i === item.correct),
        explanation: item.explanation.trim(),
      };
    });
    const duration = Number(minutes);
    if (
      !title.trim() ||
      !Number.isInteger(duration) ||
      duration < 1 ||
      duration > 180 ||
      prepared.some((item) => !item.question || item.options.length < 2 || item.correct < 0)
    ) {
      setMessage('নাম, সময় (১-১৮০ মিনিট), প্রশ্ন, অন্তত দুটি option ও সঠিক উত্তর দিন।');
      return;
    }
    const saved = await run(
      () => createExam({ title: title.trim(), subject, durationMinutes: duration, negativeMarking: negative, questions: prepared }),
      'Exam প্রকাশ হয়েছে।',
    );
    if (saved) {
      setTitle('');
      setQuestions([emptyQuestion()]);
    }
  };

  const control = (exam: ExamSummary, requiredAds: number, hidden: boolean) =>
    run(() => setExamControls(exam.kind, exam.id, { requiredAds, hidden }), 'Settings save হয়েছে।');

  const page = { flex: 1, backgroundColor: colors.background };
  const text = { color: colors.foreground };
  const muted = { color: colors.mutedForeground };

  if (!catalog.data?.canCreate) {
    return (
      <View style={[page, styles.center]}>
        {catalog.isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <EmptyState
            icon="shield"
            title={catalog.isError ? apiErrorMessage(catalog.error) : 'আপনার exam পরিচালনার অনুমতি নেই'}
          />
        )}
      </View>
    );
  }

  return (
    <KeyboardAwareScrollViewCompat
      style={page}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 34 }]}
      keyboardShouldPersistTaps="handled"
      bottomOffset={30}
    >
      {message ? (
        <GlassCard>
          <Text style={[styles.label, text]}>{message}</Text>
        </GlassCard>
      ) : null}

      {isSuper ? (
        <>
          <PrimaryButton title="Ad ও Campaign নিয়ন্ত্রণ" icon="gift" onPress={() => router.push('/ad-manage' as never)} />
          <PrimaryButton title="অন্য Academy-র course যোগ করুন" icon="link" onPress={() => router.push('/partner-courses' as never)} />
        </>
      ) : null}

      {isSuper ? (
        <>
          <SectionHeader title="যারা exam বানাতে পারবে" />
          <GlassCard style={styles.stack}>
            <Field value={email} onChangeText={setEmail} placeholder="Account-এর email" autoCapitalize="none" keyboardType="email-address" />
            <PrimaryButton
              title="অনুমতি দিন"
              disabled={busy || !email.trim()}
              onPress={async () => {
                if (await run(() => setExamCreator({ email: email.trim(), allowed: true }), 'অনুমতি দেওয়া হয়েছে।')) setEmail('');
              }}
            />
            {creators.data?.creators.map((creator) => (
              <View key={creator.uid} style={styles.row}>
                <Text style={[styles.label, text, { flex: 1 }]}>{creator.email}</Text>
                <Pressable
                  accessibilityLabel="অনুমতি বাতিল"
                  disabled={busy}
                  style={styles.iconButton}
                  onPress={() => run(() => setExamCreator({ email: creator.email, allowed: false }), 'অনুমতি বাতিল হয়েছে।')}
                >
                  <Feather name="user-x" size={18} color={colors.destructive} />
                </Pressable>
              </View>
            ))}
          </GlassCard>
        </>
      ) : null}

      <SectionHeader title="নতুন exam" />
      <GlassCard style={styles.stack}>
        <Field value={title} onChangeText={setTitle} placeholder="Exam-এর নাম" />
        <View style={styles.chips}>
          {SUBJECTS.map(([id, label]) => (
            <Chip key={id} label={label} active={subject === id} onPress={() => setSubject(id)} />
          ))}
        </View>
        <Text style={[styles.label, muted]}>সময় (মিনিট)</Text>
        <Field value={minutes} onChangeText={setMinutes} keyboardType="number-pad" />
        <View style={styles.row}>
          <Text style={[styles.label, text, { flex: 1 }]}>Negative marking (০.২৫)</Text>
          <Switch value={negative} onValueChange={setNegative} />
        </View>
      </GlassCard>

      {questions.map((item, index) => (
        <GlassCard key={index} style={styles.stack}>
          <View style={styles.row}>
            <Text style={[styles.label, text, { flex: 1 }]}>প্রশ্ন {index + 1}</Text>
            {questions.length > 1 ? (
              <Pressable
                accessibilityLabel="প্রশ্ন মুছুন"
                style={styles.iconButton}
                onPress={() => setQuestions((all) => all.filter((_, i) => i !== index))}
              >
                <Feather name="trash-2" size={17} color={colors.destructive} />
              </Pressable>
            ) : null}
          </View>
          <Field value={item.question} onChangeText={(value) => edit(index, { question: value })} placeholder="প্রশ্ন লিখুন" multiline />
          {item.options.map((option, i) => (
            <View key={i} style={styles.row}>
              <Pressable accessibilityLabel={`Option ${i + 1} সঠিক`} style={styles.iconButton} onPress={() => edit(index, { correct: i })}>
                <Feather name={item.correct === i ? 'check-circle' : 'circle'} size={20} color={item.correct === i ? colors.success : colors.mutedForeground} />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Field
                  value={option}
                  onChangeText={(value) => edit(index, { options: item.options.map((o, n) => (n === i ? value : o)) })}
                  placeholder={`Option ${i + 1}`}
                />
              </View>
            </View>
          ))}
          <Field value={item.explanation} onChangeText={(value) => edit(index, { explanation: value })} placeholder="ব্যাখ্যা (ঐচ্ছিক)" multiline />
        </GlassCard>
      ))}
      {questions.length < 100 ? (
        <Pressable style={styles.add} onPress={() => setQuestions((all) => [...all, emptyQuestion()])}>
          <Feather name="plus" size={18} color={colors.secondary} />
          <Text style={[styles.label, { color: colors.secondary }]}>আরেকটি প্রশ্ন</Text>
        </Pressable>
      ) : null}
      <PrimaryButton title="Exam প্রকাশ করুন" loading={busy} onPress={publish} />

      {isSuper ? (
        <>
          <SectionHeader title="Exam নিয়ন্ত্রণ" />
          {catalog.data.exams.map((exam) => (
            <GlassCard key={`${exam.kind}-${exam.id}`} style={styles.stack}>
              <Text style={[styles.label, text]}>{exam.title}</Text>
              <View style={styles.row}>
                <Text style={[styles.label, muted, { flex: 1 }]}>Ad সংখ্যা</Text>
                <Pressable accessibilityLabel="Ad কমান" disabled={busy || exam.requiredAds === 0} style={styles.iconButton} onPress={() => control(exam, exam.requiredAds - 1, exam.hidden)}>
                  <Feather name="minus" size={18} color={colors.foreground} />
                </Pressable>
                <Text style={[styles.label, text]}>{exam.requiredAds}</Text>
                <Pressable accessibilityLabel="Ad বাড়ান" disabled={busy || exam.requiredAds === 10} style={styles.iconButton} onPress={() => control(exam, exam.requiredAds + 1, exam.hidden)}>
                  <Feather name="plus" size={18} color={colors.foreground} />
                </Pressable>
              </View>
              <View style={styles.row}>
                <Text style={[styles.label, muted, { flex: 1 }]}>App-এ চালু</Text>
                <Switch disabled={busy} value={!exam.hidden} onValueChange={(on) => void control(exam, exam.requiredAds, !on)} />
              </View>
            </GlassCard>
          ))}
        </>
      ) : null}
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { padding: 18, gap: 12 },
  stack: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { minHeight: 46, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 10, fontFamily: 'HindSiliguri_400Regular', fontSize: 15 },
  label: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 14, lineHeight: 21 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  add: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7, minHeight: 46 },
});
