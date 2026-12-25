import { Pressable, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '../../components/ui';
import { useTheme } from '../../theme';

function TabIcon({ name, focused, colors }) {
  return (
    <View
      style={{
        width: 48,
        height: 28,
        borderRadius: 14,
        backgroundColor: focused ? colors.primaryContainer : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <AppIcon
        name={name}
        size={21}
        color={focused ? colors.onPrimaryContainer : colors.onSurfaceVariant}
      />
    </View>
  );
}

export default function TabsLayout() {
  const { colors, typography, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const rippleColor = isDark
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(0, 0, 0, 0.12)';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarButton: ({ style, children, ...props }) => (
          <Pressable
            {...props}
            android_ripple={{
              color: rippleColor,
              borderless: true,
              radius: 34,
            }}
            style={style}
          >
            {children}
          </Pressable>
        ),
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.onSurfaceVariant,
        tabBarIconStyle: {
          width: 48,
          height: 28,
          marginBottom: 2,
        },
        tabBarLabelStyle: {
          ...typography.labelSm,
          fontSize: 11,
        },
        tabBarItemStyle: {
          paddingTop: 4,
          paddingBottom: 2,
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.outlineVariant,
          borderTopWidth: 1,
          height: 66 + Math.max(insets.bottom, 6),
          paddingBottom: Math.max(insets.bottom, 6),
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarLabel: 'Home',
          tabBarIcon: ({ focused }) => (
            <TabIcon name="home" focused={focused} colors={colors} />
          ),
        }}
      />
      <Tabs.Screen
        name="reminders"
        options={{
          title: 'Reminders',
          tabBarLabel: 'Reminders',
          tabBarIcon: ({ focused }) => (
            <TabIcon
              name={focused ? 'notifications_active' : 'notifications'}
              focused={focused}
              colors={colors}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: 'Calendar',
          tabBarLabel: 'Calendar',
          tabBarIcon: ({ focused }) => (
            <TabIcon name="calendar_month" focused={focused} colors={colors} />
          ),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: 'Tasks',
          tabBarLabel: 'Tasks',
          tabBarIcon: ({ focused }) => (
            <TabIcon name="task_alt" focused={focused} colors={colors} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarLabel: 'Settings',
          tabBarIcon: ({ focused }) => (
            <TabIcon name="settings" focused={focused} colors={colors} />
          ),
        }}
      />
    </Tabs>
  );
}
