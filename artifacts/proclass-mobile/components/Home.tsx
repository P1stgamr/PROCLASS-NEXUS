import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { art } from '@/constants/art';
import { JourneyPath, StitchedEdge } from '@/components/Kantha';
import { triggerHaptic, useTone, type Tone } from '@/components/UI';
import { useColors } from '@/hooks/useColors';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

const CLOTH = 'rgba(10,33,37,1)';
const CLEAR = 'rgba(10,33,37,0)';

/** The embroidered night river behind the top of home. Sits under the scroll content. */
export function HomeScene({ top, compact }: { top: number; compact?: boolean }) {
  const { width } = useWindowDimensions();
  const size = Math.min(compact ? width * 0.82 : width, 520);
  return (
    <View pointerEvents="none" style={[styles.scene, { top, width: size, height: size }]}>
      <Image source={art.home} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
      <LinearGradient colors={[CLOTH, CLEAR, CLEAR, CLOTH]} locations={[0, 0.2, 0.8, 1]} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={[CLOTH, CLEAR]} start={{ x: 0, y: 0 }} end={{ x: 0.5, y: 0 }} style={StyleSheet.absoluteFill} />
    </View>
  );
}

export function LevelCard({
  level,
  xpInLevel,
  percent,
  stats,
}: {
  level: number;
  xpInLevel: number;
  percent: number;
  stats: { label: string; value: string; icon: IconName; tone: Tone }[];
}) {
  const colors = useColors();
  return (
    <View style={[styles.levelCard, { backgroundColor: colors.card }]}>
      <View style={styles.levelTop}>
        <Text style={[styles.level, { color: colors.foreground }]}>Level {level}</Text>
        <Text style={[styles.levelXp, { color: colors.mutedForeground }]}>{xpInLevel} / 1000 XP</Text>
      </View>
      <JourneyPath percent={percent} />
      <View style={styles.stats}>
        {stats.map((stat, index) => (
          <Stat key={stat.label} {...stat} divided={index > 0} />
        ))}
      </View>
    </View>
  );
}

function Stat({ label, value, icon, tone, divided }: { label: string; value: string; icon: IconName; tone: Tone; divided: boolean }) {
  const colors = useColors();
  const { ink } = useTone(tone);
  return (
    <View style={[styles.stat, divided && { borderLeftWidth: 1, borderLeftColor: colors.borderSubtle, paddingLeft: 14 }]}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.statValue, { color: ink }]}>
        {value}
      </Text>
      <View style={styles.statLabelRow}>
        <MaterialCommunityIcons name={icon} size={14} color={colors.mutedForeground} />
        <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
      </View>
    </View>
  );
}

/** The two things students open the app for, as full-colour cloth patches. */
export function BigTile({ label, icon, tone, onPress }: { label: string; icon: IconName; tone: 'marigold' | 'coral'; onPress: () => void }) {
  const colors = useColors();
  const background = tone === 'marigold' ? colors.primary : colors.accent;
  const ink = tone === 'marigold' ? colors.primaryForeground : colors.accentForeground;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        triggerHaptic();
        onPress();
      }}
      style={({ pressed }) => [styles.bigTile, { backgroundColor: background, transform: [{ scale: pressed ? 0.975 : 1 }] }]}
    >
      <StitchedEdge radius={17} color={ink} />
      <MaterialCommunityIcons name={icon} size={38} color={ink} />
      <View style={styles.bigTileFoot}>
        <Text style={[styles.bigTileLabel, { color: ink }]}>{label}</Text>
        <Feather name="arrow-right" size={20} color={ink} />
      </View>
    </Pressable>
  );
}

export function SmallAction({ label, icon, tone, onPress }: { label: string; icon: IconName; tone: Tone; onPress: () => void }) {
  const colors = useColors();
  const { ink } = useTone(tone);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        triggerHaptic();
        onPress();
      }}
      style={({ pressed }) => [styles.smallAction, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={[styles.smallIcon, { backgroundColor: colors.card }]}>
        <MaterialCommunityIcons name={icon} size={25} color={ink} />
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.smallLabel, { color: colors.foreground }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export type ThreadStop = { title: string; detail: string; icon: IconName; tone: Tone; onPress: () => void };

/** Signed-out tour: every part of the app as a stop on one thread. */
export function ThreadMap({ stops }: { stops: ThreadStop[] }) {
  return (
    <View>
      {stops.map((stop, index) => (
        <Stop key={stop.title} {...stop} last={index === stops.length - 1} />
      ))}
    </View>
  );
}

function Stop({ title, detail, icon, tone, onPress, last }: ThreadStop & { last: boolean }) {
  const colors = useColors();
  const { ink } = useTone(tone);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        triggerHaptic();
        onPress();
      }}
      style={({ pressed }) => [styles.stop, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={styles.rail}>
        <View style={[styles.stopNode, { backgroundColor: ink }]}>
          <MaterialCommunityIcons name={icon} size={24} color={colors.background} />
        </View>
        {!last ? <View style={[styles.thread, { borderColor: colors.stitch }]} /> : null}
      </View>
      <View style={[styles.stopCopy, !last && { paddingBottom: 24 }]}>
        <Text style={[styles.stopTitle, { color: colors.foreground }]}>{title}</Text>
        <Text style={[styles.stopDetail, { color: colors.mutedForeground }]}>{detail}</Text>
      </View>
      <Feather name="chevron-right" size={20} color={colors.mutedForeground} style={{ marginTop: 13 }} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scene: { position: 'absolute', right: 0 },
  levelCard: { borderRadius: 24, padding: 18, gap: 12 },
  levelTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  level: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 24, lineHeight: 34 },
  levelXp: { fontFamily: 'HindSiliguri_500Medium', fontSize: 14, lineHeight: 21 },
  stats: { flexDirection: 'row', gap: 12, marginTop: 4 },
  stat: { flex: 1 },
  statValue: { fontFamily: 'AnekBangla_700Bold', fontSize: 23, lineHeight: 34 },
  statLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statLabel: { fontFamily: 'HindSiliguri_400Regular', fontSize: 13, lineHeight: 20 },
  bigTile: { flex: 1, minHeight: 138, borderRadius: 23, padding: 19, justifyContent: 'space-between' },
  bigTileFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bigTileLabel: { fontFamily: 'AnekBangla_800ExtraBold', fontSize: 23, lineHeight: 34 },
  smallAction: { flex: 1, alignItems: 'center', gap: 6 },
  smallIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  smallLabel: { fontFamily: 'HindSiliguri_500Medium', fontSize: 12.5, lineHeight: 20, textAlign: 'center' },
  stop: { flexDirection: 'row', gap: 16 },
  rail: { width: 48, alignItems: 'center' },
  stopNode: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  thread: { flex: 1, width: 0, borderWidth: 1, borderStyle: 'dashed', marginVertical: 4 },
  stopCopy: { flex: 1 },
  stopTitle: { fontFamily: 'AnekBangla_700Bold', fontSize: 19, lineHeight: 28 },
  stopDetail: { fontFamily: 'HindSiliguri_400Regular', fontSize: 15, lineHeight: 23 },
});
