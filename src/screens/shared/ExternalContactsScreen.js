import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, TextInput, Modal, Alert, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { collection, onSnapshot, query, where, addDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase';
import { V3TopBar, EmptyBlock } from '../../components/V3Chrome';

const TYPES = ['County Officer','Fire Dept','Water Board','Plumber (External)','Electrician','Legal','Other'];

export default function ExternalContactsScreen({ role, profile, onBack, onNotify }) {
  const [contacts, setContacts] = useState([]);
  const [showAdd, setShowAdd]   = useState(false);
  const [cName, setCName]       = useState('');
  const [cPhone, setCPhone]     = useState('');
  const [cType, setCType]       = useState('');
  const [cNotes, setCNotes]     = useState('');

  const wsId = profile?.workspaceId;

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(query(collection(db, 'externalContacts'), where('workspaceId', '==', wsId)), s =>
      setContacts(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
  }, [wsId]);

  const addContact = async () => {
    if (!cName.trim() || !cPhone.trim()) { Alert.alert('Required', 'Name and phone required'); return; }
    await addDoc(collection(db, 'externalContacts'), {
      workspaceId: wsId,
      name: cName.trim(),
      phone: cPhone.trim(),
      type: cType,
      notes: cNotes.trim(),
      createdAt: serverTimestamp(),
    });
    setCName(''); setCPhone(''); setCType(''); setCNotes('');
    setShowAdd(false);
    onNotify?.('Contact saved.');
  };

  const removeContact = (id) => {
    Alert.alert('Remove Contact', 'Remove this contact?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteDoc(doc(db, 'externalContacts', id)) },
    ]);
  };

  return (
    <View style={s.root}>
      <V3TopBar
        title="External Contacts"
        subtitle="Emergency & service contacts"
        onBack={onBack}
        right={
          <TouchableOpacity style={[s.iconBtn, { backgroundColor: '#059669' }]} onPress={() => setShowAdd(true)}>
            <Feather name="plus" size={18} color="#fff" />
          </TouchableOpacity>
        }
      />
      <FlatList
        data={contacts}
        keyExtractor={i => i.id}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
        ListEmptyComponent={<EmptyBlock icon="phone" title="No external contacts" description="Add county officers, emergency services, and utility contacts" actionLabel="Add Contact" onAction={() => setShowAdd(true)} />}
        renderItem={({ item }) => (
          <View style={s.card}>
            <View style={s.icon}><Feather name="phone" size={15} color="#475569" /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.name}>{item.name}</Text>
              {item.type && <Text style={s.type}>{item.type}</Text>}
              <Text style={s.phone}>{item.phone}</Text>
              {item.notes ? <Text style={s.notes}>{item.notes}</Text> : null}
            </View>
            <TouchableOpacity style={s.removeBtn} onPress={() => removeContact(item.id)}>
              <Feather name="trash-2" size={14} color="#DC2626" />
            </TouchableOpacity>
          </View>
        )}
      />
      <Modal visible={showAdd} animationType="slide" transparent>
        <View style={s.overlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setShowAdd(false)} />
          <View style={s.sheet}>
            <View style={s.sheetHandle} />
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Add External Contact</Text>
              <TouchableOpacity onPress={() => setShowAdd(false)}><Feather name="x" size={18} color="#64748B" /></TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
              <TextInput style={s.input} placeholder="Contact name" placeholderTextColor="#94A3B8" value={cName} onChangeText={setCName} />
              <TextInput style={s.input} placeholder="Phone +254..." placeholderTextColor="#94A3B8" value={cPhone} onChangeText={setCPhone} keyboardType="phone-pad" />
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#334155' }}>Type</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {TYPES.map(t => (
                  <TouchableOpacity key={t} style={[s.pill, cType === t && s.pillActive]} onPress={() => setCType(t)}>
                    <Text style={[{ fontSize: 11.5, fontWeight: '600', color: '#475569' }, cType === t && { color: '#fff' }]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput style={[s.input, { height: 72 }]} placeholder="Notes (optional)" placeholderTextColor="#94A3B8" value={cNotes} onChangeText={setCNotes} multiline />
              <TouchableOpacity style={s.submitBtn} onPress={addContact} activeOpacity={0.8}>
                <Text style={s.submitBtnText}>Save Contact</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  iconBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 14 },
  icon: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  name: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  type: { fontSize: 11.5, color: '#059669', marginTop: 1 },
  phone: { fontSize: 12, color: '#64748B', marginTop: 2 },
  notes: { fontSize: 11.5, color: '#94A3B8', marginTop: 2 },
  removeBtn: { width: 32, height: 32, borderRadius: 8, borderWidth: 1, borderColor: '#FEE2E2', backgroundColor: '#FFF5F5', alignItems: 'center', justifyContent: 'center' },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(11,19,32,0.55)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '84%' },
  sheetHandle: { width: 36, height: 4, borderRadius: 99, backgroundColor: '#CBD5E1', alignSelf: 'center', marginTop: 10, marginBottom: 4 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#ECEFF4' },
  sheetTitle: { fontSize: 15.5, fontWeight: '800', color: '#0B1320' },
  input: { height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', paddingHorizontal: 12, fontSize: 13, color: '#0F172A' },
  pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#fff' },
  pillActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  submitBtn: { height: 48, borderRadius: 14, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center' },
  submitBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
