import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Modal,
  Alert,
  Linking,
  Platform,
  BackHandler,
  KeyboardAvoidingView,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

import V3TopBar from '../../components/V3TopBar';
import V3SideDrawer from '../../components/V3SideDrawer';
import V3ExportsModal from '../../components/V3ExportsModal';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { useAuth } from '../../context/AuthContext';
import {
  computeV3UnitBilling,
  fmtKES,
  DEFAULT_V3_WIZARD_TIERS,
} from '../../data/v3SeedData';

// â"€â"€â"€ Pill colours â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
const PILL_PAL = {
  success: { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46' },
  warning: { bg: '#FFFBEB', border: '#FDE68A', text: '#92400E' },
  neutral: { bg: '#F1F5F9', border: '#CBD5E1', text: '#475569' },
  danger:  { bg: '#FEF2F2', border: '#FECACA', text: '#B91C1C' },
  info:    { bg: '#EFF6FF', border: '#BFDBFE', text: '#1D4ED8' },
};

function StatusPill({ label, tone }) {
  const p = PILL_PAL[tone] || PILL_PAL.neutral;
  return (
    <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, borderWidth: 1, backgroundColor: p.bg, borderColor: p.border }}>
      <Text style={{ fontSize: 10.5, fontWeight: '700', color: p.text }}>{label}</Text>
    </View>
  );
}

