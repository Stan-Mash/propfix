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
const TRADES = ['Plumbing', 'Electrical', 'Masonry', 'Carpentry', 'Painting', 'Mechanical'];
const TRADE_ICONS = { Plumbing: 'plumbing', Electrical: 'electrical-services', Masonry: 'construction', Carpentry: 'carpenter', Painting: 'format-paint', Mechanical: 'build' };

export default function VendorDirectoryScreen({ navigation }) {
  const { userProfile, workspaceId } = useAuth();
  const [vendors, setVendors] = useState([]);
  const [filterTrade, setFilterTrade] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', email: '', trade: 'Plumbing', kraPin: '', etimsReady: false, payoutAccount: '', payoutBank: '', notes: '' });
  const role = userProfile?.role || 'caretaker';
  const canManage = role === 'landlord' || role === 'manager';

  useEffect(() => {
    if (!workspaceId) return;
    const unsub = onSnapshot(collection(db, 'workspaces', workspaceId, 'vendors'), snap =>
      setVendors(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    return unsub;
  }, [workspaceId]);

  const resetForm = () => setForm({ name: '', phone: '', email: '', trade: 'Plumbing', kraPin: '', etimsReady: false, payoutAccount: '', payoutBank: '', notes: '' });

  const save = async () => {
    if (!form.name.trim()) { Alert.alert('Name required'); return; }
    try {
      if (editing) {
        await updateDoc(doc(db, 'workspaces', workspaceId, 'vendors', editing.id), { ...form });
        setEditing(null);
      } else {
        await addDoc(collection(db, 'workspaces', workspaceId, 'vendors'), { ...form, createdAt: serverTimestamp() });
        setShowNew(false);
      }
      resetForm();
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  const remove = (id) => {
    Alert.alert('Remove Vendor', 'Remove from directory?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteDoc(doc(db, 'workspaces', workspaceId, 'vendors', id)) },
    ]);
  };

  const openEdit = (v) => {
    setForm({ name: v.name || '', phone: v.phone || '', email: v.email || '', trade: v.trade || 'Plumbing', kraPin: v.kraPin || '', etimsReady: v.etimsReady || false, payoutAccount: v.payoutAccount || '', payoutBank: v.payoutBank || '', notes: v.notes || '' });
    setEditing(v);
  };

  const filtered = filterTrade ? vendors.filter(v => v.trade === filterTrade) : vendors;

  const FormModal = ({ visible, onClose }) => (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={s.modalRoot}>
        <View style={s.modalHeader}>
          <Text style={s.modalTitle}>{editing ? 'Edit Vendor' : 'Add Vendor'}</Text>
          <TouchableOpacity onPress={onClose}><MaterialIcons name="close" size={24} color={colors.text} /></TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
          <FL>Name / Company</FL>
          <TextInput style={s.input} value={form.name} onChangeText={v => setForm(f => ({ ...f, name: v }))} placeholder="Vendor name" placeholderTextColor={colors.textMuted} />
          <FL>Trade</FL>
          <View style={s.tradeGrid}>
            {TRADES.map(t => (
              <TouchableOpacity key={t} style={[s.tradePill, form.trade === t && s.tradePillActive]} onPress={() => setForm(f => ({ ...f, trade: t }))}>
                <MaterialIcons name={TRADE_ICONS[t]} size={14} color={form.trade === t ? GREEN : colors.textMuted} />
                <Text style={[s.tradePillTxt, form.trade === t && s.tradePillActiveTxt]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <FL>Phone</FL>
          <TextInput style={s.input} value={form.phone} onChangeText={v => setForm(f => ({ ...f, phone: v }))} placeholder="+254..." placeholderTextColor={colors.textMuted} keyboardType="phone-pad" />
          <FL>Email</FL>
          <TextInput style={s.input} value={form.email} onChangeText={v => setForm(f => ({ ...f, email: v }))} placeholder="email@example.com" placeholderTextColor={colors.textMuted} keyboardType="email-address" autoCapitalize="none" />
          <FL>KRA PIN</FL>
          <TextInput style={[s.input, { fontVariant: ['tabular-nums'] }]} value={form.kraPin} onChangeText={v => setForm(f => ({ ...f, kraPin: v }))} placeholder="A0123456789B" placeholderTextColor={colors.textMuted} autoCapitalize="characters" />
          <FL>Payout Account</FL>
          <TextInput style={[s.input, { fontVariant: ['tabular-nums'] }]} value={form.payoutAccount} onChangeText={v => setForm(f => ({ ...f, payoutAccount: v }))} placeholder="Account number" placeholderTextColor={colors.textMuted} keyboardType="number-pad" />
          <TextInput style={s.input} value={form.payoutBank} onChangeText={v => setForm(f => ({ ...f, payoutBank: v }))} placeholder="Bank name" placeholderTextColor={colors.textMuted} />
          <TouchableOpacity style={s.etimsToggle} onPress={() => setForm(f => ({ ...f, etimsReady: !f.etimsReady }))}>
            <MaterialIcons name={form.etimsReady ? 'check-box' : 'check-box-outline-blank'} size={22} color={form.etimsReady ? GREEN : colors.textMuted} />
            <Text style={s.etimsTxt}>eTIMS Compliant</Text>
          </TouchableOpacity>
          <FL>Notes</FL>
          <TextInput style={[s.input, { minHeight: 64, textAlignVertical: 'top' }]} value={form.notes} onChangeText={v => setForm(f => ({ ...f, notes: v }))} placeholder="Any notes..." placeholderTextColor={colors.textMuted} multiline />
          <TouchableOpacity style={s.saveBtn} onPress={save}>
            <Text style={s.saveTxt}>{editing ? 'Update' : 'Add Vendor'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );

  return (
    <View style={s.root}>
      <V3TopBar title="Vendor Directory" showBack onBackPress={() => navigation.goBack()}
        onSettingsPress={() => navigation.navigate('SettingsHub')} onProfilePress={() => navigation.navigate('PersonalProfile')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow} style={s.filterScroll}>
        <TouchableOpacity style={[s.filterPill, !filterTrade && s.filterActive]} onPress={() => setFilterTrade('')}>
          <Text style={[s.filterTxt, !filterTrade && s.filterActiveTxt]}>All</Text>
        </TouchableOpacity>
        {TRADES.map(t => (
          <TouchableOpacity key={t} style={[s.filterPill, filterTrade === t && s.filterActive]} onPress={() => setFilterTrade(filterTrade === t ? '' : t)}>
            <MaterialIcons name={TRADE_ICONS[t]} size={12} color={filterTrade === t ? GREEN : colors.textMuted} />
            <Text style={[s.filterTxt, filterTrade === t && s.filterActiveTxt]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <FlatList
        data={filtered}
        keyExtractor={v => v.id}
        contentContainerStyle={{ padding: 12, gap: 10 }}
        ListEmptyComponent={<Text style={s.empty}>No vendors in directory.</Text>}
        renderItem={({ item: v }) => (
          <View style={s.card}>
            <View style={s.cardMain}>
              <View style={s.cardTop}>
                <Text style={s.name}>{v.name}</Text>
                {v.etimsReady && (
                  <View style={s.etimsBadge}><MaterialIcons name="verified" size={12} color={GREEN} /><Text style={s.etimsBadgeTxt}>eTIMS</Text></View>
                )}
              </View>
              <View style={s.tradeRow}>
                <MaterialIcons name={TRADE_ICONS[v.trade] || 'build'} size={13} color={colors.textMuted} />
                <Text style={s.tradeTxt}>{v.trade}</Text>
                {v.phone && <Text style={s.phoneTxt}>{v.phone}</Text>}
              </View>
              {v.kraPin && <Text style={s.kraPin}>KRA: <Text style={{ fontVariant: ['tabular-nums'] }}>{v.kraPin}</Text></Text>}
            </View>
            {canManage && (
              <View style={s.cardActions}>
                <TouchableOpacity style={s.iconBtn} onPress={() => openEdit(v)}><MaterialIcons name="edit" size={18} color={colors.textMuted} /></TouchableOpacity>
                <TouchableOpacity style={s.iconBtn} onPress={() => remove(v.id)}><MaterialIcons name="delete-outline" size={18} color="#EF4444" /></TouchableOpacity>
              </View>
            )}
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
  filterScroll: { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  filterRow: { flexDirection: 'row', gap: 8, padding: 10 },
  filterPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  filterActive: { borderColor: GREEN, backgroundColor: GREEN + '18' },
  filterTxt: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  filterActiveTxt: { color: GREEN },
  card: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 10, padding: 14, borderWidth: 1, borderColor: colors.border, alignItems: 'flex-start' },
  cardMain: { flex: 1 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  etimsBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: GREEN + '15', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  etimsBadgeTxt: { fontSize: 10, fontWeight: '700', color: GREEN },
  tradeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 2 },
  tradeTxt: { fontSize: 12, color: colors.textMuted },
  phoneTxt: { fontSize: 12, color: colors.textMuted, marginLeft: 8 },
  kraPin: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  cardActions: { flexDirection: 'row', gap: 4 },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  empty: { textAlign: 'center', color: colors.textMuted, padding: 40 },
  fab: { position: 'absolute', bottom: 24, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  modalRoot: { flex: 1, backgroundColor: colors.background },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  modalTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  modalBody: { padding: 16, paddingBottom: 40 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, marginBottom: 4 },
  tradeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  tradePill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  tradePillActive: { borderColor: GREEN, backgroundColor: GREEN + '18' },
  tradePillTxt: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  tradePillActiveTxt: { color: GREEN },
  etimsToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  etimsTxt: { fontSize: 14, color: colors.text },
  saveBtn: { backgroundColor: GREEN, borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 20 },
  saveTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
