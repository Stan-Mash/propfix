import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Modal, TextInput, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import {
  collection, onSnapshot, addDoc, updateDoc, doc,
  serverTimestamp, orderBy, query,
} from 'firebase/firestore';
import { MaterialIcons } from '@expo/vector-icons';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { usePortfolio } from '../../context/PortfolioContext';
import { colors } from '../../theme';
import V3TopBar from '../../components/V3TopBar';
import V3SideDrawer from '../../components/V3SideDrawer';

const GREEN = '#22C55E';
const EVENT_ICONS = { move_in: 'login', notice_given: 'schedule-send', moved_out: 'logout' };
const EVENT_COLORS = { move_in: '#22C55E', notice_given: '#F59E0B', moved_out: '#6B7280' };
const EVENT_LABELS = { move_in: 'Move In', notice_given: 'Notice Given', moved_out: 'Moved Out' };

export default function V3TenantOverviewScreen({ navigation }) {
  const { userProfile, workspaceId } = useAuth();
  const { properties, units: allUnitsMap } = usePortfolio();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPropId, setSelectedPropId] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const role = userProfile?.role || 'caretaker';
  const canManage = role === 'landlord' || role === 'manager';

  const [form, setForm] = useState({
    propertyId: '',
    unitId: '',
    eventType: 'move_in',
    tenantName: '',
    tenantPhone: '',
    tenantNationalId: '',
    openingWaterReading: '',
    openingPowerReading: '',
    noticeDate: '',
    moveOutDate: '',
    notes: '',
  });

  useEffect(() => {
    if (!workspaceId) { setLoading(false); return; }
    const q = query(collection(db, 'workspaces', workspaceId, 'occupancyEvents'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, snap => {
      setEvents(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [workspaceId]);

  const propId = selectedPropId || (properties[0]?.id || '');
  const propUnits = allUnitsMap[propId] || [];
  const filteredEvents = selectedPropId ? events.filter(e => e.propertyId === selectedPropId) : events;

  const submit = async () => {
    if (!form.unitId) { Alert.alert('Select a unit'); return; }
    if (!form.tenantName.trim() && form.eventType === 'move_in') { Alert.alert('Tenant name required'); return; }
    setSaving(true);
    try {
      const payload = {
        propertyId: form.propertyId || propId,
        unitId: form.unitId,
        eventType: form.eventType,
        tenantName: form.tenantName.trim(),
        tenantPhone: form.tenantPhone.trim(),
        tenantNationalId: form.tenantNationalId.trim(),
        notes: form.notes.trim(),
        createdAt: serverTimestamp(),
        createdBy: userProfile?.name || 'unknown',
      };
      if (form.eventType === 'move_in') {
        payload.openingWaterReading = parseFloat(form.openingWaterReading) || 0;
        payload.openingPowerReading = parseFloat(form.openingPowerReading) || 0;
      }
      if (form.eventType === 'notice_given') payload.noticeDate = form.noticeDate.trim();
      if (form.eventType === 'moved_out') payload.moveOutDate = form.moveOutDate.trim();

      await addDoc(collection(db, 'workspaces', workspaceId, 'occupancyEvents'), payload);

      // Update unit occupancy status
      const unitRef = doc(db, 'workspaces', workspaceId, 'units', form.unitId);
      if (form.eventType === 'move_in') {
        await updateDoc(unitRef, {
          occupancy: 'occupied',
          tenantName: form.tenantName.trim(),
          tenantPhone: form.tenantPhone.trim(),
          waterPrev: parseFloat(form.openingWaterReading) || 0,
          powerPrev: parseFloat(form.openingPowerReading) || 0,
        }).catch(() => {});
      } else if (form.eventType === 'moved_out') {
        await updateDoc(unitRef, { occupancy: 'vacant', tenantName: '', tenantPhone: '' }).catch(() => {});
      }

      setShowNew(false);
      setForm({ propertyId: '', unitId: '', eventType: 'move_in', tenantName: '', tenantPhone: '', tenantNationalId: '', openingWaterReading: '', openingPowerReading: '', noticeDate: '', moveOutDate: '', notes: '' });
      Alert.alert('Saved', 'Occupancy event recorded.');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <View style={s.root}>
      <V3TopBar title="Tenant Overview" onMenuPress={() => setDrawerOpen(true)} onSettingsPress={() => navigation.navigate('SettingsHub')} onProfilePress={() => navigation.navigate('PersonalProfile')} />
      <ActivityIndicator style={{ flex: 1 }} color={GREEN} />
      <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );

  const currentUnits = propUnits.filter(u => u.occupancy === 'occupied' || u.status === 'occupied');
  const vacantUnits = propUnits.filter(u => u.occupancy === 'vacant' || u.status === 'vacant' || (!u.occupancy && !u.status));

  return (
    <View style={s.root}>
      <V3TopBar
        title="Tenant Overview"
        onMenuPress={() => setDrawerOpen(true)}
        onSettingsPress={() => navigation.navigate('SettingsHub')}
        onProfilePress={() => navigation.navigate('PersonalProfile')}
      />

      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        {/* Property filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.pillRow} style={s.pillScroll}>
          <TouchableOpacity style={[s.pill, !selectedPropId && s.pillActive]} onPress={() => setSelectedPropId('')}>
            <Text style={[s.pillTxt, !selectedPropId && s.pillActiveTxt]}>All</Text>
          </TouchableOpacity>
          {properties.map(p => (
            <TouchableOpacity key={p.id} style={[s.pill, selectedPropId === p.id && s.pillActive]}
              onPress={() => setSelectedPropId(p.id === selectedPropId ? '' : p.id)}>
              <Text style={[s.pillTxt, selectedPropId === p.id && s.pillActiveTxt]}>{p.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Summary row */}
        {propId && (
          <View style={s.summaryRow}>
            <SummaryTile icon="people" label="Occupied" value={currentUnits.length} color={GREEN} />
            <SummaryTile icon="door-front" label="Vacant" value={vacantUnits.length} color={colors.textMuted} />
            <SummaryTile icon="home-work" label="Total" value={propUnits.length} color={colors.text} />
          </View>
        )}

        {/* Occupancy events */}
        <Text style={s.sectionHead}>Recent Events</Text>
        {filteredEvents.length === 0 && <Text style={s.empty}>No occupancy events recorded.</Text>}
        {filteredEvents.map(ev => (
          <View key={ev.id} style={s.eventCard}>
            <View style={[s.eventDot, { backgroundColor: EVENT_COLORS[ev.eventType] || '#6B7280' }]} />
            <View style={s.eventBody}>
              <View style={s.eventHeader}>
                <Text style={[s.eventType, { color: EVENT_COLORS[ev.eventType] }]}>{EVENT_LABELS[ev.eventType] || ev.eventType}</Text>
                <Text style={s.eventDate}>{ev.createdAt?.toDate ? ev.createdAt.toDate().toLocaleDateString('en-KE') : ''}</Text>
              </View>
              <Text style={s.eventTenant}>{ev.tenantName || 'No tenant name'}</Text>
              <Text style={s.eventUnit}>Unit: {ev.unitId}</Text>
              {ev.eventType === 'move_in' && ev.openingWaterReading !== undefined && (
                <Text style={s.eventMeta}>Opening water: <Text style={{ fontVariant: ['tabular-nums'] }}>{ev.openingWaterReading}</Text> units</Text>
              )}
              {ev.notes ? <Text style={s.eventNotes}>{ev.notes}</Text> : null}
            </View>
          </View>
        ))}
      </ScrollView>

      {canManage && (
        <TouchableOpacity style={s.fab} onPress={() => setShowNew(true)} activeOpacity={0.85}>
          <MaterialIcons name="person-add" size={24} color="#fff" />
        </TouchableOpacity>
      )}

      {/* New Event Modal */}
      <Modal visible={showNew} animationType="slide" onRequestClose={() => setShowNew(false)}>
        <View style={s.modalRoot}>
          <View style={s.modalHeader}>
            <Text style={s.modalTitle}>Occupancy Event</Text>
            <TouchableOpacity onPress={() => setShowNew(false)}>
              <MaterialIcons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
            <FieldLabel>Event Type</FieldLabel>
            <View style={s.eventTypeRow}>
              {['move_in', 'notice_given', 'moved_out'].map(et => (
                <TouchableOpacity key={et} style={[s.etBtn, form.eventType === et && { borderColor: EVENT_COLORS[et], backgroundColor: EVENT_COLORS[et] + '18' }]}
                  onPress={() => setForm(f => ({ ...f, eventType: et }))}>
                  <MaterialIcons name={EVENT_ICONS[et]} size={16} color={form.eventType === et ? EVENT_COLORS[et] : colors.textMuted} />
                  <Text style={[s.etTxt, form.eventType === et && { color: EVENT_COLORS[et] }]}>{EVENT_LABELS[et]}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <FieldLabel>Property</FieldLabel>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
              {properties.map(p => (
                <TouchableOpacity key={p.id} style={[s.pill, form.propertyId === p.id && s.pillActive]}
                  onPress={() => setForm(f => ({ ...f, propertyId: p.id, unitId: '' }))}>
                  <Text style={[s.pillTxt, form.propertyId === p.id && s.pillActiveTxt]}>{p.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <FieldLabel>Unit</FieldLabel>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
              {(allUnitsMap[form.propertyId] || []).map(u => (
                <TouchableOpacity key={u.id} style={[s.pill, form.unitId === u.id && s.pillActive]}
                  onPress={() => setForm(f => ({ ...f, unitId: u.id }))}>
                  <Text style={[s.pillTxt, form.unitId === u.id && s.pillActiveTxt]}>{u.code || u.id}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {form.eventType === 'move_in' && (
              <>
                <FieldLabel>Tenant Name</FieldLabel>
                <TextInput style={s.input} value={form.tenantName} onChangeText={v => setForm(f => ({ ...f, tenantName: v }))}
                  placeholder="Full name" placeholderTextColor={colors.textMuted} />
                <FieldLabel>Phone</FieldLabel>
                <TextInput style={s.input} value={form.tenantPhone} onChangeText={v => setForm(f => ({ ...f, tenantPhone: v }))}
                  placeholder="+254..." placeholderTextColor={colors.textMuted} keyboardType="phone-pad" />
                <FieldLabel>National ID</FieldLabel>
                <TextInput style={[s.input, { fontVariant: ['tabular-nums'] }]} value={form.tenantNationalId}
                  onChangeText={v => setForm(f => ({ ...f, tenantNationalId: v }))}
                  placeholder="ID number" placeholderTextColor={colors.textMuted} keyboardType="number-pad" />
                <FieldLabel>Opening Water Reading (units)</FieldLabel>
                <TextInput style={[s.input, { fontVariant: ['tabular-nums'] }]} value={form.openingWaterReading}
                  onChangeText={v => setForm(f => ({ ...f, openingWaterReading: v }))}
                  placeholder="0" placeholderTextColor={colors.textMuted} keyboardType="numeric" />
                <FieldLabel>Opening Power Reading (units)</FieldLabel>
                <TextInput style={[s.input, { fontVariant: ['tabular-nums'] }]} value={form.openingPowerReading}
                  onChangeText={v => setForm(f => ({ ...f, openingPowerReading: v }))}
                  placeholder="0" placeholderTextColor={colors.textMuted} keyboardType="numeric" />
              </>
            )}

            {form.eventType === 'notice_given' && (
              <>
                <FieldLabel>Notice Date</FieldLabel>
                <TextInput style={s.input} value={form.noticeDate} onChangeText={v => setForm(f => ({ ...f, noticeDate: v }))}
                  placeholder="DD/MM/YYYY" placeholderTextColor={colors.textMuted} />
              </>
            )}

            {form.eventType === 'moved_out' && (
              <>
                <FieldLabel>Move-Out Date</FieldLabel>
                <TextInput style={s.input} value={form.moveOutDate} onChangeText={v => setForm(f => ({ ...f, moveOutDate: v }))}
                  placeholder="DD/MM/YYYY" placeholderTextColor={colors.textMuted} />
              </>
            )}

            <FieldLabel>Notes (optional)</FieldLabel>
            <TextInput style={[s.input, { minHeight: 72, textAlignVertical: 'top' }]} value={form.notes}
              onChangeText={v => setForm(f => ({ ...f, notes: v }))}
              placeholder="Any additional notes..." placeholderTextColor={colors.textMuted} multiline />

            <TouchableOpacity style={[s.saveBtn, saving && s.disabled]} onPress={submit} disabled={saving}>
              <Text style={s.saveTxt}>{saving ? 'Saving...' : 'Record Event'}</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
}

function SummaryTile({ icon, label, value, color }) {
  return (
    <View style={s.summaryTile}>
      <MaterialIcons name={icon} size={22} color={color} />
      <Text style={[s.summaryVal, { color }]}>{value}</Text>
      <Text style={s.summaryLabel}>{label}</Text>
    </View>
  );
}

function FieldLabel({ children }) {
  return <Text style={s.fieldLabel}>{children}</Text>;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  pillScroll: { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  pillRow: { flexDirection: 'row', gap: 8, padding: 10 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  pillActive: { borderColor: GREEN, backgroundColor: GREEN + '18' },
  pillTxt: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  pillActiveTxt: { color: GREEN },
  summaryRow: { flexDirection: 'row', padding: 12, gap: 10 },
  summaryTile: { flex: 1, backgroundColor: colors.surface, borderRadius: 10, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  summaryVal: { fontSize: 22, fontWeight: '800', marginTop: 4 },
  summaryLabel: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  sectionHead: { fontSize: 13, fontWeight: '700', color: colors.text, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8 },
  eventCard: { flexDirection: 'row', marginHorizontal: 12, marginBottom: 8, backgroundColor: colors.surface, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: colors.border },
  eventDot: { width: 8, height: 8, borderRadius: 4, marginTop: 5, marginRight: 10 },
  eventBody: { flex: 1 },
  eventHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  eventType: { fontSize: 12, fontWeight: '700' },
  eventDate: { fontSize: 11, color: colors.textMuted },
  eventTenant: { fontSize: 14, fontWeight: '600', color: colors.text },
  eventUnit: { fontSize: 12, color: colors.textMuted, marginTop: 1, fontVariant: ['tabular-nums'] },
  eventMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  eventNotes: { fontSize: 12, color: colors.textMuted, marginTop: 4, fontStyle: 'italic' },
  empty: { textAlign: 'center', color: colors.textMuted, padding: 40 },
  fab: { position: 'absolute', bottom: 24, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  modalRoot: { flex: 1, backgroundColor: colors.background },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  modalTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  modalBody: { padding: 16, paddingBottom: 40 },
  fieldLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, marginTop: 14 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, marginBottom: 4 },
  eventTypeRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  etBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  etTxt: { fontSize: 11, fontWeight: '600', color: colors.textMuted },
  saveBtn: { backgroundColor: GREEN, borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  disabled: { opacity: 0.55 },
  saveTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
