import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Feather } from '@expo/vector-icons';
import { off, onValue, ref } from 'firebase/database';
import {
  getGetCommunityCourseAccessQueryKey,
  getGetCommunityCourseContentQueryKey,
  useCreateCommunityCoursePurchaseRequest,
  useEnrollInFreeCommunityCourse,
  useGetCommunityCourseAccess,
  useGetCommunityCourseContent,
} from '@workspace/api-client-react';
import { BKASH_NUMBER, db } from '@/lib/firebase';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { isMobileStudent } from '@/lib/roles';
import { EmptyState, GlassCard, PrimaryButton, SectionHeader } from '@/components/UI';
import { CourseCover, StitchedEdge } from '@/components/Kantha';
import { AdGate } from '@/components/Ads';

function CourseDetailScreenContent() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const router = useRouter();
  const { currentUser, userProfile } = useAuth();
  const isStudent = isMobileStudent(userProfile?.role);
  const [course, setCourse] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bkashNumber, setBkashNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const freeEnroll = useEnrollInFreeCommunityCourse();
  const purchase = useCreateCommunityCoursePurchaseRequest();

  useEffect(() => {
    if (!id || !currentUser) {
      setLoading(false);
      return;
    }
    const courseRef = ref(db, `courses/${id}`);
    const unsub = onValue(
      courseRef,
      (snap) => {
        setCourse(snap.exists() ? { id, ...snap.val() } : null);
        setLoadError(null);
        setLoading(false);
      },
      (error) => {
        setLoadError(error.message || 'Course details could not load.');
        setLoading(false);
      },
    );
    return () => {
      off(courseRef);
      unsub();
    };
  }, [id, currentUser]);

  const isCommunity = Boolean(
    course?.sellerType === 'community' || course?.communityId,
  );
  const isOwner = Boolean(currentUser?.uid && course?.ownerUid === currentUser.uid);

  const accessQuery = useGetCommunityCourseAccess(id, {
    query: {
      enabled: Boolean(id && currentUser && isStudent && isCommunity && !isOwner),
      queryKey: getGetCommunityCourseAccessQueryKey(id),
    },
  });

  const enrolled = isOwner || accessQuery.data?.enrolled === true;
  const pendingPurchase = accessQuery.data?.purchasePending === true;

  const contentQuery = useGetCommunityCourseContent(id, {
    query: {
      enabled: Boolean(id && currentUser && isStudent && isCommunity && enrolled),
      queryKey: getGetCommunityCourseContentQueryKey(id),
    },
  });

  if (!currentUser) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="lock"
          title="Sign in required"
          actionLabel="Sign In"
          onAction={() => router.push('/auth')}
        />
      </View>
    );
  }

  if (!isStudent) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="shield"
          title="Student accounts only"
          subtitle="Course access and enrollment are available to student accounts."
          actionLabel="Open community workspace"
          onAction={() => router.push('/community' as never)}
        />
      </View>
    );
  }

  if (loading) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!course) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <EmptyState
          icon={loadError ? 'alert-circle' : 'book-open'}
          title={loadError ? 'Course could not load' : 'Course not found'}
          subtitle={loadError || undefined}
          actionLabel={loadError ? 'Try again' : undefined}
          onAction={loadError ? () => {
            setLoading(true);
            setLoadError(null);
            const courseRef = ref(db, `courses/${id}`);
            onValue(courseRef, (snap) => {
              setCourse(snap.exists() ? { id, ...snap.val() } : null);
              setLoading(false);
            }, (error) => {
              setLoadError(error.message || 'Course details could not load.');
              setLoading(false);
            }, { onlyOnce: true });
          } : undefined}
        />
      </View>
    );
  }

  const price = Number(course.price || 0);
  const isFree = course.type === 'free' || price <= 0;
  const membershipActive = Boolean(
    userProfile?.membership &&
    userProfile.membership !== 'free' &&
    (!userProfile.membershipExpiry || userProfile.membershipExpiry > Date.now()),
  );
  const communityPending = isCommunity && course.status === 'pending';
  const modules = contentQuery.data?.modules || [];

  const handleFreeEnroll = async () => {
    setStatusMessage(null);
    try {
      await freeEnroll.mutateAsync({ courseId: id });
      await accessQuery.refetch();
      setStatusMessage('আপনি সফলভাবে এনরোল হয়েছেন!');
    } catch (err: any) {
      setStatusMessage(err?.message || 'এনরোল করা যায়নি।');
    }
  };

  const handlePurchase = async () => {
    if (!bkashNumber.trim() || !transactionId.trim()) {
      setStatusMessage('বিকাশ নম্বর ও Transaction ID দিন।');
      return;
    }
    setStatusMessage(null);
    try {
      await purchase.mutateAsync({
        courseId: id,
        data: {
          bkashNumber: bkashNumber.trim(),
          transactionId: transactionId.trim(),
        },
      });
      setBkashNumber('');
      setTransactionId('');
      await accessQuery.refetch();
      setStatusMessage('পেমেন্ট রিকোয়েস্ট জমা হয়েছে। অ্যাপ্রুভ হলে লেসন আনলক হবে।');
    } catch (err: any) {
      setStatusMessage(err?.message || 'পেমেন্ট রিকোয়েস্ট পাঠানো যায়নি।');
    }
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {course.thumbnail ? (
        <Image
          source={{ uri: course.thumbnail }}
          style={styles.heroImage}
          contentFit="cover"
        />
      ) : (
        <CourseCover id={course.id} style={styles.heroImage} title={
          isCommunity ? course.communityName || 'Academy Course' : 'PROCLASS NEXUS'
        } />
      )}

      <View style={{ gap: 12 }}>
        <View style={styles.rowBetween}>
          <View
            style={[
              styles.badge,
              { backgroundColor: isFree ? colors.successSoft : colors.goldSoft },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                { color: isFree ? colors.success : colors.gold },
              ]}
            >
              {isFree ? 'Free' : `৳${price}`}
            </Text>
          </View>
          <Text style={[styles.meta, { color: colors.secondary }]}>
            {isCommunity
              ? course.communityName || 'Academy Course'
              : 'Platform Course'}
          </Text>
        </View>

        <Text style={[styles.title, { color: colors.foreground }]}>
          {course.title}
        </Text>
        <Text style={[styles.desc, { color: colors.mutedForeground }]}>
          {course.desc || course.description || 'Structured course lessons'}
        </Text>

        {communityPending ? (
          <View style={[styles.pendingBox, { backgroundColor: colors.goldSoft }]}>
            <Feather name="clock" size={16} color={colors.gold} />
            <Text style={[styles.statusText, { color: colors.foreground, flex: 1 }]}>This community course is waiting for approval and is not open for enrollment yet.</Text>
          </View>
        ) : isCommunity && !enrolled ? (
          isFree ? (
            <PrimaryButton
              title="Enroll Free"
              icon="check-circle"
              loading={freeEnroll.isPending}
              onPress={handleFreeEnroll}
            />
          ) : (
            <View style={[styles.payCard, { backgroundColor: colors.card }]}>
              <StitchedEdge radius={16} />
              <Text style={[styles.payHint, { color: colors.foreground }]}>
                bKash নম্বর {BKASH_NUMBER}-এ ৳{price} পাঠিয়ে নিচে তথ্য দিন:
              </Text>
              <TextInput
                value={bkashNumber}
                onChangeText={setBkashNumber}
                placeholder="আপনার বিকাশ নম্বর"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="phone-pad"
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.input,
                    borderColor: colors.borderSubtle,
                    color: colors.foreground,
                  },
                ]}
              />
              <TextInput
                value={transactionId}
                onChangeText={setTransactionId}
                placeholder="Transaction ID"
                placeholderTextColor={colors.mutedForeground}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.input,
                    borderColor: colors.borderSubtle,
                    color: colors.foreground,
                  },
                ]}
              />
              <PrimaryButton
                title={pendingPurchase ? 'Approval Pending' : 'Request Enrollment'}
                disabled={pendingPurchase}
                loading={purchase.isPending}
                onPress={handlePurchase}
              />
            </View>
          )
        ) : null}

        {!isCommunity && course.type === 'premium' && !membershipActive ? (
          <View style={[styles.lockBox, { backgroundColor: colors.card }]}>
            <View style={styles.modHead}>
              <Feather name="lock" size={20} color={colors.gold} />
              <Text style={[styles.statusText, { color: colors.foreground, flex: 1 }]}>A current membership is required to access this platform course.</Text>
            </View>
            <PrimaryButton title="View plans" onPress={() => router.push('/membership' as never)} />
          </View>
        ) : null}

        {statusMessage ? (
          <Text style={[styles.statusText, { color: colors.gold }]}>
            {statusMessage}
          </Text>
        ) : null}
      </View>

      {isCommunity && enrolled ? (
        <View style={{ marginTop: 30 }}>
          <SectionHeader title="Course Modules" />
          {contentQuery.isLoading ? (
            <ActivityIndicator color={colors.primary} />
          ) : modules.length === 0 ? (
            <GlassCard>
              <Text style={[styles.desc, { color: colors.mutedForeground }]}>
                এখনো কোনো মডিউল যোগ করা হয়নি।
              </Text>
            </GlassCard>
          ) : (
            <View style={{ gap: 12 }}>
              {modules.map((mod, mIdx) => (
                <GlassCard key={`${mod.title}-${mIdx}`} style={{ gap: 10 }}>
                  <View style={styles.modHead}>
                    <View style={[styles.modNumber, { backgroundColor: colors.primary }]}>
                      <Text style={[styles.modNumberText, { color: colors.primaryForeground }]}>{mIdx + 1}</Text>
                    </View>
                    <Text style={[styles.modTitle, { color: colors.foreground }]}>{mod.title}</Text>
                  </View>
                  {mod.lessons.map((lesson, lIdx) => (
                    <View
                      key={`${lesson.title}-${lIdx}`}
                      style={[
                        styles.lessonItem,
                        { borderTopColor: colors.borderSubtle },
                      ]}
                    >
                      <Text style={[styles.lessonTitle, { color: colors.foreground }]}>
                        {lesson.title}
                      </Text>
                      {lesson.content ? (
                        <Text style={[styles.lessonBody, { color: colors.mutedForeground }]}>
                          {lesson.content}
                        </Text>
                      ) : null}
                      {lesson.videoUrl ? (
                        <PrimaryButton
                          title="Open Video"
                          icon="play"
                          onPress={() => WebBrowser.openBrowserAsync(lesson.videoUrl!)}
                          style={{ marginTop: 6 }}
                        />
                      ) : null}
                      {lesson.pdfUrl ? (
                        <PrimaryButton
                          variant="quiet"
                          title="Open PDF"
                          icon="file-text"
                          onPress={() => WebBrowser.openBrowserAsync(lesson.pdfUrl!)}
                          style={{ marginTop: 6 }}
                        />
                      ) : null}
                    </View>
                  ))}
                </GlassCard>
              ))}
            </View>
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { padding: 18, paddingTop: 8, paddingBottom: 60 },
  heroImage: { width: '100%', height: 210, borderRadius: 24, marginBottom: 20 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  badge: { paddingHorizontal: 14, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontFamily: 'AnekBangla_700Bold', fontSize: 17, lineHeight: 26 },
  meta: { flexShrink: 1, fontFamily: 'HindSiliguri_600SemiBold', fontSize: 14, lineHeight: 21, textAlign: 'right' },
  title: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 28, lineHeight: 40 },
  desc: { fontFamily: 'HindSiliguri_400Regular', fontSize: 16, lineHeight: 26 },
  payCard: { gap: 12, marginTop: 6, borderRadius: 22, padding: 22 },
  payHint: { fontFamily: 'HindSiliguri_500Medium', fontSize: 16, lineHeight: 25 },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontFamily: 'HindSiliguri_400Regular', fontSize: 16 },
  statusText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 15, lineHeight: 23 },
  pendingBox: { borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  lockBox: { borderRadius: 20, padding: 18, gap: 14 },
  modHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  modNumber: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  modNumberText: { fontFamily: 'AnekBangla_700Bold', fontSize: 16, lineHeight: 24 },
  modTitle: { flex: 1, fontFamily: 'AnekBangla_700Bold', fontSize: 18, lineHeight: 27 },
  lessonItem: { borderTopWidth: 1, paddingTop: 12, gap: 4 },
  lessonTitle: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 16, lineHeight: 25 },
  lessonBody: { fontFamily: 'HindSiliguri_400Regular', fontSize: 15, lineHeight: 24 },
});

export default function CourseDetailScreen() {
  return (
    <AdGate section="course">
      <CourseDetailScreenContent />
    </AdGate>
  );
}
