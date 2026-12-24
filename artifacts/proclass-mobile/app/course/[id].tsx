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
      ) : null}

      <GlassCard style={{ gap: 10 }}>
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
            <Text style={[styles.statusText, { color: colors.foreground }]}>This community course is waiting for approval and is not open for enrollment yet.</Text>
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
            <View style={{ gap: 10, marginTop: 6 }}>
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
          <View style={[styles.pendingBox, { backgroundColor: colors.goldSoft }]}>
            <Feather name="lock" size={16} color={colors.gold} />
            <Text style={[styles.statusText, { color: colors.foreground, flex: 1 }]}>A current membership is required to access this platform course.</Text>
            <PrimaryButton title="View plans" onPress={() => router.push('/membership' as never)} />
          </View>
        ) : null}

        {statusMessage ? (
          <Text style={[styles.statusText, { color: colors.gold }]}>
            {statusMessage}
          </Text>
        ) : null}
      </GlassCard>

      {isCommunity && enrolled ? (
        <View style={{ marginTop: 18 }}>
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
                  <Text style={[styles.modTitle, { color: colors.foreground }]}>
                    {mIdx + 1}. {mod.title}
                  </Text>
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
  content: { padding: 18, paddingBottom: 60 },
  heroImage: { width: '100%', height: 190, borderRadius: 20, marginBottom: 14 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  meta: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 21, lineHeight: 28 },
  desc: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20 },
  payHint: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  input: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
  },
  statusText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  pendingBox: { borderRadius: 13, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 9 },
  modTitle: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  lessonItem: { borderTopWidth: 1, paddingTop: 10, gap: 4 },
  lessonTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  lessonBody: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
});

export default function CourseDetailScreen() {
  return (
    <AdGate section="course">
      <CourseDetailScreenContent />
    </AdGate>
  );
}
