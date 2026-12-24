import React, { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import {
  updateAdminUser,
  useGetAdminContent,
  useListAdminUsers,
  type AdminUser,
  type AdminUserAction,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { apiErrorMessage } from '@/lib/apiError';
import { Chip, GlassCard, PrimaryButton } from '@/components/UI';
import { ConfirmButton, Field, styles, useAction } from './shared';

const ROLES = ['student', 'teacher', 'moderator', 'admin'];

function UserEditor({ user, onChanged, onClose }: { user: AdminUser; onChanged: () => unknown; onClose: () => void }) {
  const colors = useColors();
  const plans = useGetAdminContent('membershipPlans');
  const { busy, message, setMessage, run } = useAction();
  const [form, setForm] = useState({ name: user.name, role: user.role, coins: String(user.coins), xp: String(user.xp) });
  const [gift, setGift] = useState({ coins: '', message: '' });
  const text = { color: colors.foreground };
  const muted = { color: colors.mutedForeground };

  const act = async (body: AdminUserAction) => {
    const ok = await run(() => updateAdminUser(user.uid, body));
    if (ok) await onChanged();
    return ok;
  };
  const save = () => {
    const coins = Number(form.coins);
    const xp = Number(form.xp);
    if (!form.coins.trim() || !Number.isSafeInteger(coins) || coins < 0 || !form.xp.trim() || !Number.isSafeInteger(xp) || xp < 0) {
      return setMessage('Coin ও XP পূর্ণ সংখ্যায় দিন।');
    }
    void act({ action: 'save', name: form.name, role: form.role, coins, xp });
  };
  const sendGift = async () => {
    const coins = Number(gift.coins);
    if (!Number.isSafeInteger(coins) || coins < 1) return setMessage('Gift-এর coin সংখ্যা দিন।');
    if (await act({ action: 'gift', coins, message: gift.message })) setGift({ coins: '', message: '' });
  };

  return (
    <View style={styles.stack}>
      <Text onPress={onClose} style={[styles.label, { color: colors.secondary }]}>← তালিকায় ফিরুন</Text>
      <GlassCard style={styles.stack}>
        <Text style={[styles.meta, muted]}>{user.email} · {user.userNo} · membership: {user.membership}</Text>
        <GlassCard style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.meta, muted]}>Coin balance</Text>
            <Text style={[styles.title, text]}>{user.coins.toLocaleString()} coin</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.meta, muted]}>BDT value (withdrawal estimate)</Text>
            <Text style={[styles.title, { color: colors.success }]}>৳{user.bdtEquivalent.toFixed(2)}</Text>
          </View>
        </GlassCard>
        <Field label="নাম" value={form.name} onChangeText={(name) => setForm({ ...form, name })} />
        <View style={styles.wrap}>
          {ROLES.map((role) => (
            <Chip key={role} label={role} active={form.role === role} onPress={() => setForm({ ...form, role })} />
          ))}
        </View>
        <Field label="Coin" value={form.coins} keyboardType="number-pad" onChangeText={(coins) => setForm({ ...form, coins })} />
        <Field label="XP" value={form.xp} keyboardType="number-pad" onChangeText={(xp) => setForm({ ...form, xp })} />
        <PrimaryButton title="Save করুন" loading={busy} onPress={save} />
      </GlassCard>
      {message ? <Text style={[styles.label, { color: colors.gold }]}>{message}</Text> : null}

      <GlassCard style={styles.stack}>
        <Text style={[styles.label, text]}>Gift পাঠান</Text>
        <Field label="Coin" value={gift.coins} keyboardType="number-pad" onChangeText={(coins) => setGift({ ...gift, coins })} />
        <Field label="বার্তা (ঐচ্ছিক)" value={gift.message} onChangeText={(value) => setGift({ ...gift, message: value })} />
        <PrimaryButton title="Gift পাঠান" icon="gift" disabled={busy} onPress={sendGift} />
      </GlassCard>

      <GlassCard style={styles.stack}>
        <Text style={[styles.label, text]}>Membership দিন</Text>
        {plans.data?.items.map((plan) => (
          <ConfirmButton key={plan.id} disabled={busy} label={`${plan.label} দিন`} onConfirm={() => act({ action: 'grant', planId: plan.id })} />
        ))}
        {plans.data && !plans.data.items.length ? <Text style={[styles.meta, muted]}>আগে Content থেকে plan যোগ করুন।</Text> : null}
        <ConfirmButton danger disabled={busy} label="Membership বাতিল" onConfirm={() => act({ action: 'revoke' })} />
      </GlassCard>

      <GlassCard style={styles.stack}>
        {!user.verified ? <ConfirmButton disabled={busy} label="Verify করুন" onConfirm={() => act({ action: 'verify' })} /> : null}
        <ConfirmButton
          danger={!user.banned}
          disabled={busy}
          label={user.banned ? 'Ban তুলে নিন' : 'Ban করুন (login বন্ধ)'}
          onConfirm={() => act({ action: user.banned ? 'unban' : 'ban' })}
        />
      </GlassCard>
    </View>
  );
}

export function Users() {
  const colors = useColors();
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [selected, setSelected] = useState('');
  const query = useListAdminUsers({ q: term });
  const users = query.data?.users ?? [];
  const user = users.find((item) => item.uid === selected);

  if (user) {
    return <UserEditor key={`${user.uid}-${query.dataUpdatedAt}`} user={user} onChanged={query.refetch} onClose={() => setSelected('')} />;
  }
  return (
    <View style={styles.stack}>
      <Field label="নাম, email বা ID দিয়ে খুঁজুন" value={search} autoCapitalize="none" onChangeText={setSearch} onSubmitEditing={() => setTerm(search.trim())} />
      <PrimaryButton title="খুঁজুন" icon="search" onPress={() => setTerm(search.trim())} />
      {query.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {query.isError ? <Text style={[styles.label, { color: colors.destructive }]}>{apiErrorMessage(query.error)}</Text> : null}
      {query.data ? (
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          {query.data.total} জন{query.data.total > users.length ? ` · প্রথম ${users.length} জন দেখানো হচ্ছে` : ''}
        </Text>
      ) : null}
      {users.map((item) => (
        <GlassCard key={item.uid} onPress={() => setSelected(item.uid)}>
          <Text style={[styles.label, { color: colors.foreground }]}>{item.name || item.email || item.uid}</Text>
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>
            {item.role} · {item.coins.toLocaleString()} coin · ৳{item.bdtEquivalent.toFixed(2)}{item.banned ? ' · banned' : ''}
          </Text>
        </GlassCard>
      ))}
    </View>
  );
}
