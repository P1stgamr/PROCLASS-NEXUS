import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { Feather } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { Tabs } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { SymbolView } from 'expo-symbols';

function NativeTabLayout() {
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'house', selected: 'house.fill' }}
        />
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="courses">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'book', selected: 'book.fill' }}
        />
        <NativeTabs.Trigger.Label>Courses</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="practice">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'trophy', selected: 'trophy.fill' }}
        />
        <NativeTabs.Trigger.Label>Exams</NativeTabs.Trigger.Label>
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
        <NativeTabs.Trigger.Label>More</NativeTabs.Trigger.Label>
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
          backgroundColor: isIOS ? 'transparent' : colors.background,
          borderTopWidth: 1,
          borderTopColor: colors.borderSubtle,
          elevation: 0,
          ...(isWeb ? { height: 84 } : {}),
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView
              intensity={95}
              tint="dark"
              style={StyleSheet.absoluteFill}
            />
          ) : isWeb ? (
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: colors.background },
              ]}
            />
          ) : null,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => {
            const tint = focused ? colors.primary : colors.mutedForeground;
            return isIOS ? (
              <SymbolView name="house" tintColor={tint} size={22} />
            ) : (
              <Feather name="home" size={21} color={tint} />
            );
          },
        }}
      />
      <Tabs.Screen
        name="courses"
        options={{
          title: 'Courses',
          tabBarIcon: ({ focused }) => {
            const tint = focused ? colors.primary : colors.mutedForeground;
            return isIOS ? (
              <SymbolView name="book" tintColor={tint} size={22} />
            ) : (
              <Feather name="book-open" size={21} color={tint} />
            );
          },
        }}
      />
      <Tabs.Screen
        name="practice"
        options={{
          title: 'Exams',
          tabBarIcon: ({ focused }) => {
            const tint = focused ? colors.primary : colors.mutedForeground;
            return isIOS ? (
              <SymbolView name="trophy" tintColor={tint} size={22} />
            ) : (
              <Feather name="award" size={21} color={tint} />
            );
          },
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{
          title: 'AI',
          tabBarIcon: ({ focused }) => {
            const tint = focused ? colors.primary : colors.mutedForeground;
            return isIOS ? (
              <SymbolView name="sparkles" tintColor={tint} size={22} />
            ) : (
              <Feather name="cpu" size={21} color={tint} />
            );
          },
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Account',
          href: null,
          tabBarIcon: ({ focused }) => {
            const tint = focused ? colors.primary : colors.mutedForeground;
            return isIOS ? (
              <SymbolView name="person" tintColor={tint} size={22} />
            ) : (
              <Feather name="user" size={21} color={tint} />
            );
          },
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          tabBarIcon: ({ focused }) => {
            const tint = focused ? colors.primary : colors.mutedForeground;
            return isIOS ? (
              <SymbolView name="square.grid.2x2" tintColor={tint} size={22} />
            ) : (
              <Feather name="grid" size={21} color={tint} />
            );
          },
        }}
      />
    </Tabs>
  );
}

export default function TabLayout() {
  if (isLiquidGlassAvailable()) {
    return <NativeTabLayout />;
  }
  return <ClassicTabLayout />;
}
