import { FontAwesome6, MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs, useRouter } from 'expo-router';
import { Pressable } from 'react-native';

import { useAppTheme } from '@/constants/theme';
import { appRoutes } from '@/routes';

export default function TabsLayout() {
  const theme = useAppTheme();
  const router = useRouter();

  function renderSettingsButton() {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Abrir ajustes"
        onPress={() => router.push(appRoutes.settings)}
        style={{ paddingRight: 16 }}
      >
        <MaterialCommunityIcons
          name="cog-outline"
          size={24}
          color={theme.dark ? '#ffffff' : '#000000'}
        />
      </Pressable>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.onSurfaceVariant,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.outline,
          height: 68,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Jugar',
          tabBarIcon: ({ color, size }) => (
            <FontAwesome6
              name="table-cells"
              iconStyle="solid"
              color={color}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="pvp"
        options={{
          title: 'PvP',
          headerShown: true,
          headerTransparent: true,
          headerTitle: 'PvP',
          headerTintColor: theme.dark ? '#ffffff' : '#000000',
          headerTitleStyle: {
            color: theme.dark ? '#ffffff' : '#000000',
          },
          headerShadowVisible: false,
          headerStyle: {
            backgroundColor: 'transparent',
          },
          headerRight: renderSettingsButton,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="sword-cross"
              color={color}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="torneos"
        options={{
          href: null,
        }}
      />
      {/*
      <Tabs.Screen
        name="torneos"
        options={{
          title: 'Torneos',
          headerShown: true,
          headerTransparent: true,
          headerTitle: 'Torneos',
          headerTintColor: theme.dark ? '#ffffff' : '#000000',
          headerTitleStyle: {
            color: theme.dark ? '#ffffff' : '#000000',
          },
          headerShadowVisible: false,
          headerStyle: {
            backgroundColor: 'transparent',
          },
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Buscar torneos"
              style={{ paddingRight: 16 }}
            >
              <MaterialIcons
                name="search"
                size={24}
                color={theme.dark ? '#ffffff' : '#000000'}
              />
            </Pressable>
          ),
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="trophy-outline"
              color={color}
              size={size}
            />
          ),
        }}
      />
      */}
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Perfil',
          headerShown: true,
          headerTransparent: true,
          headerTitle: 'Perfil',
          headerTintColor: theme.dark ? '#ffffff' : '#000000',
          headerTitleStyle: {
            color: theme.dark ? '#ffffff' : '#000000',
          },
          headerShadowVisible: false,
          headerStyle: {
            backgroundColor: 'transparent',
          },
          headerRight: renderSettingsButton,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="account"
              color={color}
              size={size}
            />
          ),
        }}
      />
    </Tabs>
  );
}
