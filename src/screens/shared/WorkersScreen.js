import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Modal, TextInput, ScrollView, Alert,
} from 'react-native';
import {
  collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp,
} from 'firebase/firestore';
import { MaterialIcons } from '@expo/vector-icons';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { colors } from '../../theme';
import V3TopBar from '../../components/V3TopBar';

const GREEN = '#22C55E';
const ROLES = ['manager', 'caretaker'];

export default function WorkersScreen({ navigation }) {
  const { userProfile, workspaceId } = useAuth();
  const [workers, setWorkers] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', email: '', role: 'caretaker', propertyAssigned: '' });
  const role = userProfile?.role || 'caretaker';
  const canManage = role === 'landlord';

  useEffect(() => {
    if (!workspaceId) return;
    const unsub = onSnapshot(collection(db, 'workspaces', workspaceId, 'workers'), snap =>
      setWorkers(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    return unsub;
  }, [workspaceId]);

  const resetForm = () => setForm({ name: '', phone: '', email: '', role: 'caretaker', propertyAssigned: '' });

  const save = async () => {
    if (!form.name.trim()) { Alert.alert('Name required'); return; }
    try {
      if (editing) {
        await updateDoc(doc(db, 'workspaces', workspaceId, 'workers', editing.id), { ...form });
        setEditing(null);
      } else {
        await addDoc(collection(db, 'workspaces', workspaceId, 'workers'), { ...form, createdAt: serverTimestamp() });
        setShowNew(false);
      }
      resetForm();
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  const remove = (id) => {
    Alert.alert('Remove Worker', 'Remove this team member?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteDoc(doc(db, 'workspaces', workspaceId, 'workers', id)) },
    ]);
  };

  const openEdit = (w) => {
    setForm({ name: w.name || '', phone: w.phone || '', email: w.email || '', role: w.role || 'caretaker', propertyAssigned: w.propertyAssigned || '' });
    setEditing(w);
  };

  const FormModal = ({ visible, onClose }) => (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={s.modalRoot}>
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>{editing ? 'Edit Worker' : 'Add Worker'}</Text>
          <TouchableOpacity onPress={onClose}><MaterialIcons name="close" size={24} color={colors.text} /></TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
          <FL>Full Name</FL>
          <TextInput style={s.input} value={form.name} onChangeText={v => setForm(f => ({ ...f, name: v }))} placeholder="Name" placeholderTextColor={colors.textMuted} />
          <FL>Phone</FL>
          <TextInput style={s.input} value={form.phone} onChangeText={v => setForm(f => ({ ...f, phone: v }))} placeholder="+254..." placeholderTextColor={colors.textMuted} keyboardType="phone-pad" />
          <FL>Email</FL>
          <TextInput style={s.input} value={form.email} onChangeText={v => setForm(f => ({ ...f, email: v }))} placeholder="email@example.com" placeholderTextColor={colors.textMuted} keyboardType="email-address" autoCapitalize="none" />
          <FL>Role</FL>
          <View style={s.roleRow}>
            {ROLES.map(r => (
              <TouchableOpacity key={r} style={[s.rolePill, form.role === r && s.rolePillActive]} onPress={() => setForm(f => ({ ...f, role: r }))}>
                <Text style={[s.rolePillTxt, form.role === r && s.rolePillActiveTxt]}>{r.charAt(0).toUpperCase() + r.slice(1)}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <FL>Property Assigned</FL>
          <TextInput style={s.input} value={form.propertyAssigned} onChangeText={v => setForm(f => ({ ...f, propertyAssigned: v }))} placeholder="Property name or ID" placeholderTextColor={colors.textMuted} />
          <TouchableOpacity style={s.saveBtn} onPress={save}>
            <Text style={s.saveTxt}>{editing ? 'Update' : 'Add Worker'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );

  return (
    <View style={s.root}>
      <V3TopBar title="Field Team" showBack onBackPress={() => navigation.goBack()}
        onSettingsPress={() => navigation.navigate('SettingsHub')} onProfilePress={() => navigation.navigate('PersonalProfile')} />
      <FlatList
        data={workers}
        keyExtractor={w => w.id}
        contentContainerStyle={{ padding: 12, gap: 10 }}
        ListEmptyComponent={<Text style={s.empty}>No team members added.</Text>}
        renderItem={({ item: w }) => (
          <View style={s.card}>
            <View style={s.avatar}><Text style={s.avatarTxt}>{(w.name || 'U').charAt(0).toUpperCase()}</Text></View>
            <View style={s.cardBody}>
              <Text style={s.name}>{w.name}</Text>
              <Text style={s.meta}>{w.role} {w.propertyAssigned ? `· ${w.propertyAssigned}` : ''}</Text>
              {w.phone && <Text style={s.phone}>{w.phone}</Text>}
            </View>
            {canManage && (
              <View style={s.cardActions}>
                <TouchableOpacity style={s.iconBtn} onPress={() => openEdit(w)}><MaterialIcons name="edit" size={18} color={colors.textMuted} /></TouchableOpacity>
                <TouchableOpacity style={s.iconBtn} onPress={() => remove(w.id)}><MaterialIcons name="delete-outline" size={18} color="#EF4444" /></TouchableOpacity>
              </View>
            )}
          </View>
        )}
      />
      {canManage && (
        <TouchableOpacity style={s.fab} onPress={() => { resetForm(); setShowNew(true); }}>
          <MaterialIcons name="person-add" size={26} color="#fff" />
        </TouchableOpacity>
      )}
      <FormModal visible={showNew} onClose={() => setShowNew(false)} />
      <FormModal visible={!!editing} onClose={() => { setEditing(null); resetForm(); }} />
    </View>
  );
}

function FL({ children }) { return <Text style={{ fontSize: 11, fontWeight: '700', color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, marginTop: 14 }}>{children}</Text>; }

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  card: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 10, padding: 14, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  avatarTxt: { fontSize: 18, fontWeight: '700', color: '#fff' },
  cardBody: { flex: 1 },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 1, textTransform: 'capitalize' },
  phone: { fontSize: 12, color: colors.textMuted },
  cardActions: { flexDirection: 'row', gap: 4 },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  empty: { textAlign: 'center', color: colors.textMuted, padding: 40 },
  fab: { position: 'absolute', bottom: 24, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  modalRoot: { flex: 1, backgroundColor: colors.background },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  modalTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  modalBody: { padding: 16, paddingBottom: 40 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, marginBottom: 4 },
  roleRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  rolePill: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  rolePillActive: { borderColor: GREEN, backgroundColor: GREEN + '18' },
  rolePillTxt: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  rolePillActiveTxt: { color: GREEN },
  saveBtn: { backgroundColor: GREEN, borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 20 },
  saveTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
