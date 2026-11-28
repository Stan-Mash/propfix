import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';

export default function V3TopBar({ title, subtitle, onMenuPress, onBackPress, onSettingsPress, onProfilePress, showBack }) {
  const { userProfile } = useAuth();
  const initial = (userProfile?.name || 'U').charAt(0).toUpperCase();

  return (
    <View style={s.bar}>
      <StatusBar barStyle="light-content" backgroundColor="#0B1320" />
      <TouchableOpacity
        style={s.iconBtn}
        onPress={showBack ? onBackPress : onMenuPress}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        activeOpacity={0.7}
      >
        <MaterialIcons name={showBack ? 'arrow-back' : 'menu'} size={24} color="#fff" />
      </TouchableOpacity>
      <View style={s.center}>
        <Text style={s.title} numberOfLines={1}>{title}</Text>
        {!!subtitle && <Text style={s.subtitle} numberOfLines={1}>{subtitle}</Text>}
      </View>
      <View style={s.right}>
        <TouchableOpacity
          style={s.iconBtn}
          onPress={onSettingsPress}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.7}
        >
          <MaterialIcons name="settings" size={22} color="rgba(255,255,255,0.65)" />
        </TouchableOpacity>
        <TouchableOpacity style={s.avatar} onPress={onProfilePress} activeOpacity={0.8}>
          <Text style={s.avatarTxt}>{initial}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0B1320',
    height: 56,
    paddingHorizontal: 4,
  },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, paddingHorizontal: 6 },
  title: { fontSize: 16, fontWeight: '700', color: '#fff', letterSpacing: 0.1 },
  subtitle: { fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 1 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
    marginLeft: 2,
  },
  avatarTxt: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
