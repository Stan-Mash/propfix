import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';

export default function V3TopBar({
  title,
  subtitle,
  onMenuPress,
  onBackPress,
  onSettingsPress,
  onProfilePress,
  showBack,
  rightAction,
  menuBadge,
}) {
  const insets = useSafeAreaInsets();
  const { userProfile } = useAuth();
  const initial = (userProfile?.name || 'S').charAt(0).toUpperCase();

  return (
    <View style={[s.wrap, { paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 8 : 0) }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View style={s.bar}>
        <View style={{ position: 'relative' }}>
          <TouchableOpacity
            style={s.iconBtn}
            onPress={showBack ? onBackPress : onMenuPress}
            activeOpacity={0.75}
          >
            <MaterialIcons name={showBack ? 'chevron-left' : 'menu'} size={24} color="#0F172A" />
          </TouchableOpacity>
          {!showBack && menuBadge > 0 && (
            <View style={s.badge}>
              <Text style={s.badgeTxt}>{menuBadge > 9 ? '9+' : menuBadge}</Text>
            </View>
          )}
        </View>

        <View style={s.center}>
          <Text style={s.title} numberOfLines={1}>
            {title}
          </Text>
          {!!subtitle && (
            <Text style={s.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>

        <View style={s.right}>
          {rightAction}
          {onProfilePress && (
            <TouchableOpacity style={s.avatar} onPress={onProfilePress} activeOpacity={0.8}>
              <Text style={s.avatarTxt}>{initial}</Text>
            </TouchableOpacity>
          )}
          {onSettingsPress && (
            <TouchableOpacity style={s.iconBtn} onPress={onSettingsPress} activeOpacity={0.75}>
              <MaterialIcons name="settings" size={20} color="#0F172A" />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: 12,
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1 },
  title: { fontSize: 16.5, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 11.5, fontWeight: '500', color: '#64748B', marginTop: 1 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTxt: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 99,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeTxt: { fontSize: 9, fontWeight: '800', color: '#FFFFFF' },
});
