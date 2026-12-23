import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { off, onValue, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { isMobileStudent } from '@/lib/roles';
import { EmptyState, GlassCard, SectionHeader } from '@/components/UI';

const QUICK_SUBJECTS = [
  { id: 'math', label: 'Mathematics', icon: 'percent' as const },
  { id: 'physics', label: 'Physics', icon: 'zap' as const },
  { id: 'chemistry', label: 'Chemistry', icon: 'droplet' as const },
  { id: 'programming', label: 'Programming', icon: 'code' as const },
];

export default function PracticeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const isStudent = isMobileStudent(userProfile?.role);
  const [modelTests, setModelTests] = useState<any[]>([]);
  const [premiumExams, setPremiumExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!currentUser || !isStudent) {
      setModelTests([]);
      setPremiumExams([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    const mtRef = ref(db, 'modelTests');
    const peRef = ref(db, 'premiumExams');

    const u1 = onValue(
      mtRef,
      (snap) => {
        const val = snap.val() || {};
        setModelTests(
          Object.entries(val).map(([id, item]: [string, any]) => ({ id, ...item })),
        );
        setLoading(false);
      },
      (error) => {
        setLoadError(error.message || 'Practice data could not load.');
        setLoading(false);
      },
    );
    const u2 = onValue(
      peRef,
      (snap) => {
        const val = snap.val() || {};
        setPremiumExams(
          Object.entries(val).map(([id, item]: [string, any]) => ({ id, ...item })),
        );
      },
      (error) => setLoadError(error.message || 'Premium exams could not load.'),
    );

    return () => {
      off(mtRef);
      off(peRef);
      u1();
      u2();
    };
  }, [currentUser, isStudent, refreshKey]);

  const topInset = Platform.OS === 'web' ? 67 : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingTop: topInset + 14, paddingBottom: 112 },
        ]}
      >
        <Text style={[styles.title, { color: colors.foreground }]}>
          Practice & Exams
        </Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          পরীক্ষা চলাকালীন AI Assistant স্বয়ংক্রিয়ভাবে বন্ধ থাকবে
        </Text>

        <View style={{ marginTop: 18 }}>
          <SectionHeader title="Quick Subject Practice" />
          <View style={styles.subjectGrid}>
            {QUICK_SUBJECTS.map((subj) => (
              <GlassCard
                key={subj.id}
                style={styles.subjectCard}
                onPress={() =>
                  router.push({
                    pathname: '/exam/[id]',
                    params: { id: `practice-${subj.id}`, subject: subj.id, title: subj.label },
                  })
                }
              >
                <View style={[styles.subjectIcon, { backgroundColor: colors.primarySoft }]}>
                  <Feather name={subj.icon} size={18} color={colors.primary} />
                </View>
                <Text style={[styles.subjectLabel, { color: colors.foreground }]}>
                  {subj.label}
                </Text>
                <Text style={[styles.subjectSub, { color: colors.mutedForeground }]}>
                  Timed Quiz
                </Text>
              </GlassCard>
            ))}
          </View>
        </View>

        {!currentUser ? (
          <EmptyState
            icon="lock"
            title="Sign in for live exams"
            subtitle="লাইভ মডেল টেস্ট ও প্রিমিয়াম এক্সামে অংশ নিতে সাইন ইন করুন।"
            actionLabel="Sign In"
            onAction={() => router.push('/auth')}
          />
        ) : !isStudent ? (
          <EmptyState
            icon="shield"
            title="Student accounts only"
            subtitle="Quizzes, model tests, and exams are restricted to student accounts."
            actionLabel="Open community workspace"
            onAction={() => router.push('/community' as never)}
          />
        ) : loadError ? (
          <EmptyState
            icon="alert-circle"
            title="Practice could not load"
            subtitle={loadError}
            actionLabel="Try again"
            onAction={() => setRefreshKey((key) => key + 1)}
          />
        ) : loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <>
            <View style={{ marginTop: 22 }}>
              <SectionHeader title="Premium Exams" />
              {premiumExams.length === 0 ? (
                <GlassCard>
                  <Text style={[styles.emptyLine, { color: colors.mutedForeground }]}>
                    এখন কোনো প্রিমিয়াম এক্সাম নেই।
                  </Text>
                </GlassCard>
              ) : (
                <View style={styles.stack}>
                  {premiumExams.map((exam) => (
                    <GlassCard
                      key={exam.id}
                      onPress={() =>
                        router.push('/web/premium-exams' as never)
                      }
                    >
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1, marginRight: 10 }}>
                          <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                            {exam.title}
                          </Text>
                          <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                            {exam.duration || 30} min · Entry ৳{exam.entryFee || 0}
                          </Text>
                        </View>
                        <View style={[styles.pill, { backgroundColor: colors.goldSoft }]}>
                          <Text style={[styles.pillText, { color: colors.gold }]}>
                            Open
                          </Text>
                        </View>
                      </View>
                    </GlassCard>
                  ))}
                </View>
              )}
            </View>

            <View style={{ marginTop: 22 }}>
              <SectionHeader title="Model Tests" />
              {modelTests.length === 0 ? (
                <GlassCard>
                  <Text style={[styles.emptyLine, { color: colors.mutedForeground }]}>
                    এখনো কোনো মডেল টেস্ট যোগ করা হয়নি।
                  </Text>
                </GlassCard>
              ) : (
                <View style={styles.stack}>
                  {modelTests.map((test) => (
                    <GlassCard
                      key={test.id}
                      onPress={() =>
                        router.push('/web/practice' as never)
                      }
                    >
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1, marginRight: 10 }}>
                          <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                            {test.title}
                          </Text>
                          <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                            {test.subject || 'General'} · {test.durationMinutes || test.duration || 30} min
                          </Text>
                        </View>
                        <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
                      </View>
                    </GlassCard>
                  ))}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 18 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 24 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 3 },
  subjectGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  subjectCard: { width: '48%', padding: 14, gap: 6 },
  subjectIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  subjectLabel: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  subjectSub: { fontFamily: 'Inter_400Regular', fontSize: 11 },
  loadingBox: { paddingVertical: 32, alignItems: 'center' },
  stack: { gap: 10 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  cardSub: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 3 },
  pill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  pillText: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  emptyLine: { fontFamily: 'Inter_400Regular', fontSize: 13, textAlign: 'center' },
});
