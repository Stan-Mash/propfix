import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, Alert, Switch,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { updateDoc, doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { V3TopBar } from '../../components/V3Chrome';
import { useAuth } from '../../context/AuthContext';

export default function WorkspaceDefaultsScreen({ role, profile, onBack, onNotify }) {
  const { workspaceId } = useAuth();
  const wsId = workspaceId || profile?.workspaceId;

  const [repairBudget, setRepairBudget] = useState('');
  const [pettyCash,    setPettyCash]    = useState('');
  const [waterRate,    setWaterRate]    = useState('');
  const [autoApprove,  setAutoApprove]  = useState(false);
  const [saving,       setSaving]       = useState(false);

  useEffect(() => {
    if (!wsId) return;
    getDoc(doc(db, 'workspaces', wsId)).then(d => {
      if (d.exists()) {
        const data = d.data();
        setRepairBudget(data.repairBudget ? String(data.repairBudget) : '');
        setPettyCash(data.pettyCash ? String(data.pettyCash) : '');
        setWaterRate(data.waterRate ? String(data.waterRate) : '');
        setAutoApprove(data.autoApproveQuotes || false);
      }
    });
  }, [wsId]);

  const save = async () => {
    setSaving(true);
    try {
      await updateDoc(doc(db, 'workspaces', wsId), {
        repairBudget:    Number(repairBudget) || 0,
        pettyCash:       Number(pettyCash) || 0,
        waterRate:       Number(waterRate) || 65,
        autoApproveQuotes: autoApprove,
      });
      onNotify?.('Workspace defaults saved.');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={s.root}>
      <V3TopBar
        title="Workspace Defaults"
        subtitle="Maintenance budget, petty cash & rates"
        onBack={onBack}
      />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        <View style={s.section}>
          <Text style={s.sectionLabel}>MAINTENANCE BUDGET</Text>
          <View style={s.fieldRow}>
            <Text style={s.fieldLabel}>Monthly Repair Budget (KES)</Text>
            <TextInput
              style={s.input}
              value={repairBudget}
              onChangeText={setRepairBudget}
              placeholder="e.g. 120000"
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
            />
          </View>
          <View style={s.fieldRow}>
            <Text style={s.fieldLabel}>Petty Cash Limit (KES)</Text>
            <TextInput
              style={s.input}
              value={pettyCash}
              onChangeText={setPettyCash}
              placeholder="e.g. 5000"
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
            />
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.sectionLabel}>WATER & UTILITY RATES</Text>
          <View style={s.fieldRow}>
            <Text style={s.fieldLabel}>Water Rate per Unit (KES)</Text>
            <TextInput
              style={s.input}
              value={waterRate}
              onChangeText={setWaterRate}
              placeholder="e.g. 65"
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
            />
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.sectionLabel}>REPAIRS & QUOTES</Text>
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

        {role === 'landlord' && (
          <View style={s.section}>
            <Text style={s.sectionLabel}>WORKSPACE INFO</Text>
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

        <TouchableOpacity style={[s.saveBtn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving} activeOpacity={0.8}>
          <Feather name="check" size={15} color="#fff" />
          <Text style={s.saveBtnText}>{saving ? 'Saving...' : 'Save Defaults'}</Text>
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, gap: 14, paddingBottom: 48 },
  section: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 16, gap: 12 },
  sectionLabel: { fontSize: 10.5, fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.6 },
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
