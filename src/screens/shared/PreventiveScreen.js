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
const FREQ_LABELS = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly', annual: 'Annual' };
const STATUS_COLORS = { pending: '#F59E0B', done: '#22C55E', overdue: '#EF4444' };

export default function PreventiveScreen({ navigation }) {
  const { userProfile, workspaceId } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', frequency: 'monthly', assignedTo: '', propertyId: '', lastDone: '', nextDue: '' });
  const role = userProfile?.role || 'caretaker';
  const canManage = role === 'landlord' || role === 'manager';

  useEffect(() => {
    if (!workspaceId) return;
    const unsub = onSnapshot(collection(db, 'workspaces', workspaceId, 'preventiveTasks'), snap =>
      setTasks(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    return unsub;
  }, [workspaceId]);

  const resetForm = () => setForm({ title: '', description: '', frequency: 'monthly', assignedTo: '', propertyId: '', lastDone: '', nextDue: '' });

  const save = async () => {
    if (!form.title.trim()) { Alert.alert('Title required'); return; }
    try {
      if (editing) {
        await updateDoc(doc(db, 'workspaces', workspaceId, 'preventiveTasks', editing.id), { ...form });
        setEditing(null);
      } else {
        await addDoc(collection(db, 'workspaces', workspaceId, 'preventiveTasks'), { ...form, status: 'pending', createdAt: serverTimestamp() });
        setShowNew(false);
      }
      resetForm();
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  const markDone = async (id) => {
    const today = new Date().toLocaleDateString('en-KE');
    await updateDoc(doc(db, 'workspaces', workspaceId, 'preventiveTasks', id), { status: 'done', lastDone: today });
  };

  const remove = (id) => {
    Alert.alert('Delete Task', 'Delete this maintenance task?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteDoc(doc(db, 'workspaces', workspaceId, 'preventiveTasks', id)) },
    ]);
  };

  const openEdit = (t) => {
    setForm({ title: t.title || '', description: t.description || '', frequency: t.frequency || 'monthly', assignedTo: t.assignedTo || '', propertyId: t.propertyId || '', lastDone: t.lastDone || '', nextDue: t.nextDue || '' });
    setEditing(t);
  };

  const FormModal = ({ visible, onClose }) => (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={s.modalRoot}>
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>{editing ? 'Edit Task' : 'New Preventive Task'}</Text>
          <TouchableOpacity onPress={onClose}><MaterialIcons name="close" size={24} color={colors.text} /></TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
          <FL>Title</FL>
          <TextInput style={s.input} value={form.title} onChangeText={v => setForm(f => ({ ...f, title: v }))} placeholder="e.g. Clean water tank" placeholderTextColor={colors.textMuted} />
          <FL>Description</FL>
          <TextInput style={[s.input, { minHeight: 64, textAlignVertical: 'top' }]} value={form.description} onChangeText={v => setForm(f => ({ ...f, description: v }))} placeholder="Details..." placeholderTextColor={colors.textMuted} multiline />
          <FL>Frequency</FL>
          <View style={s.freqRow}>
            {Object.entries(FREQ_LABELS).map(([k, label]) => (
              <TouchableOpacity key={k} style={[s.freqPill, form.frequency === k && s.freqPillActive]} onPress={() => setForm(f => ({ ...f, frequency: k }))}>
                <Text style={[s.freqTxt, form.frequency === k && s.freqActiveTxt]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <FL>Assigned To</FL>
          <TextInput style={s.input} value={form.assignedTo} onChangeText={v => setForm(f => ({ ...f, assignedTo: v }))} placeholder="Caretaker / vendor name" placeholderTextColor={colors.textMuted} />
          <FL>Next Due Date</FL>
          <TextInput style={s.input} value={form.nextDue} onChangeText={v => setForm(f => ({ ...f, nextDue: v }))} placeholder="DD/MM/YYYY" placeholderTextColor={colors.textMuted} />
          <TouchableOpacity style={s.saveBtn} onPress={save}>
            <Text style={s.saveTxt}>{editing ? 'Update' : 'Create Task'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );

  return (
    <View style={s.root}>
      <V3TopBar title="Preventive Maintenance" showBack onBackPress={() => navigation.goBack()}
        onSettingsPress={() => navigation.navigate('SettingsHub')} onProfilePress={() => navigation.navigate('PersonalProfile')} />
      <FlatList
        data={tasks}
        keyExtractor={t => t.id}
        contentContainerStyle={{ padding: 12, gap: 10 }}
        ListEmptyComponent={<Text style={s.empty}>No preventive tasks scheduled.</Text>}
        renderItem={({ item: t }) => (
          <View style={s.card}>
            <View style={s.cardMain}>
              <View style={s.cardTop}>
                <Text style={s.title}>{t.title}</Text>
                <View style={[s.statusBadge, { backgroundColor: (STATUS_COLORS[t.status] || '#6B7280') + '18' }]}>
                  <Text style={[s.statusTxt, { color: STATUS_COLORS[t.status] || '#6B7280' }]}>{t.status || 'pending'}</Text>
                </View>
              </View>
              {t.description ? <Text style={s.desc} numberOfLines={2}>{t.description}</Text> : null}
              <View style={s.metaRow}>
                <Text style={s.meta}>{FREQ_LABELS[t.frequency] || t.frequency}</Text>
                {t.assignedTo ? <Text style={s.meta}>· {t.assignedTo}</Text> : null}
                {t.nextDue ? <Text style={s.meta}>· Due: {t.nextDue}</Text> : null}
              </View>
              {t.lastDone ? <Text style={s.lastDone}>Last done: {t.lastDone}</Text> : null}
            </View>
            <View style={s.cardActions}>
              {t.status !== 'done' && (
                <TouchableOpacity style={s.doneBtn} onPress={() => markDone(t.id)}>
                  <MaterialIcons name="check-circle-outline" size={22} color={GREEN} />
                </TouchableOpacity>
              )}
              {canManage && (
                <>
                  <TouchableOpacity style={s.iconBtn} onPress={() => openEdit(t)}><MaterialIcons name="edit" size={18} color={colors.textMuted} /></TouchableOpacity>
                  <TouchableOpacity style={s.iconBtn} onPress={() => remove(t.id)}><MaterialIcons name="delete-outline" size={18} color="#EF4444" /></TouchableOpacity>
                </>
              )}
            </View>
          </View>
        )}
      />
      {canManage && (
        <TouchableOpacity style={s.fab} onPress={() => { resetForm(); setShowNew(true); }}>
          <MaterialIcons name="add" size={28} color="#fff" />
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
  card: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 10, padding: 14, borderWidth: 1, borderColor: colors.border },
  cardMain: { flex: 1 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  title: { fontSize: 15, fontWeight: '700', color: colors.text, flex: 1, marginRight: 8 },
  statusBadge: { borderRadius: 5, paddingHorizontal: 7, paddingVertical: 2 },
  statusTxt: { fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },
  desc: { fontSize: 12, color: colors.textMuted, marginBottom: 6 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  meta: { fontSize: 12, color: colors.textMuted },
  lastDone: { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  cardActions: { flexDirection: 'column', gap: 4, paddingLeft: 8 },
  doneBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  empty: { textAlign: 'center', color: colors.textMuted, padding: 40 },
  fab: { position: 'absolute', bottom: 24, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  modalRoot: { flex: 1, backgroundColor: colors.background },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  modalTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  modalBody: { padding: 16, paddingBottom: 40 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, marginBottom: 4 },
  freqRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  freqPill: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  freqPillActive: { borderColor: GREEN, backgroundColor: GREEN + '18' },
  freqTxt: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  freqActiveTxt: { color: GREEN },
  saveBtn: { backgroundColor: GREEN, borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 20 },
  saveTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
