import React, { useState, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  Image, Modal, StyleSheet, Alert, Switch, Linking,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { MaterialIcons } from '@expo/vector-icons';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { DEFAULT_V3_WIZARD_TIERS, computeV3UnitBilling, fmtKES } from '../../data/v3SeedData';
import V3TopBar from '../../components/V3TopBar';
import V3SideDrawer from '../../components/V3SideDrawer';
import V3ExportsModal from '../../components/V3ExportsModal';

const PERIOD = 'November 2026';

const PRESET_BUILDING_PHOTOS = [
  { label: 'Kilimani', url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=900&q=80' },
  { label: 'Lavington', url: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=900&q=80' },
  { label: 'Westlands', url: 'https://images.unsplash.com/photo-1486325212027-8081e485255e?auto=format&fit=crop&w=900&q=80' },
];

const OCC_LABEL = { occupied: 'Occupied', on_notice: 'On Notice', vacant: 'Vacant' };
const OCC_TONE  = { occupied: 'success',  on_notice: 'warning',   vacant: 'neutral' };
const EV_LABEL  = { move_in: 'New Move-In', notice_given: 'Vacate Notice', moved_out: 'Moved Out' };
const EV_TONE   = { move_in: 'success',     notice_given: 'warning',       moved_out: 'danger' };

function StatusPill({ label, tone }) {
  const pal = {
    success: { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46' },
    warning: { bg: '#FFFBEB', border: '#FDE68A', text: '#92400E' },
    neutral: { bg: '#F1F5F9', border: '#CBD5E1', text: '#475569' },
    danger:  { bg: '#FEF2F2', border: '#FECACA', text: '#B91C1C' },
    info:    { bg: '#EFF6FF', border: '#BFDBFE', text: '#1D4ED8' },
  };
  const p = pal[tone] || pal.neutral;
  return (
    <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, borderWidth: 1, backgroundColor: p.bg, borderColor: p.border }}>
      <Text style={{ fontSize: 10, fontWeight: '800', color: p.text, letterSpacing: 0.3 }}>{label}</Text>
    </View>
  );
}

export default function V3PropertiesScreen() {
  const ws = useV3Workspace();
  const canManage = ws.role !== 'caretaker';

  // ── Global ──────────────────────────────────────────────────────────────────
  const [drawerOpen, setDrawerOpen]       = useState(false);
  const [exportPayload, setExportPayload] = useState(null);
  const [toast, setToast]                 = useState(null);
  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2500); };

  // ── List ────────────────────────────────────────────────────────────────────
  const [search, setSearch]               = useState('');
  const [selectedPropId, setSelectedPropId] = useState(null);

  // ── Detail ──────────────────────────────────────────────────────────────────
  const [subTab, setSubTab]               = useState('houses');
  const [houseSearch, setHouseSearch]     = useState('');

  // ── Edit Property Sheet ─────────────────────────────────────────────────────
  const [editPropOpen, setEditPropOpen]   = useState(false);
  const [epName, setEpName]               = useState('');
  const [epImage, setEpImage]             = useState('');
  const [epAgent, setEpAgent]             = useState('');
  const [epOfficer, setEpOfficer]         = useState('');
  const [epPhone, setEpPhone]             = useState('');
  const [epPaybill, setEpPaybill]         = useState('');
  const [epEmail, setEpEmail]             = useState('');
  const [epMode, setEpMode]               = useState('per_house');

  // ── Edit Tenant Sheet ───────────────────────────────────────────────────────
  const [tenantUnit, setTenantUnit]       = useState(null);
  const [tName, setTName]                 = useState('');
  const [tPhone, setTPhone]               = useState('');
  const [tEmail, setTEmail]               = useState('');
  const [tMoveIn, setTMoveIn]             = useState('');

  // ── Per-House Charges Editor ────────────────────────────────────────────────
  const [billablesUnitId, setBillablesUnitId] = useState(null);
  const [extraLabel, setExtraLabel]       = useState('');
  const [extraAmt, setExtraAmt]           = useState('');

  // ── Main Gate Meter Sheet ───────────────────────────────────────────────────
  const [masterOpen, setMasterOpen]       = useState(false);
  const [mCurr, setMCurr]                 = useState('');
  const [mTanker, setMTanker]             = useState(false);

  // ── Add Single House Sheet ──────────────────────────────────────────────────
  const [addHouseOpen, setAddHouseOpen]   = useState(false);
  const [newCode, setNewCode]             = useState('');
  const [newTier, setNewTier]             = useState('');

  // ── Add Property Wizard ─────────────────────────────────────────────────────
  const [wizardOpen, setWizardOpen]       = useState(false);
  const [wizStep, setWizStep]             = useState(1);
  const [wPhoto, setWPhoto]               = useState('');
  const [wName, setWName]                 = useState('');
  const [wPrefix, setWPrefix]             = useState('');
  const [wCount, setWCount]               = useState('4');
  const [wLoc, setWLoc]                   = useState('');
  const [wAgent, setWAgent]               = useState('');
  const [wOfficer, setWOfficer]           = useState('');
  const [wPhone, setWPhone]               = useState('');
  const [wPaybill, setWPaybill]           = useState('');
  const [wEmail, setWEmail]               = useState('');
  const [wRate, setWRate]                 = useState('150');
  const [wBillEnabled, setWBillEnabled]   = useState(true);
  const [wTiers, setWTiers]               = useState([]);
  const [activeTierId, setActiveTierId]   = useState(null);

  // ── Computed ────────────────────────────────────────────────────────────────
  const selectedProp = useMemo(() =>
    ws.properties.find(p => p.id === selectedPropId),
    [ws.properties, selectedPropId]);

  const propUnits = useMemo(() =>
    ws.units.filter(u => u.propId === selectedPropId),
    [ws.units, selectedPropId]);

  const filteredProps = useMemo(() => {
    const q = search.toLowerCase();
    return ws.properties.filter(p => !q || p.name?.toLowerCase().includes(q));
  }, [ws.properties, search]);

  const filteredHouses = useMemo(() => {
    const q = houseSearch.toLowerCase();
    return propUnits.filter(u =>
      !q || u.code?.toLowerCase().includes(q) || u.tenantName?.toLowerCase().includes(q));
  }, [propUnits, houseSearch]);

  const propOccupancyEvents = useMemo(() =>
    (ws.occupancyEvents || [])
      .filter(e => e.propId === selectedPropId)
      .sort((a, b) => new Date(b.date) - new Date(a.date)),
    [ws.occupancyEvents, selectedPropId]);

  const propBillingRuns = useMemo(() =>
    (ws.billingRuns || [])
      .filter(r => r.propId === selectedPropId)
      .sort((a, b) => new Date(b.date) - new Date(a.date)),
    [ws.billingRuns, selectedPropId]);

  const billablesUnit = useMemo(() =>
    ws.units.find(u => u.id === billablesUnitId),
    [ws.units, billablesUnitId]);

  const cycleTotal = useMemo(() =>
    propUnits.reduce((s, u) => s + (computeV3UnitBilling(u, selectedProp, ws.repairs)?.total || 0), 0),
    [propUnits, selectedProp, ws.repairs]);

  const paidCount = useMemo(() =>
    propUnits.filter(u => u.paidThisCycle).length,
    [propUnits]);

  const chargesTotal = useMemo(() =>
    (billablesUnit?.billables || []).reduce((s, b) => s + (b.enabled ? (b.amount || 0) : 0), 0),
    [billablesUnit]);

  const wizHouseCount = parseInt(wCount) || 0;

  // ── Image picker ─────────────────────────────────────────────────────────────
  const pickPhoto = async (setter) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow photo access to pick a building photo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    });
    if (!result.canceled && result.assets?.[0]?.uri) setter(result.assets[0].uri);
  };

  // ── Wizard ───────────────────────────────────────────────────────────────────
  const openWizard = () => {
    const tiers = DEFAULT_V3_WIZARD_TIERS(150);
    setWTiers(tiers);
    setActiveTierId(tiers[0]?.id ?? null);
    setWizStep(1); setWPhoto(''); setWName(''); setWPrefix('');
    setWCount('4'); setWLoc(''); setWAgent(''); setWOfficer('');
    setWPhone(''); setWPaybill(''); setWEmail('');
    setWBillEnabled(true); setWRate('150');
    setWizardOpen(true);
  };

  const submitWizard = () => {
    if (!wName.trim()) { Alert.alert('Required', 'Enter a building name.'); return; }
    if (wizHouseCount < 1) { Alert.alert('Required', 'Enter at least 1 house.'); return; }
    const propId = `prop_${Date.now()}`;
    const prop = {
      id: propId, name: wName.trim(), prefix: wPrefix.trim(), location: wLoc.trim(),
      coverPhoto: wPhoto, agentName: wAgent.trim(), officerName: wOfficer.trim(),
      agentPhone: wPhone.trim(), paybillNumber: wPaybill.trim(), agentEmail: wEmail.trim(),
      billingMode: wBillEnabled ? 'per_house' : 'manual',
      waterRate: parseFloat(wRate) || 150, tiers: wTiers,
    };
    const prefix = wPrefix.trim() || wName.trim().substring(0, 3).toUpperCase();
    const generatedUnits = Array.from({ length: wizHouseCount }, (_, i) => ({
      id: `unit_${Date.now()}_${i}`, propId,
      code: `${prefix}-${String(i + 1).padStart(2, '0')}`,
      status: 'vacant', tierId: activeTierId,
      waterRate: parseFloat(wRate) || 150,
      billables: wTiers.find(t => t.id === activeTierId)?.billables || [],
    }));
    ws.createProperty(prop, generatedUnits);
    setWizardOpen(false);
    showToast(`${wName} created with ${wizHouseCount} houses.`);
  };

  // ── Edit Property ────────────────────────────────────────────────────────────
  const openEditProp = () => {
    if (!selectedProp) return;
    setEpName(selectedProp.name || ''); setEpImage(selectedProp.coverPhoto || '');
    setEpAgent(selectedProp.agentName || ''); setEpOfficer(selectedProp.officerName || '');
    setEpPhone(selectedProp.agentPhone || ''); setEpPaybill(selectedProp.paybillNumber || '');
    setEpEmail(selectedProp.agentEmail || ''); setEpMode(selectedProp.billingMode || 'per_house');
    setEditPropOpen(true);
  };

  const saveEditProp = () => {
    ws.updateProperty(selectedPropId, {
      name: epName.trim(), coverPhoto: epImage, agentName: epAgent.trim(),
      officerName: epOfficer.trim(), agentPhone: epPhone.trim(),
      paybillNumber: epPaybill.trim(), agentEmail: epEmail.trim(), billingMode: epMode,
    });
    setEditPropOpen(false);
    showToast('Building updated.');
  };

  const confirmDeleteProp = () => {
    Alert.alert(
      'Delete Building',
      `Permanently delete "${selectedProp?.name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => {
          ws.deleteProperty?.(selectedPropId);
          setSelectedPropId(null); setEditPropOpen(false);
        }},
      ],
    );
  };

  // ── Edit Tenant ──────────────────────────────────────────────────────────────
  const openEditTenant = (u) => {
    setTenantUnit(u); setTName(u.tenantName || ''); setTPhone(u.tenantPhone || '');
    setTEmail(u.tenantEmail || ''); setTMoveIn(u.moveInDate || '');
  };

  const saveEditTenant = () => {
    const isMovingIn = tenantUnit.status === 'vacant' && tName.trim();
    ws.updateUnit(tenantUnit.id, {
      tenantName: tName.trim(), tenantPhone: tPhone.trim(),
      tenantEmail: tEmail.trim(), moveInDate: tMoveIn.trim(),
      ...(isMovingIn && { status: 'occupied' }),
    });
    if (isMovingIn) {
      ws.recordOccupancyEvent?.({
        id: `ev_${Date.now()}`, propId: selectedPropId, unitId: tenantUnit.id,
        type: 'move_in', date: tMoveIn || new Date().toISOString().slice(0, 10),
        unitCode: tenantUnit.code,
      });
    }
    setTenantUnit(null);
    showToast('Tenant details saved.');
  };

  const confirmMarkVacant = () => {
    Alert.alert(
      'Mark House Vacant',
      `Mark ${tenantUnit?.code} as vacant? The tenant record will be cleared.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Mark Vacant', style: 'destructive', onPress: () => {
          ws.updateUnit(tenantUnit.id, {
            status: 'vacant', tenantName: '', tenantPhone: '', tenantEmail: '', moveInDate: '',
          });
          ws.recordOccupancyEvent?.({
            id: `ev_${Date.now()}`, propId: selectedPropId, unitId: tenantUnit.id,
            type: 'moved_out', date: new Date().toISOString().slice(0, 10), unitCode: tenantUnit.code,
          });
          const name = tenantUnit.code; setTenantUnit(null);
          showToast(`${name} marked vacant.`);
        }},
      ],
    );
  };

  // ── Charges Editor ───────────────────────────────────────────────────────────
  const toggleBillable = (idx, val) => {
    const updated = (billablesUnit?.billables || []).map((b, i) => i === idx ? { ...b, enabled: val } : b);
    ws.updateUnit(billablesUnitId, { billables: updated });
  };

  const updateBillableAmt = (idx, amt) => {
    const updated = (billablesUnit?.billables || []).map((b, i) => i === idx ? { ...b, amount: parseFloat(amt) || 0 } : b);
    ws.updateUnit(billablesUnitId, { billables: updated });
  };

  const addExtraCharge = () => {
    if (!extraLabel.trim() || !extraAmt) return;
    const updated = [
      ...(billablesUnit?.billables || []),
      { label: extraLabel.trim(), amount: parseFloat(extraAmt) || 0, enabled: true },
    ];
    ws.updateUnit(billablesUnitId, { billables: updated });
    setExtraLabel(''); setExtraAmt('');
  };

  // ── Main Gate Meter ──────────────────────────────────────────────────────────
  const saveMasterMeter = () => {
    ws.updateProperty(selectedPropId, {
      masterMeter: parseFloat(mCurr) || 0,
      lastMeterDate: new Date().toISOString().slice(0, 10),
      tankerDelivery: mTanker,
    });
    setMasterOpen(false);
    showToast(mTanker ? 'Tanker delivery recorded.' : 'Master meter reading saved.');
  };

  // ── Add Single House ─────────────────────────────────────────────────────────
  const saveAddHouse = () => {
    if (!newCode.trim()) { Alert.alert('Required', 'Enter a house code.'); return; }
    ws.addSingleUnit(
      selectedPropId, newCode.trim(),
      newTier || selectedProp?.tiers?.[0]?.id,
      selectedProp?.waterRate || 150,
    );
    setAddHouseOpen(false); setNewCode(''); setNewTier('');
    showToast(`${newCode.trim()} added.`);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  //  DETAIL VIEW
  // ═══════════════════════════════════════════════════════════════════════════
  if (selectedPropId && selectedProp) {
    const occupiedCount = propUnits.filter(u => u.status === 'occupied').length;
    const vacantCount   = propUnits.filter(u => u.status === 'vacant').length;

    return (
      <View style={s.flex}>
        <V3TopBar
          title={selectedProp.name}
          subtitle={selectedProp.location || `${propUnits.length} units`}
          showBack
          onBackPress={() => { setSelectedPropId(null); setSubTab('houses'); setHouseSearch(''); }}
          rightAction={canManage ? (
            <TouchableOpacity style={s.editBtn} onPress={openEditProp}>
              <MaterialIcons name="edit" size={16} color="#0F172A" />
              <Text style={s.editBtnTxt}>Edit</Text>
            </TouchableOpacity>
          ) : null}
        />

        <ScrollView style={s.flex} showsVerticalScrollIndicator={false}>

          {/* Hero Banner */}
          <View style={s.hero}>
            {selectedProp.coverPhoto
              ? <Image source={{ uri: selectedProp.coverPhoto }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              : <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1E293B' }]} />}
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,17,30,0.60)' }]} />
            <View style={s.heroContent}>
              <Text style={s.heroName}>{selectedProp.name}</Text>
              {!!selectedProp.location && <Text style={s.heroLoc}>{selectedProp.location}</Text>}
              <View style={s.heroRow}>
                <StatusPill label={`${occupiedCount} Occupied`} tone="success" />
                <StatusPill label={`${vacantCount} Vacant`} tone="neutral" />
              </View>
              <View style={s.heroBtns}>
                <TouchableOpacity
                  style={s.heroBtn}
                  onPress={() => setExportPayload({
                    kind: 'tenant_slip',
                    property: selectedProp,
                    unit: propUnits.find(u => u.status === 'occupied'),
                    repairs: ws.repairs,
                    period: PERIOD,
                    contacts: ws.contacts,
                    onMarkedShared: (uid) => ws.updateUnit(uid, { lastSlipShared: new Date().toISOString() }),
                  })}
                >
                  <MaterialIcons name="picture-as-pdf" size={15} color="#FFFFFF" />
                  <Text style={s.heroBtnTxt}>Tenant PDF</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={s.heroBtn}
                  onPress={() => setExportPayload({
                    kind: 'mgmt_excel',
                    property: selectedProp,
                    units: propUnits,
                    repairs: ws.repairs,
                    period: PERIOD,
                    contacts: ws.contacts,
                    onMarkedExported: () => ws.updateProperty(selectedPropId, { lastExported: new Date().toISOString() }),
                  })}
                >
                  <MaterialIcons name="table-chart" size={15} color="#FFFFFF" />
                  <Text style={s.heroBtnTxt}>Excel Report</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Water Meter Bar */}
          <View style={s.meterBar}>
            <View>
              <Text style={s.meterLabel}>Master Meter</Text>
              <Text style={s.meterVal}>
                {selectedProp.masterMeter != null ? `${selectedProp.masterMeter} m³` : '—'}
              </Text>
            </View>
            {canManage && (
              <TouchableOpacity
                style={s.meterBtn}
                onPress={() => {
                  setMCurr(String(selectedProp.masterMeter || ''));
                  setMTanker(false); setMasterOpen(true);
                }}
              >
                <MaterialIcons name="local-shipping" size={14} color="#0F172A" />
                <Text style={s.meterBtnTxt}>Record</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Sub-tab Nav */}
          <View style={s.tabNav}>
            {[
              { key: 'houses',   label: 'Houses' },
              { key: 'notices',  label: 'Notices' },
              { key: 'pastbills', label: 'Past Bills' },
            ].map(tab => (
              <TouchableOpacity
                key={tab.key}
                style={[s.tabItem, subTab === tab.key && s.tabItemActive]}
                onPress={() => setSubTab(tab.key)}
              >
                <Text style={[s.tabTxt, subTab === tab.key && s.tabTxtActive]}>{tab.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* ── Houses Tab ── */}
          {subTab === 'houses' && (
            <View style={s.tabBody}>
              <View style={s.searchRow}>
                <View style={s.searchBox}>
                  <MaterialIcons name="search" size={18} color="#94A3B8" />
                  <TextInput
                    style={s.searchInput}
                    placeholder="Search houses…"
                    placeholderTextColor="#94A3B8"
                    value={houseSearch}
                    onChangeText={setHouseSearch}
                  />
                  {!!houseSearch && (
                    <TouchableOpacity onPress={() => setHouseSearch('')}>
                      <MaterialIcons name="close" size={18} color="#94A3B8" />
                    </TouchableOpacity>
                  )}
                </View>
                {canManage && (
                  <TouchableOpacity
                    style={s.addSmBtn}
                    onPress={() => { setNewCode(''); setNewTier(''); setAddHouseOpen(true); }}
                  >
                    <MaterialIcons name="add" size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                )}
              </View>

              {filteredHouses.length === 0 && (
                <View style={s.emptyState}>
                  <MaterialIcons name="home-work" size={36} color="#CBD5E1" />
                  <Text style={s.emptyTxt}>
                    {houseSearch ? 'No houses match your search.' : 'No houses yet. Tap + to add one.'}
                  </Text>
                </View>
              )}

              {filteredHouses.map(u => {
                const bill = computeV3UnitBilling(u, selectedProp, ws.repairs);
                const isOccupied = u.status === 'occupied' || u.status === 'on_notice';
                return (
                  <View key={u.id} style={s.houseCard}>
                    <View style={s.houseCardTop}>
                      <View style={s.houseCardLeft}>
                        <Text style={s.houseCode}>{u.code}</Text>
                        {!!u.tenantName && <Text style={s.houseTenant}>{u.tenantName}</Text>}
                      </View>
                      <View style={s.houseCardRight}>
                        <StatusPill label={OCC_LABEL[u.status] || u.status} tone={OCC_TONE[u.status] || 'neutral'} />
                        <Text style={s.houseBill}>{fmtKES(bill?.total || 0)}</Text>
                      </View>
                    </View>

                    {isOccupied ? (
                      <View style={s.houseActions}>
                        <TouchableOpacity
                          style={s.houseActBtn}
                          onPress={() => setExportPayload({
                            kind: 'tenant_slip',
                            property: selectedProp, unit: u,
                            repairs: ws.repairs, period: PERIOD, contacts: ws.contacts,
                            onMarkedShared: (uid) => ws.updateUnit(uid, { lastSlipShared: new Date().toISOString() }),
                          })}
                        >
                          <MaterialIcons name="picture-as-pdf" size={14} color="#3B82F6" />
                          <Text style={[s.houseActTxt, { color: '#3B82F6' }]}>Slip</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={s.houseActBtn}
                          onPress={() => u.tenantPhone && Linking.openURL(`tel:${u.tenantPhone}`)}
                        >
                          <MaterialIcons name="phone" size={14} color="#10B981" />
                          <Text style={[s.houseActTxt, { color: '#10B981' }]}>Call</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={s.houseActBtn}
                          onPress={() => u.tenantPhone && Linking.openURL(`https://wa.me/${u.tenantPhone.replace(/\D/g, '')}`)}
                        >
                          <MaterialIcons name="chat" size={14} color="#25D366" />
                          <Text style={[s.houseActTxt, { color: '#25D366' }]}>WhatsApp</Text>
                        </TouchableOpacity>
                        {canManage && (
                          <TouchableOpacity style={s.houseActBtn} onPress={() => openEditTenant(u)}>
                            <MaterialIcons name="edit" size={14} color="#6366F1" />
                            <Text style={[s.houseActTxt, { color: '#6366F1' }]}>Edit</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    ) : (
                      <View style={s.houseActions}>
                        <TouchableOpacity style={s.houseActBtn} onPress={() => openEditTenant(u)}>
                          <MaterialIcons name="person-add" size={14} color="#3B82F6" />
                          <Text style={[s.houseActTxt, { color: '#3B82F6' }]}>Move In</Text>
                        </TouchableOpacity>
                        {canManage && (
                          <TouchableOpacity style={s.houseActBtn} onPress={() => setBillablesUnitId(u.id)}>
                            <MaterialIcons name="attach-money" size={14} color="#F59E0B" />
                            <Text style={[s.houseActTxt, { color: '#F59E0B' }]}>Charges</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {/* ── Notices Tab ── */}
          {subTab === 'notices' && (
            <View style={s.tabBody}>
              {canManage && (
                <View style={s.hintCard}>
                  <MaterialIcons name="info" size={16} color="#16A34A" />
                  <Text style={s.hintTxt}>
                    Occupancy notices generate automatically when a tenant moves in or gives notice. Share the PDF with the field officer.
                  </Text>
                </View>
              )}

              {propOccupancyEvents.length === 0 && (
                <View style={s.emptyState}>
                  <MaterialIcons name="notifications-none" size={36} color="#CBD5E1" />
                  <Text style={s.emptyTxt}>No occupancy events yet.</Text>
                </View>
              )}

              {propOccupancyEvents.map(ev => (
                <View key={ev.id} style={s.noticeCard}>
                  <View style={s.noticeTop}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={s.noticeRow}>
                        <StatusPill label={EV_LABEL[ev.type] || ev.type} tone={EV_TONE[ev.type] || 'neutral'} />
                        {ev.sentToOfficer && <StatusPill label="Sent" tone="info" />}
                      </View>
                      <Text style={s.noticeUnit}>{ev.unitCode || ev.unitId}</Text>
                      <Text style={s.noticeDate}>{ev.date}</Text>
                      {!!ev.recordedBy && <Text style={s.noticeBy}>Recorded by {ev.recordedBy}</Text>}
                    </View>
                    {!ev.sentToOfficer && canManage && (
                      <TouchableOpacity
                        style={s.noticeSendBtn}
                        onPress={() => setExportPayload({
                          kind: 'occupancy_notice',
                          event: ev,
                          onMarkedSentToOfficer: (eid) => ws.markOccupancySent(eid),
                        })}
                      >
                        <MaterialIcons name="send" size={14} color="#FFFFFF" />
                        <Text style={s.noticeSendTxt}>Send Notice</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* ── Past Bills Tab ── */}
          {subTab === 'pastbills' && (
            <View style={s.tabBody}>
              <View style={s.cycleCard}>
                <View style={s.cycleCardTop}>
                  <View>
                    <Text style={s.cyclePeriod}>{PERIOD}</Text>
                    <Text style={s.cycleLabel}>Current Cycle</Text>
                  </View>
                  <TouchableOpacity
                    style={s.cycleExportBtn}
                    onPress={() => setExportPayload({
                      kind: 'mgmt_excel',
                      property: selectedProp, units: propUnits,
                      repairs: ws.repairs, period: PERIOD, contacts: ws.contacts,
                      onMarkedExported: () => ws.updateProperty(selectedPropId, { lastExported: new Date().toISOString() }),
                    })}
                  >
                    <MaterialIcons name="table-chart" size={14} color="#FFFFFF" />
                    <Text style={s.cycleExportTxt}>Export</Text>
                  </TouchableOpacity>
                </View>
                <View style={s.cycleStats}>
                  <View style={s.cycleStat}>
                    <Text style={s.cycleStatVal}>{fmtKES(cycleTotal)}</Text>
                    <Text style={s.cycleStatLbl}>Total Billed</Text>
                  </View>
                  <View style={s.cycleStat}>
                    <Text style={s.cycleStatVal}>{paidCount}/{propUnits.length}</Text>
                    <Text style={s.cycleStatLbl}>Paid</Text>
                  </View>
                  <View style={s.cycleStat}>
                    <Text style={s.cycleStatVal}>{propUnits.filter(u => u.status === 'occupied').length}</Text>
                    <Text style={s.cycleStatLbl}>Occupied</Text>
                  </View>
                </View>
              </View>

              {propBillingRuns.length === 0 && (
                <View style={s.emptyState}>
                  <MaterialIcons name="receipt-long" size={36} color="#CBD5E1" />
                  <Text style={s.emptyTxt}>No saved billing runs yet.</Text>
                </View>
              )}

              {propBillingRuns.map(run => (
                <View key={run.id} style={s.runCard}>
                  <View style={s.runCardTop}>
                    <View>
                      <Text style={s.runPeriod}>{run.period}</Text>
                      <Text style={s.runDate}>{run.date}</Text>
                    </View>
                    <TouchableOpacity
                      style={s.runExportBtn}
                      onPress={() => setExportPayload({ kind: 'saved_building_run', run })}
                    >
                      <MaterialIcons name="file-download" size={14} color="#3B82F6" />
                      <Text style={s.runExportTxt}>View</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={s.runBreakdown}>
                    <View style={s.runCol}>
                      <Text style={s.runColLbl}>Total Billed</Text>
                      <Text style={s.runColVal}>{fmtKES(run.totalBilled || 0)}</Text>
                    </View>
                    <View style={s.runCol}>
                      <Text style={s.runColLbl}>Collected</Text>
                      <Text style={s.runColVal}>{fmtKES(run.totalCollected || 0)}</Text>
                    </View>
                    <View style={s.runCol}>
                      <Text style={s.runColLbl}>Units</Text>
                      <Text style={s.runColVal}>{run.unitCount ?? propUnits.length}</Text>
                    </View>
                    <View style={s.runCol}>
                      <Text style={s.runColLbl}>Paid</Text>
                      <Text style={s.runColVal}>{run.paidCount ?? 0}</Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}

          <View style={{ height: 80 }} />
        </ScrollView>

        {/* ── Edit Property Sheet ── */}
        <Modal visible={editPropOpen} animationType="slide" presentationStyle="pageSheet">
          <View style={s.sheetWrap}>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Edit Building</Text>
              <TouchableOpacity onPress={() => setEditPropOpen(false)}>
                <MaterialIcons name="close" size={22} color="#0F172A" />
              </TouchableOpacity>
            </View>
            <ScrollView style={s.sheetScrollBody} showsVerticalScrollIndicator={false}>
              <TouchableOpacity style={s.photoPickerBox} onPress={() => pickPhoto(setEpImage)}>
                {epImage
                  ? <Image source={{ uri: epImage }} style={s.photoPickerImg} />
                  : <View style={s.photoPickerEmpty}>
                      <MaterialIcons name="add-a-photo" size={28} color="#94A3B8" />
                      <Text style={s.photoPickerEmptyTxt}>Change Photo</Text>
                    </View>}
              </TouchableOpacity>
              <Text style={s.fieldLabel}>Building Name</Text>
              <TextInput style={s.fieldInput} value={epName} onChangeText={setEpName} placeholder="e.g. Kilimani Court" />
              <Text style={s.fieldLabel}>Management Company</Text>
              <TextInput style={s.fieldInput} value={epAgent} onChangeText={setEpAgent} placeholder="e.g. PropFix Management" />
              <Text style={s.fieldLabel}>Field Officer</Text>
              <TextInput style={s.fieldInput} value={epOfficer} onChangeText={setEpOfficer} placeholder="Officer name" />
              <Text style={s.fieldLabel}>Phone</Text>
              <TextInput style={s.fieldInput} value={epPhone} onChangeText={setEpPhone} keyboardType="phone-pad" placeholder="+254..." />
              <Text style={s.fieldLabel}>Paybill Number</Text>
              <TextInput style={s.fieldInput} value={epPaybill} onChangeText={setEpPaybill} keyboardType="numeric" placeholder="e.g. 522522" />
              <Text style={s.fieldLabel}>Email</Text>
              <TextInput style={s.fieldInput} value={epEmail} onChangeText={setEpEmail} keyboardType="email-address" autoCapitalize="none" placeholder="agent@email.com" />
              <View style={s.switchRow}>
                <Text style={s.switchLbl}>Per-House Billing</Text>
                <Switch
                  value={epMode === 'per_house'}
                  onValueChange={v => setEpMode(v ? 'per_house' : 'manual')}
                  trackColor={{ false: '#E2E8F0', true: '#0F172A' }}
                />
              </View>
              <TouchableOpacity style={s.saveBtn} onPress={saveEditProp}>
                <Text style={s.saveBtnTxt}>Save Changes</Text>
              </TouchableOpacity>
              {canManage && (
                <TouchableOpacity style={s.deleteBtnOutline} onPress={confirmDeleteProp}>
                  <MaterialIcons name="delete-outline" size={16} color="#EF4444" />
                  <Text style={s.deleteBtnTxt}>Delete Building</Text>
                </TouchableOpacity>
              )}
              <View style={{ height: 60 }} />
            </ScrollView>
          </View>
        </Modal>

        {/* ── Edit Tenant Sheet ── */}
        <Modal visible={!!tenantUnit} animationType="slide" presentationStyle="pageSheet">
          <View style={s.sheetWrap}>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>
                {tenantUnit?.status === 'vacant' ? 'Move In Tenant' : 'Edit Tenant'} — {tenantUnit?.code}
              </Text>
              <TouchableOpacity onPress={() => setTenantUnit(null)}>
                <MaterialIcons name="close" size={22} color="#0F172A" />
              </TouchableOpacity>
            </View>
            <ScrollView style={s.sheetScrollBody}>
              <Text style={s.fieldLabel}>Full Name</Text>
              <TextInput style={s.fieldInput} value={tName} onChangeText={setTName} placeholder="Tenant full name" />
              <Text style={s.fieldLabel}>Phone</Text>
              <TextInput style={s.fieldInput} value={tPhone} onChangeText={setTPhone} keyboardType="phone-pad" placeholder="+254..." />
              <Text style={s.fieldLabel}>Move-In Date</Text>
              <TextInput style={s.fieldInput} value={tMoveIn} onChangeText={setTMoveIn} placeholder="YYYY-MM-DD" />
              <Text style={s.fieldLabel}>Email (optional)</Text>
              <TextInput style={s.fieldInput} value={tEmail} onChangeText={setTEmail} keyboardType="email-address" autoCapitalize="none" placeholder="tenant@email.com" />
              <TouchableOpacity style={s.saveBtn} onPress={saveEditTenant}>
                <Text style={s.saveBtnTxt}>Save</Text>
              </TouchableOpacity>
              {tenantUnit?.status !== 'vacant' && canManage && (
                <TouchableOpacity style={s.deleteBtnOutline} onPress={confirmMarkVacant}>
                  <MaterialIcons name="exit-to-app" size={16} color="#EF4444" />
                  <Text style={s.deleteBtnTxt}>Mark House Vacant</Text>
                </TouchableOpacity>
              )}
              <View style={{ height: 60 }} />
            </ScrollView>
          </View>
        </Modal>

        {/* ── Per-House Charges Editor ── */}
        <Modal visible={!!billablesUnitId} animationType="slide" presentationStyle="pageSheet">
          <View style={s.sheetWrap}>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Monthly Charges — {billablesUnit?.code}</Text>
              <TouchableOpacity onPress={() => setBillablesUnitId(null)}>
                <MaterialIcons name="close" size={22} color="#0F172A" />
              </TouchableOpacity>
            </View>
            <ScrollView style={s.sheetScrollBody}>
              {(billablesUnit?.billables || []).map((b, idx) => (
                <View key={idx} style={s.billableRow}>
                  <Switch
                    value={b.enabled}
                    onValueChange={v => toggleBillable(idx, v)}
                    trackColor={{ false: '#E2E8F0', true: '#0F172A' }}
                  />
                  <Text style={[s.billableLbl, !b.enabled && s.billableLblOff]}>{b.label}</Text>
                  <TextInput
                    style={s.billableAmt}
                    value={String(b.amount)}
                    onChangeText={v => updateBillableAmt(idx, v)}
                    keyboardType="numeric"
                  />
                </View>
              ))}
              {(billablesUnit?.billables || []).length === 0 && (
                <Text style={s.billableEmpty}>No billables configured for this house.</Text>
              )}
              <Text style={[s.fieldLabel, { marginTop: 20 }]}>Add Extra Charge</Text>
              <View style={s.extraRow}>
                <TextInput
                  style={[s.fieldInput, s.extraLabelInput]}
                  value={extraLabel}
                  onChangeText={setExtraLabel}
                  placeholder="Label (e.g. Parking)"
                />
                <TextInput
                  style={[s.fieldInput, s.extraAmtInput]}
                  value={extraAmt}
                  onChangeText={setExtraAmt}
                  keyboardType="numeric"
                  placeholder="Amount"
                />
                <TouchableOpacity style={[s.addSmBtn, { marginLeft: 8 }]} onPress={addExtraCharge}>
                  <MaterialIcons name="add" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
              <View style={s.chargesTotalRow}>
                <Text style={s.chargesTotalLbl}>Monthly Total</Text>
                <Text style={s.chargesTotalVal}>{fmtKES(chargesTotal)}</Text>
              </View>
              <TouchableOpacity style={s.saveBtn} onPress={() => { setBillablesUnitId(null); showToast('Charges updated.'); }}>
                <Text style={s.saveBtnTxt}>Done</Text>
              </TouchableOpacity>
              <View style={{ height: 60 }} />
            </ScrollView>
          </View>
        </Modal>

        {/* ── Main Gate Meter Sheet ── */}
        <Modal visible={masterOpen} animationType="slide" presentationStyle="formSheet">
          <View style={s.sheetWrap}>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Main Gate Meter</Text>
              <TouchableOpacity onPress={() => setMasterOpen(false)}>
                <MaterialIcons name="close" size={22} color="#0F172A" />
              </TouchableOpacity>
            </View>
            <View style={s.sheetFlatBody}>
              <Text style={s.fieldLabel}>Current Reading (m³)</Text>
              <TextInput
                style={s.fieldInput}
                value={mCurr}
                onChangeText={setMCurr}
                keyboardType="numeric"
                placeholder="0.00"
              />
              <View style={s.switchRow}>
                <View style={s.switchLblRow}>
                  <MaterialIcons name="local-shipping" size={16} color="#64748B" />
                  <Text style={s.switchLbl}>Tanker Delivery</Text>
                </View>
                <Switch
                  value={mTanker}
                  onValueChange={setMTanker}
                  trackColor={{ false: '#E2E8F0', true: '#0F172A' }}
                />
              </View>
              <TouchableOpacity style={s.saveBtn} onPress={saveMasterMeter}>
                <Text style={s.saveBtnTxt}>{mTanker ? 'Record Delivery' : 'Save Reading'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* ── Add Single House Sheet ── */}
        <Modal visible={addHouseOpen} animationType="slide" presentationStyle="formSheet">
          <View style={s.sheetWrap}>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Add House</Text>
              <TouchableOpacity onPress={() => setAddHouseOpen(false)}>
                <MaterialIcons name="close" size={22} color="#0F172A" />
              </TouchableOpacity>
            </View>
            <View style={s.sheetFlatBody}>
              <View style={s.twoCol}>
                <View style={s.colHalf}>
                  <Text style={s.fieldLabel}>House Code</Text>
                  <TextInput
                    style={s.fieldInput}
                    value={newCode}
                    onChangeText={setNewCode}
                    placeholder="e.g. A-05"
                    autoCapitalize="characters"
                  />
                </View>
                <View style={[s.colHalf, { marginLeft: 12 }]}>
                  <Text style={s.fieldLabel}>Tier</Text>
                  <TouchableOpacity
                    style={[s.fieldInput, s.fieldInputPressable]}
                    onPress={() => {
                      const tiers = selectedProp?.tiers || [];
                      if (!tiers.length) return;
                      Alert.alert('Select Tier', '', [
                        ...tiers.map(t => ({ text: t.label, onPress: () => setNewTier(t.id) })),
                        { text: 'Cancel', style: 'cancel' },
                      ]);
                    }}
                  >
                    <Text style={newTier ? s.fieldInputVal : s.fieldInputPlaceholder}>
                      {newTier
                        ? (selectedProp?.tiers?.find(t => t.id === newTier)?.label || newTier)
                        : (selectedProp?.tiers?.[0]?.label || 'Default')}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
              <TouchableOpacity style={[s.saveBtn, { marginTop: 24 }]} onPress={saveAddHouse}>
                <Text style={s.saveBtnTxt}>Add House</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {!!toast && (
          <View style={s.toast} pointerEvents="none">
            <Text style={s.toastTxt}>{toast}</Text>
          </View>
        )}

        {!!exportPayload && (
          <V3ExportsModal payload={exportPayload} onClose={() => setExportPayload(null)} />
        )}
      </View>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  LIST VIEW
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <View style={s.flex}>
      <V3SideDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <V3TopBar
        title={ws.role === 'caretaker' ? 'My Building' : 'Properties'}
        subtitle={
          ws.role !== 'caretaker'
            ? `${ws.properties.length} building${ws.properties.length !== 1 ? 's' : ''}`
            : undefined
        }
        onMenuPress={() => setDrawerOpen(true)}
        rightAction={canManage ? (
          <TouchableOpacity style={s.addBtn} onPress={openWizard}>
            <MaterialIcons name="add" size={20} color="#FFFFFF" />
            <Text style={s.addBtnTxt}>Add</Text>
          </TouchableOpacity>
        ) : null}
      />

      <View style={s.listSearchWrap}>
        <View style={s.searchBox}>
          <MaterialIcons name="search" size={18} color="#94A3B8" />
          <TextInput
            style={s.searchInput}
            placeholder="Search properties…"
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
          />
          {!!search && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <MaterialIcons name="close" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        style={s.flex}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, gap: 12 }}
      >
        {filteredProps.length === 0 && (
          <View style={s.emptyState}>
            <MaterialIcons name="apartment" size={48} color="#CBD5E1" />
            <Text style={s.emptyHead}>
              {search ? 'No properties match.' : 'No buildings yet.'}
            </Text>
            {!search && canManage && (
              <Text style={s.emptySubTxt}>Tap + Add to create your first building.</Text>
            )}
          </View>
        )}

        {filteredProps.map(prop => {
          const units    = ws.units.filter(u => u.propId === prop.id);
          const occupied = units.filter(u => u.status === 'occupied').length;
          return (
            <TouchableOpacity
              key={prop.id}
              style={s.propCard}
              onPress={() => { setSelectedPropId(prop.id); setSubTab('houses'); setHouseSearch(''); }}
              activeOpacity={0.85}
            >
              <View style={[StyleSheet.absoluteFill, s.propCardBg]}>
                {prop.coverPhoto
                  ? <Image source={{ uri: prop.coverPhoto }} style={{ flex: 1 }} resizeMode="cover" />
                  : <View style={{ flex: 1, backgroundColor: '#1E293B' }} />}
                <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,17,30,0.60)' }]} />
              </View>
              <View style={s.propCardContent}>
                <View style={{ flex: 1 }}>
                  <Text style={s.propCardName}>{prop.name}</Text>
                  {!!prop.location && <Text style={s.propCardLoc}>{prop.location}</Text>}
                  <View style={s.tierPills}>
                    {(prop.tiers || []).map(t => (
                      <View key={t.id} style={s.tierPill}>
                        <Text style={s.tierPillTxt}>{t.label}</Text>
                      </View>
                    ))}
                  </View>
                </View>
                <View style={s.propCardStats}>
                  <Text style={s.propStatVal}>{occupied}/{units.length}</Text>
                  <Text style={s.propStatLbl}>Occupied</Text>
                  <MaterialIcons name="chevron-right" size={22} color="rgba(255,255,255,0.75)" style={{ marginTop: 6 }} />
                </View>
              </View>
            </TouchableOpacity>
          );
        })}

        <View style={{ height: 80 }} />
      </ScrollView>

      {/* ── Add Property Wizard ── */}
      <Modal visible={wizardOpen} animationType="slide" presentationStyle="pageSheet">
        <View style={s.sheetWrap}>
          <View style={s.wizHeader}>
            <TouchableOpacity onPress={() => setWizardOpen(false)}>
              <MaterialIcons name="close" size={22} color="#0F172A" />
            </TouchableOpacity>
            <View style={s.wizHeaderCenter}>
              <Text style={s.wizStepLbl}>Step {wizStep} of 3</Text>
              <Text style={s.wizStepName}>
                {wizStep === 1 ? 'Building Details' : wizStep === 2 ? 'Billing Config' : 'Review & Create'}
              </Text>
            </View>
            <View style={{ width: 40 }} />
          </View>
          <View style={s.wizProgressTrack}>
            <View style={[s.wizProgressFill, { width: `${(wizStep / 3) * 100}%` }]} />
          </View>

          <ScrollView style={s.flex} showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20 }}>

            {/* Step 1 */}
            {wizStep === 1 && (
              <>
                <TouchableOpacity style={s.photoPickerBox} onPress={() => pickPhoto(setWPhoto)}>
                  {wPhoto
                    ? <Image source={{ uri: wPhoto }} style={s.photoPickerImg} />
                    : <View style={s.photoPickerEmpty}>
                        <MaterialIcons name="add-a-photo" size={32} color="#94A3B8" />
                        <Text style={s.photoPickerEmptyTxt}>Add Cover Photo</Text>
                      </View>}
                </TouchableOpacity>
                <ScrollView
                  horizontal showsHorizontalScrollIndicator={false}
                  style={{ marginBottom: 20 }}
                  contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
                >
                  {PRESET_BUILDING_PHOTOS.map(p => (
                    <TouchableOpacity
                      key={p.label}
                      style={[s.presetChip, wPhoto === p.url && s.presetChipActive]}
                      onPress={() => setWPhoto(p.url)}
                    >
                      <Text style={[s.presetChipTxt, wPhoto === p.url && s.presetChipTxtActive]}>{p.label}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                <Text style={s.fieldLabel}>Building Name *</Text>
                <TextInput style={s.fieldInput} value={wName} onChangeText={setWName} placeholder="e.g. Kilimani Court" />
                <Text style={s.fieldLabel}>Unit Prefix</Text>
                <TextInput style={s.fieldInput} value={wPrefix} onChangeText={setWPrefix} placeholder="e.g. A, KC" autoCapitalize="characters" />
                <Text style={s.fieldLabel}>Number of Houses *</Text>
                <TextInput style={s.fieldInput} value={wCount} onChangeText={setWCount} keyboardType="numeric" placeholder="e.g. 12" />
                <Text style={s.fieldLabel}>Location</Text>
                <TextInput style={s.fieldInput} value={wLoc} onChangeText={setWLoc} placeholder="e.g. Kilimani, Nairobi" />
                <Text style={s.fieldLabel}>Management Company</Text>
                <TextInput style={s.fieldInput} value={wAgent} onChangeText={setWAgent} placeholder="e.g. PropFix Management" />
                <Text style={s.fieldLabel}>Field Officer</Text>
                <TextInput style={s.fieldInput} value={wOfficer} onChangeText={setWOfficer} placeholder="Officer name" />
                <Text style={s.fieldLabel}>Phone</Text>
                <TextInput style={s.fieldInput} value={wPhone} onChangeText={setWPhone} keyboardType="phone-pad" placeholder="+254..." />
                <Text style={s.fieldLabel}>Paybill Number</Text>
                <TextInput style={s.fieldInput} value={wPaybill} onChangeText={setWPaybill} keyboardType="numeric" placeholder="e.g. 522522" />
                <Text style={s.fieldLabel}>Email</Text>
                <TextInput style={s.fieldInput} value={wEmail} onChangeText={setWEmail} keyboardType="email-address" autoCapitalize="none" placeholder="agent@email.com" />
              </>
            )}

            {/* Step 2 */}
            {wizStep === 2 && (
              <>
                <View style={s.switchRow}>
                  <Text style={s.switchLbl}>Enable Monthly Billing</Text>
                  <Switch
                    value={wBillEnabled}
                    onValueChange={v => {
                      setWBillEnabled(v);
                      if (v) {
                        const t = DEFAULT_V3_WIZARD_TIERS(parseFloat(wRate) || 150);
                        setWTiers(t); setActiveTierId(t[0]?.id ?? null);
                      }
                    }}
                    trackColor={{ false: '#E2E8F0', true: '#0F172A' }}
                  />
                </View>
                {wBillEnabled && (
                  <>
                    <Text style={s.fieldLabel}>Water Rate (KES/m³)</Text>
                    <TextInput
                      style={s.fieldInput}
                      value={wRate}
                      onChangeText={v => {
                        setWRate(v);
                        const t = DEFAULT_V3_WIZARD_TIERS(parseFloat(v) || 150);
                        setWTiers(t);
                      }}
                      keyboardType="numeric"
                      placeholder="150"
                    />
                    <Text style={[s.fieldLabel, { marginTop: 20 }]}>Default Tier</Text>
                    {wTiers.map(t => (
                      <TouchableOpacity
                        key={t.id}
                        style={[s.tierRow, activeTierId === t.id && s.tierRowActive]}
                        onPress={() => setActiveTierId(t.id)}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={s.tierRowName}>{t.label}</Text>
                          <Text style={s.tierRowSub}>{fmtKES(t.monthly || 0)} / month</Text>
                        </View>
                        {activeTierId === t.id && <MaterialIcons name="check-circle" size={20} color="#0F172A" />}
                      </TouchableOpacity>
                    ))}
                  </>
                )}
              </>
            )}

            {/* Step 3 */}
            {wizStep === 3 && (
              <View style={s.summaryCard}>
                <Text style={s.summaryHead}>Summary</Text>
                {!!wPhoto && <Image source={{ uri: wPhoto }} style={s.summaryPhoto} resizeMode="cover" />}
                {[
                  ['Name', wName || '—'],
                  ['Location', wLoc || '—'],
                  ['Houses', String(wizHouseCount)],
                  ['Prefix', wPrefix || '—'],
                  ['Agent', wAgent || '—'],
                  ['Field Officer', wOfficer || '—'],
                  ['Paybill', wPaybill || '—'],
                  ['Billing', wBillEnabled ? `Enabled · KES ${wRate}/m³` : 'Disabled'],
                  ...(wBillEnabled && wTiers.length
                    ? [['Default Tier', wTiers.find(t => t.id === activeTierId)?.label || '—']]
                    : []),
                ].map(([lbl, val]) => (
                  <View key={lbl} style={s.summaryRow}>
                    <Text style={s.summaryLbl}>{lbl}</Text>
                    <Text style={s.summaryVal}>{val}</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={{ height: 100 }} />
          </ScrollView>

          <View style={s.wizFooter}>
            <TouchableOpacity
              style={s.wizBackBtn}
              onPress={() => { if (wizStep > 1) setWizStep(w => w - 1); else setWizardOpen(false); }}
            >
              <Text style={s.wizBackTxt}>{wizStep > 1 ? 'Back' : 'Cancel'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={s.wizNextBtn}
              onPress={() => { if (wizStep < 3) setWizStep(w => w + 1); else submitWizard(); }}
            >
              <Text style={s.wizNextTxt}>
                {wizStep < 3
                  ? 'Continue'
                  : `Create Building (${wizHouseCount} ${wizHouseCount === 1 ? 'House' : 'Houses'})`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {!!toast && (
        <View style={s.toast} pointerEvents="none">
          <Text style={s.toastTxt}>{toast}</Text>
        </View>
      )}

      {!!exportPayload && (
        <V3ExportsModal payload={exportPayload} onClose={() => setExportPayload(null)} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#F8FAFC' },

  // Top bar buttons
  editBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 8, backgroundColor: '#F1F5F9',
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  editBtnTxt: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 10, backgroundColor: '#0F172A',
  },
  addBtnTxt: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },

  // Search
  listSearchWrap: {
    paddingHorizontal: 16, paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBox: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#F8FAFC', borderRadius: 10,
    borderWidth: 1, borderColor: '#E2E8F0',
    paddingHorizontal: 10, height: 40,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#0F172A', padding: 0 },
  addSmBtn: {
    width: 40, height: 40, borderRadius: 10,
    backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center',
  },

  // Property cards
  propCard: { height: 148, borderRadius: 16, overflow: 'hidden' },
  propCardBg: { borderRadius: 16, overflow: 'hidden' },
  propCardContent: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', padding: 16 },
  propCardName: { fontSize: 17, fontWeight: '800', color: '#FFFFFF', marginBottom: 2 },
  propCardLoc: { fontSize: 12, color: 'rgba(255,255,255,0.75)', marginBottom: 6 },
  tierPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 2 },
  tierPill: {
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
  },
  tierPillTxt: { fontSize: 10, fontWeight: '700', color: '#FFFFFF' },
  propCardStats: { alignItems: 'flex-end' },
  propStatVal: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  propStatLbl: { fontSize: 11, color: 'rgba(255,255,255,0.7)' },

  // Empty state
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 10 },
  emptyHead: { fontSize: 16, fontWeight: '700', color: '#475569' },
  emptyTxt: { fontSize: 14, color: '#94A3B8', textAlign: 'center', paddingHorizontal: 24 },
  emptySubTxt: { fontSize: 13, color: '#94A3B8', textAlign: 'center' },

  // Hero
  hero: { height: 230, position: 'relative' },
  heroContent: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 20, gap: 6 },
  heroName: { fontSize: 22, fontWeight: '900', color: '#FFFFFF' },
  heroLoc: { fontSize: 13, color: 'rgba(255,255,255,0.75)' },
  heroRow: { flexDirection: 'row', gap: 6, marginTop: 4 },
  heroBtns: { flexDirection: 'row', gap: 8, marginTop: 8 },
  heroBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
  },
  heroBtnTxt: { fontSize: 12, fontWeight: '600', color: '#FFFFFF' },

  // Water meter bar
  meterBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 12,
    backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  meterLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '500' },
  meterVal: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  meterBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 8, backgroundColor: '#F1F5F9',
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  meterBtnTxt: { fontSize: 13, fontWeight: '600', color: '#0F172A' },

  // Tab nav
  tabNav: {
    flexDirection: 'row', backgroundColor: '#FFFFFF',
    borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
  },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabItemActive: { borderBottomColor: '#0F172A' },
  tabTxt: { fontSize: 13, fontWeight: '600', color: '#94A3B8' },
  tabTxtActive: { color: '#0F172A' },
  tabBody: { padding: 16, gap: 10 },

  // House cards
  houseCard: {
    backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#E2E8F0', gap: 10,
  },
  houseCardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  houseCardLeft: { flex: 1, gap: 2 },
  houseCardRight: { alignItems: 'flex-end', gap: 4 },
  houseCode: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  houseTenant: { fontSize: 12, color: '#475569' },
  houseBill: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  houseActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  houseActBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 7, backgroundColor: '#F8FAFC',
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  houseActTxt: { fontSize: 12, fontWeight: '600' },

  // Notices
  hintCard: {
    flexDirection: 'row', gap: 8,
    backgroundColor: '#F0FDF4', borderRadius: 10,
    borderWidth: 1, borderColor: '#BBF7D0', padding: 12, marginBottom: 4,
  },
  hintTxt: { flex: 1, fontSize: 12, color: '#166534', lineHeight: 18 },
  noticeCard: {
    backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  noticeTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  noticeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  noticeUnit: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginTop: 4 },
  noticeDate: { fontSize: 12, color: '#64748B' },
  noticeBy: { fontSize: 11, color: '#94A3B8', fontStyle: 'italic' },
  noticeSendBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 8, backgroundColor: '#0F172A',
  },
  noticeSendTxt: { fontSize: 12, fontWeight: '600', color: '#FFFFFF' },

  // Past bills
  cycleCard: { backgroundColor: '#0F172A', borderRadius: 14, padding: 16, marginBottom: 10 },
  cycleCardTop: {
    flexDirection: 'row', alignItems: 'flex-start',
    justifyContent: 'space-between', marginBottom: 14,
  },
  cyclePeriod: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  cycleLabel: { fontSize: 11, color: 'rgba(255,255,255,0.6)', marginTop: 2 },
  cycleExportBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
  },
  cycleExportTxt: { fontSize: 12, fontWeight: '600', color: '#FFFFFF' },
  cycleStats: { flexDirection: 'row' },
  cycleStat: { flex: 1 },
  cycleStatVal: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  cycleStatLbl: { fontSize: 10, color: 'rgba(255,255,255,0.6)', marginTop: 2 },
  runCard: {
    backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#E2E8F0', gap: 10,
  },
  runCardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  runPeriod: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  runDate: { fontSize: 11, color: '#94A3B8', marginTop: 2 },
  runExportBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 7, backgroundColor: '#EFF6FF',
    borderWidth: 1, borderColor: '#BFDBFE',
  },
  runExportTxt: { fontSize: 12, fontWeight: '600', color: '#3B82F6' },
  runBreakdown: {
    flexDirection: 'row', flexWrap: 'wrap',
    backgroundColor: '#F8FAFC', borderRadius: 8, padding: 8,
  },
  runCol: { width: '50%', paddingVertical: 4, paddingHorizontal: 4 },
  runColLbl: { fontSize: 10, color: '#94A3B8', fontWeight: '500' },
  runColVal: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginTop: 1 },

  // Sheets
  sheetWrap: { flex: 1, backgroundColor: '#FFFFFF' },
  sheetHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 16,
    borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', flex: 1, marginRight: 8 },
  sheetScrollBody: { flex: 1, paddingHorizontal: 20, paddingTop: 4 },
  sheetFlatBody: { paddingHorizontal: 20, paddingTop: 4 },

  // Form
  fieldLabel: { fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 6, marginTop: 14 },
  fieldInput: {
    backgroundColor: '#F8FAFC', borderRadius: 10,
    borderWidth: 1, borderColor: '#E2E8F0',
    paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, color: '#0F172A',
  },
  fieldInputPressable: { justifyContent: 'center' },
  fieldInputVal: { fontSize: 14, color: '#0F172A' },
  fieldInputPlaceholder: { fontSize: 14, color: '#94A3B8' },
  switchRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingVertical: 12,
  },
  switchLblRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  switchLbl: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  twoCol: { flexDirection: 'row' },
  colHalf: { flex: 1 },

  // Buttons
  saveBtn: {
    backgroundColor: '#0F172A', borderRadius: 12,
    paddingVertical: 14, alignItems: 'center', marginTop: 24,
  },
  saveBtnTxt: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  deleteBtnOutline: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderRadius: 12, paddingVertical: 12, marginTop: 10,
    borderWidth: 1, borderColor: '#FCA5A5', backgroundColor: '#FEF2F2',
  },
  deleteBtnTxt: { fontSize: 14, fontWeight: '600', color: '#EF4444' },

  // Photo picker
  photoPickerBox: {
    height: 160, borderRadius: 12, overflow: 'hidden',
    backgroundColor: '#F1F5F9',
    borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 4,
  },
  photoPickerImg: { width: '100%', height: '100%' },
  photoPickerEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  photoPickerEmptyTxt: { fontSize: 13, color: '#94A3B8', fontWeight: '500' },

  // Preset photo chips
  presetChip: {
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 20, borderWidth: 1.5, borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  presetChipActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  presetChipTxt: { fontSize: 13, fontWeight: '600', color: '#475569' },
  presetChipTxtActive: { color: '#FFFFFF' },

  // Billables editor
  billableRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  billableLbl: { flex: 1, fontSize: 14, fontWeight: '500', color: '#0F172A' },
  billableLblOff: { color: '#94A3B8' },
  billableAmt: {
    width: 80, textAlign: 'right',
    fontSize: 14, fontWeight: '600', color: '#0F172A',
    backgroundColor: '#F8FAFC', borderRadius: 8,
    borderWidth: 1, borderColor: '#E2E8F0',
    paddingHorizontal: 8, paddingVertical: 6,
  },
  billableEmpty: { fontSize: 13, color: '#94A3B8', textAlign: 'center', paddingVertical: 24 },
  extraRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  extraLabelInput: { flex: 2, marginBottom: 0 },
  extraAmtInput: { flex: 1, marginBottom: 0, marginLeft: 8 },
  chargesTotalRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 14, borderTopWidth: 1, borderTopColor: '#E2E8F0', marginTop: 14,
  },
  chargesTotalLbl: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  chargesTotalVal: { fontSize: 20, fontWeight: '800', color: '#0F172A' },

  // Wizard
  wizHeader: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  wizHeaderCenter: { flex: 1, alignItems: 'center' },
  wizStepLbl: { fontSize: 11, color: '#94A3B8', fontWeight: '600', letterSpacing: 0.5 },
  wizStepName: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  wizProgressTrack: { height: 3, backgroundColor: '#F1F5F9' },
  wizProgressFill: { height: 3, backgroundColor: '#0F172A' },
  wizFooter: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    padding: 16, borderTopWidth: 1, borderTopColor: '#F1F5F9',
  },
  wizBackBtn: {
    paddingHorizontal: 20, paddingVertical: 12,
    borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0',
  },
  wizBackTxt: { fontSize: 14, fontWeight: '600', color: '#475569' },
  wizNextBtn: {
    flex: 1, backgroundColor: '#0F172A',
    borderRadius: 10, paddingVertical: 13, alignItems: 'center',
  },
  wizNextTxt: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  tierRow: {
    flexDirection: 'row', alignItems: 'center', padding: 14,
    borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC', marginBottom: 8,
  },
  tierRowActive: { borderColor: '#0F172A' },
  tierRowName: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  tierRowSub: { fontSize: 12, color: '#64748B', marginTop: 2 },

  // Summary card
  summaryCard: {
    backgroundColor: '#F8FAFC', borderRadius: 14,
    borderWidth: 1, borderColor: '#E2E8F0', padding: 16,
  },
  summaryHead: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 12 },
  summaryPhoto: { width: '100%', height: 120, borderRadius: 10, marginBottom: 12 },
  summaryRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  summaryLbl: { fontSize: 13, color: '#64748B' },
  summaryVal: { fontSize: 13, fontWeight: '600', color: '#0F172A', maxWidth: '60%', textAlign: 'right' },

  // Toast
  toast: {
    position: 'absolute', bottom: 100, left: 24, right: 24,
    backgroundColor: '#0F172A', borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  toastTxt: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
});
