import React, { useState } from 'react';
import { ActivityIndicator, Switch, Text, View } from 'react-native';
import {
  deleteAdminContent,
  saveAdminContent,
  useGetAdminContent,
  type AdminContentItem,
  type AdminField,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { apiErrorMessage } from '@/lib/apiError';
import { Chip, GlassCard, PrimaryButton } from '@/components/UI';
import { ConfirmButton, Field, styles, useAction } from './shared';

const SECTIONS = [
  ['courses', 'Course'],
  ['questions', 'প্রশ্ন'],
  ['modelTests', 'Model test'],
  ['quizSchedules', 'Daily quiz'],
  ['premiumExams', 'Premium exam'],
  ['membershipPlans', 'Plan'],
  ['tasks', 'Task'],
  ['dailyMissions', 'Mission'],
  ['quizzes', 'Quiz'],
  ['codingChallenges', 'Coding'],
  ['communities', 'Community'],
  ['platformSettings', 'Settings'],
  ['settings', 'Withdraw settings'],
];

/** One input, chosen by the field type the server describes. */
function Input({ field, value, onChange }: { field: AdminField; value: string; onChange: (value: string) => void }) {
  const colors = useColors();
  if (field.type === 'bool') {
    return (
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.foreground, flex: 1 }]}>{field.label}</Text>
        <Switch value={value === 'true'} onValueChange={(on) => onChange(String(on))} />
      </View>
    );
  }
  if (field.type === 'select') {
    return (
      <View style={{ gap: 6 }}>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>{field.label}</Text>
        <View style={styles.wrap}>
          {field.options.map((option) => (
            <Chip key={option} label={option} active={value === option} onPress={() => onChange(option)} />
          ))}
        </View>
      </View>
    );
  }
  return (
    <Field
      label={field.type === 'date' ? `${field.label} (2026-12-31 18:00)` : field.label}
      value={value}
      onChangeText={onChange}
      multiline={field.type === 'long' || field.type === 'lines'}
      keyboardType={field.type === 'number' ? 'decimal-pad' : 'default'}
    />
  );
}

function Section({ collection }: { collection: string }) {
  const colors = useColors();
  const query = useGetAdminContent(collection);
  const { busy, message, setMessage, run } = useAction();
  const [editing, setEditing] = useState<AdminContentItem | null>(null);
  const [search, setSearch] = useState('');
  const data = query.data;

  if (query.isLoading) return <ActivityIndicator color={colors.primary} />;
  if (!data) return <Text style={[styles.label, { color: colors.destructive }]}>{apiErrorMessage(query.error)}</Text>;

  const open = (item: AdminContentItem) => {
    setMessage('');
    setEditing(item);
  };
  const finish = async (action: () => Promise<unknown>, done: string) => {
    if (await run(action, done)) {
      setEditing(null);
      await query.refetch();
    }
  };
  const matches = data.items.filter((item) => item.label.toLowerCase().includes(search.trim().toLowerCase()));

  if (editing) {
    return (
      <View style={styles.stack}>
        <Text onPress={() => setEditing(null)} style={[styles.label, { color: colors.secondary }]}>← তালিকায় ফিরুন</Text>
        <GlassCard style={styles.stack}>
          {data.fields.map((field) => (
            <Input
              key={field.key}
              field={field}
              value={editing.values[field.key] ?? ''}
              onChange={(value) => setEditing((item) => item && { ...item, values: { ...item.values, [field.key]: value } })}
            />
          ))}
          <PrimaryButton
            title="Save করুন"
            loading={busy}
            onPress={() => finish(() => saveAdminContent(collection, editing.id, { values: editing.values }), 'Save হয়েছে।')}
          />
          {data.canDelete && editing.id !== 'new' ? (
            <ConfirmButton danger disabled={busy} label="মুছে ফেলুন" onConfirm={() => finish(() => deleteAdminContent(collection, editing.id), 'মোছা হয়েছে।')} />
          ) : null}
        </GlassCard>
        {message ? <Text style={[styles.label, { color: colors.gold }]}>{message}</Text> : null}
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      {message ? <Text style={[styles.label, { color: colors.gold }]}>{message}</Text> : null}
      {data.canCreate ? (
        <PrimaryButton title={`নতুন ${data.title}`} icon="plus" onPress={() => open({ id: 'new', label: '', values: { visible: 'true', active: 'true' } })} />
      ) : null}
      {data.items.length > 10 ? <Field label="খুঁজুন" value={search} onChangeText={setSearch} /> : null}
      {matches.slice(0, 50).map((item) => (
        <GlassCard key={item.id} onPress={() => open(item)}>
          <Text numberOfLines={2} style={[styles.label, { color: colors.foreground }]}>{item.label}</Text>
        </GlassCard>
      ))}
      <Text style={[styles.meta, { color: colors.mutedForeground }]}>
        {matches.length}টি{matches.length > 50 ? ' · প্রথম ৫০টি দেখানো হচ্ছে' : ''}
      </Text>
    </View>
  );
}

export function Content() {
  const [collection, setCollection] = useState('courses');
  return (
    <View style={styles.stack}>
      <View style={styles.wrap}>
        {SECTIONS.map(([id, label]) => (
          <Chip key={id} label={label} active={collection === id} onPress={() => setCollection(id)} />
        ))}
      </View>
      <Section key={collection} collection={collection} />
    </View>
  );
}
