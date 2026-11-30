import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  StyleSheet,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { MaterialIcons } from '@expo/vector-icons';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { StatusPill } from '../../components/V3Chrome';
import { computeV3UnitBilling, fmtKES } from '../../data/v3SeedData';
import {
  dialPhone,
  openEmail,
  openWhatsApp,
  shareSavedUnitBillPdf,
  shareTenantBillPdf,
} from '../../utils/v3Exports';
import V3TopBar from '../../components/V3TopBar';
import V3SideDrawer from '../../components/V3SideDrawer';

export default function V3BillingScreen({ route, navigation }) {
  const ws = useV3Workspace();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mode, setMode] = useState(route?.params?.openRepo ? 'repository' : 'entry');
  const [selectedPropId, setSelectedPropId] = useState(ws.properties[0]?.id || null);
  const [showMainMeter, setShowMainMeter] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);

  // Repository filters
  const [repoPeriod, setRepoPeriod] = useState('all');
  const [repoPropId, setRepoPropId] = useState('all');
  const [repoCategory, setRepoCategory] = useState('all');
  const [repoSearch, setRepoSearch] = useState('');

  useEffect(() => {
    if (route?.params?.openRepo) setMode('repository');
  }, [route?.params?.openRepo]);

  const activeProp =
    ws.properties.find((p) => p.id === selectedPropId) || ws.properties[0] || null;
  const period = 'November 2026';

  const propUnits = useMemo(
    () => (activeProp ? ws.units.filter((u) => u.propertyId === activeProp.id) : []),
    [ws.units, activeProp]
  );

  const rows = useMemo(
    () =>
      activeProp
        ? propUnits.map((u) => ({ u, b: computeV3UnitBilling(u, activeProp, ws.repairs) }))
        : [],
    [propUnits, activeProp, ws.repairs]
  );

  const combinedRepoRuns = useMemo(() => {
    const list = [...ws.billingRuns];
    ws.properties.forEach((p) => {
      const hasNov = list.some((r) => r.propertyId === p.id && r.period === 'November 2026');
      if (!hasNov) {
        const pU = ws.units.filter((u) => u.propertyId === p.id && u.occupancy !== 'vacant');
        list.unshift({
          id: `live_nov_${p.id}`,
          period: 'November 2026',
          sortOrder: 202611,
          propertyId: p.id,
          propertyName: p.name,
          codePrefix: p.codePrefix,
          managingAgentName: p.managingAgentName,
          fieldOfficerName: p.fieldOfficerName,
          fieldOfficerPhone: p.agentPhone,
          fieldOfficerEmail: p.agentBillingEmail,
          collectionPaybill: p.collectionPaybill,
          savedAt: 'Unsaved Draft',
          unitBills: pU.map((u) => {
            const b = computeV3UnitBilling(u, p, ws.repairs);
            const parking = b.fixedBillables
              .filter((f) => f.label.toLowerCase().includes('parking'))
              .reduce((sum, f) => sum + f.amount, 0);
            return {
              id: `live_${u.id}`,
              unitId: u.id,
              unitCode: u.unitCode,
              tierName: u.tierName,
              accountCode: `${p.codePrefix}-${u.unitCode}`,
              tenantName: u.tenantName,
              tenantPhone: u.tenantPhone,
              tenantEmail: u.tenantEmail,
              waterPrev: u.waterPrev,
              waterCurr: u.waterCurr,
              waterUsed: b.waterUsed,
              waterRate: b.waterRate,
              waterCharge: b.waterCharge,
              powerUsed: b.powerUsed,
              powerRate: b.powerRate,
              powerCharge: b.powerCharge,
              garbageAndServiceCharge: b.fixedBillablesTotal - parking,
              parkingCharge: parking,
              otherFixedCharges: b.fixedBillables,
              tenantRepairCharge: b.tenantRepairRecharge,
              baseRentIncluded: b.baseRentIncluded,
              totalBill: b.totalBillable,
            };
          }),
        });
      }
    });
    return list.sort((a, b) => b.sortOrder - a.sortOrder);
  }, [ws.billingRuns, ws.properties, ws.units, ws.repairs]);

  const captureMeterPhoto = async (unitId) => {
    try {
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (!res.canceled && res.assets?.[0]?.uri) {
        ws.updateUnit(unitId, { meterPhotoVerified: true, meterPhotoUrl: res.assets[0].uri });
      }
    } catch (_) {
      ws.updateUnit(unitId, { meterPhotoVerified: true });
    }
  };

  if (!activeProp) {
    return (
      <View style={s.root}>
        <V3TopBar
          title="Water & Bills"
          onMenuPress={() => setDrawerOpen(true)}
          onSettingsPress={() => navigation.navigate('SettingsHub')}
        />
        <View style={{ padding: 24 }}>
          <Text style={s.title}>No properties configured yet</Text>
        </View>
      </View>
    );
  }

  const occupiedRows = rows.filter((r) => r.u.occupancy !== 'vacant');
  const sentCount = occupiedRows.filter((r) => r.u.tenantSlipShared).length;
  const grandTotal = rows.reduce((sum, r) => sum + r.b.totalBillable, 0);
  const sumHouseWater = rows.reduce((sum, r) => sum + r.b.waterUsed, 0);

  const catVal = (ub) => {
    if (repoCategory === 'water') return ub.waterCharge || 0;
    if (repoCategory === 'service') return ub.garbageAndServiceCharge || 0;
    if (repoCategory === 'parking') return ub.parkingCharge || 0;
    if (repoCategory === 'power') return ub.powerCharge || 0;
    if (repoCategory === 'repairs') return ub.tenantRepairCharge || 0;
    return ub.totalBill || 0;
  };

  const availablePeriods = Array.from(new Set(combinedRepoRuns.map((r) => r.period)));
  const filteredRuns = combinedRepoRuns.filter((r) => {
    if (repoPeriod !== 'all' && r.period !== repoPeriod) return false;
    if (repoPropId !== 'all' && r.propertyId !== repoPropId) return false;
    return true;
  });

  return (
    <View style={s.root}>
      <V3TopBar
        title="Water & Bills"
        subtitle={
          mode === 'entry'
            ? `${period} · ${sentCount}/${occupiedRows.length} tenant bills sent`
            : 'All Months, Properties & Categories'
        }
        onMenuPress={() => setDrawerOpen(true)}
        onProfilePress={() => navigation.navigate('PersonalProfile')}
        onSettingsPress={() => navigation.navigate('SettingsHub')}
      />

      {/* Top Mode Switcher */}
      <View style={s.modeBarWrap}>
        <View style={s.modeBar}>
          <TouchableOpacity
            style={[s.modeBtn, mode === 'entry' && s.modeBtnDark]}
            onPress={() => setMode('entry')}
          >
            <Text style={[s.modeTxt, mode === 'entry' && s.modeTxtActive]}>
              Enter Readings (Nov)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.modeBtn, mode === 'repository' && s.modeBtnGreen]}
            onPress={() => setMode('repository')}
          >
            <Text style={[s.modeTxt, mode === 'repository' && s.modeTxtActive]}>
              Bills Repository
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {mode === 'repository' ? (
        <ScrollView contentContainerStyle={s.scroll}>
          {/* Period Filter Pills */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            <TouchableOpacity
              style={[s.pill, repoPeriod === 'all' && s.pillActive]}
              onPress={() => setRepoPeriod('all')}
            >
              <Text style={[s.pillTxt, repoPeriod === 'all' && s.pillTxtActive]}>All Months</Text>
            </TouchableOpacity>
            {availablePeriods.map((m) => (
              <TouchableOpacity
                key={m}
                style={[s.pill, repoPeriod === m && s.pillActive]}
                onPress={() => setRepoPeriod(m)}
              >
                <Text style={[s.pillTxt, repoPeriod === m && s.pillTxtActive]}>{m}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Category Filter Pills */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {[
              { k: 'all', l: 'All Categories' },
              { k: 'water', l: 'Water' },
              { k: 'service', l: 'Service & Garbage' },
              { k: 'parking', l: 'Parking' },
              { k: 'power', l: 'Electricity' },
              { k: 'repairs', l: 'Tenant Repairs' },
            ].map((c) => (
              <TouchableOpacity
                key={c.k}
                style={[s.pill, repoCategory === c.k && s.pillActive]}
                onPress={() => setRepoCategory(c.k)}
              >
                <Text style={[s.pillTxt, repoCategory === c.k && s.pillTxtActive]}>{c.l}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={s.searchBox}>
            <MaterialIcons name="search" size={18} color="#64748B" />
            <TextInput
              style={s.searchInput}
              value={repoSearch}
              onChangeText={setRepoSearch}
              placeholder="Search tenant or house..."
              placeholderTextColor="#94A3B8"
            />
          </View>

          {filteredRuns.map((run) => {
            const bills = (run.unitBills || []).filter((ub) => {
              if (repoCategory !== 'all' && catVal(ub) <= 0) return false;
              if (repoSearch.trim()) {
                const q = repoSearch.toLowerCase();
                return (
                  (ub.tenantName || '').toLowerCase().includes(q) ||
                  (ub.unitCode || '').toLowerCase().includes(q)
                );
              }
              return true;
            });
            if (bills.length === 0) return null;
            const groupSum = bills.reduce((sum, ub) => sum + catVal(ub), 0);

            return (
              <View key={run.id} style={s.card}>
                <View style={[s.rowBetween, { paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.title}>
                      {run.period} · {run.propertyName}
                    </Text>
                    <Text style={s.muted}>
                      Officer: {run.fieldOfficerName} · {fmtKES(groupSum)}
                    </Text>
                  </View>
                </View>

                {bills.map((ub) => (
                  <View key={ub.id} style={s.repoRow}>
                    <TouchableOpacity
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}
                      onPress={() => navigation.navigate('TenantOverview', { unitId: ub.unitId })}
                    >
                      <View style={s.unitMini}>
                        <Text style={s.unitMiniTxt}>{ub.unitCode}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.repoName}>{ub.tenantName}</Text>
                        <Text style={s.muted}>
                          Water {ub.waterUsed}u ({fmtKES(ub.waterCharge)}) · Service{' '}
                          {fmtKES((ub.garbageAndServiceCharge || 0) + (ub.parkingCharge || 0))}
                        </Text>
                      </View>
                    </TouchableOpacity>
                    <Text style={s.repoAmt}>{fmtKES(catVal(ub))}</Text>
                    <TouchableOpacity
                      style={s.pdfMini}
                      onPress={() => shareSavedUnitBillPdf(run, ub)}
                    >
                      <Text style={s.pdfMiniTxt}>PDF</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <>
          <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
            {/* Building Switcher */}
            {ws.properties.length > 1 && (
              <View style={s.rowGap}>
                {ws.properties.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={[s.pill, p.id === activeProp.id && s.pillActive]}
                    onPress={() => setSelectedPropId(p.id)}
                  >
                    <Text style={[s.pillTxt, p.id === activeProp.id && s.pillTxtActive]}>
                      {p.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Field Officer Summary Card */}
            <View style={s.obsidian}>
              <View style={s.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={s.eyebrow}>FIELD OFFICER: {activeProp.fieldOfficerName.toUpperCase()}</Text>
                  <Text style={s.obsSub}>
                    {activeProp.managingAgentName} · Paybill {activeProp.collectionPaybill}
                  </Text>
                  <Text style={s.obsBig}>{fmtKES(grandTotal)}</Text>
                </View>
                <TouchableOpacity
                  style={s.obsCall}
                  onPress={() => dialPhone(activeProp.agentPhone, activeProp.fieldOfficerName)}
                >
                  <Text style={s.obsCallTxt}>Call Officer</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Collapsible Main Gate Water Check */}
            <View style={s.card}>
              <TouchableOpacity
                style={s.rowBetween}
                onPress={() => setShowMainMeter(!showMainMeter)}
              >
                <Text style={s.title}>Total House Water: {sumHouseWater} units</Text>
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#1D4ED8' }}>
                  Main Meter {showMainMeter ? '^' : 'v'}
                </Text>
              </TouchableOpacity>
              {showMainMeter && (
                <View style={[s.rowGap, { marginTop: 10 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.muted}>Main Gate (Prev {activeProp.masterWaterPrev})</Text>
                    <TextInput
                      style={s.input}
                      keyboardType="numeric"
                      value={String(activeProp.masterWaterCurr || 0)}
                      onChangeText={(v) =>
                        ws.updateProperty(activeProp.id, { masterWaterCurr: parseFloat(v) || 0 })
                      }
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.muted}>Tanker / Lorry (units)</Text>
                    <TextInput
                      style={s.input}
                      keyboardType="numeric"
                      value={String(activeProp.tankerUnits || 0)}
                      onChangeText={(v) =>
                        ws.updateProperty(activeProp.id, { tankerUnits: parseFloat(v) || 0 })
                      }
                    />
                  </View>
                </View>
              )}
            </View>

            {/* House-by-House Cards */}
            {rows.map(({ u, b }) => {
              const isVacant = u.occupancy === 'vacant';
              return (
                <View key={u.id} style={s.card}>
                  <View style={s.rowBetween}>
                    <TouchableOpacity
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
                      onPress={() => navigation.navigate('TenantOverview', { unitId: u.id })}
                    >
                      <View style={s.unitBadge}>
                        <Text style={s.unitBadgeTxt}>{u.unitCode}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Text style={s.title}>{isVacant ? 'Vacant House' : u.tenantName}</Text>
                          {u.occupancy === 'on_notice' && <StatusPill label="Vacating" tone="vacating" />}
                          {u.tenantSlipShared && <StatusPill label="Sent" tone="info" dot />}
                        </View>
                        <Text style={s.muted}>{u.tierName} · Tap for tenant history -&gt;</Text>
                      </View>
                    </TouchableOpacity>
                    <Text style={s.title}>{fmtKES(b.totalBillable)}</Text>
                  </View>

                  {/* Inline Current Water Units Input */}
                  <View style={s.meterBox}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>
                        Water Used: {b.waterUsed} units ({fmtKES(b.waterCharge)})
                      </Text>
                      <Text style={s.muted}>Previous: {u.waterPrev} units</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#64748B' }}>
                        CURRENT UNITS
                      </Text>
                      <TextInput
                        style={s.readingInput}
                        keyboardType="numeric"
                        value={String(u.waterCurr || 0)}
                        onChangeText={(v) =>
                          ws.updateUnit(u.id, { waterCurr: Math.max(0, parseFloat(v) || 0) })
                        }
                      />
                    </View>
                    <TouchableOpacity
                      style={s.photoBtn}
                      onPress={() => captureMeterPhoto(u.id)}
                    >
                      <MaterialIcons
                        name="photo-camera"
                        size={16}
                        color={u.meterPhotoVerified ? '#059669' : '#475569'}
                      />
                    </TouchableOpacity>
                  </View>

                  {!isVacant && (
                    <View style={[s.rowGap, { marginTop: 8 }]}>
                      <TouchableOpacity
                        style={s.chipDark}
                        onPress={() =>
                          shareTenantBillPdf({ property: activeProp, unit: u, repairs: ws.repairs })
                        }
                      >
                        <Text style={s.chipDarkTxt}>Bill PDF</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={s.chipGreen}
                        onPress={() => {
                          ws.updateUnit(u.id, { tenantSlipShared: true });
                          openWhatsApp(
                            u.tenantPhone,
                            `Hello ${u.tenantName}, your ${period} bill for House ${u.unitCode} (${activeProp.name}) is ${fmtKES(
                              b.totalBillable
                            )} (Water: ${b.waterUsed} units). Paybill ${activeProp.collectionPaybill}, Account ${activeProp.codePrefix}-${u.unitCode}.`
                          );
                        }}
                      >
                        <Text style={s.chipGreenTxt}>WhatsApp</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={s.chipGray}
                        onPress={() => {
                          ws.updateUnit(u.id, { tenantSlipShared: true });
                          openEmail(
                            u.tenantEmail,
                            `${activeProp.name} - House ${u.unitCode} Bill (${period})`,
                            `Dear ${u.tenantName},\n\nYour ${period} bill is ${fmtKES(b.totalBillable)} (Water used: ${b.waterUsed} units).\nPaybill: ${activeProp.collectionPaybill}\nAccount: ${activeProp.codePrefix}-${u.unitCode}`
                          );
                        }}
                      >
                        <Text style={s.chipGrayTxt}>Email</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>

          {/* Pinned Save & Submit Footer */}
          <View style={s.footerBar}>
            <TouchableOpacity
              style={[s.btnSaveSubmit, { flex: 1.4 }]}
              onPress={() => setSubmitModalOpen(true)}
            >
              <MaterialIcons name="check-circle" size={18} color="#FFFFFF" />
              <Text style={s.btnSaveSubmitTxt}>Save & Submit Bills</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.btnOfficerFooter, { flex: 1 }]}
              onPress={() => navigation.navigate('FieldOfficerPack', { propertyId: activeProp.id })}
            >
              <Text style={s.btnSaveSubmitTxt}>Officer Sheet</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* Save & Submit Auto-Dispatch Modal */}
      <Modal visible={submitModalOpen} transparent animationType="slide" onRequestClose={() => setSubmitModalOpen(false)}>
        <View style={s.modalBg}>
          <View style={s.modalSheet}>
            <Text style={s.title}>
              Save & Submit {occupiedRows.length} Tenant Bills ({period})
            </Text>
            <Text style={[s.muted, { marginTop: 4 }]}>
              Total: {fmtKES(grandTotal)} · Assigned Field Officer: {activeProp.fieldOfficerName}
            </Text>

            <TouchableOpacity
              style={[s.btnSaveSubmit, { marginTop: 14, height: 48 }]}
              onPress={() => {
                ws.saveMonthlyBillingRun(activeProp, period, true, true);
                setSubmitModalOpen(false);
                setMode('repository');
                Alert.alert(
                  'Bills Saved & Ready to Send',
                  `All ${occupiedRows.length} house bills saved into the Bills Repository. Open WhatsApp to Field Officer ${activeProp.fieldOfficerName} now?`,
                  [
                    {
                      text: 'WhatsApp Officer',
                      onPress: () =>
                        openWhatsApp(
                          activeProp.agentPhone,
                          `Hello ${activeProp.fieldOfficerName}, ${period} bills for ${activeProp.name} (${occupiedRows.length} houses, total ${fmtKES(
                            grandTotal
                          )}) have been saved and shared with tenants.`
                        ),
                    },
                    { text: 'Done' },
                  ]
                );
              }}
            >
              <Text style={s.btnSaveSubmitTxt}>Save, WhatsApp All Tenants & Send to Officer</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.chipGray, { marginTop: 8, height: 42, flex: 0 }]}
              onPress={() => {
                ws.saveMonthlyBillingRun(activeProp, period, false, false);
                setSubmitModalOpen(false);
                setMode('repository');
              }}
            >
              <Text style={s.chipGrayTxt}>Save to Bills Repository Only</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, paddingBottom: 28, gap: 12 },
  modeBarWrap: { backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  modeBar: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 14, padding: 4, gap: 4 },
  modeBtn: { flex: 1, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  modeBtnDark: { backgroundColor: '#0F172A' },
  modeBtnGreen: { backgroundColor: '#059669' },
  modeTxt: { fontSize: 12, fontWeight: '800', color: '#475569' },
  modeTxtActive: { color: '#FFFFFF' },
  pill: { height: 34, paddingHorizontal: 12, borderRadius: 99, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center' },
  pillActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  pillTxt: { fontSize: 11.5, fontWeight: '800', color: '#475569' },
  pillTxtActive: { color: '#FFFFFF' },
  searchBox: { height: 42, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInput: { flex: 1, fontSize: 12.5, color: '#0F172A' },
  obsidian: { backgroundColor: '#0B1526', borderRadius: 20, padding: 15 },
  eyebrow: { fontSize: 10, fontWeight: '800', color: '#34D399' },
  obsSub: { fontSize: 11.5, color: '#CBD5E1', marginTop: 2 },
  obsBig: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', marginTop: 4, fontVariant: ['tabular-nums'] },
  obsCall: { height: 36, paddingHorizontal: 12, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  obsCallTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  title: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  muted: { fontSize: 11.5, color: '#64748B' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  unitBadge: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' },
  unitBadgeTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  meterBox: { marginTop: 10, padding: 10, borderRadius: 12, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', flexDirection: 'row', alignItems: 'center', gap: 8 },
  readingInput: { width: 78, height: 38, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#059669', textAlign: 'right', paddingHorizontal: 8, fontSize: 14, fontWeight: '800', color: '#0F172A' },
  photoBtn: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  chipDark: { flex: 1, height: 36, borderRadius: 10, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' },
  chipDarkTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  chipGreen: { flex: 1, height: 36, borderRadius: 10, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center' },
  chipGreenTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  chipGray: { flex: 1, height: 36, borderRadius: 10, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center' },
  chipGrayTxt: { color: '#0F172A', fontSize: 11.5, fontWeight: '800' },
  footerBar: { padding: 12, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E2E8F0', flexDirection: 'row', gap: 8 },
  btnSaveSubmit: { height: 46, borderRadius: 13, backgroundColor: '#059669', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  btnOfficerFooter: { height: 46, borderRadius: 13, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' },
  btnSaveSubmitTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  repoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F8FAFC' },
  unitMini: { width: 32, height: 32, borderRadius: 8, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' },
  unitMiniTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  repoName: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  repoAmt: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  pdfMini: { height: 32, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center' },
  pdfMiniTxt: { fontSize: 11, fontWeight: '800', color: '#0F172A' },
  input: { height: 40, borderRadius: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 10, fontSize: 13, fontWeight: '700', color: '#0F172A', marginTop: 4 },
  modalBg: { flex: 1, backgroundColor: 'rgba(10,17,30,0.6)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18 },
});
