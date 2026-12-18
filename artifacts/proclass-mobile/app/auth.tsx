import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { Chip, GlassCard, PrimaryButton } from '@/components/UI';

const GRADES = ['8', '9', '10', 'SSC', 'HSC'];

export default function AuthScreen() {
  const colors = useColors();
  const router = useRouter();
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [grade, setGrade] = useState('SSC');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!email.trim() || !password) {
      setError('ইমেইল ও পাসওয়ার্ড দিন।');
      return;
    }
    if (mode === 'signup' && !name.trim()) {
      setError('আপনার নাম লিখুন।');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (mode === 'login') {
        await signIn(email, password);
      } else {
        await signUp({ name, email, password, grade });
      }
      router.replace('/(tabs)');
    } catch (err: any) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAwareScrollViewCompat
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      bottomOffset={30}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.brandCenter}>
        <LinearGradient
          colors={[colors.primary, colors.secondary]}
          style={styles.logo}
        >
          <Ionicons name="flash" size={28} color={colors.primaryForeground} />
        </LinearGradient>
        <Text style={[styles.title, { color: colors.foreground }]}>
          PROCLASS NEXUS
        </Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          {mode === 'login' ? 'আপনার অ্যাকাউন্টে সাইন ইন করুন' : 'নতুন স্টুডেন্ট অ্যাকাউন্ট খুলুন'}
        </Text>
      </View>

      <GlassCard style={{ gap: 12 }}>
        {mode === 'signup' ? (
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="আপনার পূর্ণ নাম"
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
        ) : null}

        <TextInput
          testID="input-auth-email"
          value={email}
          onChangeText={setEmail}
          placeholder="Email address"
          placeholderTextColor={colors.mutedForeground}
          autoCapitalize="none"
          keyboardType="email-address"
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
          testID="input-auth-password"
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor={colors.mutedForeground}
          secureTextEntry
          style={[
            styles.input,
            {
              backgroundColor: colors.input,
              borderColor: colors.borderSubtle,
              color: colors.foreground,
            },
          ]}
        />

        {mode === 'signup' ? (
          <View style={styles.gradeRow}>
            {GRADES.map((g) => (
              <Chip
                key={g}
                label={g === 'SSC' || g === 'HSC' ? g : `Class ${g}`}
                active={grade === g}
                onPress={() => setGrade(g)}
              />
            ))}
          </View>
        ) : null}

        {error ? (
          <Text style={[styles.errorText, { color: colors.destructive }]}>
            {error}
          </Text>
        ) : null}

        <PrimaryButton
          testID="btn-auth-submit"
          title={mode === 'login' ? 'Sign In' : 'Create Account'}
          loading={loading}
          onPress={handleSubmit}
        />

        <Pressable
          onPress={() => {
            setMode((m) => (m === 'login' ? 'signup' : 'login'));
            setError(null);
          }}
          style={styles.switchBtn}
        >
          <Text style={[styles.switchText, { color: colors.secondary }]}>
            {mode === 'login'
              ? 'নতুন অ্যাকাউন্ট তৈরি করতে চান? Sign Up'
              : 'আগে থেকেই অ্যাকাউন্ট আছে? Sign In'}
          </Text>
        </Pressable>
      </GlassCard>
    </KeyboardAwareScrollViewCompat>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 20, paddingTop: 32, gap: 24 },
  brandCenter: { alignItems: 'center', gap: 8 },
  logo: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: 'Inter_700Bold', fontSize: 22 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13 },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
  },
  gradeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  errorText: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  switchBtn: { alignItems: 'center', paddingVertical: 8 },
  switchText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
});
