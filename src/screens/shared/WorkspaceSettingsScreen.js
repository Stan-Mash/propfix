import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, Alert, Switch } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { updateDoc, doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { V3TopBar } from '../../components/V3Chrome';

export default function WorkspaceSettingsScreen({ role, profile, onBack, onNotify }) {
  const [wsName, setWsName]       = useState('');
  const [wsAddress, setWsAddress] = useState('');
  const [autoApprove, setAutoApprove] = useState(false);
  const [saving, setSaving]       = useState(false);

  const wsId = profile?.workspaceId;

  useEffect(() => {
    if (!wsId) return;
    getDoc(doc(db, 'workspaces', wsId)).then(d => {
      if (d.exists()) {
        const data = d.data();
        setWsName(data.name || '');
        setWsAddress(data.address || '');
        setAutoApprove(data.autoApproveQuotes || false);
      }
    });
  }, [wsId]);

  const save = async () => {
    if (!wsName.trim()) { Alert.alert('Required', 'Workspace name required'); return; }
    setSaving(true);
    try {
      await updateDoc(doc(db, 'workspaces', wsId), {
        name: wsName.trim(),
        address: wsAddress.trim(),
        autoApproveQuotes: autoApprove,
      });
      onNotify?.('Settings saved.');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={s.root}>
      <V3TopBar title="Workspace Settings" subtitle="Manage your property portfolio" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }}>
        {/* General */}
        <View style={s.section}>
          <Text style={s.sectionLabel}>General</Text>
          <View style={s.fieldRow}>
            <Text style={s.fieldLabel}>Portfolio / Company Name</Text>
            <TextInput style={s.input} value={wsName} onChangeText={setWsName} placeholder="e.g. Kimani Properties" placeholderTextColor="#94A3B8" />
          </View>
          <View style={s.fieldRow}>
            <Text style={s.fieldLabel}>Head Office Address</Text>
            <TextInput style={s.input} value={wsAddress} onChangeText={setWsAddress} placeholder="Nairobi, Kenya" placeholderTextColor="#94A3B8" />
          </View>
        </View>

        {/* Repair & Quotes */}
        <View style={s.section}>
          <Text style={s.sectionLabel}>Repairs & Quotes</Text>
          <View style={s.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.toggleLabel}>Auto-approve quotes under KES 5,000</Text>
              <Text style={s.toggleSub}>Quotes below this threshold are approved automatically</Text>
            </View>
            <Switch
              value={autoApprove}
              onValueChange={setAutoApprove}
              trackColor={{ false: '#E2E8F0', true: '#059669' }}
              thumbColor="#fff"
            />
          </View>
        </View>

        {/* Info */}
        {role === 'landlord' && (
          <View style={s.section}>
            <Text style={s.sectionLabel}>Workspace Info</Text>
            <View style={s.infoRow}>
              <Text style={s.infoKey}>Workspace ID</Text>
              <Text style={s.infoVal} numberOfLines={1}>{wsId}</Text>
            </View>
            <View style={s.infoRow}>
              <Text style={s.infoKey}>Your Role</Text>
              <Text style={s.infoVal}>Landlord / Owner</Text>
            </View>
          </View>
        )}

        <TouchableOpacity style={[s.saveBtn, saving && { opacity: 0.6 }]} onPress={save} activeOpacity={0.8} disabled={saving}>
          <Feather name="check" size={15} color="#fff" />
          <Text style={s.saveBtnText}>{saving ? 'Saving...' : 'Save Settings'}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  section: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 16, gap: 12 },
  sectionLabel: { fontSize: 11, fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.6 },
  fieldRow: { gap: 4 },
  fieldLabel: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  input: { height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', paddingHorizontal: 12, fontSize: 13, color: '#0F172A' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  toggleLabel: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  toggleSub: { fontSize: 11.5, color: '#64748B', marginTop: 2 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  infoKey: { fontSize: 12, color: '#64748B' },
  infoVal: { fontSize: 12, fontWeight: '600', color: '#0F172A', flex: 1, textAlign: 'right' },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 14, backgroundColor: '#059669' },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
