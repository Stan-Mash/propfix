import React, { useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, Animated, TouchableOpacity,
  TouchableWithoutFeedback, ScrollView,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';

const DRAWER_WIDTH = 285;

export default function V3SideDrawer({ visible, onClose, navigation }) {
  const { userProfile, logout } = useAuth();
  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const overlayAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: visible ? 0 : -DRAWER_WIDTH,
        duration: visible ? 240 : 180,
        useNativeDriver: true,
      }),
      Animated.timing(overlayAnim, {
        toValue: visible ? 1 : 0,
        duration: visible ? 240 : 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [visible]);

  const role = userProfile?.role || 'landlord';
  const name = userProfile?.name || 'User';
  const initial = name.charAt(0).toUpperCase();

  const go = (screen) => { onClose(); navigation.navigate(screen); };
  const handleSignOut = () => {
    onClose();
    logout();
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={visible ? 'auto' : 'none'}>
      <Animated.View style={[s.overlay, { opacity: overlayAnim }]}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>
      </Animated.View>
      <Animated.View style={[s.drawer, { transform: [{ translateX: slideAnim }] }]}>
        {/* Profile card */}
        <View style={s.profileCard}>
          <View style={s.avatar}>
            <Text style={s.avatarTxt}>{initial}</Text>
          </View>
          <Text style={s.profileName}>{name}</Text>
          <View style={s.roleBadge}>
            <Text style={s.roleBadgeTxt}>{role.charAt(0).toUpperCase() + role.slice(1)}</Text>
          </View>
        </View>

        <ScrollView style={s.menu} showsVerticalScrollIndicator={false}>
          <Text style={s.sectionLabel}>Field Team & Assets</Text>
          {(role === 'landlord' || role === 'manager') && (
            <DrawerItem icon="people" label="Workers" onPress={() => go('Workers')} />
          )}
          <DrawerItem icon="engineering" label="Vendors" onPress={() => go('Vendors')} />
          <DrawerItem icon="build-circle" label="Preventive Maintenance" onPress={() => go('Preventive')} />

          <Text style={[s.sectionLabel, { marginTop: 20 }]}>External Partners & Account</Text>
          {role !== 'caretaker' && (
            <DrawerItem icon="contacts" label="Contacts" onPress={() => go('SettingsHub')} />
          )}
          <DrawerItem icon="person-outline" label="My Profile" onPress={() => go('PersonalProfile')} />
          <DrawerItem icon="settings" label="Settings" onPress={() => go('SettingsHub')} />
        </ScrollView>

        <TouchableOpacity style={s.signOut} onPress={handleSignOut} activeOpacity={0.8}>
          <MaterialIcons name="logout" size={20} color="#EF4444" />
          <Text style={s.signOutTxt}>Sign Out</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

function DrawerItem({ icon, label, onPress }) {
  return (
    <TouchableOpacity style={s.item} onPress={onPress} activeOpacity={0.7}>
      <MaterialIcons name={icon} size={22} color="rgba(255,255,255,0.5)" />
      <Text style={s.itemLabel}>{label}</Text>
      <MaterialIcons name="chevron-right" size={20} color="rgba(255,255,255,0.3)" style={{ marginLeft: 'auto' }} />
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  drawer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: DRAWER_WIDTH,
    backgroundColor: '#0B1320',
    elevation: 16,
  },
  profileCard: {
    paddingTop: 52,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#22C55E',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarTxt: { fontSize: 22, fontWeight: '800', color: '#fff' },
  profileName: { fontSize: 15, fontWeight: '700', color: '#fff', marginBottom: 6 },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(34,197,94,0.15)',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  roleBadgeTxt: { fontSize: 10, fontWeight: '700', color: '#22C55E', textTransform: 'uppercase', letterSpacing: 0.8 },
  menu: { flex: 1, paddingTop: 14 },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.3)',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    paddingHorizontal: 20,
    marginBottom: 2,
    marginTop: 4,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 13,
  },
  itemLabel: { fontSize: 14, fontWeight: '500', color: 'rgba(255,255,255,0.82)', flex: 1 },
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.07)',
  },
  signOutTxt: { fontSize: 14, fontWeight: '600', color: '#EF4444' },
});
