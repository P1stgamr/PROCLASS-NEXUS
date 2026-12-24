import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { apiErrorMessage } from '@/lib/apiError';

/** Runs one admin action at a time and keeps its outcome message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const run = async (action: () => Promise<unknown>, done = 'হয়ে গেছে।') => {
    setBusy(true);
    setMessage('');
    try {
      await action();
      setMessage(done);
      return true;
    } catch (error) {
      setMessage(apiErrorMessage(error));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, message, setMessage, run };
}

export function Field({ label, multiline, ...props }: TextInputProps & { label: string }) {
  const colors = useColors();
  return (
    <View style={{ gap: 4 }}>
      <Text style={[styles.meta, { color: colors.mutedForeground }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.mutedForeground}
        multiline={multiline}
        {...props}
        style={[styles.input, multiline && styles.multiline, { backgroundColor: colors.input, color: colors.foreground }]}
      />
    </View>
  );
}

/** A button that asks for a second tap before doing something that matters. */
export function ConfirmButton({
  label,
  onConfirm,
  disabled,
  danger,
}: {
  label: string;
  onConfirm: () => unknown;
  disabled?: boolean;
  danger?: boolean;
}) {
  const colors = useColors();
  const [armed, setArmed] = useState(false);
  const color = danger ? colors.destructive : colors.success;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => {
        if (!armed) {
          setArmed(true);
          setTimeout(() => setArmed(false), 3000);
          return;
        }
        setArmed(false);
        onConfirm();
      }}
      style={[styles.confirm, { borderColor: color, backgroundColor: armed ? color : 'transparent', opacity: disabled ? 0.5 : 1 }]}
    >
      <Text style={[styles.label, { color: armed ? colors.primaryForeground : color }]}>
        {armed ? 'নিশ্চিত? আবার চাপুন' : label}
      </Text>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  stack: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { minHeight: 46, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 10, fontFamily: 'HindSiliguri_400Regular', fontSize: 15 },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  label: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 14, lineHeight: 21 },
  meta: { fontFamily: 'HindSiliguri_400Regular', fontSize: 13, lineHeight: 20 },
  title: { fontFamily: 'AnekBangla_700Bold', fontSize: 20, lineHeight: 30 },
  confirm: { minHeight: 42, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
});
