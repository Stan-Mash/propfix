import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialIcons } from '@expo/vector-icons';

import { useAuth } from '../context/AuthContext';
import { AppSettingsProvider } from '../context/AppSettingsContext';
import { PortfolioProvider } from '../context/PortfolioContext';
import { TicketsProvider } from '../context/TicketsContext';
import { V3WorkspaceProvider, useV3Workspace } from '../context/V3WorkspaceContext';
import { WalkthroughProvider } from '../components/CantorWalkthrough';

import SplashScreen from '../screens/auth/SplashScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import CompleteProfileScreen from '../screens/auth/CompleteProfileScreen';
import PendingApprovalScreen from '../screens/auth/PendingApprovalScreen';
import PersonalProfileScreen from '../screens/shared/PersonalProfileScreen';

import V3HomeScreen from '../screens/v3/V3HomeScreen';
import V3RepairsScreen from '../screens/v3/V3RepairsScreen';
import V3QuotesScreen from '../screens/v3/V3QuotesScreen';
import V3BillingScreen from '../screens/shared/V3BillingScreen';
import V3BillingEntryScreen from '../screens/v3/V3BillingScreen';
import V3PropertiesScreen from '../screens/v3/V3PropertiesScreen';
import V3TenantOverviewScreen from '../screens/v3/V3TenantOverviewScreen';
import V3FieldOfficerPackScreen from '../screens/v3/V3FieldOfficerPackScreen';
import {
  V3ExternalContactsScreen,
  V3PreventiveListScreen,
  V3SettingsHubScreen,
  V3VendorsDirectoryScreen,
  V3WorkersDirectoryScreen,
  V3WorkspaceDefaultsScreen,
} from '../screens/v3/V3SettingsScreens';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function V3MainTabs() {
  const ws = useV3Workspace();
  const role = ws?.role || 'landlord';
  const repairsBadge = (ws?.repairs || []).filter(
    (r) => r.status === 'reported' || r.status === 'quoted' || r.status === 'pending_signoff'
  ).length;
  const quotesBadge = (ws?.quotations || []).filter((q) => q.status === 'pending').length;

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#0D6E4F',
        tabBarInactiveTintColor: '#64748B',
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: '800' },
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#E2E8F0',
          borderTopWidth: 1,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
          elevation: 0,
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={V3HomeScreen}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ color }) => <MaterialIcons name="home" size={22} color={color} />,
        }}
      />
      <Tab.Screen
        name="Maintenance"
        component={V3RepairsScreen}
        options={{
          tabBarLabel: 'Repairs',
          tabBarBadge: repairsBadge > 0 ? repairsBadge : undefined,
          tabBarIcon: ({ color }) => <MaterialIcons name="handyman" size={21} color={color} />,
        }}
      />
      <Tab.Screen
        name="QuotesTab"
        component={V3QuotesScreen}
        options={{
          tabBarLabel: 'Quotes',
          tabBarBadge: quotesBadge > 0 ? quotesBadge : undefined,
          tabBarIcon: ({ color }) => <MaterialIcons name="description" size={21} color={color} />,
        }}
      />
      <Tab.Screen
        name="Bills"
        component={V3BillingScreen}
        options={{
          tabBarLabel: 'Bills',
          tabBarIcon: ({ color }) => <MaterialIcons name="receipt-long" size={21} color={color} />,
        }}
      />
      <Tab.Screen
        name="Portfolio"
        component={V3PropertiesScreen}
        options={{
          tabBarLabel: role === 'caretaker' ? 'Houses' : 'Properties',
          tabBarIcon: ({ color }) => <MaterialIcons name="apartment" size={21} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { user, userProfile, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0D6E4F' }}>
        <ActivityIndicator size="large" color="#D4A017" />
      </View>
    );
  }

  const NAV_THEME = {
    ...DefaultTheme,
    dark: false,
    colors: {
      ...DefaultTheme.colors,
      primary: '#0D6E4F',
      background: '#0D6E4F',
      card: '#0D6E4F',
      text: '#FFFFFF',
      border: '#0D6E4F',
      notification: '#D4A017',
    },
  };

  return (
    <SafeAreaProvider>
    <AppSettingsProvider>
      <PortfolioProvider>
        <TicketsProvider>
          <V3WorkspaceProvider>
            <WalkthroughProvider>
            <NavigationContainer theme={NAV_THEME}>
              <Stack.Navigator screenOptions={{ headerShown: false }}>
                {!user ? (
                  <>
                    <Stack.Screen name="Splash" component={SplashScreen} />
                    <Stack.Screen name="Login" component={LoginScreen} />
                    <Stack.Screen name="Register" component={RegisterScreen} />
                  </>
                ) : !userProfile ? (
                  <Stack.Screen name="CompleteProfile" component={CompleteProfileScreen} />
                ) : userProfile.active === false ? (
                  <Stack.Screen name="PendingApproval" component={PendingApprovalScreen} />
                ) : (
                  <>
                    <Stack.Screen name="MainTabs" component={V3MainTabs} />
                    <Stack.Screen name="TenantOverview" component={V3TenantOverviewScreen} />
                    <Stack.Screen name="SettingsHub" component={V3SettingsHubScreen} />
                    <Stack.Screen name="ExternalContacts" component={V3ExternalContactsScreen} />
                    <Stack.Screen name="WorkspaceDefaults" component={V3WorkspaceDefaultsScreen} />
                    <Stack.Screen name="PersonalProfile" component={PersonalProfileScreen} />
                    <Stack.Screen name="Workers" component={V3WorkersDirectoryScreen} />
                    <Stack.Screen name="Vendors" component={V3VendorsDirectoryScreen} />
                    <Stack.Screen name="Preventive" component={V3PreventiveListScreen} />
                    <Stack.Screen name="FieldOfficerPack" component={V3FieldOfficerPackScreen} />
                    <Stack.Screen name="BillingEntry" component={V3BillingEntryScreen} />
                  </>
                )}
              </Stack.Navigator>
            </NavigationContainer>
            </WalkthroughProvider>
          </V3WorkspaceProvider>
        </TicketsProvider>
      </PortfolioProvider>
    </AppSettingsProvider>
    </SafeAreaProvider>
  );
}
