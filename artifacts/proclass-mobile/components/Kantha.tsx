import React, { useEffect } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image, type ImageProps } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { useColors } from '@/hooks/useColors';

/** The PROCLASS NEXUS mark: an N sewn from one thread that ends in a bright node. */
export function NexusMark({ size = 44 }: { size?: number }) {
  const colors = useColors();
  const letter = 'M11 38V12L35 36V20';
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d={letter} stroke={colors.primary} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d={letter} stroke={colors.background} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="3.6 3.8" fill="none" />
      <Circle cx={35} cy={8.5} r={5.5} fill={colors.accent} />
    </Svg>
  );
}

export function Wordmark({ size = 20 }: { size?: number }) {
  const colors = useColors();
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      style={{
        fontFamily: 'AnekBangla_800ExtraBold',
        fontSize: size,
        lineHeight: Math.ceil(size * 1.4),
        color: colors.foreground,
      }}
    >
      PROCLASS <Text style={{ color: colors.primary }}>NEXUS</Text>
    </Text>
  );
}

/** A horizontal running stitch. */
export function Stitch({ color, style }: { color?: string; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return (
    <View pointerEvents="none" style={[{ height: 2 }, style]}>
      <Svg width="100%" height={2}>
        <Line x1="1" y1="1" x2="100%" y2="1" stroke={color ?? colors.stitch} strokeWidth={1.6} strokeDasharray="6 5" strokeLinecap="round" />
      </Svg>
    </View>
  );
}

/** Sewn-on edge for the few surfaces that deserve one. The parent must be the rounded surface. */
export function StitchedEdge({ radius = 16, color }: { radius?: number; color?: string }) {
  const colors = useColors();
  return (
    <View
      pointerEvents="none"
      style={[
        styles.edge,
        { borderRadius: radius, borderColor: color ?? colors.stitch },
      ]}
    />
  );
}

/** Embroidered banner with copy on the quiet left side of the artwork. */
export function ArtPatch({
  source,
  children,
  style,
  position = 'right center',
}: {
  source: ImageProps['source'];
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  position?: ImageProps['contentPosition'];
}) {
  const colors = useColors();
  return (
    <View style={[styles.patch, { backgroundColor: colors.card }, style]}>
      <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={position} accessible={false} />
      <LinearGradient
        colors={['rgba(10,33,37,0.94)', 'rgba(10,33,37,0.72)', 'rgba(10,33,37,0.05)']}
        locations={[0, 0.5, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <StitchedEdge radius={18} />
      <View style={styles.patchBody}>{children}</View>
    </View>
  );
}

const JOURNEY_POINTS = Array.from({ length: 11 }, (_, i) => ({
  x: 10 + i * 30,
  y: 24 + Math.sin(i * 1.15) * 13,
}));

function journeyPath(count: number) {
  return JOURNEY_POINTS.slice(0, count).reduce((d, p, i) => {
    if (i === 0) return `M${p.x} ${p.y}`;
    const prev = JOURNEY_POINTS[i - 1];
    const mid = (prev.x + p.x) / 2;
    return `${d} C${mid} ${prev.y} ${mid} ${p.y} ${p.x} ${p.y}`;
  }, '');
}

/** Level progress as a constellation: each node is a tenth of the way to the next level. */
export function JourneyPath({ percent }: { percent: number }) {
  const colors = useColors();
  const reached = Math.max(0, Math.min(10, Math.floor(percent / 10)));
  const reduced = useReducedMotion();
  const glow = useSharedValue(1);

  useEffect(() => {
    if (reduced) return;
    glow.value = withRepeat(withTiming(0.25, { duration: 1100 }), -1, true);
  }, [glow, reduced]);

  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));
  const here = JOURNEY_POINTS[reached];

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={styles.journey}
    >
      <Svg width="100%" height="100%" viewBox="0 0 320 48">
        <Path d={journeyPath(11)} stroke={colors.stitch} strokeWidth={2} strokeDasharray="5 5" strokeLinecap="round" fill="none" />
        {reached > 0 ? (
          <Path d={journeyPath(reached + 1)} stroke={colors.primary} strokeWidth={3.5} strokeLinecap="round" fill="none" />
        ) : null}
        {JOURNEY_POINTS.map((p, i) => (
          <Circle
            key={p.x}
            cx={p.x}
            cy={p.y}
            r={i === reached ? 7 : i === 10 ? 6 : 4}
            fill={i === reached ? colors.accent : i < reached ? colors.primary : colors.cardElevated}
            stroke={i > reached ? colors.stitch : colors.background}
            strokeWidth={1.5}
          />
        ))}
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, glowStyle]} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 320 48">
          <Circle cx={here.x} cy={here.y} r={9.2} stroke={colors.accent} strokeWidth={1.4} fill="none" />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Course cover: the real thumbnail, or a sewn cloth cover in one of the thread colours. */
export function CourseCover({
  id,
  title,
  thumbnail,
  style,
}: {
  id: string;
  title?: string;
  thumbnail?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const tones = [
    [colors.primary, colors.primaryForeground],
    [colors.accent, colors.accentForeground],
    [colors.secondary, colors.secondaryForeground],
    [colors.paper, colors.paperForeground],
  ];
  const hash = Array.from(String(id)).reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const [background, ink] = tones[hash % tones.length];

  return (
    <View style={[styles.cover, { backgroundColor: thumbnail ? colors.muted : background }, style]}>
      {thumbnail ? (
        <Image source={{ uri: thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <>
          <StitchedEdge radius={9} color={ink} />
          <Text numberOfLines={3} style={[styles.coverText, { color: ink }]}>
            {title || 'PROCLASS NEXUS'}
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  edge: { position: 'absolute', top: 6, right: 6, bottom: 6, left: 6, borderWidth: 1.2, borderStyle: 'dashed' },
  patch: { borderRadius: 24, overflow: 'hidden' },
  patchBody: { padding: 22 },
  journey: { width: '100%', aspectRatio: 320 / 48 },
  cover: { borderRadius: 14, overflow: 'hidden', justifyContent: 'flex-end' },
  coverText: { fontFamily: 'AnekBangla_700Bold', fontSize: 14, lineHeight: 21, padding: 14 },
});
