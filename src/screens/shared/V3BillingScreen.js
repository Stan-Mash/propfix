import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Modal, TextInput, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import {
  collection, onSnapshot, doc, setDoc, getDoc, updateDoc,
  serverTimestamp, query, orderBy,
} from 'firebase/firestore';
import { MaterialIcons } from '@expo/vector-icons';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { usePortfolio } from '../../context/PortfolioContext';
import { colors } from '../../theme';
import V3TopBar from '../../components/V3TopBar';
import V3SideDrawer from '../../components/V3SideDrawer';

const GREEN = '#22C55E';
const ANOMALY_LABEL = {
  reading_error: 'Reading Error',
  high_spike: 'High Spike',
  zero_occupied: 'Zero Usage (Occupied)',
  vacant_usage: 'Usage While Vacant',
};
const ANOMALY_COLOR = {
  reading_error: '#EF4444',
  high_spike: '#F59E0B',
  zero_occupied: '#F59E0B',
  vacant_usage: '#EF4444',
};

const fmtKES = (n) => n ? 'KES ' + Number(n).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : 'KES 0';
const now = new Date();
const CYCLE_KEY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
const CYCLE_LABEL = `${now.toLocaleString('default', { month: 'long' })} ${now.getFullYear()}`;

// V3 billing computation — ported from V3 TypeScript prototype
function computeV3UnitBilling(unit, property, repairs = []) {
  const lines = [];
  const anomalies = [];

  if (property.billingMode === 'include_base_rent' && unit.baseRent > 0) {
    lines.push({ label: 'Base Rent', amount: unit.baseRent, kind: 'fixed' });
  }

  for (const rule of (unit.billables || [])) {
    if (!rule.enabled) continue;
    if (rule.kind === 'metered_water') {
      const prev = Number(unit.waterPrev) || 0;
      const curr = Number(unit.waterCurr) || 0;
      const consumed = curr - prev;
      if (curr < prev) {
        anomalies.push({ kind: 'reading_error', ruleKind: 'metered_water', prev, curr });
      } else if (unit.occupancy !== 'vacant') {
        if (consumed === 0) anomalies.push({ kind: 'zero_occupied', ruleKind: 'metered_water' });
        else if (unit.avg3MoWater && consumed > unit.avg3MoWater * 2.5)
          anomalies.push({ kind: 'high_spike', ruleKind: 'metered_water', consumed, avg: unit.avg3MoWater });
      } else if (unit.occupancy === 'vacant' && consumed > 0) {
        anomalies.push({ kind: 'vacant_usage', ruleKind: 'metered_water', consumed });
      }
      const rate = Number(property.waterRate) || Number(rule.unitRate) || 0;
      const amount = Math.max(0, consumed) * rate;
      lines.push({ label: `Water: ${prev}→${curr} (${Math.max(0,consumed)} units @ ${rate})`, amount, kind: 'metered_water', prev, curr, consumed, rate });
    } else if (rule.kind === 'metered_power') {
      const prev = Number(unit.powerPrev) || 0;
      const curr = Number(unit.powerCurr) || 0;
      const consumed = curr - prev;
      if (curr < prev) anomalies.push({ kind: 'reading_error', ruleKind: 'metered_power', prev, curr });
      const amount = Math.max(0, consumed) * (Number(rule.unitRate) || 0);
      lines.push({ label: `Power: ${prev}→${curr} (${Math.max(0,consumed)} units @ ${rule.unitRate || 0})`, amount, kind: 'metered_power', prev, curr, consumed });
    } else if (rule.kind === 'fixed') {
      lines.push({ label: rule.label || 'Fixed Charge', amount: Number(rule.amount) || 0, kind: 'fixed' });
    }
  }

  // Tanker water share
  if ((property.tankerUnits || 0) > 0 && unit.occupancy !== 'vacant') {
    const rate = Number(property.waterRate) || 0;
    const occupiedCount = Math.max(1, property.occupiedUnitsCount || 1);
    const tankerShare = (property.tankerUnits * rate) / occupiedCount;
    lines.push({ label: `Tanker / Lorry Water (units share)`, amount: tankerShare, kind: 'fixed' });
  }

  // Tenant repair recharge
  const tenantRepairs = repairs.filter(r => r.unitId === unit.id && r.costBearer === 'tenant_recharge' && r.status === 'resolved');
  for (const r of tenantRepairs) {
    lines.push({ label: `Repair: ${r.title}`, amount: Number(r.approvedKes || r.estimatedKes) || 0, kind: 'repair_recharge' });
  }

  const totalKes = lines.reduce((s, l) => s + (l.amount || 0), 0);
  return { unitId: unit.id, unitCode: unit.code, tenantName: unit.tenantName || unit.tenant, tenantPhone: unit.tenantPhone || unit.phone, occupancy: unit.occupancy || 'occupied', lines, anomalies, totalKes };
}

