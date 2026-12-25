import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useColors } from '@/hooks/useColors';

export function StartupScreen() {
  const colors = useColors();
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.92)).current;
  const haloScale = useRef(new Animated.Value(0.92)).current;
  const haloOpacity = useRef(new Animated.Value(0.2)).current;
  const useNativeDriver = Platform.OS !== 'web';

  useEffect(() => {
    const logoEntrance = Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.quad),
        useNativeDriver,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        damping: 16,
        stiffness: 150,
        useNativeDriver,
      }),
    ]);
    const haloPulse = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(haloScale, {
            toValue: 1.08,
            duration: 1050,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver,
          }),
          Animated.timing(haloOpacity, {
            toValue: 0.55,
            duration: 1050,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver,
          }),
        ]),
        Animated.parallel([
          Animated.timing(haloScale, {
            toValue: 0.92,
            duration: 1050,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver,
          }),
          Animated.timing(haloOpacity, {
            toValue: 0.2,
            duration: 1050,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver,
          }),
        ]),
      ]),
    );
    logoEntrance.start();
    haloPulse.start();

    return () => {
      logoEntrance.stop();
      haloPulse.stop();
    };
  }, [haloOpacity, haloScale, logoOpacity, logoScale, useNativeDriver]);

  return (
    <View
      accessibilityLabel="PROCLASS NEXUS চালু হচ্ছে"
      accessibilityState={{ busy: true }}
      style={[styles.root, { backgroundColor: colors.background }]}
    >
      <StatusBar style="light" />
      <View style={styles.center}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.halo,
            {
              borderColor: colors.primaryBorder,
              opacity: haloOpacity,
              transform: [{ scale: haloScale }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.logoFrame,
            {
              backgroundColor: colors.card,
              opacity: logoOpacity,
              transform: [{ scale: logoScale }],
            },
          ]}
        >
          <Image
            source={require('../assets/images/icon.png')}
            contentFit="cover"
            style={styles.logo}
            accessible={false}
          />
        </Animated.View>
        <Animated.View style={{ opacity: logoOpacity }}>
          <Text style={[styles.brand, { color: colors.foreground }]}>
            PROCLASS <Text style={{ color: colors.primary }}>NEXUS</Text>
          </Text>
          <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
            আপনার শেখার জগৎ তৈরি হচ্ছে
          </Text>
        </Animated.View>
        <View style={styles.loadingRow}>
          <View style={[styles.loadingDot, { backgroundColor: colors.primary }]} />
          <View style={[styles.loadingDot, { backgroundColor: colors.secondary }]} />
          <View style={[styles.loadingDot, { backgroundColor: colors.accent }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center', gap: 14 },
  halo: {
    position: 'absolute',
    width: 178,
    height: 178,
    borderRadius: 89,
    borderWidth: 1.5,
  },
  logoFrame: {
    width: 126,
    height: 126,
    borderRadius: 30,
    overflow: 'hidden',
  },
  logo: { width: '100%', height: '100%' },
  brand: {
    fontFamily: 'AnekBangla_800ExtraBold',
    fontSize: 25,
    lineHeight: 34,
    textAlign: 'center',
    letterSpacing: 0.4,
  },
  tagline: {
    fontFamily: 'HindSiliguri_500Medium',
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8 },
  loadingDot: { width: 6, height: 6, borderRadius: 3 },
});
