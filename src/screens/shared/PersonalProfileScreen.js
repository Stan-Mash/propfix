import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert,
} from 'react-native';
import { doc, updateDoc } from 'firebase/firestore';
import { updatePassword, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { db, auth } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { colors } from '../../theme';
import V3TopBar from '../../components/V3TopBar';

export default function PersonalProfileScreen({ navigation }) {
  const { user, userProfile, setUserProfile } = useAuth();
  const [name, setName] = useState(userProfile?.name || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim()) { Alert.alert('Name is required'); return; }
    setSaving(true);
    try {
      const updates = { name: name.trim(), phone: phone.trim() };
      await updateDoc(doc(db, 'users', user.uid), updates);
      setUserProfile(p => ({ ...p, ...updates }));

      if (newPwd) {
        if (newPwd.length < 6) { Alert.alert('Password too short', 'Must be at least 6 characters.'); setSaving(false); return; }
        if (!currentPwd) { Alert.alert('Enter current password', 'Required to change password.'); setSaving(false); return; }
        const cred = EmailAuthProvider.credential(user.email, currentPwd);
        await reauthenticateWithCredential(auth.currentUser, cred);
        await updatePassword(auth.currentUser, newPwd);
      }
      Alert.alert('Saved', 'Profile updated.');
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={s.root}>
      <V3TopBar
        title="My Profile"
        showBack
        onBackPress={() => navigation.goBack()}
        onSettingsPress={() => navigation.navigate('SettingsHub')}
        onProfilePress={() => {}}
      />
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        <Field label="Full Name" value={name} onChangeText={setName} placeholder="Your name" />
        <Field label="Phone" value={phone} onChangeText={setPhone} placeholder="+254..." keyboardType="phone-pad" />
        <Field label="Email" value={userProfile?.email || ''} editable={false} />
        <Field label="Role" value={(userProfile?.role || '').charAt(0).toUpperCase() + (userProfile?.role || '').slice(1)} editable={false} />

        <View style={s.divider} />
        <Text style={s.sectionHead}>Change Password</Text>
        <Field label="Current Password" value={currentPwd} onChangeText={setCurrentPwd} secureTextEntry placeholder="Leave blank to keep current" />
        <Field label="New Password" value={newPwd} onChangeText={setNewPwd} secureTextEntry placeholder="6+ characters" />

        <TouchableOpacity style={[s.saveBtn, saving && s.disabled]} onPress={save} disabled={saving}>
          <Text style={s.saveTxt}>{saving ? 'Saving...' : 'Save Changes'}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function Field({ label, value, onChangeText, placeholder, keyboardType, editable = true, secureTextEntry }) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        style={[s.input, !editable && s.inputDim]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        keyboardType={keyboardType}
        editable={editable}
        secureTextEntry={secureTextEntry}
        autoCapitalize="none"
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  body: { padding: 16, paddingBottom: 40 },
  field: { marginBottom: 14 },
  label: { fontSize: 11, fontWeight: '700', color: colors.textMuted, marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15, color: colors.text },
  inputDim: { opacity: 0.45 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 20 },
  sectionHead: { fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 14 },
  saveBtn: { backgroundColor: '#22C55E', borderRadius: 10, paddingVertical: 15, alignItems: 'center', marginTop: 10 },
  disabled: { opacity: 0.55 },
  saveTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
