import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { listAdminRecipients, sendNotification } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { Chip, GlassCard } from '@/components/UI';
import { ConfirmButton, Field, styles, useAction } from './shared';

const TARGETS = [
  ['all', 'সবাই'],
  ['student', 'Student'],
  ['teacher', 'Teacher'],
];

export function Notify() {
  const colors = useColors();
  const [target, setTarget] = useState('all');
  const [text, setText] = useState('');
  const { busy, message, setMessage, run } = useAction();

  const send = async () => {
    if (!text.trim()) return setMessage('বার্তা লিখুন।');
    const ok = await run(async () => {
      const { uids } = await listAdminRecipients({ role: target });
      // The notification service takes at most 1000 people per call.
      for (let i = 0; i < uids.length; i += 1000) {
        await sendNotification({ recipients: uids.slice(i, i + 1000), type: 'announcement', message: text.trim() });
      }
    }, 'পাঠানো হয়েছে।');
    if (ok) setText('');
  };

  return (
    <View style={styles.stack}>
      <GlassCard style={styles.stack}>
        <View style={styles.wrap}>
          {TARGETS.map(([id, label]) => (
            <Chip key={id} label={label} active={target === id} onPress={() => setTarget(id)} />
          ))}
        </View>
        <Field label="বার্তা" value={text} multiline maxLength={500} onChangeText={setText} />
        <ConfirmButton label="Notification পাঠান" disabled={busy} onConfirm={send} />
      </GlassCard>
      {message ? <Text style={[styles.label, { color: colors.gold }]}>{message}</Text> : null}
    </View>
  );
}
