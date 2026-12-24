import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Image, type ImageProps } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { Feather } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stitch, StitchedEdge } from '@/components/Kantha';
import { useColors } from '@/hooks/useColors';

type FeatherName = React.ComponentProps<typeof Feather>['name'];
export type Tone = 'marigold' | 'coral' | 'jade' | 'cream';

export function useTone(tone: Tone) {
  const colors = useColors();
  return {
    marigold: { ink: colors.primary, soft: colors.primarySoft },
    coral: { ink: colors.accent, soft: colors.accentSoft },
    jade: { ink: colors.secondary, soft: colors.secondarySoft },
    cream: { ink: colors.paper, soft: colors.surfaceGlass },
  }[tone];
}

export function triggerHaptic(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light,
) {
  if (Platform.OS !== 'web') {
    Haptics.impactAsync(style).catch(() => undefined);
  }
}

export function GlassCard({
  children,
  style,
  onPress,
  testID,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  testID?: string;
}) {
  const colors = useColors();
  const cardStyle: ViewStyle = {
    backgroundColor: colors.card,
    // Same tone as the fill: screens recolour it only to signal a state.
    borderColor: colors.card,
    borderWidth: 1.5,
    borderRadius: 20,
    padding: 16,
  };

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        onPress={() => {
          triggerHaptic();
          onPress();
        }}
        style={({ pressed }) => [
          cardStyle,
          pressed && { opacity: 0.86, transform: [{ scale: 0.985 }] },
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={[cardStyle, style]}>
      {children}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  disabled,
  loading,
  icon,
  style,
  testID,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: FeatherName;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  variant?: 'primary' | 'quiet';
}) {
  const colors = useColors();
  const isDisabled = Boolean(disabled || loading);
  const quiet = variant === 'quiet';
  const ink = quiet ? colors.foreground : colors.primaryForeground;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: Boolean(loading) }}
      disabled={isDisabled}
      onPress={() => {
        triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: quiet ? colors.cardElevated : colors.primary,
          borderBottomColor: quiet ? colors.border : colors.primaryEdge,
          opacity: isDisabled ? 0.5 : 1,
          transform: [{ translateY: pressed ? 2 : 0 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={ink} />
      ) : (
        <>
          {icon ? <Feather name={icon} size={18} color={ink} /> : null}
          <Text style={[styles.buttonText, { color: ink }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={() => {
        triggerHaptic();
        onPress();
      }}
      style={[styles.chip, { backgroundColor: active ? colors.paper : colors.card }]}
    >
      <Text style={[styles.chipText, { color: active ? colors.paperForeground : colors.mutedForeground }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Two or three mutually exclusive views of the same list. */
export function Segments<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  return (
    <View accessibilityRole="tablist" style={[styles.segments, { backgroundColor: colors.card }, style]}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, active && { backgroundColor: colors.paper }]}
          >
            <Text style={[styles.segmentText, { color: active ? colors.paperForeground : colors.mutedForeground }]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const colors = useColors();
  return (
    <View style={styles.sectionHeader}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.foreground }]}>
        {title}
      </Text>
      <Stitch style={styles.sectionStitch} />
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={12}>
          <Text style={[styles.sectionAction, { color: colors.primary }]}>{actionLabel}</Text>
        </Pressable>
      ) : (
        <View style={[styles.sectionNode, { backgroundColor: colors.accent }]} />
      )}
    </View>
  );
}

export function ScreenHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const colors = useColors();
  return (
    <View>
      <Text accessibilityRole="header" style={[styles.screenTitle, { color: colors.foreground }]}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={[styles.screenSub, { color: colors.mutedForeground }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

/** Header for stack screens that hide the native one. */
export function StackHeader({
  title,
  subtitle,
  onBack,
  trailing,
  inset = true,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  trailing?: React.ReactNode;
  /** Turn off when the parent already pads for the status bar and screen edges. */
  inset?: boolean;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const top = (Platform.OS === 'web' ? 67 : insets.top) + 8;
  return (
    <View style={[styles.stackHeader, inset && { paddingTop: top, paddingHorizontal: 18, paddingBottom: 12 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={onBack}
        style={({ pressed }) => [styles.back, { backgroundColor: pressed ? colors.cardElevated : colors.card }]}
      >
        <Feather name="arrow-left" size={21} color={colors.foreground} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" style={[styles.stackTitle, { color: colors.foreground }]}>
          {title}
        </Text>
        {subtitle ? <Text style={[styles.stackSub, { color: colors.mutedForeground }]}>{subtitle}</Text> : null}
      </View>
      {trailing}
    </View>
  );
}

/** One surface that holds several related rows. */
export function ListGroup({ children }: { children: React.ReactNode }) {
  const colors = useColors();
  const rows = React.Children.toArray(children);
  return (
    <View style={[styles.group, { backgroundColor: colors.card }]}>
      {rows.map((row, index) => (
        <View key={index}>
          {index > 0 ? <Stitch color={colors.borderSubtle} style={styles.groupStitch} /> : null}
          {row}
        </View>
      ))}
    </View>
  );
}

export function ListRow({
  icon,
  title,
  subtitle,
  trailing,
  destructive,
  tone = 'marigold',
  onPress,
  testID,
}: {
  icon: FeatherName;
  title: string;
  subtitle?: string;
  /** Replaces the chevron shown on pressable rows. */
  trailing?: React.ReactNode;
  destructive?: boolean;
  tone?: Tone;
  onPress?: () => void;
  testID?: string;
}) {
  const colors = useColors();
  const { ink, soft } = useTone(tone);
  return (
    <GlassCard testID={testID} onPress={onPress} style={styles.listRow}>
      <View style={[styles.listIcon, { backgroundColor: destructive ? colors.destructiveSoft : soft }]}>
        <Feather name={icon} size={19} color={destructive ? colors.destructive : ink} />
      </View>
      <View style={styles.listCopy}>
        <Text style={[styles.listTitle, { color: destructive ? colors.destructive : colors.foreground }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.listSub, { color: colors.mutedForeground }]}>{subtitle}</Text>
        ) : null}
      </View>
      {trailing ??
        (onPress ? <Feather name="chevron-right" size={19} color={colors.mutedForeground} /> : null)}
    </GlassCard>
  );
}

export function EmptyState({
  icon,
  title,
  subtitle,
  actionLabel,
  onAction,
  image,
}: {
  icon: FeatherName;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Artwork shown in place of the icon. */
  image?: ImageProps['source'];
}) {
  const colors = useColors();
  return (
    <View style={styles.emptyWrap}>
      {image ? (
        <View style={[styles.emptyArt, { backgroundColor: colors.card }]}>
          <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="right center" accessible={false} />
          <StitchedEdge radius={26} />
        </View>
      ) : (
        <View style={[styles.emptyIcon, { backgroundColor: colors.card }]}>
          <StitchedEdge radius={40} color={colors.primaryBorder} />
          <Feather name={icon} size={30} color={colors.primary} />
        </View>
      )}
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.emptySub, { color: colors.mutedForeground }]}>{subtitle}</Text>
      ) : null}
      {actionLabel && onAction ? (
        <PrimaryButton title={actionLabel} onPress={onAction} style={styles.emptyAction} />
      ) : null}
    </View>
  );
}

/** Quiet placeholder rows shaped like the list that is loading. */
export function SkeletonList({ rows = 4, height = 96 }: { rows?: number; height?: number }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduced) return;
    pulse.value = withRepeat(withTiming(0.5, { duration: 850 }), -1, true);
  }, [pulse, reduced]);

  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Animated.View accessibilityLabel="Loading" accessibilityState={{ busy: true }} style={[{ gap: 12 }, pulseStyle]}>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={[styles.skeleton, { height, backgroundColor: colors.card }]}>
          <View style={[styles.skeletonBlock, { backgroundColor: colors.muted }]} />
          <View style={{ flex: 1, gap: 10 }}>
            <View style={[styles.skeletonLine, { width: index % 2 ? '62%' : '78%', backgroundColor: colors.muted }]} />
            <View style={[styles.skeletonLine, { width: '40%', backgroundColor: colors.muted }]} />
          </View>
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: 16,
    borderBottomWidth: 3,
    paddingHorizontal: 20,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  buttonText: { flexShrink: 1, fontFamily: 'HindSiliguri_700Bold', fontSize: 16, lineHeight: 25, textAlign: 'center' },
  chip: { minHeight: 42, paddingHorizontal: 17, paddingVertical: 8, borderRadius: 21, justifyContent: 'center' },
  chipText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 14, lineHeight: 22 },
  segments: { flexDirection: 'row', padding: 4, borderRadius: 18 },
  segment: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segmentText: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 14, lineHeight: 22 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  sectionTitle: { flexShrink: 1, fontFamily: 'AnekBangla_700Bold', fontSize: 20, lineHeight: 30 },
  sectionStitch: { flex: 1, minWidth: 16 },
  sectionNode: { width: 9, height: 9, borderRadius: 5 },
  sectionAction: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 14, lineHeight: 22 },
  screenTitle: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 32, lineHeight: 46 },
  screenSub: { fontFamily: 'HindSiliguri_400Regular', fontSize: 15, lineHeight: 23 },
  stackHeader: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stackTitle: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 25, lineHeight: 36 },
  stackSub: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21 },
  group: { borderRadius: 22, overflow: 'hidden' },
  groupStitch: { marginLeft: 74, marginRight: 16 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  listIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  listCopy: { flex: 1, gap: 1 },
  listTitle: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 16, lineHeight: 25 },
  listSub: { fontFamily: 'HindSiliguri_400Regular', fontSize: 14, lineHeight: 21 },
  emptyWrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: 32, paddingHorizontal: 24 },
  emptyArt: { width: 184, height: 184, borderRadius: 32, overflow: 'hidden', marginBottom: 20 },
  emptyIcon: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyTitle: { fontFamily: 'AnekBangla_700Bold', fontSize: 21, lineHeight: 31, textAlign: 'center' },
  emptySub: { fontFamily: 'HindSiliguri_400Regular', fontSize: 15, lineHeight: 23, textAlign: 'center', marginTop: 4, maxWidth: 320 },
  emptyAction: { marginTop: 20, minWidth: 190 },
  skeleton: { borderRadius: 20, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 },
  skeletonBlock: { width: 56, height: '100%', borderRadius: 12 },
  skeletonLine: { height: 12, borderRadius: 6 },
});
