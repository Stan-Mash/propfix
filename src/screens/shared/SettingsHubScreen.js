import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { colors } from '../../theme';
import V3TopBar from '../../components/V3TopBar';

const EMPTY = {
  accountantName: '', accountantPhone: '', accountantEmail: '',
  agentName: '', agentPhone: '', agentEmail: '',
  officerName: '', officerPhone: '', officerEmail: '',
};

export default function SettingsHubScreen({ navigation }) {
  const { workspaceId, userProfile } = useAuth();
  const [contacts, setContacts] = useState(EMPTY);
  const [waterRate, setWaterRate] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const readOnly = userProfile?.role === 'caretaker';

  useEffect(() => {
    if (!workspaceId) { setLoading(false); return; }
    getDoc(doc(db, 'workspaces', workspaceId, 'settings', 'hub')).then(snap => {
      if (snap.exists()) {
        const d = snap.data();
        setContacts(c => ({ ...c, ...(d.contacts || {}) }));
        setWaterRate(String(d.waterRate || ''));
      }
    }).catch(() => {}).finally(() => setLoading(false));
  }, [workspaceId]);

  const save = async () => {
    if (readOnly) return;
    setSaving(true);
    try {
      await setDoc(
        doc(db, 'workspaces', workspaceId, 'settings', 'hub'),
        { contacts, waterRate: parseFloat(waterRate) || 0 },
        { merge: true }
      );
      Alert.alert('Saved', 'Settings updated.');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={s.root}>
        <V3TopBar title="Settings Hub" showBack onBackPress={() => navigation.goBack()} />
        <ActivityIndicator style={{ flex: 1 }} color="#22C55E" />
      </View>
    );
  }

  const set = (key) => (val) => setContacts(c => ({ ...c, [key]: val }));

  return (
    <View style={s.root}>
      <V3TopBar title="Settings Hub" showBack onBackPress={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">

        <View style={s.section}>
          <Text style={s.sectionTitle}>Water Rate</Text>
          <TextInput
            style={s.input}
            value={waterRate}
            onChangeText={setWaterRate}
            placeholder="KES per unit"
            placeholderTextColor={colors.textMuted}
            keyboardType="numeric"
            editable={!readOnly}
          />
        </View>

        <ContactSection
          title="Accountant"
          name={contacts.accountantName}
          phone={contacts.accountantPhone}
          email={contacts.accountantEmail}
          onName={set('accountantName')}
          onPhone={set('accountantPhone')}
          onEmail={set('accountantEmail')}
          readOnly={readOnly}
        />
        <ContactSection
          title="Managing Agent"
          name={contacts.agentName}
          phone={contacts.agentPhone}
          email={contacts.agentEmail}
          onName={set('agentName')}
          onPhone={set('agentPhone')}
          onEmail={set('agentEmail')}
          readOnly={readOnly}
        />
        <ContactSection
          title="Field Officer"
          name={contacts.officerName}
          phone={contacts.officerPhone}
          email={contacts.officerEmail}
          onName={set('officerName')}
          onPhone={set('officerPhone')}
          onEmail={set('officerEmail')}
          readOnly={readOnly}
        />

        {!readOnly && (
          <TouchableOpacity style={[s.saveBtn, saving && s.disabled]} onPress={save} disabled={saving}>
            <Text style={s.saveTxt}>{saving ? 'Saving...' : 'Save Settings'}</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

function ContactSection({ title, name, phone, email, onName, onPhone, onEmail, readOnly }) {
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle}>{title}</Text>
      <TextInput style={s.input} placeholder="Name" placeholderTextColor={colors.textMuted}
        value={name} onChangeText={onName} editable={!readOnly} />
      <TextInput style={s.input} placeholder="Phone" placeholderTextColor={colors.textMuted}
        value={phone} onChangeText={onPhone} keyboardType="phone-pad" editable={!readOnly} />
      <TextInput style={s.input} placeholder="Email" placeholderTextColor={colors.textMuted}
        value={email} onChangeText={onEmail} keyboardType="email-address" autoCapitalize="none" editable={!readOnly} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  body: { padding: 16, paddingBottom: 40 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, marginBottom: 7 },
  saveBtn: { backgroundColor: '#22C55E', borderRadius: 10, paddingVertical: 15, alignItems: 'center', marginTop: 12 },
  disabled: { opacity: 0.55 },
  saveTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
