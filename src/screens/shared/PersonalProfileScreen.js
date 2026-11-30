import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {
  reauthenticateWithCredential,
  EmailAuthProvider,
  updatePassword,
  updateEmail,
} from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import V3TopBar from '../../components/V3TopBar';

export default function PersonalProfileScreen({ navigation }) {
  const { user, userProfile, resetPassword } = useAuth();
  const ws = useV3Workspace();

  const [name,     setName]     = useState(userProfile?.name || '');
  const [phone,    setPhone]    = useState(userProfile?.phone || '');
  const [email,    setEmail]    = useState(user?.email || '');
  const [saving,   setSaving]   = useState(false);

  const [currPw,   setCurrPw]   = useState('');
  const [newPw,    setNewPw]    = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    setName(userProfile?.name || '');
    setPhone(userProfile?.phone || '');
    setEmail(user?.email || '');
  }, [userProfile, user]);

  const role = ws?.role || userProfile?.role || 'landlord';
  const roleLabel =
    role === 'landlord' ? 'Landlord · Portfolio Owner'
    : role === 'manager' ? 'Property Manager'
    : 'Caretaker';

  const initial = name ? name[0].toUpperCase() : (user?.email?.[0]?.toUpperCase() || 'U');

  const saveProfile = async () => {
    if (!name.trim()) { Alert.alert('Required', 'Name is required'); return; }
    setSaving(true);
    try {
      // Update Firestore profile
      await updateDoc(doc(db, 'users', user.uid), {
        name: name.trim(),
        phone: phone.trim(),
      });
      // Update email via Firebase Auth if changed
      const trimmedEmail = email.trim().toLowerCase();
      if (trimmedEmail && trimmedEmail !== user.email) {
        try {
          await updateEmail(auth.currentUser, trimmedEmail);
          await updateDoc(doc(db, 'users', user.uid), { email: trimmedEmail });
        } catch (emailErr) {
          Alert.alert(
            'Email not updated',
            'Profile saved but email change requires recent sign-in. Please sign in again to change your email.'
          );
        }
      }
      Alert.alert('Saved', 'Profile updated.');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (!currPw) { Alert.alert('Required', 'Enter your current password.'); return; }
    if (newPw.length < 6) { Alert.alert('Too Short', 'New password must be at least 6 characters.'); return; }
    setPwSaving(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, currPw);
      await reauthenticateWithCredential(auth.currentUser, credential);
      await updatePassword(auth.currentUser, newPw);
      setCurrPw('');
      setNewPw('');
      Alert.alert('Done', 'Password updated successfully.');
    } catch (e) {
      if (e.code === 'auth/wrong-password' || e.code === 'auth/invalid-credential') {
        Alert.alert('Wrong Password', 'Your current password is incorrect.');
      } else {
        Alert.alert('Error', e.message);
      }
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <View style={s.root}>
      <V3TopBar
        title="My Profile"
        subtitle={roleLabel}
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* Obsidian profile card */}
        <View style={s.obsidian}>
          <View style={s.avatarCircle}>
            <Text style={s.avatarTxt}>{initial}</Text>
          </View>
          <View>
            <Text style={s.obsName}>{name || user?.email}</Text>
            <Text style={s.obsEmail}>{user?.email}</Text>
            <Text style={s.obsRole}>{roleLabel}</Text>
          </View>
        </View>

        {/* Personal Details card */}
        <View style={[s.card, { gap: 10 }]}>
          <Text style={s.cardTitle}>Personal Details</Text>

          <View style={s.fieldWrap}>
            <Text style={s.fieldLabel}>Full Name</Text>
            <TextInput
              style={s.input}
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor="#94A3B8"
            />
          </View>

          <View style={s.fieldWrap}>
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

          <View style={s.fieldWrap}>
            <Text style={s.fieldLabel}>Email Address</Text>
            <TextInput
              style={s.input}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor="#94A3B8"
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <TouchableOpacity
            style={[s.btnGreen, saving && { opacity: 0.55 }]}
            disabled={saving}
            onPress={saveProfile}
          >
            <MaterialIcons name="check" size={16} color="#FFFFFF" />
            <Text style={s.btnGreenTxt}>{saving ? 'Saving…' : 'Save Profile'}</Text>
          </TouchableOpacity>
        </View>

        {/* Change Password card */}
        <View style={[s.card, { gap: 10 }]}>
          <Text style={s.cardTitle}>Change Password</Text>

          <View style={s.fieldWrap}>
            <Text style={s.fieldLabel}>Current Password</Text>
            <TextInput
              style={s.input}
              value={currPw}
              onChangeText={setCurrPw}
              placeholder="Current password"
              placeholderTextColor="#94A3B8"
              secureTextEntry
            />
          </View>

          <View style={s.fieldWrap}>
            <Text style={s.fieldLabel}>New Password</Text>
            <TextInput
              style={s.input}
              value={newPw}
              onChangeText={setNewPw}
              placeholder="At least 6 characters"
              placeholderTextColor="#94A3B8"
              secureTextEntry
            />
          </View>

          <TouchableOpacity
            style={[
              s.btnGreen,
              (pwSaving || newPw.length < 6) && { opacity: 0.45 },
            ]}
            disabled={pwSaving || newPw.length < 6}
            onPress={changePassword}
          >
            <MaterialIcons name="lock" size={16} color="#FFFFFF" />
            <Text style={s.btnGreenTxt}>
              {pwSaving ? 'Updating…' : 'Update Password'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={s.resetBtn}
            onPress={() => {
              resetPassword(user.email);
              Alert.alert('Reset Email Sent', `A password reset link has been sent to ${user.email}`);
            }}
          >
            <Text style={s.resetBtnTxt}>Send Reset Email Instead</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root:   { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, gap: 12, paddingBottom: 48 },

  obsidian:    { backgroundColor: '#0B1526', borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarCircle:{ width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  avatarTxt:   { fontSize: 20, fontWeight: '900', color: '#FFFFFF' },
  obsName:     { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  obsEmail:    { fontSize: 11.5, color: '#94A3B8', marginTop: 2 },
  obsRole:     { fontSize: 11, fontWeight: '700', color: '#34D399', marginTop: 3 },

  card:      { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginBottom: 2 },

  fieldWrap:  { gap: 4 },
  fieldLabel: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    fontSize: 13.5,
    color: '#0F172A',
  },

  btnGreen:    { height: 46, borderRadius: 12, backgroundColor: '#059669', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 2 },
  btnGreenTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },

  resetBtn:    { height: 40, alignItems: 'center', justifyContent: 'center' },
  resetBtnTxt: { color: '#475569', fontSize: 12.5, fontWeight: '600', textDecorationLine: 'underline' },
});
