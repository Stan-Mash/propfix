import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { V3TopBar } from '../../components/V3Chrome';

const MENU_ITEMS = [
  { key: 'profile',    icon: 'user',       label: 'My Profile & Password',      subtitle: 'Update name, phone, email & password',         color: '#059669' },
  { key: 'accountant', icon: 'briefcase',  label: 'Field Officer & Accountant',  subtitle: 'Accountant email & field officer setup',       color: '#3B82F6' },
  { key: 'workers',    icon: 'users',      label: 'Team & Workers',              subtitle: 'Caretakers & managers (internal only)',         color: '#8B5CF6' },
  { key: 'vendors',    icon: 'tool',       label: 'Saved Fundis & Vendors',      subtitle: 'KRA PIN, eTIMS & warranty records',            color: '#F59E0B' },
  { key: 'preventive', icon: 'calendar',   label: 'Scheduled Servicing',         subtitle: 'Pumps, generators & tank service intervals',   color: '#06B6D4' },
  { key: 'defaults',   icon: 'sliders',    label: 'Company & Water Rates',       subtitle: 'Maintenance budget, petty cash & rates',       color: '#64748B' },
];

export default function SettingsHubScreen({ role, profile, onBack, onNavigate, onSignOut }) {
  return (
    <View style={s.root}>
      <V3TopBar title="Settings" subtitle="Configure your workspace" onBack={onBack} />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* User card */}
        <View style={s.userCard}>
          <View style={s.userAvatar}>
            <Text style={s.userAvatarText}>{(profile?.name || 'U')[0].toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.userName} numberOfLines={1}>{profile?.name || 'Your Name'}</Text>
            <Text style={s.userRole}>
              {role === 'landlord' ? 'Landlord' : role === 'manager' ? 'Property Manager' : 'Caretaker'}
            </Text>
          </View>
          <TouchableOpacity style={s.editBtn} onPress={() => onNavigate?.('profile')}>
            <Feather name="edit-3" size={14} color="#34D399" />
          </TouchableOpacity>
        </View>

        {/* Menu items */}
        {MENU_ITEMS.map(item => (
          <TouchableOpacity key={item.key} style={s.menuRow} onPress={() => onNavigate?.(item.key)} activeOpacity={0.7}>
            <View style={[s.menuIcon, { backgroundColor: `${item.color}18` }]}>
              <Feather name={item.icon} size={18} color={item.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.menuLabel}>{item.label}</Text>
              <Text style={s.menuSub}>{item.subtitle}</Text>
            </View>
            <Feather name="chevron-right" size={16} color="#CBD5E1" />
          </TouchableOpacity>
        ))}

        {/* Sign Out */}
        <TouchableOpacity style={s.signOutBtn} onPress={() => Alert.alert('Sign Out', 'Are you sure?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Sign Out', style: 'destructive', onPress: onSignOut },
        ])} activeOpacity={0.8}>
          <Feather name="log-out" size={15} color="#B91C1C" />
          <Text style={s.signOutText}>Sign Out</Text>
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, gap: 10, paddingBottom: 40 },
  userCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#0B1526', borderRadius: 16, padding: 16, marginBottom: 4 },
  userAvatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  userAvatarText: { fontSize: 18, fontWeight: '900', color: '#fff' },
  userName: { fontSize: 15, fontWeight: '800', color: '#fff', letterSpacing: -0.2 },
  userRole: { fontSize: 11.5, color: 'rgba(255,255,255,0.55)', marginTop: 2 },
  editBtn: { width: 34, height: 34, borderRadius: 9, backgroundColor: 'rgba(52,211,153,0.15)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(52,211,153,0.3)' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 14 },
  menuIcon: { width: 42, height: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  menuLabel: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  menuSub: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
  signOutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 14, backgroundColor: 'rgba(254,242,242,0.75)', borderWidth: 1, borderColor: '#FECACA', marginTop: 4 },
  signOutText: { fontSize: 14, fontWeight: '700', color: '#B91C1C' },
});
