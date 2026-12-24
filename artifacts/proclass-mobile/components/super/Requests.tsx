import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import {
  decideAdminRequest,
  decideCommunityCoursePayment,
  decideCommunityWithdrawal,
  useListAdminRequests,
  type AdminRequest,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { apiErrorMessage } from '@/lib/apiError';
import { EmptyState, GlassCard } from '@/components/UI';
import { ConfirmButton, styles, useAction } from './shared';

const KINDS: Record<string, string> = {
  payment: 'Exam payment',
  'course-payment': 'Course payment',
  withdraw: 'Withdraw',
  membership: 'Membership',
  community: 'Community আবেদন',
  'community-withdrawal': 'Community withdraw',
};

function decide(request: AdminRequest, approve: boolean) {
  const action = approve ? 'approve' : 'reject';
  if (request.kind === 'course-payment') return decideCommunityCoursePayment(request.id, { action });
  if (request.kind === 'community-withdrawal') {
    const [communityId, requestId] = request.id.split('~');
    return decideCommunityWithdrawal(communityId, requestId, { action });
  }
  return decideAdminRequest(request.kind, request.id, { approve });
}

export function Requests() {
  const colors = useColors();
  const query = useListAdminRequests();
  const { busy, message, run } = useAction();
  const requests = query.data?.requests ?? [];

  const act = async (request: AdminRequest, approve: boolean) => {
    await run(() => decide(request, approve), approve ? 'অনুমোদন হয়েছে।' : 'বাতিল হয়েছে।');
    await query.refetch();
  };

  return (
    <View style={styles.stack}>
      <Text style={[styles.meta, { color: colors.mutedForeground }]}>
        টাকা হাতে পেয়েছেন বা পাঠিয়েছেন, নিশ্চিত হয়ে তারপর অনুমোদন করুন।
      </Text>
      {message ? <Text style={[styles.label, { color: colors.gold }]}>{message}</Text> : null}
      {query.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {query.isError ? <Text style={[styles.label, { color: colors.destructive }]}>{apiErrorMessage(query.error)}</Text> : null}
      {query.data && !requests.length ? <EmptyState icon="check-circle" title="কোনো অনুরোধ বাকি নেই" /> : null}
      {requests.map((request) => (
        <GlassCard key={`${request.kind}-${request.id}`} style={styles.stack}>
          <Text style={[styles.meta, { color: colors.secondary }]}>{KINDS[request.kind] ?? request.kind}</Text>
          <Text style={[styles.label, { color: colors.foreground }]}>{request.title}</Text>
          <Text selectable style={[styles.meta, { color: colors.mutedForeground }]}>{request.detail}</Text>
          <View style={styles.wrap}>
            <ConfirmButton label="অনুমোদন" disabled={busy} onConfirm={() => act(request, true)} />
            <ConfirmButton label="বাতিল" danger disabled={busy} onConfirm={() => act(request, false)} />
          </View>
        </GlassCard>
      ))}
    </View>
  );
}
