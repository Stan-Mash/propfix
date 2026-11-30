import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import {
  collection, query, where, onSnapshot, addDoc, updateDoc, doc, serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { V3TopBar, fmtShortDate } from '../../components/V3Chrome';
import { useAuth } from '../../context/AuthContext';

const CATEGORIES = ['Pump', 'Generator', 'Water Tank', 'Roof', 'Fence', 'Electrical', 'Other'];

export default function PreventiveScreen({ role, profile, onBack, onNotify }) {
  const { workspaceId } = useAuth();
  const wsId = workspaceId || profile?.workspaceId;

  const [tasks,     setTasks]     = useState([]);
  const [showForm,  setShowForm]  = useState(false);

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(
      query(collection(db, 'preventiveTasks'), where('workspaceId', '==', wsId)),
      s => setTasks(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.nextDue?.seconds || 0) - (b.nextDue?.seconds || 0))),
      err => console.warn('preventiveTasks sub error:', err.code)
    );
  }, [wsId]);

  const markDone = async (taskId) => {
    try {
      await updateDoc(doc(db, 'preventiveTasks', taskId), {
        lastServiced: serverTimestamp(),
        status: 'done',
      });
      onNotify?.('Marked as serviced.');
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  const catIcon = { Pump: 'droplet', Generator: 'zap', 'Water Tank': 'droplets', Roof: 'home', Fence: 'grid', Electrical: 'zap', Other: 'tool' };
  const isOverdue = (task) => {
    if (!task.nextDue) return false;
    const d = task.nextDue.toDate ? task.nextDue.toDate() : new Date(task.nextDue);
    return d < new Date();
  };

  return (
    <View style={s.root}>
      <V3TopBar
        title="Preventive Schedule"
        subtitle="Pumps, generators & tank servicing"
        onBack={onBack}
        right={
          <TouchableOpacity style={s.addBtn} onPress={() => setShowForm(v => !v)} activeOpacity={0.8}>
            <Feather name={showForm ? 'x' : 'plus'} size={14} color="#fff" />
            <Text style={s.addBtnText}>{showForm ? 'Cancel' : 'Add'}</Text>
          </TouchableOpacity>
        }
      />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {tasks.length === 0 && !showForm && (
          <View style={s.empty}>
            <Feather name="calendar" size={28} color="#CBD5E1" />
            <Text style={s.emptyTitle}>No scheduled tasks</Text>
            <Text style={s.emptyDesc}>Track pump, generator and tank service intervals</Text>
          </View>
        )}

        {tasks.map(task => {
          const overdue = isOverdue(task);
          return (
            <View key={task.id} style={[s.taskCard, overdue && s.taskCardOverdue]}>
              <View style={s.taskTop}>
                <View style={[s.taskIcon, { backgroundColor: overdue ? '#FEF2F2' : '#F0FDF4' }]}>
                  <Feather name={catIcon[task.category] || 'tool'} size={16} color={overdue ? '#DC2626' : '#059669'} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.taskName} numberOfLines={1}>{task.name}</Text>
                  <Text style={s.taskProp} numberOfLines={1}>{task.propertyName}</Text>
                </View>
                {overdue && (
                  <View style={s.overduePill}><Text style={s.overdueText}>Overdue</Text></View>
                )}
              </View>
              <View style={s.taskMeta}>
                <Text style={s.taskMetaText}>Next: {fmtShortDate(task.nextDue?.toDate?.() || task.nextDue)}</Text>
                {task.lastServiced && (
                  <Text style={s.taskMetaText}>Last: {fmtShortDate(task.lastServiced?.toDate?.() || task.lastServiced)}</Text>
                )}
              </View>
              <TouchableOpacity style={s.doneBtn} onPress={() => markDone(task.id)} activeOpacity={0.8}>
                <Feather name="check" size={13} color="#059669" />
                <Text style={s.doneBtnText}>Mark Serviced</Text>
              </TouchableOpacity>
            </View>
          );
        })}

      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, gap: 10, paddingBottom: 40 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#059669', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  addBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  empty: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: '#475569' },
  emptyDesc: { fontSize: 12.5, color: '#94A3B8', textAlign: 'center', maxWidth: 240 },
  taskCard: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10 },
  taskCardOverdue: { borderColor: '#FECACA', backgroundColor: '#FFF9F9' },
  taskTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  taskIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  taskName: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  taskProp: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
  overduePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' },
  overdueText: { fontSize: 10.5, fontWeight: '700', color: '#B91C1C' },
  taskMeta: { gap: 2 },
  taskMetaText: { fontSize: 11.5, color: '#64748B' },
  doneBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 36, borderRadius: 10, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#A7F3D0' },
  doneBtnText: { fontSize: 12.5, fontWeight: '700', color: '#059669' },
});