function ConfirmDialog({ open, title, message, confirmLabel, destructive, onCancel, onConfirm }) {
  if (!open) return null;
  return (
    <Modal transparent animationType="fade" visible={open} onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(10,17,30,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <View style={{ width: '100%', maxWidth: 340, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: '#0F172A', marginBottom: 8 }}>{title}</Text>
          <Text style={{ fontSize: 13, color: '#475569', lineHeight: 19, marginBottom: 20 }}>{message}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity
              onPress={onCancel}
              style={{ flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#475569' }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onConfirm}
              style={{ flex: 1, height: 44, borderRadius: 12, backgroundColor: destructive ? '#B91C1C' : '#059669', alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#FFFFFF' }}>{confirmLabel}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// â"€â"€â"€ Main screen â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
export default function V3PropertiesScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const ws = useV3Workspace();
  const currentPeriod = new Date().toLocaleDateString('en-KE', { month: 'long', year: 'numeric' });
  const { userProfile } = useAuth();

  const role = userProfile?.role || ws?.role || 'landlord';
  const canManage = role !== 'caretaker';

  const properties = ws?.properties || [];
  const units = ws?.units || [];
  const repairs = ws?.repairs || [];
  const occupancyEvents = ws?.occupancyEvents || [];
  const billingRuns = ws?.billingRuns || [];
  const contacts = ws?.contacts || {};
  const workers = ws?.workers || [];
  const preventive = ws?.preventive || [];

  const globalPropId = ws?.globalPropId || 'all';
  const activeScopeLabel = globalPropId !== 'all'
    ? (ws?.allProperties || properties).find(p => p.id === globalPropId)?.name || 'Filtered'
    : null;

  // Caretaker: show only scoped properties; also apply global scope filter
  const scopedProperties =
    role === 'caretaker'
      ? properties.slice(0, 1)
      : (globalPropId === 'all' ? properties : properties.filter(p => p.id === globalPropId));

  // â"€â"€ UI state â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedPropId, setSelectedPropId] = useState(null);
  const [propSubTab, setPropSubTab] = useState('houses');
  const [houseSearch, setHouseSearch] = useState('');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [exportsPayload, setExportsPayload] = useState(null);
  const [toast, setToast] = useState('');
  const [filter, setFilter] = useState('All');
  const [epAttempted, setEpAttempted] = useState(false);

  // Detail: edit property
  const [editPropOpen, setEditPropOpen] = useState(false);
  const [epName, setEpName] = useState('');
  const [epImage, setEpImage] = useState('');
  const [epAgent, setEpAgent] = useState('');
  const [epOfficer, setEpOfficer] = useState('');
  const [epAgentEmail, setEpAgentEmail] = useState('');
  const [epAgentPhone, setEpAgentPhone] = useState('');
  const [epPaybill, setEpPaybill] = useState('');
  const [epMode, setEpMode] = useState('billables_only');

  // Detail: main meter
  const [masterOpen, setMasterOpen] = useState(false);
  const [mCurr, setMCurr] = useState('');
  const [mTanker, setMTanker] = useState('');

  // Detail: add single unit
  const [addUnitOpen, setAddUnitOpen] = useState(false);
  const [uCode, setUCode] = useState('');
  const [uTier, setUTier] = useState('');

  // Detail: billables editor
  const [billablesUnitId, setBillablesUnitId] = useState(null);
  const [customFeeLabel, setCustomFeeLabel] = useState('');
  const [customFeeAmt, setCustomFeeAmt] = useState('');

  // Confirm dialogs
  const [deletePropOpen, setDeletePropOpen] = useState(false);
  const [vacateTarget, setVacateTarget] = useState(null);

  // Android hardware-back: pop detail → list, or close open modals
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (billablesUnitId) { setBillablesUnitId(null); return true; }
      if (masterOpen) { setMasterOpen(false); return true; }
      if (editPropOpen) { setEditPropOpen(false); return true; }
      if (addUnitOpen) { setAddUnitOpen(false); return true; }
      if (wizardOpen) { setWizardOpen(false); return true; }
      if (selectedPropId) {
        setSelectedPropId(null);
        setPropSubTab('houses');
        setHouseSearch('');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [billablesUnitId, masterOpen, editPropOpen, addUnitOpen, wizardOpen, selectedPropId]);

  // â"€â"€ Helpers â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const openExport = (payload) => setExportsPayload(payload);

  const menuBadge =
    workers.filter((w) => w.pendingApproval).length +
    preventive.filter((t) => t.status === 'due_soon' || t.status === 'overdue').length;

  const selectedProp = selectedPropId ? properties.find((p) => p.id === selectedPropId) : null;
  const billablesUnit = billablesUnitId ? units.find((u) => u.id === billablesUnitId) : null;

  const openEditProp = (prop) => {
    setEpName(prop.name);
    setEpImage(prop.image || prop.coverPhoto || '');
    setEpAgent(prop.managingAgentName || '');
    setEpOfficer(prop.fieldOfficerName || '');
    setEpAgentEmail(prop.agentBillingEmail || '');
    setEpAgentPhone(prop.agentPhone || '');
    setEpPaybill(prop.collectionPaybill || '');
    setEpMode(prop.billingMode || 'billables_only');
    setEpAttempted(false);
    setEditPropOpen(true);
  };

  const pickImage = async (onResult) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow photo library access to upload a building photo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      onResult(result.assets[0].uri);
    }
  };

  // â"€â"€ Detail view â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
  if (selectedProp) {
    const allPropUnits = units.filter((u) => u.propertyId === selectedProp.id);
    const pUnits = allPropUnits.filter((u) => {
      if (!houseSearch.trim()) return true;
      const q = houseSearch.toLowerCase();
      return (
        (u.unitCode || '').toLowerCase().includes(q) ||
        (u.tenantName || '').toLowerCase().includes(q)
      );
    });
    const propEvents = occupancyEvents.filter((e) => e.propertyId === selectedProp.id);
    const propPastRuns = billingRuns
      .filter((r) => r.propertyId === selectedProp.id)
      .sort((a, b) => (b.sortOrder || 0) - (a.sortOrder || 0));

    const masterDelta = Math.max(0, (selectedProp.masterWaterCurr || 0) - (selectedProp.masterWaterPrev || 0));
    const totalSupply = masterDelta + (selectedProp.tankerUnits || 0);
    const subSum = allPropUnits.reduce((s, u) => s + Math.max(0, (u.waterCurr || 0) - (u.waterPrev || 0)), 0);

    return (
      <View style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
        <V3TopBar
          title={selectedProp.name}
          subtitle={`Officer: ${selectedProp.fieldOfficerName || '—'} · Paybill ${selectedProp.collectionPaybill || '—'}`}
          showBack
          onBackPress={() => { setSelectedPropId(null); setPropSubTab('houses'); setHouseSearch(''); }}
          rightAction={
            canManage ? (
              <TouchableOpacity
                onPress={() => openEditProp(selectedProp)}
                style={{ height: 36, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#F1F5F9', flexDirection: 'row', alignItems: 'center', gap: 4 }}
                activeOpacity={0.8}
              >
                <MaterialIcons name="edit" size={14} color="#0F172A" />
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>Edit</Text>
              </TouchableOpacity>
            ) : null
          }
        />

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 12 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero banner */}
          <View style={{ borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#0F172A' }}>
            <View style={{ position: 'relative', height: 116 }}>
              {(selectedProp.image || selectedProp.coverPhoto) ? (
                <Image
                  source={{ uri: selectedProp.image || selectedProp.coverPhoto }}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="cover"
                />
              ) : (
                <View style={{ width: '100%', height: '100%', backgroundColor: '#1E293B' }} />
              )}
              {/* gradient overlay */}
              <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 90, backgroundColor: 'rgba(10,17,30,0.88)' }} />
              <View style={{ position: 'absolute', bottom: 10, left: 14, right: 14, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#34D399', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Field Officer: {selectedProp.fieldOfficerName || '—'}
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFFFFF', marginTop: 1 }} numberOfLines={1}>
                    {selectedProp.managingAgentName || '—'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => openExport({
                    kind: 'mgmt_excel',
                    property: selectedProp,
                    units: allPropUnits,
                    repairs,
                    period: currentPeriod,
                    contacts,
                    onMarkedExported: (pid) => ws.updateProperty(pid, { cycleStatus: 'exported_to_agent' }),
                  })}
                  style={{ height: 36, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#059669', flexDirection: 'row', alignItems: 'center', gap: 5 }}
                  activeOpacity={0.8}
                >
                  <MaterialIcons name="file-download" size={14} color="#FFFFFF" />
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' }}>Officer PDF & Excel</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Main meter row */}
            <View style={{ padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F8FAFC' }}>
              <Text style={{ fontSize: 11.5, color: '#475569', flex: 1 }}>
                Main Meter + Tanker:{' '}
                <Text style={{ fontWeight: '700', color: '#0F172A' }}>{totalSupply} units</Text>
                {' · '}Houses:{' '}
                <Text style={{ fontWeight: '700', color: '#059669' }}>{subSum} units</Text>
              </Text>
              <TouchableOpacity
                onPress={() => { setMCurr(String(selectedProp.masterWaterCurr || 0)); setMTanker(String(selectedProp.tankerUnits || 0)); setMasterOpen(true); }}
                style={{ height: 28, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#0F172A', lineHeight: 26 }}>Main Meter</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Sub-tabs */}
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 4, flexDirection: 'row', gap: 4 }}>
            {[
              { k: 'houses', l: `Houses (${allPropUnits.length})` },
              { k: 'occupancy', l: `Notices (${propEvents.length})` },
              { k: 'past_bills', l: `Past Bills (${propPastRuns.length})` },
            ].map((t) => (
              <TouchableOpacity
                key={t.k}
                onPress={() => setPropSubTab(t.k)}
                style={{ flex: 1, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: propSubTab === t.k ? '#0F172A' : 'transparent' }}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 11, fontWeight: '700', color: propSubTab === t.k ? '#FFFFFF' : '#64748B' }}>{t.l}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Occupancy tab */}
          {propSubTab === 'occupancy' && (
            <View style={{ gap: 10 }}>
              <View style={{ padding: 12, borderRadius: 16, backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0' }}>
                <Text style={{ fontSize: 11.5, color: '#065F46' }}>
                  Tap any house in <Text style={{ fontWeight: '800' }}>Houses</Text> to record a Move-In, Notice to Vacate, or Move-Out and notify <Text style={{ fontWeight: '800' }}>{selectedProp.fieldOfficerName || 'the Field Officer'}</Text>.
                </Text>
              </View>
              {propEvents.length === 0 ? (
                <View style={{ padding: 24, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center' }}>
                  <Text style={{ fontSize: 12.5, color: '#64748B' }}>No vacate notices or move-in changes logged yet.</Text>
                </View>
              ) : propEvents.map((ev) => {
                const evLabel = ev.type === 'move_in' ? 'New Move-In' : ev.type === 'notice_given' ? 'Vacate Notice' : 'Moved Out';
                const evTone = ev.type === 'move_in' ? 'success' : ev.type === 'notice_given' ? 'warning' : 'danger';
                return (
                  <View key={ev.id} style={{ backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden' }}>
                    <TouchableOpacity
                      onPress={() => navigation.navigate('TenantOverview', { unitId: ev.unitId })}
                      style={{ padding: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}
                      activeOpacity={0.8}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                          <StatusPill label={evLabel} tone={evTone} />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: '#64748B' }}>House {ev.unitCode}</Text>
                        </View>
                        <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#0F172A' }}>{ev.tenantName} · {ev.propertyName}</Text>
                        <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                          Effective: <Text style={{ fontWeight: '700' }}>{ev.effectiveDate}</Text> · Meter:{' '}
                          <Text style={{ fontWeight: '700' }}>{ev.waterReadingUnits} units</Text>
                        </Text>
                        {ev.notes ? <Text style={{ fontSize: 11, color: '#475569', marginTop: 4 }}>{ev.notes}</Text> : null}
                      </View>
                      <MaterialIcons name="chevron-right" size={18} color="#94A3B8" />
                    </TouchableOpacity>
                    <View style={{ paddingHorizontal: 14, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#F1F5F9' }}>
                      <Text style={{ fontSize: 10.5, color: '#64748B' }}>By {ev.recordedBy || 'Site'}</Text>
                      <TouchableOpacity
                        onPress={() => openExport({ kind: 'occupancy_notice', event: ev, onMarkedSentToOfficer: ws.markOccupancySent })}
                        style={{ height: 32, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#059669', flexDirection: 'row', alignItems: 'center', gap: 5 }}
                        activeOpacity={0.8}
                      >
                        <MaterialIcons name="message" size={12} color="#FFFFFF" />
                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#FFFFFF' }}>{ev.sentToOfficer ? 'Resend to Officer' : 'Send to Officer'}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Past bills tab */}
          {propSubTab === 'past_bills' && (
            <View style={{ gap: 10 }}>
              {/* Current cycle card */}
              <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#A7F3D0', padding: 14, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <View>
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#0F172A' }}>{currentPeriod} (Current Cycle)</Text>
                    <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                      Water: <Text style={{ fontWeight: '700' }}>{subSum} units</Text> · {allPropUnits.filter((u) => u.occupancy !== 'vacant').length} occupied houses
                    </Text>
                  </View>
                  <Text style={{ fontSize: 14.5, fontWeight: '800', color: '#059669' }}>
                    {fmtKES(allPropUnits.reduce((s, u) => s + computeV3UnitBilling(u, selectedProp, repairs).totalBillable, 0))}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => openExport({
                    kind: 'mgmt_excel',
                    property: selectedProp,
                    units: allPropUnits,
                    repairs,
                    period: currentPeriod,
                    contacts,
                    onMarkedExported: (pid) => ws.updateProperty(pid, { cycleStatus: 'exported_to_agent' }),
                  })}
                  style={{ height: 36, borderRadius: 10, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' }}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' }}>Open November Summary PDF & Excel</Text>
                </TouchableOpacity>
              </View>

              {propPastRuns.map((run) => {
                const waterKes = (run.unitBills || []).reduce((s, b) => s + (b.waterCharge || 0), 0);
                const waterUnits = (run.unitBills || []).reduce((s, b) => s + (b.waterUsed || 0), 0);
                const serviceKes = (run.unitBills || []).reduce((s, b) => s + (b.garbageAndServiceCharge || 0) + (b.parkingCharge || 0) + (b.powerCharge || 0), 0);
                const totalKes = (run.unitBills || []).reduce((s, b) => s + (b.totalBill || 0), 0);
                return (
                  <View key={run.id} style={{ backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                      <View>
                        <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#0F172A' }}>{run.period}</Text>
                        <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>Saved {run.savedAt} · Sent to {run.fieldOfficerName}</Text>
                      </View>
                      <Text style={{ fontSize: 14.5, fontWeight: '800', color: '#0F172A' }}>{fmtKES(totalKes)}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={{ flex: 1, padding: 10, borderRadius: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' }}>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Water ({waterUnits} units)</Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A', marginTop: 2 }}>{fmtKES(waterKes)}</Text>
                      </View>
                      <View style={{ flex: 1, padding: 10, borderRadius: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' }}>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Service, Garbage & Power</Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A', marginTop: 2 }}>{fmtKES(serviceKes)}</Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      onPress={() => openExport({ kind: 'saved_building_run', run })}
                      style={{ height: 36, borderRadius: 10, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', alignItems: 'center', justifyContent: 'center' }}
                      activeOpacity={0.8}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#1D4ED8' }}>View {run.period} PDF & Excel (.CSV)</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}

          {/* Houses tab */}
          {propSubTab === 'houses' && (
            <>
              {/* Search + Add House */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1, height: 40, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <MaterialIcons name="search" size={16} color="#64748B" />
                  <TextInput
                    value={houseSearch}
                    onChangeText={setHouseSearch}
                    placeholder="Find house or tenant..."
                    placeholderTextColor="#94A3B8"
                    style={{ flex: 1, fontSize: 12.5, color: '#0F172A' }}
                  />
                </View>
                {canManage && (
                  <TouchableOpacity
                    onPress={() => { setUCode(`C${allPropUnits.length + 1}`); setUTier(''); setAddUnitOpen(true); }}
                    style={{ height: 40, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#0F172A', flexDirection: 'row', alignItems: 'center', gap: 5 }}
                    activeOpacity={0.8}
                  >
                    <MaterialIcons name="add" size={16} color="#FFFFFF" />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}>Add House</Text>
                  </TouchableOpacity>
                )}
              </View>

              {pUnits.length === 0 ? (
                <View style={{ padding: 24, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center' }}>
                  <Text style={{ fontSize: 12.5, color: '#64748B' }}>
                    {houseSearch ? 'No houses match your search.' : 'No houses added yet. Tap Add House to get started.'}
                  </Text>
                </View>
              ) : (
                pUnits.map((u) => {
                  const b = computeV3UnitBilling(u, selectedProp, repairs);
                  const isVacant = u.occupancy === 'vacant';
                  const occLabel = u.occupancy === 'on_notice' ? `Vacating ${u.plannedMoveOutDate || ''}`.trim() : u.occupancy === 'occupied' ? 'Occupied' : 'Vacant';
                  const occTone = u.occupancy === 'occupied' ? 'success' : u.occupancy === 'on_notice' ? 'warning' : 'neutral';
                  return (
                    <View key={u.id} style={{ backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10 }}>
                      {/* Unit row */}
                      <TouchableOpacity
                        onPress={() => navigation.navigate('TenantOverview', { unitId: u.id })}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
                        activeOpacity={0.8}
                      >
                        <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' }}>{u.unitCode}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Text style={{ fontSize: 14, fontWeight: '800', color: '#0F172A' }} numberOfLines={1}>
                              {u.tenantName || 'Vacant House'}
                            </Text>
                            <StatusPill label={occLabel} tone={occTone} />
                          </View>
                          <Text style={{ fontSize: 11.5, color: '#64748B', marginTop: 2 }}>
                            {u.tierName} · {u.floorLabel || 'Main Wing'} · Tap for history →
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={{ fontSize: 14, fontWeight: '800', color: '#0F172A' }}>{fmtKES(b.totalBillable)}</Text>
                          <Text style={{ fontSize: 10, color: '#64748B' }}>Nov bill</Text>
                        </View>
                      </TouchableOpacity>

                      {/* Actions */}
                      {!isVacant ? (
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          <TouchableOpacity
                            onPress={() => u.tenantPhone && Linking.openURL(`tel:${u.tenantPhone}`)}
                            style={{ flex: 1, height: 36, borderRadius: 10, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4 }}
                            activeOpacity={0.8}
                          >
                            <MaterialIcons name="phone" size={14} color="#1D4ED8" />
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#1D4ED8' }}>Call</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => u.tenantPhone && Linking.openURL(`whatsapp://send?phone=${u.tenantPhone.replace(/\D/g, '')}`)}
                            style={{ flex: 1, height: 36, borderRadius: 10, backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4 }}
                            activeOpacity={0.8}
                          >
                            <MaterialIcons name="message" size={14} color="#065F46" />
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#065F46' }}>Chat</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => openExport({
                              kind: 'tenant_slip',
                              property: selectedProp,
                              unit: u,
                              repairs,
                              period: currentPeriod,
                              contacts,
                              onMarkedShared: (uid) => ws.updateUnit(uid, { tenantSlipShared: true }),
                            })}
                            style={{ flex: 1, height: 36, borderRadius: 10, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4 }}
                            activeOpacity={0.8}
                          >
                            <MaterialIcons name="picture-as-pdf" size={14} color="#FFFFFF" />
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#FFFFFF' }}>Bill PDF</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => navigation.navigate('TenantOverview', { unitId: u.id })}
                            style={{ flex: 1, height: 36, borderRadius: 10, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', alignItems: 'center', justifyContent: 'center' }}
                            activeOpacity={0.8}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#92400E' }}>Notice</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <TouchableOpacity
                            onPress={() => navigation.navigate('TenantOverview', { unitId: u.id })}
                            style={{ flex: 1, height: 36, borderRadius: 10, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}
                            activeOpacity={0.8}
                          >
                            <MaterialIcons name="person-add" size={14} color="#FFFFFF" />
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}>Move In Tenant</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => setBillablesUnitId(u.id)}
                            style={{ flex: 1, height: 36, borderRadius: 10, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}
                            activeOpacity={0.8}
                          >
                            <MaterialIcons name="tune" size={14} color="#0F172A" />
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>Charges</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </>
          )}
        </ScrollView>

        {/* â"€â"€ Per-House Charges Editor â"€â"€ */}
        {billablesUnit && (
          <Modal visible transparent animationType="slide" onRequestClose={() => setBillablesUnitId(null)}>
            <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(10,17,30,0.6)' }} activeOpacity={1} onPress={() => setBillablesUnitId(null)}>
              <View style={{ flex: 1 }} />
              <View
                onStartShouldSetResponder={() => true}
                style={{ maxHeight: '84%', width: '100%', borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: '#FFFFFF', overflow: 'hidden' }}
              >
                <View style={{ paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View>
                    <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#059669', textTransform: 'uppercase' }}>House Charges</Text>
                    <Text style={{ fontSize: 15.5, fontWeight: '800', color: '#0F172A' }}>
                      House {billablesUnit.unitCode} · {billablesUnit.tierName}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setBillablesUnitId(null)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialIcons name="close" size={16} color="#475569" />
                  </TouchableOpacity>
                </View>
                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 10 }}>
                  {(billablesUnit.billables || []).map((rule) => (
                    <View key={rule.id} style={{ borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <TouchableOpacity
                        onPress={() => {
                          const next = (billablesUnit.billables || []).map((x) => x.id === rule.id ? { ...x, enabled: !x.enabled } : x);
                          ws.updateUnit(billablesUnit.id, { billables: next });
                        }}
                        style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: rule.enabled ? '#059669' : '#CBD5E1', backgroundColor: rule.enabled ? '#ECFDF5' : '#F8FAFC', alignItems: 'center', justifyContent: 'center' }}
                        activeOpacity={0.8}
                      >
                        {rule.enabled && <MaterialIcons name="check" size={14} color="#059669" />}
                      </TouchableOpacity>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>{rule.label}</Text>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>
                          {rule.kind === 'metered_water' ? `${rule.amount} KES/unit` : `KES ${rule.amount}${rule.unitLabel ? '/' + rule.unitLabel : ''}`}
                        </Text>
                      </View>
                      {rule.kind !== 'metered_water' && (
                        <TextInput
                          value={String(rule.amount)}
                          onChangeText={(v) => {
                            const next = (billablesUnit.billables || []).map((x) => x.id === rule.id ? { ...x, amount: parseFloat(v) || 0 } : x);
                            ws.updateUnit(billablesUnit.id, { billables: next });
                          }}
                          keyboardType="numeric"
                          style={{ width: 80, height: 36, borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1', textAlign: 'right', paddingHorizontal: 8, fontSize: 13, fontWeight: '700', color: '#0F172A' }}
                        />
                      )}
                    </View>
                  ))}

                  {/* Add Extra Monthly Charge */}
                  <View style={{ paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E2E8F0' }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#475569', marginBottom: 6 }}>Add Extra Monthly Charge</Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TextInput
                        value={customFeeLabel}
                        onChangeText={setCustomFeeLabel}
                        placeholder="e.g. Extra Parking"
                        placeholderTextColor="#94A3B8"
                        style={[s.input, { flex: 1, height: 40, fontSize: 12.5 }]}
                      />
                      <TextInput
                        value={customFeeAmt}
                        onChangeText={setCustomFeeAmt}
                        placeholder="KES"
                        keyboardType="numeric"
                        placeholderTextColor="#94A3B8"
                        style={[s.input, { width: 72, height: 40, fontSize: 12.5, textAlign: 'right' }]}
                      />
                      <TouchableOpacity
                        onPress={() => {
                          const amt = parseFloat(customFeeAmt) || 0;
                          if (!customFeeLabel.trim() || amt <= 0) return;
                          ws.updateUnit(billablesUnit.id, {
                            billables: [
                              ...(billablesUnit.billables || []),
                              { id: `bf_${Date.now()}`, label: customFeeLabel.trim(), kind: 'fixed', amount: amt, enabled: true },
                            ],
                          });
                          setCustomFeeLabel('');
                          setCustomFeeAmt('');
                        }}
                        style={{ width: 48, height: 40, borderRadius: 10, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' }}
                        activeOpacity={0.8}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}>Add</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </ScrollView>
                {/* Sticky footer â€" total + Done */}
                <View style={{ paddingHorizontal: 16, paddingVertical: 12, paddingBottom: insets.bottom + 12, backgroundColor: '#F8FAFC', borderTopWidth: 1, borderTopColor: '#E2E8F0', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: '#0F172A' }}>
                    {fmtKES(computeV3UnitBilling(billablesUnit, selectedProp, repairs).totalBillable)}
                  </Text>
                  <TouchableOpacity
                    onPress={() => { setBillablesUnitId(null); notify('House charges saved.'); }}
                    style={{ height: 40, paddingHorizontal: 20, borderRadius: 10, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center' }}
                    activeOpacity={0.8}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFFFFF' }}>Done</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          </Modal>
        )}

        {/* â"€â"€ Main Meter Sheet â"€â"€ */}
        {masterOpen && (
          <Modal visible transparent animationType="slide" onRequestClose={() => setMasterOpen(false)}>
            <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(10,17,30,0.6)' }} activeOpacity={1} onPress={() => setMasterOpen(false)}>
              <View style={{ flex: 1 }} />
              <View
                onStartShouldSetResponder={() => true}
                style={{ borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: '#FFFFFF', padding: 16, paddingBottom: insets.bottom + 20, gap: 12 }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 15.5, fontWeight: '800', color: '#0F172A' }}>Main Gate Water Meter</Text>
                  <TouchableOpacity onPress={() => setMasterOpen(false)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialIcons name="close" size={16} color="#475569" />
                  </TouchableOpacity>
                </View>
                <View>
                  <Text style={s.fieldLbl}>Current Main Gate Meter (Previous: {selectedProp.masterWaterPrev || 0} units)</Text>
                  <TextInput value={mCurr} onChangeText={setMCurr} keyboardType="numeric" style={[s.input, { fontSize: 14, fontWeight: '700' }]} />
                </View>
                <View>
                  <Text style={s.fieldLbl}>Water Tanker / Lorry Bought This Month (units, optional)</Text>
                  <TextInput value={mTanker} onChangeText={setMTanker} keyboardType="numeric" style={[s.input, { fontSize: 14, fontWeight: '700' }]} />
                </View>
                <TouchableOpacity
                  onPress={() => {
                    ws.updateProperty(selectedProp.id, { masterWaterCurr: parseFloat(mCurr) || selectedProp.masterWaterCurr || 0, tankerUnits: parseFloat(mTanker) || 0 });
                    setMasterOpen(false);
                    notify('Main gate meter saved.');
                  }}
                  style={{ height: 44, borderRadius: 12, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center' }}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' }}>Save Readings</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </Modal>
        )}

        {/* Edit Property — full-screen */}
        {editPropOpen && (
          <Modal visible transparent={false} animationType="slide" onRequestClose={() => setEditPropOpen(false)}>
            <KeyboardAvoidingView
              style={{ flex: 1, backgroundColor: '#F8FAFC' }}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
              <View style={{ width: '100%', height: Dimensions.get('window').height, backgroundColor: '#FFFFFF' }}>
                <View style={{ paddingHorizontal: 16, paddingTop: insets.top + 10, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 15.5, fontWeight: '800', color: '#0F172A' }}>Edit Property</Text>
                  <TouchableOpacity onPress={() => setEditPropOpen(false)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialIcons name="close" size={16} color="#475569" />
                  </TouchableOpacity>
                </View>
                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 20 }}>
                  {/* Photo */}
                  <View style={{ position: 'relative', height: 120, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#E2E8F0' }}>
                    {epImage ? (
                      <Image source={{ uri: epImage }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                    ) : (
                      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                        <MaterialIcons name="add-a-photo" size={28} color="#94A3B8" />
                      </View>
                    )}
                    <TouchableOpacity
                      onPress={() => pickImage(setEpImage)}
                      style={{ position: 'absolute', bottom: 8, right: 8, height: 36, paddingHorizontal: 12, borderRadius: 10, backgroundColor: 'rgba(10,17,30,0.85)', flexDirection: 'row', alignItems: 'center', gap: 5 }}
                      activeOpacity={0.8}
                    >
                      <MaterialIcons name="add-a-photo" size={14} color="#34D399" />
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' }}>Upload / Take Photo</Text>
                    </TouchableOpacity>
                  </View>

                  <View>
                    <TextInput
                      value={epName}
                      onChangeText={setEpName}
                      placeholder="Building Name *"
                      placeholderTextColor="#94A3B8"
                      style={[s.input, epAttempted && !epName.trim() && { borderColor: '#B91C1C' }]}
                    />
                    {epAttempted && !epName.trim() && (
                      <Text style={{ fontSize: 11, color: '#B91C1C', marginTop: 3 }}>Building name is required.</Text>
                    )}
                  </View>
                  <View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <TextInput
                          value={epAgent}
                          onChangeText={setEpAgent}
                          placeholder="Management Company *"
                          placeholderTextColor="#94A3B8"
                          style={[s.input, epAttempted && !epAgent.trim() && { borderColor: '#B91C1C' }]}
                        />
                        {epAttempted && !epAgent.trim() && (
                          <Text style={{ fontSize: 11, color: '#B91C1C', marginTop: 3 }}>Agency is required.</Text>
                        )}
                      </View>
                      <TextInput value={epOfficer} onChangeText={setEpOfficer} placeholder="Field Officer Name" placeholderTextColor="#94A3B8" style={[s.input, { flex: 1 }]} />
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput value={epAgentPhone} onChangeText={setEpAgentPhone} placeholder="Officer WhatsApp" keyboardType="phone-pad" placeholderTextColor="#94A3B8" style={[s.input, { flex: 1 }]} />
                    <TextInput value={epPaybill} onChangeText={setEpPaybill} placeholder="Tenant Paybill" keyboardType="numeric" placeholderTextColor="#94A3B8" style={[s.input, { flex: 1 }]} />
                  </View>
                  <TextInput value={epAgentEmail} onChangeText={setEpAgentEmail} placeholder="Field Officer Email" keyboardType="email-address" autoCapitalize="none" placeholderTextColor="#94A3B8" style={s.input} />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {['billables_only', 'include_base_rent'].map((mode) => (
                      <TouchableOpacity
                        key={mode}
                        onPress={() => setEpMode(mode)}
                        style={{ flex: 1, height: 40, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: epMode === mode ? '#0F172A' : '#FFFFFF', borderColor: epMode === mode ? '#0F172A' : '#CBD5E1' }}
                        activeOpacity={0.8}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: epMode === mode ? '#FFFFFF' : '#334155' }}>
                          {mode === 'billables_only' ? 'Water & Charges Only' : 'Include Rent'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      setEpAttempted(true);
                      if (!epName.trim() || !epAgent.trim()) return;
                      ws.updateProperty(selectedProp.id, {
                        name: epName.trim(),
                        image: epImage || selectedProp.image || selectedProp.coverPhoto,
                        managingAgentName: epAgent.trim(),
                        fieldOfficerName: epOfficer.trim() || selectedProp.fieldOfficerName,
                        agentBillingEmail: epAgentEmail.trim() || selectedProp.agentBillingEmail,
                        agentPhone: epAgentPhone.trim() || selectedProp.agentPhone,
                        collectionPaybill: epPaybill.trim() || selectedProp.collectionPaybill,
                        billingMode: epMode,
                      });
                      setEditPropOpen(false);
                      notify('Property & Field Officer updated.');
                    }}
                    style={{ height: 48, borderRadius: 12, backgroundColor: '#0D6E4F', alignItems: 'center', justifyContent: 'center' }}
                    activeOpacity={0.8}
                  >
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' }}>Save Changes</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => { setEditPropOpen(false); setDeletePropOpen(true); }}
                    style={{ height: 40, borderRadius: 12, borderWidth: 1, borderColor: '#FECACA', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}
                    activeOpacity={0.8}
                  >
                    <MaterialIcons name="delete" size={14} color="#B91C1C" />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#B91C1C' }}>Delete Property</Text>
                  </TouchableOpacity>
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
          </Modal>
        )}

        {/* â"€â"€ Add Single House Sheet â"€â"€ */}
        {addUnitOpen && (
          <Modal visible transparent animationType="slide" onRequestClose={() => setAddUnitOpen(false)}>
            <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(10,17,30,0.6)' }} activeOpacity={1} onPress={() => setAddUnitOpen(false)}>
              <View style={{ flex: 1 }} />
              <View
                onStartShouldSetResponder={() => true}
                style={{ borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: '#FFFFFF', padding: 16, paddingBottom: insets.bottom + 20, gap: 12 }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 15.5, fontWeight: '800', color: '#0F172A' }}>Add House / Shop</Text>
                  <TouchableOpacity onPress={() => setAddUnitOpen(false)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialIcons name="close" size={16} color="#475569" />
                  </TouchableOpacity>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput value={uCode} onChangeText={(v) => setUCode(v.toUpperCase())} placeholder="House No (e.g. C1)" placeholderTextColor="#94A3B8" style={[s.input, { flex: 1 }]} />
                  <TextInput value={uTier} onChangeText={setUTier} placeholder="Type (e.g. 1-Bedroom)" placeholderTextColor="#94A3B8" style={[s.input, { flex: 1 }]} />
                </View>
                <TouchableOpacity
                  onPress={() => {
                    ws.addSingleUnit(selectedProp.id, uCode.trim(), uTier.trim() || '1-Bedroom', selectedProp.waterRate);
                    setAddUnitOpen(false);
                    notify(`House ${uCode.trim()} added.`);
                  }}
                  disabled={!uCode.trim()}
                  style={{ height: 44, borderRadius: 12, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center', opacity: !uCode.trim() ? 0.45 : 1 }}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' }}>Add House</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </Modal>
        )}

        {/* Confirm: delete property */}
        <ConfirmDialog
          open={deletePropOpen}
          title={`Delete ${selectedProp.name}?`}
          message={`Removes this building and its ${allPropUnits.length} houses permanently.`}
          confirmLabel="Delete"
          destructive
          onCancel={() => setDeletePropOpen(false)}
          onConfirm={() => {
            setDeletePropOpen(false);
            ws.deleteProperty(selectedProp.id);
            setSelectedPropId(null);
            notify('Property deleted.');
          }}
        />

        {/* Confirm: vacate house */}
        <ConfirmDialog
          open={Boolean(vacateTarget)}
          title={`Mark House ${vacateTarget?.unitCode || ''} Vacant?`}
          message={`Clears tenant info while keeping closing meter readings (${vacateTarget?.waterCurr || 0} units) for the next tenant.`}
          confirmLabel="Mark Vacant"
          destructive
          onCancel={() => setVacateTarget(null)}
          onConfirm={() => {
            if (vacateTarget) {
              ws.updateUnit(vacateTarget.id, { tenantName: '', tenantPhone: '', tenantEmail: '', occupancy: 'vacant' });
              notify(`House ${vacateTarget.unitCode} marked vacant.`);
            }
            setVacateTarget(null);
          }}
        />

        {/* Exports */}
        {exportsPayload && (
          <V3ExportsModal payload={exportsPayload} onClose={() => setExportsPayload(null)} />
        )}

        {/* Toast */}
        {!!toast && (
          <View style={s.toast} pointerEvents="none">
            <Text style={s.toastTxt}>{toast}</Text>
          </View>
        )}
      </View>
    );
  }

  // â"€â"€ List view â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
  const agencyFilters = Array.from(new Set(scopedProperties.map((p) => p.managingAgentName).filter(Boolean))).slice(0, 2);
  const filterOptions = ['All', 'Action needed', 'Current', ...agencyFilters];

  const totalOccupied = units.filter((u) => u.occupancy !== 'vacant' && scopedProperties.some((p) => p.id === u.propertyId)).length;
  const totalUnitsAll = units.filter((u) => scopedProperties.some((p) => p.id === u.propertyId)).length;
  const totalOpenRepairs = repairs.filter((r) => r.status !== 'resolved' && scopedProperties.some((p) => p.id === r.propertyId)).length;
  const readyCount = scopedProperties.filter((p) => p.cycleStatus === 'exported_to_agent' || p.cycleStatus === 'sent_to_officer').length;
  const handoffPct = scopedProperties.length ? Math.round((readyCount / scopedProperties.length) * 100) : 0;

  const filtered = scopedProperties.filter((p) => {
    if (filter !== 'All') {
      const pOpen = repairs.filter((r) => r.propertyId === p.id && r.status !== 'resolved').length;
      const pStatus = pOpen > 0 ? 'Action needed' : 'Current';
      if (filter === 'Action needed' || filter === 'Current') {
        if (pStatus !== filter) return false;
      } else {
        if ((p.managingAgentName || '') !== filter) return false;
      }
    }
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (p.name || '').toLowerCase().includes(q) ||
      (p.location || '').toLowerCase().includes(q) ||
      (p.fieldOfficerName || '').toLowerCase().includes(q) ||
      (p.managingAgentName || '').toLowerCase().includes(q) ||
      (p.caretakerName || '').toLowerCase().includes(q)
    );
  });

  return (
    <View style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <V3TopBar
        title={role === 'caretaker' ? 'My Building' : 'Properties'}
        subtitle={`${scopedProperties.length} building${scopedProperties.length !== 1 ? 's' : ''}`}
        onMenuPress={() => setDrawerOpen(true)}
        menuBadge={menuBadge}
        rightAction={
          canManage ? (
            <TouchableOpacity
              onPress={() => setWizardOpen(true)}
              style={{ height: 36, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#0D6E4F', flexDirection: 'row', alignItems: 'center', gap: 6 }}
              activeOpacity={0.8}
            >
              <MaterialIcons name="add" size={16} color="#FFFFFF" />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' }}>Add</Text>
            </TouchableOpacity>
          ) : null
        }
      />

      {activeScopeLabel && (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 6, backgroundColor: '#F0FDF4', borderBottomWidth: 1, borderBottomColor: '#BBF7D0', gap: 6 }}>
          <MaterialIcons name="filter-list" size={14} color="#059669" />
          <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: '#059669' }}>{activeScopeLabel}</Text>
          <TouchableOpacity onPress={() => ws.setGlobalPropId('all')}>
            <MaterialIcons name="close" size={16} color="#059669" />
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 12 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Search bar */}
        {scopedProperties.length > 0 && (
          <View style={{ height: 44, paddingHorizontal: 14, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <MaterialIcons name="search" size={16} color="#64748B" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search building or Field Officer..."
              placeholderTextColor="#94A3B8"
              style={{ flex: 1, fontSize: 13, color: '#0F172A' }}
            />
            {!!search && (
              <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <MaterialIcons name="close" size={16} color="#64748B" />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Portfolio summary */}
        {scopedProperties.length > 0 && (
          <View style={{ flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden' }}>
            <View style={{ flex: 1, paddingVertical: 10, alignItems: 'center', borderRightWidth: 1, borderRightColor: '#E2E8F0' }}>
              <Text style={{ fontSize: 10, fontWeight: '700', color: '#52606D', textTransform: 'uppercase', letterSpacing: 0.3 }}>UNITS</Text>
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#0F172A', fontVariant: ['tabular-nums'] }}>{totalOccupied}/{totalUnitsAll}</Text>
              <Text style={{ fontSize: 10, color: '#52606D' }}>occupied</Text>
            </View>
            <View style={{ flex: 1, paddingVertical: 10, alignItems: 'center', borderRightWidth: 1, borderRightColor: '#E2E8F0' }}>
              <Text style={{ fontSize: 10, fontWeight: '700', color: '#52606D', textTransform: 'uppercase', letterSpacing: 0.3 }}>REPAIRS</Text>
              <Text style={{ fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'], color: totalOpenRepairs > 0 ? '#B45309' : '#0F172A' }}>{totalOpenRepairs}</Text>
              <Text style={{ fontSize: 10, color: '#52606D' }}>open</Text>
            </View>
            <View style={{ flex: 1, paddingVertical: 10, alignItems: 'center' }}>
              <Text style={{ fontSize: 10, fontWeight: '700', color: '#52606D', textTransform: 'uppercase', letterSpacing: 0.3 }}>HANDOFF</Text>
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#0D6E4F', fontVariant: ['tabular-nums'] }}>{handoffPct}%</Text>
              <Text style={{ fontSize: 10, color: '#52606D' }}>ready</Text>
            </View>
          </View>
        )}

        {/* Filter chips */}
        {scopedProperties.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 6, paddingRight: 4 }}>
              {filterOptions.map((opt) => (
                <TouchableOpacity
                  key={opt}
                  onPress={() => setFilter(opt)}
                  style={{
                    height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1,
                    backgroundColor: filter === opt ? '#0D6E4F' : '#FFFFFF',
                    borderColor: filter === opt ? '#0D6E4F' : '#CBD5E1',
                    justifyContent: 'center',
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: filter === opt ? '#FFFFFF' : '#52606D' }}>{opt}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        )}

        {/* Empty state */}
        {filtered.length === 0 ? (
          <View style={{ padding: 24, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center', gap: 10 }}>
            <MaterialIcons name="layers" size={32} color="#64748B" />
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#0F172A' }}>Add your first property</Text>
            <Text style={{ fontSize: 12.5, color: '#64748B', textAlign: 'center', lineHeight: 18 }}>
              Upload a building photo, link the Management Company Field Officer, and set up house types.
            </Text>
            {canManage && (
              <TouchableOpacity
                onPress={() => setWizardOpen(true)}
                style={{ height: 44, paddingHorizontal: 24, borderRadius: 12, backgroundColor: '#0D6E4F', alignItems: 'center', justifyContent: 'center' }}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFFFFF' }}>+ Add Property</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          filtered.map((p) => {
            const pUnits = units.filter((u) => u.propertyId === p.id);
            const pOccupied = pUnits.filter((u) => u.occupancy !== 'vacant').length;
            const pOpenRepairs = repairs.filter((r) => r.propertyId === p.id && r.status !== 'resolved').length;
            const pReady = (p.cycleStatus === 'exported_to_agent' || p.cycleStatus === 'sent_to_officer');
            const pReadyCount = pReady ? pUnits.length : pUnits.filter((u) => u.tenantSlipShared).length;
            const pStatus = pOpenRepairs > 0 ? 'Action needed' : 'Current';
            const isActionNeeded = pStatus === 'Action needed';
            const ctName = p.caretakerName || 'Onsite';
            const ctInitials = ctName.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
            const monthLabel = new Date().toLocaleString('default', { month: 'long' }).toUpperCase().slice(0, 3);

            return (
              <TouchableOpacity
                key={p.id}
                onPress={() => { setSelectedPropId(p.id); setPropSubTab('houses'); setHouseSearch(''); }}
                style={{ backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden' }}
                activeOpacity={0.88}
              >
                {/* Cover photo */}
                <View style={{ height: 100, backgroundColor: '#1E293B' }}>
                  {(p.image || p.coverPhoto) ? (
                    <Image
                      source={{ uri: p.image || p.coverPhoto }}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                      <MaterialIcons name="apartment" size={28} color="rgba(255,255,255,0.25)" />
                      <Text style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)', fontWeight: '600' }}>No photo</Text>
                    </View>
                  )}
                  {/* Status badge over image */}
                  <View style={{ position: 'absolute', top: 8, right: 8 }}>
                    <View style={{
                      paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1,
                      backgroundColor: isActionNeeded ? 'rgba(254,243,199,0.95)' : 'rgba(236,253,245,0.95)',
                      borderColor: isActionNeeded ? '#FDE68A' : '#A7F3D0',
                    }}>
                      <Text style={{ fontSize: 10.5, fontWeight: '700', color: isActionNeeded ? '#B45309' : '#065F46' }}>{pStatus}</Text>
                    </View>
                  </View>
                </View>

                {/* Header row */}
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 14, paddingBottom: 10, gap: 10 }}>
                  <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#F0FDF4', alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialIcons name="apartment" size={20} color="#0D6E4F" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: '#0F172A' }} numberOfLines={1}>{p.name}</Text>
                    <Text style={{ fontSize: 11.5, color: '#52606D', marginTop: 1 }} numberOfLines={1}>
                      {p.location || '—'}{p.managingAgentName ? ` · ${p.managingAgentName}` : ''}
                    </Text>
                  </View>
                  {canManage && (
                    <TouchableOpacity
                      onPress={(e) => { e.stopPropagation(); openEditProp(p); }}
                      style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <MaterialIcons name="edit" size={14} color="#52606D" />
                    </TouchableOpacity>
                  )}
                </View>

                {/* Divider */}
                <View style={{ height: 1, backgroundColor: '#E2E8F0', marginHorizontal: 14 }} />

                {/* Metrics row */}
                <View style={{ flexDirection: 'row', paddingHorizontal: 4, paddingVertical: 10 }}>
                  <View style={{ flex: 1, alignItems: 'center', paddingVertical: 4, borderRightWidth: 1, borderRightColor: '#E2E8F0' }}>
                    <Text style={{ fontSize: 9.5, fontWeight: '700', color: '#52606D', textTransform: 'uppercase', letterSpacing: 0.3 }}>UNITS</Text>
                    <Text style={{ fontSize: 17, fontWeight: '800', color: '#0F172A', fontVariant: ['tabular-nums'] }}>{pOccupied}/{pUnits.length}</Text>
                    <Text style={{ fontSize: 10, color: '#52606D' }}>occupied</Text>
                  </View>
                  <View style={{ flex: 1, alignItems: 'center', paddingVertical: 4, borderRightWidth: 1, borderRightColor: '#E2E8F0' }}>
                    <Text style={{ fontSize: 9.5, fontWeight: '700', color: '#52606D', textTransform: 'uppercase', letterSpacing: 0.3 }}>OPEN REPAIRS</Text>
                    <Text style={{ fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'], color: pOpenRepairs > 0 ? '#B45309' : '#0F172A' }}>{pOpenRepairs}</Text>
                    <Text style={{ fontSize: 10, color: '#52606D' }}>{pOpenRepairs === 1 ? 'repair' : 'repairs'}</Text>
                  </View>
                  <View style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}>
                    <Text style={{ fontSize: 9.5, fontWeight: '700', color: '#52606D', textTransform: 'uppercase', letterSpacing: 0.3 }}>{monthLabel} HANDOFF</Text>
                    <Text style={{ fontSize: 17, fontWeight: '800', color: '#0D6E4F', fontVariant: ['tabular-nums'] }}>{pReadyCount}/{pUnits.length}</Text>
                    <Text style={{ fontSize: 10, color: '#52606D' }}>ready</Text>
                  </View>
                </View>

                {/* Divider */}
                <View style={{ height: 1, backgroundColor: '#E2E8F0', marginHorizontal: 14 }} />

                {/* Footer row */}
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 8 }}>
                  <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#52606D' }}>{ctInitials}</Text>
                  </View>
                  <Text style={{ flex: 1, fontSize: 11.5, color: '#52606D' }} numberOfLines={1}>
                    <Text style={{ fontWeight: '700', color: '#475569', textTransform: 'uppercase', fontSize: 10 }}>ONSITE CARETAKER: </Text>
                    {ctName}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Side Drawer */}
      <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />

      {/* Wizard */}
      {wizardOpen && (
        <V3PropertyBuilderWizard
          contacts={contacts}
          workers={workers}
          onClose={() => setWizardOpen(false)}
          onCreate={(prop, generatedUnits) => {
            ws.createProperty(prop, generatedUnits);
            notify(`${prop.name} created with ${generatedUnits.length} houses.`);
          }}
        />
      )}

      {/* Exports */}
      {exportsPayload && (
        <V3ExportsModal payload={exportsPayload} onClose={() => setExportsPayload(null)} />
      )}

      {/* Toast */}
      {!!toast && (
        <View style={s.toast} pointerEvents="none">
          <Text style={s.toastTxt}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

// â"€â"€â"€ 3-Step Add Property Wizard â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
function V3PropertyBuilderWizard({ contacts, workers, onClose, onCreate }) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(1);
  const [step1Attempted, setStep1Attempted] = useState(false);
  const [coverPhoto, setCoverPhoto] = useState('');

  const [name, setName] = useState('');
  const [prefix, setPrefix] = useState('LVP');
  const [location, setLocation] = useState('');
  const [agentName, setAgentName] = useState(contacts.defaultAgentName || 'HassPrime Property Management');
  const [officerName, setOfficerName] = useState(contacts.defaultFieldOfficerName || 'Kelvin Muthomi');
  const [agentPhone, setAgentPhone] = useState(contacts.defaultAgentPhone || '+254711900330');
  const [agentEmail, setAgentEmail] = useState(contacts.defaultAgentEmail || 'kelvin.muthomi@hassprime.co.ke');
  const [paybill, setPaybill] = useState(contacts.defaultCollectionPaybill || '759625');
  const [waterRate, setWaterRate] = useState(String(contacts.defaultWaterRate || 65));

  const [tiers, setTiers] = useState(() => DEFAULT_V3_WIZARD_TIERS(65));
  const [activeTierId, setActiveTierId] = useState(() => DEFAULT_V3_WIZARD_TIERS(65)[0]?.id || 'wt_1br');

  const managerWorkers = (workers || []).filter((w) => w.role === 'manager').map((w) => w.name);
  const caretakerWorkers = (workers || []).filter((w) => w.role === 'caretaker').map((w) => w.name);
  const [managerName, setManagerName] = useState(managerWorkers[0] || 'Janet Waweru');
  const [caretakerName, setCaretakerName] = useState(caretakerWorkers[0] || 'Moses Kipchirchir');

  const activeTier = tiers.find((t) => t.id === activeTierId) || tiers[0];
  const totalUnits = tiers.reduce((s, t) => s + (t.count || 0), 0);

  const pickCoverPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow photo library access to upload a building photo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      setCoverPhoto(result.assets[0].uri);
    }
  };

  const finish = () => {
    const pid = `v3_prop_${Date.now()}`;
    const parsedRate = parseFloat(waterRate) || 65;
    const prop = {
      id: pid,
      name: name.trim() || 'Lavington Gardens Apartments',
      codePrefix: prefix.trim().toUpperCase() || 'LVP',
      location: location.trim() || 'James Gichuru Rd, Lavington',
      image: coverPhoto || '',
      managingAgentName: agentName.trim() || 'Property Management Co.',
      fieldOfficerName: officerName.trim() || 'Assigned Field Officer',
      agentBillingEmail: agentEmail.trim() || 'officer@agent.co.ke',
      agentPhone: agentPhone.trim() || '+254711900330',
      collectionPaybill: paybill.trim() || '759625',
      billingMode: 'billables_only',
      waterRate: parsedRate,
      powerRate: 29,
      masterWaterPrev: 0,
      masterWaterCurr: 0,
      tankerUnits: 0,
      managerName,
      caretakerName,
      cycleStatus: 'meters_pending',
    };

    const generated = [];
    tiers.forEach((t) => {
      for (let i = 1; i <= (t.count || 0); i++) {
        generated.push({
          id: `${pid}_${t.prefix}${i}`,
          propertyId: pid,
          unitCode: `${t.prefix}${i}`,
          tierName: t.name,
          occupancy: 'vacant',
          tenantName: '',
          tenantPhone: '',
          tenantEmail: '',
          moveInDate: '',
          floorLabel: `Floor ${Math.ceil(i / 2)}`,
          waterMeterSerial: `WM-${prefix.trim().toUpperCase() || 'LVP'}-${t.prefix}${i}`,
          parkingSlot: (t.name || '').includes('2-Bedroom') ? `Bay P-${i}` : 'None',
          openingWaterUnits: 0,
          officerNotifiedOfOccupancy: true,
          baseRentRef: t.baseRentRef || 45000,
          billables: (t.billables || []).map((b) =>
            b.kind === 'metered_water' ? { ...b, amount: parsedRate } : { ...b }
          ),
          waterPrev: 0,
          waterCurr: 0,
          avg3MoWater: 0,
          powerPrev: 0,
          powerCurr: 0,
          meterPhotoVerified: false,
          tenantSlipShared: false,
        });
      }
    });

    onCreate(prop, generated);
    onClose();
  };

  const stepTitle = step === 1 ? 'Photo, Building & Field Officer' : step === 2 ? 'House Types & Monthly Charges' : 'Assign Manager & Caretaker';

  return (
    <Modal visible transparent={false} animationType="slide" onRequestClose={onClose}>
      <View style={{ height: Dimensions.get('window').height, backgroundColor: '#F3F5F9', overflow: 'hidden' }}>
          {/* Header */}
          <View style={{ paddingHorizontal: 16, paddingTop: insets.top + 10, paddingBottom: 14, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#0D6E4F', textTransform: 'uppercase', letterSpacing: 0.5 }}>Step {step} of 3</Text>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#0F172A' }}>{stepTitle}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}>
              <MaterialIcons name="close" size={16} color="#475569" />
            </TouchableOpacity>
          </View>
          {/* Progress bar */}
          <View style={{ height: 3, backgroundColor: '#F1F5F9' }}>
            <View style={{ height: 3, width: `${(step / 3) * 100}%`, backgroundColor: '#0D6E4F' }} />
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 12 }}>
            {/* â"€â"€ Step 1 â"€â"€ */}
            {step === 1 && (
              <>
                <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>Building Cover Photo</Text>
                    <Text style={{ fontSize: 11, color: '#64748B' }}>Camera or Gallery</Text>
                  </View>
                  <TouchableOpacity onPress={pickCoverPhoto} activeOpacity={0.8}>
                    <View style={{ position: 'relative', height: 136, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}>
                      {coverPhoto ? (
                        <Image source={{ uri: coverPhoto }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                      ) : (
                        <View style={{ alignItems: 'center', gap: 8 }}>
                          <MaterialIcons name="add-a-photo" size={32} color="#94A3B8" />
                          <Text style={{ fontSize: 12, color: '#64748B' }}>Tap to upload photo</Text>
                        </View>
                      )}
                      {coverPhoto && (
                        <View style={{ position: 'absolute', bottom: 8, right: 8, backgroundColor: 'rgba(10,17,30,0.75)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 }}>
                          <Text style={{ fontSize: 11, fontWeight: '700', color: '#FFFFFF' }}>Change Photo</Text>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                </View>

                <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>Building Details</Text>
                  <View>
                    <Text style={s.fieldLbl}>Building Name *</Text>
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      placeholder="e.g. Lavington Gardens Apartments"
                      placeholderTextColor="#94A3B8"
                      style={[s.input, step1Attempted && !name.trim() && { borderColor: '#B91C1C' }]}
                    />
                    {step1Attempted && !name.trim() && (
                      <Text style={{ fontSize: 11, color: '#B91C1C', marginTop: 3 }}>Building name is required.</Text>
                    )}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.fieldLbl}>Code Prefix</Text>
                      <TextInput value={prefix} onChangeText={(v) => setPrefix(v.toUpperCase())} placeholder="e.g. LVP" placeholderTextColor="#94A3B8" style={s.input} autoCapitalize="characters" />
                    </View>
                    <View style={{ flex: 2 }}>
                      <Text style={s.fieldLbl}>Location / Estate</Text>
                      <TextInput value={location} onChangeText={setLocation} placeholder="e.g. James Gichuru Rd" placeholderTextColor="#94A3B8" style={s.input} />
                    </View>
                  </View>
                </View>

                <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>Management Company & Field Officer</Text>
                  <TextInput value={agentName} onChangeText={setAgentName} placeholder="Management Company" placeholderTextColor="#94A3B8" style={s.input} />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.fieldLbl}>Field Officer Name</Text>
                      <TextInput value={officerName} onChangeText={setOfficerName} placeholderTextColor="#94A3B8" style={s.input} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.fieldLbl}>WhatsApp Number</Text>
                      <TextInput value={agentPhone} onChangeText={setAgentPhone} keyboardType="phone-pad" placeholderTextColor="#94A3B8" style={s.input} />
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.fieldLbl}>Officer Email</Text>
                      <TextInput value={agentEmail} onChangeText={setAgentEmail} keyboardType="email-address" autoCapitalize="none" placeholderTextColor="#94A3B8" style={s.input} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.fieldLbl}>Tenant Paybill</Text>
                      <TextInput value={paybill} onChangeText={setPaybill} keyboardType="numeric" placeholderTextColor="#94A3B8" style={s.input} />
                    </View>
                  </View>
                  <View>
                    <Text style={s.fieldLbl}>Water Rate (KES/unit)</Text>
                    <TextInput value={waterRate} onChangeText={setWaterRate} keyboardType="numeric" placeholderTextColor="#94A3B8" style={s.input} />
                  </View>
                </View>
              </>
            )}

            {/* â"€â"€ Step 2 â"€â"€ */}
            {step === 2 && (
              <>
                <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>House Types</Text>
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#059669' }}>{totalUnits} total houses</Text>
                  </View>
                  {tiers.map((t) => (
                    <TouchableOpacity
                      key={t.id}
                      onPress={() => setActiveTierId(t.id)}
                      style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 10, borderWidth: 1, borderColor: activeTierId === t.id ? '#0F172A' : '#E2E8F0', backgroundColor: activeTierId === t.id ? '#F8FAFC' : '#FFFFFF', marginBottom: 8 }}
                      activeOpacity={0.8}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>{t.name}</Text>
                        <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                          {t.count} houses · {fmtKES(t.baseRentRef || 0)}/mo
                        </Text>
                      </View>
                      {/* Count stepper */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <TouchableOpacity
                          onPress={() => setTiers(prev => prev.map((x) => x.id === t.id ? { ...x, count: Math.max(0, (x.count || 0) - 1) } : x))}
                          style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}
                          activeOpacity={0.8}
                        >
                          <MaterialIcons name="remove" size={16} color="#0F172A" />
                        </TouchableOpacity>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: '#0F172A', minWidth: 24, textAlign: 'center' }}>{t.count || 0}</Text>
                        <TouchableOpacity
                          onPress={() => setTiers(prev => prev.map((x) => x.id === t.id ? { ...x, count: (x.count || 0) + 1 } : x))}
                          style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' }}
                          activeOpacity={0.8}
                        >
                          <MaterialIcons name="add" size={16} color="#FFFFFF" />
                        </TouchableOpacity>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Active tier billables */}
                {activeTier && (
                  <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>Monthly Charges â€&quot; {activeTier.name}</Text>
                    <View>
                      <Text style={s.fieldLbl}>Base Rent (KES)</Text>
                      <TextInput
                        value={String(activeTier.baseRentRef || 0)}
                        onChangeText={(v) => setTiers(prev => prev.map((t) => t.id === activeTier.id ? { ...t, baseRentRef: parseFloat(v) || 0 } : t))}
                        keyboardType="numeric"
                        placeholderTextColor="#94A3B8"
                        style={s.input}
                      />
                    </View>
                    {(activeTier.billables || []).map((b) => (
                      <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#0F172A' }}>{b.label}</Text>
                          <Text style={{ fontSize: 11, color: '#64748B' }}>
                            {b.kind === 'metered_water' ? 'Per unit (from water rate)' : 'Fixed monthly'}
                          </Text>
                        </View>
                        {b.kind !== 'metered_water' && (
                          <TextInput
                            value={String(b.amount || 0)}
                            onChangeText={(v) => setTiers(prev => prev.map((t) => t.id === activeTier.id ? { ...t, billables: (t.billables || []).map((x) => x.id === b.id ? { ...x, amount: parseFloat(v) || 0 } : x) } : t))}
                            keyboardType="numeric"
                            style={{ width: 90, height: 40, borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', textAlign: 'right', paddingHorizontal: 10, fontSize: 13.5, fontWeight: '700', color: '#0F172A' }}
                          />
                        )}
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}

            {/* â"€â"€ Step 3 â"€â"€ */}
            {step === 3 && (
              <>
                <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>Assign Manager</Text>
                  <TextInput value={managerName} onChangeText={setManagerName} placeholder="Manager Name" placeholderTextColor="#94A3B8" style={s.input} />
                </View>

                <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>Assign Caretaker</Text>
                  <TextInput value={caretakerName} onChangeText={setCaretakerName} placeholder="Caretaker Name" placeholderTextColor="#94A3B8" style={s.input} />
                </View>

                {/* Summary */}
                <View style={{ backgroundColor: '#F8FAFC', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 16 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 12 }}>Property Summary</Text>
                  {coverPhoto ? (
                    <Image source={{ uri: coverPhoto }} style={{ width: '100%', height: 100, borderRadius: 10, marginBottom: 12 }} resizeMode="cover" />
                  ) : null}
                  {[
                    ['Building', name || 'Lavington Gardens Apartments'],
                    ['Code', prefix || 'LVP'],
                    ['Location', location || '—'],
                    ['Field Officer', officerName || '—'],
                    ['Paybill', paybill || '—'],
                    ['Water Rate', `KES ${waterRate}/unit`],
                    ['Total Houses', `${totalUnits}`],
                    ['Manager', managerName || '—'],
                    ['Caretaker', caretakerName || '—'],
                  ].map(([lbl, val]) => (
                    <View key={lbl} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}>
                      <Text style={{ fontSize: 13, color: '#64748B' }}>{lbl}</Text>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#0F172A', maxWidth: '60%', textAlign: 'right' }} numberOfLines={1}>{val}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}
          </ScrollView>

          {/* Footer */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, borderTopWidth: 1, borderTopColor: '#E2E8F0', backgroundColor: '#FFFFFF', paddingBottom: insets.bottom + 16 }}>
            {step > 1 && (
              <TouchableOpacity
                onPress={() => setStep((p) => Math.max(1, p - 1))}
                style={{ paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0' }}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#475569' }}>Back</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => {
                if (step === 1) {
                  setStep1Attempted(true);
                  if (!name.trim()) return;
                }
                if (step < 3) setStep((p) => p + 1);
                else finish();
              }}
              style={{ flex: 1, backgroundColor: '#0D6E4F', borderRadius: 10, paddingVertical: 13, alignItems: 'center' }}
              activeOpacity={0.8}
            >
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#FFFFFF' }}>{step < 3 ? 'Next' : 'Create Property'}</Text>
            </TouchableOpacity>
          </View>
      </View>
    </Modal>
  );
}

// â"€â"€â"€ Shared styles â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
const s = StyleSheet.create({
  fieldLbl: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
  },
  input: {
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    fontSize: 13.5,
    color: '#0F172A',
  },
  toast: {
    position: 'absolute',
    bottom: 100,
    left: 24,
    right: 24,
    backgroundColor: '#0F172A',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  toastTxt: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
