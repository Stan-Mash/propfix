import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { V3TopBar } from '../../components/V3Chrome';
import { useAuth } from '../../context/AuthContext';

export default function PersonalProfileScreen({ role, profile, onBack, onSignOut, onNotify }) {
  const { user, workspaceId, resetPassword } = useAuth();
  const wsId = workspaceId || profile?.workspaceId;

  const [name,    setName]    = useState(profile?.name || '');
  const [phone,   setPhone]   = useState(profile?.phone || '');
  const [saving,  setSaving]  = useState(false);

  useEffect(() => {
    setName(profile?.name || '');
    setPhone(profile?.phone || '');
  }, [profile]);

  const save = async () => {
    if (!name.trim()) { Alert.alert('Required', 'Name is required'); return; }
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        name: name.trim(),
        phone: phone.trim(),
      });
      onNotify?.('Profile updated.');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const sendResetEmail = async () => {
    try {
      await resetPassword(user.email);
      Alert.alert('Password Reset', `Reset link sent to ${user.email}`);
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  const roleLabel = role === 'landlord' ? 'Landlord · Portfolio Owner' : role === 'manager' ? 'Property Manager' : 'Caretaker';
  const initial = name ? name[0].toUpperCase() : (user?.email?.[0]?.toUpperCase() || 'U');

  return (
    <View style={s.root}>
      <V3TopBar
        title="Personal Profile"
        subtitle="Update name, phone, email & password"
        onBack={onBack}
      />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* Avatar card */}
        <View style={s.avatarCard}>
          <View style={s.avatarCircle}>
            <Text style={s.avatarText}>{initial}</Text>
          </View>
          <View>
            <Text style={s.avatarName}>{name || user?.email}</Text>
            <Text style={s.avatarEmail}>{user?.email}</Text>
            <Text style={s.avatarRole}>{roleLabel}</Text>
          </View>
        </View>

        {/* Profile form */}
        <View style={s.section}>
          <Text style={s.sectionLabel}>PROFILE</Text>
          <View style={s.fieldRow}>
            <Text style={s.fieldLabel}>Full Name</Text>
            <TextInput
              style={s.input}
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor="#94A3B8"
            />
          </View>
          <View style={s.fieldRow}>
            <Text style={s.fieldLabel}>Phone Number</Text>
            <TextInput
              style={s.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="+254..."
              placeholderTextColor="#94A3B8"
              keyboardType="phone-pad"
            />
          </View>
          <View style={s.fieldRow}>
            <Text style={s.fieldLabel}>Email (read only)</Text>
            <View style={[s.input, s.inputDisabled]}>
              <Text style={{ fontSize: 13.5, color: '#94A3B8' }}>{user?.email}</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity style={[s.saveBtn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving} activeOpacity={0.8}>
          <Feather name="check" size={15} color="#fff" />
          <Text style={s.saveBtnText}>{saving ? 'Saving...' : 'Save Profile'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.resetBtn} onPress={sendResetEmail} activeOpacity={0.8}>
          <Feather name="lock" size={14} color="#475569" />
          <Text style={s.resetBtnText}>Send Password Reset Email</Text>
        </TouchableOpacity>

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
  scroll: { padding: 14, gap: 14, paddingBottom: 48 },
  avatarCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: '#0B1526', borderRadius: 16, padding: 16 },
  avatarCircle: { width: 54, height: 54, borderRadius: 27, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 22, fontWeight: '900', color: '#fff' },
  avatarName: { fontSize: 15, fontWeight: '800', color: '#fff' },
  avatarEmail: { fontSize: 11.5, color: 'rgba(255,255,255,0.5)', marginTop: 2 },
  avatarRole: { fontSize: 11.5, color: 'rgba(255,255,255,0.4)', marginTop: 1 },
  section: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 16, gap: 10 },
  sectionLabel: { fontSize: 10.5, fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.6 },
  fieldRow: { gap: 4 },
  fieldLabel: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  input: { height: 44, borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', paddingHorizontal: 12, fontSize: 13.5, color: '#0F172A' },
  inputDisabled: { justifyContent: 'center' },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 14, backgroundColor: '#059669' },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  resetBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E2E8F0' },
  resetBtnText: { fontSize: 13.5, fontWeight: '600', color: '#475569' },
  signOutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44, borderRadius: 14, backgroundColor: 'rgba(254,242,242,0.75)', borderWidth: 1, borderColor: '#FECACA' },
  signOutText: { fontSize: 13.5, fontWeight: '700', color: '#B91C1C' },
});
