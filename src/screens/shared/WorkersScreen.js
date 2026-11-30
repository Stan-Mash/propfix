import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, Alert, Linking,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import {
  collection, query, where, onSnapshot, addDoc, serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { V3TopBar } from '../../components/V3Chrome';
import { useAuth } from '../../context/AuthContext';

const ROLES = ['Caretaker', 'Field Officer', 'Manager', 'Security', 'Cleaner'];

export default function WorkersScreen({ role, profile, onBack, onNotify }) {
  const { workspaceId } = useAuth();
  const wsId = workspaceId || profile?.workspaceId;

  const [workers, setWorkers] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', role: 'Caretaker', property: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(
      query(collection(db, 'workers'), where('workspaceId', '==', wsId)),
      s => setWorkers(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
  }, [wsId]);

  const save = async () => {
    if (!form.name.trim()) { Alert.alert('Required', 'Worker name is required'); return; }
    setSaving(true);
    try {
      await addDoc(collection(db, 'workers'), {
        ...form,
        workspaceId: wsId,
        createdAt: serverTimestamp(),
      });
      onNotify?.('Worker added.');
      setForm({ name: '', phone: '', role: 'Caretaker', property: '' });
      setShowForm(false);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const roleIcon = { Caretaker: 'home', 'Field Officer': 'briefcase', Manager: 'shield', Security: 'shield', Cleaner: 'wind' };

  return (
    <View style={s.root}>
      <V3TopBar
        title="Workers & Roles"
        subtitle="Caretakers & managers (internal only)"
        onBack={onBack}
        right={
          <TouchableOpacity style={s.addBtn} onPress={() => setShowForm(v => !v)} activeOpacity={0.8}>
            <Feather name={showForm ? 'x' : 'plus'} size={14} color="#fff" />
            <Text style={s.addBtnText}>{showForm ? 'Cancel' : 'Add'}</Text>
          </TouchableOpacity>
        }
      />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {showForm && (
          <View style={s.formCard}>
            <Text style={s.formTitle}>Add Worker</Text>
            <Field label="Full Name" value={form.name} onChangeText={v => setForm(f => ({ ...f, name: v }))} placeholder="e.g. Moses Kipchoge" />
            <Field label="Phone" value={form.phone} onChangeText={v => setForm(f => ({ ...f, phone: v }))} placeholder="+254..." keyboardType="phone-pad" />
            <Text style={s.fieldLabel}>Role</Text>
            <View style={s.roleRow}>
              {ROLES.map(r => (
                <TouchableOpacity
                  key={r}
                  style={[s.roleChip, form.role === r && s.roleChipActive]}
                  onPress={() => setForm(f => ({ ...f, role: r }))}
                >
                  <Text style={[s.roleChipText, form.role === r && s.roleChipTextActive]}>{r}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Field label="Assigned Property" value={form.property} onChangeText={v => setForm(f => ({ ...f, property: v }))} placeholder="e.g. Kilimani Crest Residences" />
            <TouchableOpacity style={[s.saveBtn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving} activeOpacity={0.8}>
              <Text style={s.saveBtnText}>{saving ? 'Saving...' : 'Add Worker'}</Text>
            </TouchableOpacity>
          </View>
        )}

        {workers.length === 0 && !showForm && (
          <View style={s.empty}>
            <Feather name="users" size={28} color="#CBD5E1" />
            <Text style={s.emptyTitle}>No workers yet</Text>
            <Text style={s.emptyDesc}>Add caretakers and field workers to your portfolio</Text>
          </View>
        )}

        {workers.map(w => (
          <View key={w.id} style={s.workerCard}>
            <View style={s.workerAvatar}>
              <Feather name={roleIcon[w.role] || 'user'} size={16} color="#059669" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.workerName} numberOfLines={1}>{w.name}</Text>
              <Text style={s.workerRole}>{w.role} {w.property ? `· ${w.property}` : ''}</Text>
            </View>
            {w.phone ? (
              <TouchableOpacity style={s.callBtn} onPress={() => Linking.openURL(`tel:${w.phone}`)}>
                <Feather name="phone" size={13} color="#059669" />
              </TouchableOpacity>
            ) : null}
          </View>
        ))}

      </ScrollView>
    </View>
  );
}

function Field({ label, value, onChangeText, placeholder, keyboardType }) {
  return (
    <View style={{ gap: 4, marginBottom: 10 }}>
      <Text style={s.fieldLabel}>{label}</Text>
      <TextInput
        style={s.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={keyboardType}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, gap: 10, paddingBottom: 40 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#059669', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  addBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  formCard: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 16 },
  formTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginBottom: 14 },
  fieldLabel: { fontSize: 11.5, fontWeight: '700', color: '#334155', marginBottom: 2 },
  input: { height: 44, borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', paddingHorizontal: 12, fontSize: 13.5, color: '#0F172A' },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  roleChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' },
  roleChipActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  roleChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  roleChipTextActive: { color: '#fff' },
  saveBtn: { height: 46, borderRadius: 12, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  empty: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: '#475569' },
  emptyDesc: { fontSize: 12.5, color: '#94A3B8', textAlign: 'center', maxWidth: 240 },
  workerCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 14 },
  workerAvatar: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#A7F3D0', alignItems: 'center', justifyContent: 'center' },
  workerName: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  workerRole: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
  callBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#A7F3D0', alignItems: 'center', justifyContent: 'center' },
});