export default function V3BillingScreen({ navigation }) {
  const { userProfile, workspaceId } = useAuth();
  const { properties, units: allUnitsMap } = usePortfolio();
  const [repairs, setRepairs] = useState([]);
  const [billingRuns, setBillingRuns] = useState([]);
  const [selectedPropId, setSelectedPropId] = useState('');
  const [unitReadings, setUnitReadings] = useState({});
  const [masterWater, setMasterWater] = useState({ prev: '', curr: '' });
  const [tankerUnits, setTankerUnits] = useState('');
  const [waterRate, setWaterRate] = useState('');
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('current'); // 'current' | 'history'
  const [billedUnits, setBilledUnits] = useState([]);
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const role = userProfile?.role || 'caretaker';
  const canManage = role === 'landlord' || role === 'manager';

  useEffect(() => {
    if (!workspaceId) { setLoading(false); return; }
    const unsub1 = onSnapshot(collection(db, 'workspaces', workspaceId, 'repairs'), snap =>
      setRepairs(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const q = query(collection(db, 'workspaces', workspaceId, 'billingRuns'), orderBy('sortOrder', 'desc'));
    const unsub2 = onSnapshot(q, snap => {
      setBillingRuns(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false));
    return () => { unsub1(); unsub2(); };
  }, [workspaceId]);

  // Load workspace water rate from settings
  useEffect(() => {
    if (!workspaceId) return;
    getDoc(doc(db, 'workspaces', workspaceId, 'settings', 'hub')).then(snap => {
      if (snap.exists()) setWaterRate(String(snap.data().waterRate || ''));
    });
  }, [workspaceId]);

  const propId = selectedPropId || (properties[0]?.id || '');
  const prop = properties.find(p => p.id === propId);
  const propUnits = allUnitsMap[propId] || [];

  const setReading = (unitId, key, val) => {
    setUnitReadings(r => ({ ...r, [unitId]: { ...(r[unitId] || {}), [key]: val } }));
  };

  const computeBills = useCallback(() => {
    if (!prop) { Alert.alert('Select a property'); return; }
    const enhancedProp = {
      ...prop,
      waterRate: parseFloat(waterRate) || prop.waterRate || 0,
      tankerUnits: parseFloat(tankerUnits) || 0,
      occupiedUnitsCount: propUnits.filter(u => u.status === 'occupied' || u.occupancy === 'occupied').length,
    };
    const bills = propUnits.map(u => {
      const readings = unitReadings[u.id] || {};
      const enhancedUnit = {
        ...u,
        waterPrev: readings.waterPrev ?? (u.waterPrev || 0),
        waterCurr: readings.waterCurr ?? (u.waterCurr || 0),
        powerPrev: readings.powerPrev ?? (u.powerPrev || 0),
        powerCurr: readings.powerCurr ?? (u.powerCurr || 0),
        billables: u.billables || [{ kind: 'metered_water', enabled: true, unitRate: enhancedProp.waterRate }],
        occupancy: u.occupancy || (u.status === 'occupied' ? 'occupied' : 'vacant'),
      };
      return computeV3UnitBilling(enhancedUnit, enhancedProp, repairs);
    });
    setBilledUnits(bills);
    setShowPreview(true);
  }, [prop, propUnits, unitReadings, waterRate, tankerUnits, repairs]);

  const saveBillingRun = async () => {
    if (!workspaceId || billedUnits.length === 0) return;
    setSaving(true);
    try {
      const runRef = doc(db, 'workspaces', workspaceId, 'billingRuns', CYCLE_KEY);
      await setDoc(runRef, {
        sortOrder: CYCLE_KEY,
        cycleLabel: CYCLE_LABEL,
        propertyId: propId,
        propertyName: prop?.name || '',
        masterWaterPrev: parseFloat(masterWater.prev) || 0,
        masterWaterCurr: parseFloat(masterWater.curr) || 0,
        tankerUnits: parseFloat(tankerUnits) || 0,
        waterRate: parseFloat(waterRate) || 0,
        unitBills: billedUnits,
        totalKes: billedUnits.reduce((s, b) => s + b.totalKes, 0),
        sentToOfficer: false,
        createdAt: serverTimestamp(),
      }, { merge: true });
      Alert.alert('Saved', `${CYCLE_LABEL} billing run saved.`);
      setShowPreview(false);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const markSentToOfficer = async (runId) => {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'billingRuns', runId), { sentToOfficer: true });
  };

  if (loading) return (
    <View style={s.root}>
      <V3TopBar title="Water & Bills" onMenuPress={() => setDrawerOpen(true)} onSettingsPress={() => navigation.navigate('SettingsHub')} onProfilePress={() => navigation.navigate('PersonalProfile')} />
      <ActivityIndicator style={{ flex: 1 }} color={GREEN} />
      <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );

  return (
    <View style={s.root}>
      <V3TopBar
        title="Water & Bills"
        onMenuPress={() => setDrawerOpen(true)}
        onSettingsPress={() => navigation.navigate('SettingsHub')}
        onProfilePress={() => navigation.navigate('PersonalProfile')}
      />

      {/* View toggle */}
      <View style={s.viewToggle}>
        <TouchableOpacity style={[s.viewBtn, view === 'current' && s.viewActive]} onPress={() => setView('current')}>
          <Text style={[s.viewTxt, view === 'current' && s.viewActiveTxt]}>Current Cycle</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.viewBtn, view === 'history' && s.viewActive]} onPress={() => setView('history')}>
          <Text style={[s.viewTxt, view === 'history' && s.viewActiveTxt]}>History</Text>
        </TouchableOpacity>
      </View>

      {view === 'history' ? (
        <FlatList
          data={billingRuns}
          keyExtractor={r => r.id}
          contentContainerStyle={{ padding: 12, gap: 10 }}
          ListEmptyComponent={<Text style={s.empty}>No billing runs saved yet.</Text>}
          renderItem={({ item }) => (
            <View style={s.runCard}>
              <View style={s.runHeader}>
                <Text style={s.runLabel}>{item.cycleLabel || item.id}</Text>
                {item.sentToOfficer
                  ? <View style={s.sentBadge}><MaterialIcons name="check-circle" size={13} color={GREEN} /><Text style={s.sentTxt}>Sent to Officer</Text></View>
                  : canManage && <TouchableOpacity style={s.sendBtn} onPress={() => markSentToOfficer(item.id)}>
                    <Text style={s.sendBtnTxt}>Mark Sent</Text>
                  </TouchableOpacity>
                }
              </View>
              <Text style={s.runProp}>{item.propertyName}</Text>
              <Text style={s.runTotal}>{fmtKES(item.totalKes)} total · {item.unitBills?.length || 0} units</Text>
            </View>
          )}
        />
      ) : (
        <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
          {/* Cycle label */}
          <Text style={s.cycleHead}>{CYCLE_LABEL} Billing</Text>

          {/* Property selector */}
          <Text style={s.sectionLabel}>Property</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.pillRow}>
            {properties.map(p => (
              <TouchableOpacity key={p.id} style={[s.pill, propId === p.id && s.pillActive]}
                onPress={() => { setSelectedPropId(p.id); setUnitReadings({}); }}>
                <Text style={[s.pillTxt, propId === p.id && s.pillActiveTxt]}>{p.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Master meter + tanker */}
          <Text style={s.sectionLabel}>Master Meter (units)</Text>
          <View style={s.meterRow}>
            <View style={s.meterField}>
              <Text style={s.meterLabel}>Previous</Text>
              <TextInput style={[s.input, { fontVariant: ['tabular-nums'] }]} value={masterWater.prev}
                onChangeText={v => setMasterWater(m => ({ ...m, prev: v }))}
                placeholder="0" placeholderTextColor={colors.textMuted} keyboardType="numeric" />
            </View>
            <MaterialIcons name="arrow-forward" size={18} color={colors.textMuted} style={{ marginTop: 28 }} />
            <View style={s.meterField}>
              <Text style={s.meterLabel}>Current</Text>
              <TextInput style={[s.input, { fontVariant: ['tabular-nums'] }]} value={masterWater.curr}
                onChangeText={v => setMasterWater(m => ({ ...m, curr: v }))}
                placeholder="0" placeholderTextColor={colors.textMuted} keyboardType="numeric" />
            </View>
          </View>

          <Text style={s.sectionLabel}>Tanker / Lorry Water (units)</Text>
          <TextInput style={[s.input, { fontVariant: ['tabular-nums'] }]} value={tankerUnits}
            onChangeText={setTankerUnits} placeholder="0" placeholderTextColor={colors.textMuted} keyboardType="numeric" />

          <Text style={s.sectionLabel}>Water Rate (KES per unit)</Text>
          <TextInput style={[s.input, { fontVariant: ['tabular-nums'] }]} value={waterRate}
            onChangeText={setWaterRate} placeholder="0" placeholderTextColor={colors.textMuted} keyboardType="numeric" />

          {/* Per-unit meter readings */}
          {propUnits.length > 0 && (
            <>
              <Text style={s.sectionLabel}>Unit Meter Readings</Text>
              {propUnits.map(u => {
                const r = unitReadings[u.id] || {};
                return (
                  <View key={u.id} style={s.unitRow}>
                    <View style={s.unitInfo}>
                      <Text style={s.unitCode}>{u.code || u.id}</Text>
                      <Text style={s.unitTenant}>{u.tenantName || u.tenant || 'Vacant'}</Text>
                    </View>
                    <View style={s.unitMeters}>
                      <TextInput style={[s.meterInput, { fontVariant: ['tabular-nums'] }]}
                        value={String(r.waterPrev ?? u.waterPrev ?? '')}
                        onChangeText={v => setReading(u.id, 'waterPrev', v)}
                        placeholder="W prev" placeholderTextColor={colors.textMuted} keyboardType="numeric" />
                      <TextInput style={[s.meterInput, { fontVariant: ['tabular-nums'] }]}
                        value={String(r.waterCurr ?? u.waterCurr ?? '')}
                        onChangeText={v => setReading(u.id, 'waterCurr', v)}
                        placeholder="W curr" placeholderTextColor={colors.textMuted} keyboardType="numeric" />
                    </View>
                  </View>
                );
              })}
            </>
          )}

          {propUnits.length === 0 && (
            <Text style={s.empty}>No units found for this property.</Text>
          )}

          {propUnits.length > 0 && (
            <TouchableOpacity style={s.computeBtn} onPress={computeBills}>
              <MaterialIcons name="calculate" size={20} color="#fff" />
              <Text style={s.computeTxt}>Compute Bills</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      )}

      {/* Bill Preview Modal */}
      <Modal visible={showPreview} animationType="slide" onRequestClose={() => setShowPreview(false)}>
        <View style={s.modalRoot}>
          <View style={s.modalHeader}>
            <Text style={s.modalTitle}>{CYCLE_LABEL} Bills</Text>
            <TouchableOpacity onPress={() => setShowPreview(false)}>
              <MaterialIcons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>
          <FlatList
            data={billedUnits}
            keyExtractor={b => b.unitId}
            contentContainerStyle={{ padding: 12, gap: 10 }}
            renderItem={({ item: b }) => (
              <View style={s.billCard}>
                <View style={s.billCardHeader}>
                  <Text style={s.billUnit}>{b.unitCode}</Text>
                  <Text style={s.billTotal}>{fmtKES(b.totalKes)}</Text>
                </View>
                <Text style={s.billTenant}>{b.tenantName || 'Vacant'}</Text>
                {b.anomalies.length > 0 && b.anomalies.map((a, i) => (
                  <View key={i} style={[s.anomalyRow, { backgroundColor: (ANOMALY_COLOR[a.kind] || '#F59E0B') + '15' }]}>
                    <MaterialIcons name="warning" size={13} color={ANOMALY_COLOR[a.kind] || '#F59E0B'} />
                    <Text style={[s.anomalyTxt, { color: ANOMALY_COLOR[a.kind] || '#F59E0B' }]}>{ANOMALY_LABEL[a.kind] || a.kind}</Text>
                  </View>
                ))}
                {b.lines.map((l, i) => (
                  <View key={i} style={s.lineRow}>
                    <Text style={s.lineLabel}>{l.label}</Text>
                    <Text style={s.lineAmt}>{fmtKES(l.amount)}</Text>
                  </View>
                ))}
              </View>
            )}
            ListFooterComponent={
              <View style={s.grandTotal}>
                <Text style={s.grandLabel}>Grand Total</Text>
                <Text style={s.grandVal}>{fmtKES(billedUnits.reduce((s, b) => s + b.totalKes, 0))}</Text>
              </View>
            }
          />
          {canManage && (
            <TouchableOpacity style={[s.saveBtn, saving && s.disabled]} onPress={saveBillingRun} disabled={saving}>
              <MaterialIcons name="save" size={18} color="#fff" />
              <Text style={s.saveTxt}>{saving ? 'Saving...' : 'Save Billing Run'}</Text>
            </TouchableOpacity>
          )}
        </View>
      </Modal>

      <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  viewToggle: { flexDirection: 'row', backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  viewBtn: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  viewActive: { borderBottomWidth: 2, borderBottomColor: GREEN },
  viewTxt: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  viewActiveTxt: { color: GREEN },
  body: { padding: 16, paddingBottom: 40 },
  cycleHead: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 16 },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, marginTop: 16 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  pillActive: { borderColor: GREEN, backgroundColor: GREEN + '18' },
  pillTxt: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  pillActiveTxt: { color: GREEN },
  meterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  meterField: { flex: 1 },
  meterLabel: { fontSize: 11, color: colors.textMuted, marginBottom: 4 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text },
  unitRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 8, padding: 10, marginBottom: 6, borderWidth: 1, borderColor: colors.border },
  unitInfo: { flex: 1 },
  unitCode: { fontSize: 13, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  unitTenant: { fontSize: 11, color: colors.textMuted },
  unitMeters: { flexDirection: 'row', gap: 6 },
  meterInput: { width: 72, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 6, fontSize: 13, color: colors.text, textAlign: 'center' },
  computeBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: GREEN, borderRadius: 10, paddingVertical: 14, marginTop: 20 },
  computeTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
  empty: { textAlign: 'center', color: colors.textMuted, padding: 40 },
  // History
  runCard: { backgroundColor: colors.surface, borderRadius: 10, padding: 14, borderWidth: 1, borderColor: colors.border },
  runHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  runLabel: { fontSize: 15, fontWeight: '700', color: colors.text },
  sentBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sentTxt: { fontSize: 11, fontWeight: '600', color: GREEN },
  sendBtn: { backgroundColor: GREEN + '20', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4 },
  sendBtnTxt: { fontSize: 11, fontWeight: '700', color: GREEN },
  runProp: { fontSize: 12, color: colors.textMuted, marginBottom: 2 },
  runTotal: { fontSize: 13, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
  // Modal
  modalRoot: { flex: 1, backgroundColor: colors.background },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  modalTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  billCard: { backgroundColor: colors.surface, borderRadius: 10, padding: 14, borderWidth: 1, borderColor: colors.border },
  billCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  billUnit: { fontSize: 14, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  billTotal: { fontSize: 15, fontWeight: '800', color: GREEN, fontVariant: ['tabular-nums'] },
  billTenant: { fontSize: 12, color: colors.textMuted, marginBottom: 8 },
  anomalyRow: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 4, paddingHorizontal: 7, paddingVertical: 3, marginBottom: 4, alignSelf: 'flex-start' },
  anomalyTxt: { fontSize: 11, fontWeight: '600' },
  lineRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.border + '50' },
  lineLabel: { fontSize: 12, color: colors.textMuted, flex: 1 },
  lineAmt: { fontSize: 13, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
  grandTotal: { backgroundColor: colors.surface, borderRadius: 10, padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 12, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  grandLabel: { fontSize: 15, fontWeight: '700', color: colors.text },
  grandVal: { fontSize: 20, fontWeight: '900', color: GREEN, fontVariant: ['tabular-nums'] },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: GREEN, borderRadius: 10, margin: 12, paddingVertical: 14 },
  disabled: { opacity: 0.55 },
  saveTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
