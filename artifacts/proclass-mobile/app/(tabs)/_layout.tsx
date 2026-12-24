import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { Tabs } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import palette from '@/constants/colors';
import { Stitch } from '@/components/Kantha';

function TabIcon({
  focused,
  symbol,
  icon,
}: {
  focused: boolean;
  symbol: SymbolViewProps['name'];
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
}) {
  const colors = useColors();
  const tint = focused ? colors.primaryForeground : colors.mutedForeground;
  return (
    <View style={[styles.tabIcon, focused && { backgroundColor: colors.primary }]}>
      {Platform.OS === 'ios' ? (
        <SymbolView name={symbol} tintColor={tint} size={20} />
      ) : (
        <MaterialCommunityIcons name={icon} size={21} color={tint} />
      )}
    </View>
  );
}

function NativeTabLayout() {
  return (
    <NativeTabs
      tintColor={palette.dark.primary}
      labelStyle={{ fontFamily: 'HindSiliguri_600SemiBold', fontSize: 11 }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'house', selected: 'house.fill' }}
        />
        <NativeTabs.Trigger.Label>হোম</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="courses">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'book', selected: 'book.fill' }}
        />
        <NativeTabs.Trigger.Label>কোর্স</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="practice">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'trophy', selected: 'trophy.fill' }}
        />
        <NativeTabs.Trigger.Label>পরীক্ষা</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ai">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'sparkles', selected: 'sparkles' }}
        />
        <NativeTabs.Trigger.Label>AI</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="more">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' }}
        />
        <NativeTabs.Trigger.Label>আরও</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const colors = useColors();
  const isIOS = Platform.OS === 'ios';
  const isWeb = Platform.OS === 'web';

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        headerShown: false,
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: isIOS ? 'transparent' : colors.input,
          borderTopWidth: 0,
          elevation: 0,
          ...(isWeb ? { height: 84 } : {}),
        },
        tabBarLabelStyle: styles.tabLabel,
        tabBarBackground: () => (
          <View style={[StyleSheet.absoluteFill, !isIOS && { backgroundColor: colors.input }]}>
            {isIOS ? <BlurView intensity={95} tint="dark" style={StyleSheet.absoluteFill} /> : null}
            <Stitch />
          </View>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'হোম',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} symbol="house" icon="home-variant" />,
        }}
      />
      <Tabs.Screen
        name="courses"
        options={{
          title: 'কোর্স',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} symbol="book" icon="book-open-page-variant" />,
        }}
      />
      <Tabs.Screen
        name="practice"
        options={{
          title: 'পরীক্ষা',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} symbol="trophy" icon="timer-outline" />,
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{
          title: 'AI',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} symbol="sparkles" icon="creation" />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Account',
          href: null,
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} symbol="person" icon="account" />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'আরও',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} symbol="square.grid.2x2" icon="view-grid" />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabIcon: { width: 52, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tabLabel: { fontFamily: 'HindSiliguri_600SemiBold', fontSize: 12, lineHeight: 18 },
});

export default function TabLayout() {
  if (isLiquidGlassAvailable()) {
    return <NativeTabLayout />;
  }
  return <ClassicTabLayout />;
}
