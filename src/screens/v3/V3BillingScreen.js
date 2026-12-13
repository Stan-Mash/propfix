import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  BackHandler,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { StatusPill } from '../../components/V3Chrome';
import { computeLorryChargesPerUnit, computeV3UnitBilling, fmtKES } from '../../data/v3SeedData';
import { dialPhone, openEmail, openWhatsApp } from '../../utils/v3Exports';
import V3TopBar from '../../components/V3TopBar';
import V3SideDrawer from '../../components/V3SideDrawer';
import V3ExportsModal from '../../components/V3ExportsModal';

function getCurrentPeriod() {
  const d = new Date();
  return d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
}
const PERIOD = getCurrentPeriod();

function anomalyText(code) {
  if (code === 'reading_error') return 'Current reading is lower than previous reading';
  if (code === 'high_spike') return 'Unusually high water units compared to normal month';
  if (code === 'zero_occupied') return '0 units used on an occupied house (check meter)';
  return 'Water used in a vacant house';
}

export default function V3BillingScreen({ route, navigation }) {
  const ws = useV3Workspace();
  const role = ws.role || 'landlord';

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mode, setMode] = useState(route?.params?.openRepo ? 'repository' : 'entry');
  const [selectedPropId, setSelectedPropId] = useState(ws.properties[0]?.id || null);
  const [showMainMeter, setShowMainMeter] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [exportPayload, setExportPayload] = useState(null);
  const [lorryForm, setLorryForm] = useState({ date: '', reference: '', volumeLoads: '', costKES: '' });
  const [showLorryForm, setShowLorryForm] = useState(false);

  // Repository filters
  const [repoPeriod, setRepoPeriod] = useState('all');
  const [repoPropId, setRepoPropId] = useState('all');
  const [repoCategory, setRepoCategory] = useState('all');
  const [repoSearch, setRepoSearch] = useState('');

  // Android back: exit repository mode before native back
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (drawerOpen) { setDrawerOpen(false); return true; }
      if (mode === 'repository') { setMode('entry'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [drawerOpen, mode]);

  // Consume openRepo route param so back-navigation doesn't re-trigger it
  useEffect(() => {
    if (route?.params?.openRepo) {
      setMode('repository');
      navigation.setParams({ openRepo: undefined });
    }
  }, [route?.params?.openRepo]);

  const activeProp =
    ws.properties.find((p) => p.id === selectedPropId) || ws.properties[0] || null;

  const propUnits = useMemo(
    () => (activeProp ? ws.units.filter((u) => u.propertyId === activeProp.id) : []),
    [ws.units, activeProp]
  );

  const lorryChargeMap = useMemo(
    () => (activeProp ? computeLorryChargesPerUnit(activeProp, ws.units) : new Map()),
    [activeProp, ws.units]
  );

  const rows = useMemo(
    () =>
      activeProp
        ? propUnits.map((u) => ({
            u,
            b: computeV3UnitBilling(u, activeProp, ws.repairs, lorryChargeMap.get(u.id) || 0),
          }))
        : [],
    [propUnits, activeProp, ws.repairs, lorryChargeMap]
  );

  const combinedRepoRuns = useMemo(() => {
    const list = [...ws.billingRuns];
    ws.properties.forEach((p) => {
      const hasNov = list.some((r) => r.propertyId === p.id && r.period === PERIOD);
      if (!hasNov) {
        const pU = ws.units.filter((u) => u.propertyId === p.id && u.occupancy !== 'vacant');
        list.unshift({
          id: `live_nov_${p.id}`,
          period: PERIOD,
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
              sentViaWhatsapp: u.tenantSlipShared,
            };
          }),
        });
      }
    });
    return list.sort((a, b) => b.sortOrder - a.sortOrder);
  }, [ws.billingRuns, ws.properties, ws.units, ws.repairs]);

  const captureMeterProof = async (unitId) => {
    Alert.alert('Attach Meter Proof', 'Choose how to capture this meter reading', [
      {
        text: 'Camera (Photo)',
        onPress: async () => {
          try {
            const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
            if (!res.canceled && res.assets?.[0]?.uri)
              ws.updateUnit(unitId, { meterPhotoVerified: true, meterPhotoUrl: res.assets[0].uri });
          } catch (_) { ws.updateUnit(unitId, { meterPhotoVerified: true }); }
        },
      },
      {
        text: 'Gallery (Photo/Video)',
        onPress: async () => {
          try {
            const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 0.7 });
            if (!res.canceled && res.assets?.[0]?.uri)
              ws.updateUnit(unitId, { meterPhotoVerified: true, meterPhotoUrl: res.assets[0].uri });
          } catch (_) { ws.updateUnit(unitId, { meterPhotoVerified: true }); }
        },
      },
      {
        text: 'Video (Camera)',
        onPress: async () => {
          try {
            const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['videos'], quality: 0.7, videoMaxDuration: 30 });
            if (!res.canceled && res.assets?.[0]?.uri)
              ws.updateUnit(unitId, { meterPhotoVerified: true, meterPhotoUrl: res.assets[0].uri });
          } catch (_) { ws.updateUnit(unitId, { meterPhotoVerified: true }); }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const menuBadge = useMemo(
    () =>
      (ws.repairs || []).filter(
        (r) => r.status === 'reported' || r.status === 'quoted' || r.status === 'pending_signoff'
      ).length,
    [ws.repairs]
  );

  // â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
  // EMPTY STATE
  // â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
  if (!activeProp) {
    return (
      <View style={s.root}>
        <V3TopBar
          title="Water & Bills"
          subtitle="Water readings & monthly bills"
          menuBadge={menuBadge}
          onMenuPress={() => setDrawerOpen(true)}
        />
        <View style={s.emptyWrap}>
          <View style={s.emptyIcon}>
            <MaterialIcons name="apartment" size={28} color="#0F172A" />
          </View>
          <Text style={s.emptyTitle}>No buildings added yet</Text>
          <Text style={s.emptySub}>
            Add a property first to record monthly water units and send bills to tenants and the
            Field Officer.
          </Text>
          {role !== 'caretaker' && (
            <TouchableOpacity
              style={s.emptyBtn}
              onPress={() => navigation.navigate('Portfolio', { openWizard: true })}
            >
              <MaterialIcons name="add" size={16} color="#FFFFFF" />
              <Text style={s.emptyBtnTxt}>Add Property</Text>
            </TouchableOpacity>
          )}
        </View>
        <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
      </View>
    );
  }

  const occupiedRows = rows.filter((r) => r.u.occupancy !== 'vacant');
  const sentCount = occupiedRows.filter((r) => r.u.tenantSlipShared).length;
  const grandTotal = rows.reduce((sum, r) => sum + r.b.totalBillable, 0);
  const sumHouseWater = rows.reduce((sum, r) => sum + r.b.waterUsed, 0);
  const mainMeterUsed = Math.max(0, (activeProp.masterWaterCurr || 0) - (activeProp.masterWaterPrev || 0));
  const totalLorryCost = (activeProp.lorryDeliveries || []).reduce((s, d) => s + (Number(d.costKES) || 0), 0);
  const totalSupply = mainMeterUsed + (activeProp.tankerUnits || 0);
  const varianceUnits = Math.max(0, totalSupply - sumHouseWater);
  const lorryAllocationLabel = activeProp.lorryAllocationRule === 'pro_rata'
    ? 'Pro-rata by usage'
    : activeProp.lorryAllocationRule === 'landlord_opex'
    ? 'Landlord OpEx'
    : 'Equal split';

  // â"€â"€â"€ Repository helpers â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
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

  const allMatchingBills = filteredRuns.flatMap((r) =>
    (r.unitBills || []).filter((ub) => {
      if (repoCategory !== 'all' && catVal(ub) <= 0) return false;
      if (repoSearch.trim()) {
        const q = repoSearch.toLowerCase();
        return (
          (ub.tenantName || '').toLowerCase().includes(q) ||
          (ub.unitCode || '').toLowerCase().includes(q) ||
          (ub.accountCode || '').toLowerCase().includes(q)
        );
      }
      return true;
    })
  );

  const sumWater = allMatchingBills.reduce((s, ub) => s + (ub.waterCharge || 0), 0);
  const sumService = allMatchingBills.reduce(
    (s, ub) => s + (ub.garbageAndServiceCharge || 0) + (ub.parkingCharge || 0),
    0
  );
  const sumPowerRepairs = allMatchingBills.reduce(
    (s, ub) => s + (ub.powerCharge || 0) + (ub.tenantRepairCharge || 0),
    0
  );
  const sumSelected = allMatchingBills.reduce((s, ub) => s + catVal(ub), 0);

  return (
    <View style={s.root}>
      <V3TopBar
        title="Water & Bills"
        subtitle={
          mode === 'entry'
            ? `${PERIOD} Â· ${sentCount}/${occupiedRows.length} tenant bills sent`
            : 'All Months, Properties & Categories'
        }
        menuBadge={menuBadge}
        onMenuPress={() => setDrawerOpen(true)}
      />

      {/* â"€â"€ Mode Switcher â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€ */}
      <View style={s.modeBarWrap}>
        <View style={s.modeBar}>
          <TouchableOpacity
            style={[s.modeBtn, mode === 'entry' && s.modeBtnDark]}
            onPress={() => setMode('entry')}
          >
            <Text style={[s.modeTxt, mode === 'entry' && s.modeTxtActive]}>
              Enter Readings ({new Date().toLocaleString('en-US', { month: 'short' })})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.modeBtn, mode === 'repository' && s.modeBtnGreen]}
            onPress={() => setMode('repository')}
          >
            <MaterialIcons
              name="inventory"
              size={13}
              color={mode === 'repository' ? '#FFFFFF' : '#475569'}
              style={{ marginRight: 4 }}
            />
            <Text style={[s.modeTxt, mode === 'repository' && s.modeTxtActive]}>
              Bills Repository
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
          BILLS REPOSITORY MODE
          â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      {mode === 'repository' ? (
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          {/* Period Filter Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6 }}
          >
            <TouchableOpacity
              style={[s.pill, repoPeriod === 'all' && s.pillActive]}
              onPress={() => setRepoPeriod('all')}
            >
              <Text style={[s.pillTxt, repoPeriod === 'all' && s.pillTxtActive]}>
                All Months ({availablePeriods.length})
              </Text>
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

          {/* Property Filter Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6 }}
          >
            <TouchableOpacity
              style={[s.pill, repoPropId === 'all' && s.pillActive]}
              onPress={() => setRepoPropId('all')}
            >
              <Text style={[s.pillTxt, repoPropId === 'all' && s.pillTxtActive]}>
                All Properties
              </Text>
            </TouchableOpacity>
            {ws.properties.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={[s.pill, repoPropId === p.id && s.pillActive]}
                onPress={() => setRepoPropId(p.id)}
              >
                <Text style={[s.pillTxt, repoPropId === p.id && s.pillTxtActive]}>{p.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Category Filter Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6 }}
          >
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

          {/* Search Bar */}
          <View style={s.searchBox}>
            <MaterialIcons name="search" size={18} color="#64748B" />
            <TextInput
              style={s.searchInput}
              value={repoSearch}
              onChangeText={setRepoSearch}
              placeholder="Search tenant, house (A1) or account..."
              placeholderTextColor="#94A3B8"
            />
          </View>

          {/* Executive Repository Summary Card */}
          <View style={s.obsidian}>
            <View style={s.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={s.repoSummaryEyebrow}>
                  {repoPeriod === 'all' ? 'All Recorded Months' : repoPeriod}
                  {' Â· '}
                  {repoCategory === 'all' ? 'Total Billed' : repoCategory + ' Category'}
                </Text>
                <Text style={s.obsBig}>{fmtKES(sumSelected)}</Text>
              </View>
              <View style={s.repoBillsBadge}>
                <Text style={s.repoBillsBadgeTxt}>{allMatchingBills.length} bills</Text>
              </View>
            </View>
            <View style={[s.rowGap, { paddingTop: 10, marginTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' }]}>
              <View style={{ flex: 1 }}>
                <Text style={s.repoBreakLabel}>Water</Text>
                <Text style={s.repoBreakAmt}>{fmtKES(sumWater)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.repoBreakLabel}>Service/Garb</Text>
                <Text style={s.repoBreakAmt}>{fmtKES(sumService)}</Text>
              </View>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text style={s.repoBreakLabel}>Power/Repairs</Text>
                <Text style={s.repoBreakAmt}>{fmtKES(sumPowerRepairs)}</Text>
              </View>
            </View>
          </View>

          {/* Per-Run Group Cards */}
          {filteredRuns.map((run) => {
            const bills = (run.unitBills || []).filter((ub) => {
              if (repoCategory !== 'all' && catVal(ub) <= 0) return false;
              if (repoSearch.trim()) {
                const q = repoSearch.toLowerCase();
                return (
                  (ub.tenantName || '').toLowerCase().includes(q) ||
                  (ub.unitCode || '').toLowerCase().includes(q) ||
                  (ub.accountCode || '').toLowerCase().includes(q)
                );
              }
              return true;
            });
            if (bills.length === 0) return null;
            const groupSum = bills.reduce((sum, ub) => sum + catVal(ub), 0);
            const isUnsavedDraft = run.savedAt === 'Unsaved Draft';

            return (
              <View key={run.id} style={s.card}>
                {/* Group Header */}
                <View style={[s.rowBetween, s.repoGroupHeader]}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={[s.rowGap, { flexWrap: 'wrap' }]}>
                      <Text style={s.repoGroupTitle} numberOfLines={1}>
                        {run.period} Â· {run.propertyName}
                      </Text>
                      <StatusPill
                        label={isUnsavedDraft ? 'Draft' : 'Saved'}
                        tone={isUnsavedDraft ? 'warning' : 'success'}
                      />
                    </View>
                    <Text style={s.muted}>
                      Officer: {run.fieldOfficerName} Â· {fmtKES(groupSum)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={s.repoSheetBtn}
                    onPress={() => setExportPayload({ kind: 'saved_building_run', run })}
                  >
                    <MaterialIcons name="grid-on" size={13} color="#FFFFFF" />
                    <Text style={s.repoSheetBtnTxt}>Sheet</Text>
                  </TouchableOpacity>
                </View>

                {/* Individual bill rows */}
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
                          Water {ub.waterUsed}u ({fmtKES(ub.waterCharge)}) Â· Service{' '}
                          {fmtKES((ub.garbageAndServiceCharge || 0) + (ub.parkingCharge || 0))}
                        </Text>
                      </View>
                    </TouchableOpacity>
                    <Text style={s.repoAmt}>{fmtKES(catVal(ub))}</Text>
                    <TouchableOpacity
                      style={s.pdfMini}
                      onPress={() => setExportPayload({ kind: 'saved_unit_bill', run, bill: ub })}
                    >
                      <Text style={s.pdfMiniTxt}>PDF</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={s.repoWaBtn}
                      onPress={() =>
                        openWhatsApp(
                          ub.tenantPhone,
                          `Hello ${ub.tenantName}, your ${run.period} bill for House ${ub.unitCode} (${run.propertyName}) is ${fmtKES(ub.totalBill)}. Paybill ${run.collectionPaybill}, Account ${ub.accountCode}.`
                        )
                      }
                    >
                      <FontAwesome5 name="whatsapp" size={14} color="#25D366" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            );
          })}
        </ScrollView>
      ) : (
        /* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
           ENTRY MODE
           â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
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

            {/* Field Officer Summary Card (Obsidian) */}
            <View style={s.obsidian}>
              <View style={s.rowBetween}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.eyebrow}>FIELD OFFICER: {activeProp.fieldOfficerName.toUpperCase()}</Text>
                  <Text style={s.obsSub} numberOfLines={1}>
                    {activeProp.managingAgentName} Â· Paybill {activeProp.collectionPaybill}
                  </Text>
                  <Text style={s.obsBig}>{fmtKES(grandTotal)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <StatusPill
                    label={
                      activeProp.cycleStatus === 'exported_to_agent'
                        ? 'Sent to Officer'
                        : 'Ready to Send'
                    }
                    tone={activeProp.cycleStatus === 'exported_to_agent' ? 'success' : 'warning'}
                    dot
                  />
                  <View style={s.rowGap}>
                    <TouchableOpacity
                      style={s.obsCallBtn}
                      onPress={() => dialPhone(activeProp.agentPhone, activeProp.fieldOfficerName)}
                    >
                      <MaterialIcons name="phone" size={12} color="#FFFFFF" />
                      <Text style={s.obsCallTxt}>Call</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={s.obsSendBtn}
                      onPress={() =>
                        setExportPayload({
                          kind: 'mgmt_excel',
                          property: activeProp,
                          units: propUnits,
                          repairs: ws.repairs,
                          period: PERIOD,
                          contacts: ws.contacts,
                          onMarkedExported: (pid) =>
                            ws.updateProperty(pid, {
                              cycleStatus: 'exported_to_agent',
                              lastExportedAt: 'Just now',
                            }),
                        })
                      }
                    >
                      <FontAwesome5 name="whatsapp" size={12} color="#FFFFFF" />
                      <Text style={s.obsCallTxt}>Send Sheet</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

            </View>

            {/* Collapsible Main Gate Meter Card */}
            <View style={s.card}>
              <TouchableOpacity
                style={s.rowBetween}
                onPress={() => setShowMainMeter(!showMainMeter)}
              >
                <View style={s.rowGap}>
                  <MaterialIcons name="water-drop" size={16} color="#0284C7" />
                  <Text style={s.cardTitle}>
                    Total Water:{' '}
                    <Text style={{ color: '#059669', fontVariant: ['tabular-nums'] }}>
                      {sumHouseWater} units
                    </Text>{' '}
                    across houses
                  </Text>
                </View>
                <View style={s.rowGap}>
                  <Text style={s.meterToggleTxt}>Main Meter</Text>
                  <MaterialIcons
                    name={showMainMeter ? 'expand-less' : 'expand-more'}
                    size={18}
                    color="#1D4ED8"
                  />
                </View>
              </TouchableOpacity>

              {showMainMeter && (
                <View style={s.meterExpand}>
                  {/* Master meter readings */}
                  <View style={s.rowGap}>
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
                      <Text style={s.muted}>Main Gate Used (units)</Text>
                      <View style={[s.input, { justifyContent: 'center' }]}>
                        <Text style={{ fontWeight: '700', color: '#0F172A', fontVariant: ['tabular-nums'] }}>{mainMeterUsed}</Text>
                      </View>
                    </View>
                  </View>
                  {/* Supply vs billed + variance */}
                  <View style={[s.rowGap, { marginTop: 6, flexWrap: 'wrap' }]}>
                    <Text style={s.muted}>Supply: <Text style={s.mutedBold}>{totalSupply} units</Text>{'  ·  '}Billed: <Text style={[s.mutedBold, { color: '#059669' }]}>{sumHouseWater} units</Text></Text>
                    {varianceUnits > 0 && (
                      <View style={s.varianceBadge}>
                        <MaterialIcons name="warning" size={12} color="#92400E" />
                        <Text style={s.varianceTxt}>Variance: {varianceUnits} units (possible pipe leak)</Text>
                      </View>
                    )}
                  </View>
                  {/* Water Lorry / Bowser Deliveries */}
                  <View style={{ marginTop: 12, borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 10 }}>
                    <View style={[s.rowBetween, { marginBottom: 6 }]}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>Water Lorry / Bowser Deliveries</Text>
                      <TouchableOpacity style={s.addLorryBtn} onPress={() => setShowLorryForm(!showLorryForm)}>
                        <MaterialIcons name={showLorryForm ? 'close' : 'add'} size={14} color="#1D4ED8" />
                        <Text style={s.addLorryTxt}>{showLorryForm ? 'Cancel' : 'Add Delivery'}</Text>
                      </TouchableOpacity>
                    </View>
                    {showLorryForm && (
                      <View style={s.lorryForm}>
                        <View style={s.rowGap}>
                          <View style={{ flex: 1 }}>
                            <Text style={s.muted}>Date</Text>
                            <TextInput style={s.input} value={lorryForm.date} onChangeText={(v) => setLorryForm((f) => ({ ...f, date: v }))} placeholder="e.g. 28 Nov 2026" placeholderTextColor="#94A3B8" />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={s.muted}>Ref / Tanker Note</Text>
                            <TextInput style={s.input} value={lorryForm.reference} onChangeText={(v) => setLorryForm((f) => ({ ...f, reference: v }))} placeholder="e.g. TK-4421" placeholderTextColor="#94A3B8" />
                          </View>
                        </View>
                        <View style={s.rowGap}>
                          <View style={{ flex: 1 }}>
                            <Text style={s.muted}>Volume / Loads</Text>
                            <TextInput style={s.input} value={lorryForm.volumeLoads} onChangeText={(v) => setLorryForm((f) => ({ ...f, volumeLoads: v }))} placeholder="e.g. 5,000L / 2 loads" placeholderTextColor="#94A3B8" />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={s.muted}>Cost (KES)</Text>
                            <TextInput style={s.input} keyboardType="numeric" value={lorryForm.costKES} onChangeText={(v) => setLorryForm((f) => ({ ...f, costKES: v }))} placeholder="0" placeholderTextColor="#94A3B8" />
                          </View>
                        </View>
                        <TouchableOpacity
                          style={[s.chipDark, { marginTop: 6, alignSelf: 'flex-end', paddingHorizontal: 14 }]}
                          onPress={() => {
                            if (!lorryForm.costKES) return;
                            ws.addLorryDelivery(activeProp.id, { ...lorryForm, costKES: parseFloat(lorryForm.costKES) || 0 });
                            setLorryForm({ date: '', reference: '', volumeLoads: '', costKES: '' });
                            setShowLorryForm(false);
                          }}
                        >
                          <MaterialIcons name="check" size={14} color="#FFFFFF" />
                          <Text style={s.chipDarkTxt}>Save Delivery</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                    {(activeProp.lorryDeliveries || []).length === 0 && !showLorryForm && (
                      <Text style={[s.muted, { fontStyle: 'italic' }]}>No lorry deliveries recorded this month.</Text>
                    )}
                    {(activeProp.lorryDeliveries || []).map((d) => (
                      <View key={d.id} style={s.lorryRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>{d.date || 'Delivery'}{d.reference ? ` · ${d.reference}` : ''}</Text>
                          <Text style={s.muted}>{d.volumeLoads || ''}{d.volumeLoads ? ' · ' : ''}{fmtKES(d.costKES)}</Text>
                        </View>
                        <TouchableOpacity onPress={() => ws.removeLorryDelivery(activeProp.id, d.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                          <MaterialIcons name="delete-outline" size={16} color="#DC2626" />
                        </TouchableOpacity>
                      </View>
                    ))}
                    {totalLorryCost > 0 && (
                      <View style={{ marginTop: 10 }}>
                        <Text style={[s.muted, { marginBottom: 6 }]}>Lorry cost allocation ({fmtKES(totalLorryCost)} total):</Text>
                        <View style={s.rowGap}>
                          {[
                            { k: 'equal_split', l: 'Equal Split' },
                            { k: 'pro_rata', l: 'Pro-rata' },
                            { k: 'landlord_opex', l: 'Landlord OpEx' },
                          ].map((opt) => (
                            <TouchableOpacity
                              key={opt.k}
                              style={[s.allocBtn, activeProp.lorryAllocationRule === opt.k && s.allocBtnActive]}
                              onPress={() => ws.updateProperty(activeProp.id, { lorryAllocationRule: opt.k })}
                            >
                              <Text style={[s.allocTxt, activeProp.lorryAllocationRule === opt.k && s.allocTxtActive]}>{opt.l}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    )}
                  </View>
                </View>
              )}
            </View>

            {/* House-by-House Cards */}
            {rows.map(({ u, b }) => {
              const isVacant = u.occupancy === 'vacant';
              const hasPower = (u.billables || []).some(
                (r) => r.kind === 'metered_power' && r.enabled
              );
              return (
                <View key={u.id} style={s.card}>
                  {/* Row 1: Unit name + Call + Total */}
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
                          <Text style={s.cardTitle}>
                            {isVacant ? 'Vacant House' : u.tenantName}
                          </Text>
                          {u.tenantSlipShared && !isVacant && (
                            <StatusPill label="Sent" tone="success" />
                          )}
                          {u.occupancy === 'on_notice' && (
                            <StatusPill label="Vacating" tone="vacating" />
                          )}
                        </View>
                        <Text style={s.muted}>
                          {isVacant
                            ? 'Vacant · Available to let'
                            : (u.tierName || 'Tenant') + ' · Tap for history →'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      {!isVacant && u.tenantPhone ? (
                        <TouchableOpacity
                          style={s.unitCallBtn}
                          onPress={() => dialPhone(u.tenantPhone, u.tenantName)}
                        >
                          <MaterialIcons name="phone" size={16} color="#1D4ED8" />
                        </TouchableOpacity>
                      ) : null}
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={s.cardTitle}>{fmtKES(b.totalBillable)}</Text>
                        <Text style={[s.muted, { fontSize: 10 }]}>Total bill</Text>
                      </View>
                    </View>
                  </View>

                  {/* Row 2: Water box with ± stepper */}
                  <View style={s.meterBox}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>
                        Water Used:{' '}
                        <Text style={{ color: '#059669', fontVariant: ['tabular-nums'] }}>
                          {b.waterUsed} units
                        </Text>{' '}
                        ({fmtKES(b.waterCharge)})
                      </Text>
                      <Text style={s.muted}>Previous: {u.waterPrev} units</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#64748B' }}>
                        CURRENT UNITS
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                        <TouchableOpacity style={s.stepBtn} onPress={() => ws.updateUnit(u.id, { waterCurr: Math.max(0, (u.waterCurr || 0) - 1) })}>
                          <Text style={s.stepBtnTxt}>-</Text>
                        </TouchableOpacity>
                        <TextInput
                          style={s.readingInput}
                          keyboardType="numeric"
                          value={String(u.waterCurr || 0)}
                          onChangeText={(v) =>
                            ws.updateUnit(u.id, { waterCurr: Math.max(0, parseFloat(v) || 0) })
                          }
                        />
                        <TouchableOpacity style={s.stepBtn} onPress={() => ws.updateUnit(u.id, { waterCurr: (u.waterCurr || 0) + 1 })}>
                          <Text style={s.stepBtnTxt}>+</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={[
                        s.photoBtn,
                        u.meterPhotoVerified && { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
                      ]}
                      onPress={() => captureMeterProof(u.id)}
                    >
                      <MaterialIcons
                        name="photo-camera"
                        size={15}
                        color={u.meterPhotoVerified ? '#059669' : '#475569'}
                      />
                      <Text
                        style={[
                          s.photoBtnTxt,
                          u.meterPhotoVerified && { color: '#059669' },
                        ]}
                      >
                        {u.meterPhotoVerified ? 'OK' : 'Photo'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Electricity section (if metered_power billable enabled) */}
                  {hasPower && (
                    <View style={s.powerRow}>
                      <MaterialIcons name="bolt" size={14} color="#D97706" />
                      <Text style={[s.muted, { flex: 1 }]}>
                        Electricity (Prev {u.powerPrev} â†' Used {b.powerUsed} kWh)
                      </Text>
                      <TextInput
                        style={s.powerInput}
                        keyboardType="numeric"
                        value={String(u.powerCurr || 0)}
                        onChangeText={(v) =>
                          ws.updateUnit(u.id, { powerCurr: Math.max(0, parseFloat(v) || 0) })
                        }
                      />
                    </View>
                  )}

                  {/* Garbage & Service + Repair recharge summary line */}
                  <View style={s.serviceRow}>
                    <Text style={s.serviceLineTxt}>
                      Service & Garbage:{' '}
                      <Text style={s.serviceLtBold}>{fmtKES(b.fixedBillablesTotal)}</Text>
                      {b.lorryCharge > 0 && (
                        <Text style={[s.repairLine, { color: '#1D4ED8' }]}>
                          {'  '}{'·'}{' +'}Lorry {fmtKES(b.lorryCharge)}
                        </Text>
                      )}
                      {b.tenantRepairRecharge > 0 && (
                        <Text style={s.repairLine}>
                          {'  '}{'·'}{' +'}Repair {fmtKES(b.tenantRepairRecharge)}
                        </Text>
                      )}
                    </Text>
                  </View>

                  {/* Per-unit reconciliation card (occupied only) */}
                  {!isVacant && (
                    <View style={s.reconCard}>
                      <Text style={s.reconCardTitle}>Officer Billable Breakdown</Text>
                      <View style={s.reconLine}>
                        <Text style={s.reconLabel}>Service Charge</Text>
                        <Text style={s.reconAmt}>{fmtKES(b.fixedBillablesTotal)}</Text>
                      </View>
                      <View style={s.reconLine}>
                        <Text style={s.reconLabel}>Water{b.lorryCharge > 0 ? ` + Lorry (${lorryAllocationLabel})` : ''}</Text>
                        <Text style={s.reconAmt}>{fmtKES(b.waterCharge + b.lorryCharge)}</Text>
                      </View>
                      {b.powerCharge > 0 && (
                        <View style={s.reconLine}>
                          <Text style={s.reconLabel}>Electricity</Text>
                          <Text style={s.reconAmt}>{fmtKES(b.powerCharge)}</Text>
                        </View>
                      )}
                      {b.tenantRepairRecharge > 0 && (() => {
                        const tenantRepairs = (ws.repairs || []).filter(
                          (r) => r.propertyId === u.propertyId && r.unitCode === u.unitCode && r.costBearer === 'tenant_recharge' && r.status !== 'reported'
                        );
                        return (
                          <View style={s.reconLine}>
                            <Text style={s.reconLabel}>
                              Tenant Repairs{tenantRepairs.length > 0 ? ` (${tenantRepairs.map((r) => r.workOrderNo).join(', ')})` : ''}
                            </Text>
                            <Text style={[s.reconAmt, { color: '#92400E' }]}>{fmtKES(b.tenantRepairRecharge)}</Text>
                          </View>
                        );
                      })()}
                      <View style={[s.reconLine, s.reconTotal]}>
                        <Text style={s.reconTotalLabel}>Total Officer Billable</Text>
                        <Text style={s.reconTotalAmt}>{fmtKES(b.totalBillable)}</Text>
                      </View>
                    </View>
                  )}

                  {/* Anomaly Badge */}
                  {b.anomaly && (
                    <View style={s.anomalyBadge}>
                      <MaterialIcons name="warning" size={14} color="#92400E" />
                      <Text style={s.anomalyTxt}>{anomalyText(b.anomaly)}</Text>
                    </View>
                  )}

                  {/* Action Row: Bill PDF | WhatsApp | Email */}
                  {!isVacant && (
                    <View style={s.rowGap}>
                      <TouchableOpacity
                        style={s.chipDark}
                        onPress={() =>
                          setExportPayload({
                            kind: 'tenant_slip',
                            property: activeProp,
                            unit: u,
                            repairs: ws.repairs,
                            period: PERIOD,
                            contacts: ws.contacts,
                            onMarkedShared: (uid) =>
                              ws.updateUnit(uid, { tenantSlipShared: true }),
                          })
                        }
                      >
                        <MaterialIcons name="picture-as-pdf" size={13} color="#FFFFFF" />
                        <Text style={s.chipDarkTxt}>Bill PDF</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={s.chipGreen}
                        onPress={() => {
                          ws.updateUnit(u.id, { tenantSlipShared: true });
                          openWhatsApp(
                            u.tenantPhone,
                            `Hello ${u.tenantName}, your ${PERIOD} bill for House ${u.unitCode} (${activeProp.name}) is ${fmtKES(b.totalBillable)} (Water: ${b.waterUsed} units). Paybill ${activeProp.collectionPaybill}, Account ${activeProp.codePrefix}-${u.unitCode}.`
                          );
                        }}
                      >
                        <FontAwesome5 name="whatsapp" size={13} color="#FFFFFF" />
                        <Text style={s.chipGreenTxt}>WhatsApp</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={s.chipGray}
                        onPress={() => {
                          ws.updateUnit(u.id, { tenantSlipShared: true });
                          openEmail(
                            u.tenantEmail,
                            `${activeProp.name} - House ${u.unitCode} Bill (${PERIOD})`,
                            `Dear ${u.tenantName},\n\nYour ${PERIOD} bill is ${fmtKES(b.totalBillable)} (Water used: ${b.waterUsed} units).\nPaybill: ${activeProp.collectionPaybill}\nAccount: ${activeProp.codePrefix}-${u.unitCode}`
                          );
                        }}
                      >
                        <MaterialIcons name="email" size={13} color="#0F172A" />
                        <Text style={s.chipGrayTxt}>Email</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>

          {/* â"€â"€ Pinned Save & Submit Footer â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€ */}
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
              onPress={() =>
                setExportPayload({
                  kind: 'mgmt_excel',
                  property: activeProp,
                  units: propUnits,
                  repairs: ws.repairs,
                  period: PERIOD,
                  contacts: ws.contacts,
                  onMarkedExported: (pid) =>
                    ws.updateProperty(pid, {
                      cycleStatus: 'exported_to_agent',
                      lastExportedAt: 'Just now',
                    }),
                })
              }
            >
              <MaterialIcons name="grid-on" size={16} color="#FFFFFF" />
              <Text style={s.btnSaveSubmitTxt}>Officer Sheet</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
          SAVE & SUBMIT MODAL
          â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      <Modal
        visible={submitModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSubmitModalOpen(false)}
      >
        <View style={s.modalBg}>
          <View style={s.modalSheet}>
            {/* Header */}
            <View style={s.rowBetween}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.modalEyebrow}>
                  {activeProp.name} Â· {PERIOD}
                </Text>
                <Text style={s.modalTitle}>
                  Save & Submit {occupiedRows.length} Tenant Bills
                </Text>
              </View>
              <TouchableOpacity
                style={s.modalCloseBtn}
                onPress={() => setSubmitModalOpen(false)}
              >
                <MaterialIcons name="close" size={16} color="#0F172A" />
              </TouchableOpacity>
            </View>

            {/* Summary card */}
            <View style={s.modalSummary}>
              <View style={s.rowBetween}>
                <Text style={s.modalSummaryLabel}>Occupied Houses Ready:</Text>
                <Text style={s.modalSummaryVal}>{occupiedRows.length} tenants</Text>
              </View>
              <View style={s.rowBetween}>
                <Text style={s.modalSummaryLabel}>Total Water + Applicable Charges:</Text>
                <Text style={[s.modalSummaryVal, { color: '#059669' }]}>{fmtKES(grandTotal)}</Text>
              </View>
              <View style={s.rowBetween}>
                <Text style={s.modalSummaryLabel}>Assigned Field Officer:</Text>
                <Text style={s.modalSummaryVal}>{activeProp.fieldOfficerName}</Text>
              </View>
            </View>

            {/* Primary CTA */}
            <TouchableOpacity
              style={[s.btnSaveSubmit, { height: 48, flex: 0, marginTop: 4 }]}
              onPress={() => {
                ws.saveMonthlyBillingRun(activeProp, PERIOD, true, true);
                setSubmitModalOpen(false);
                setMode('repository');
              }}
            >
              <FontAwesome5 name="whatsapp" size={16} color="#FFFFFF" />
              <Text style={s.btnSaveSubmitTxt}>Save, WhatsApp All Tenants & Send to Officer</Text>
            </TouchableOpacity>

            {/* Secondary 2-col row */}
            <View style={[s.rowGap, { marginTop: 8 }]}>
              <TouchableOpacity
                style={[s.btnDark, { flex: 1 }]}
                onPress={() => {
                  ws.saveMonthlyBillingRun(activeProp, PERIOD, true, false);
                  setSubmitModalOpen(false);
                }}
              >
                <Text style={s.btnSaveSubmitTxt}>Save & WhatsApp Tenants</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.chipGray, { flex: 1, height: 42 }]}
                onPress={() => {
                  ws.saveMonthlyBillingRun(activeProp, PERIOD, false, false);
                  setSubmitModalOpen(false);
                  setMode('repository');
                }}
              >
                <Text style={s.chipGrayTxt}>Save to Archive Only</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* V3ExportsModal â€" all 4 export paths */}
      <V3ExportsModal payload={exportPayload} onClose={() => setExportPayload(null)} />

      <V3SideDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        navigation={navigation}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, paddingBottom: 28, gap: 12 },

  // Empty state
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  emptySub: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 260,
    lineHeight: 18,
  },
  emptyBtn: {
    marginTop: 16,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  emptyBtnTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },

  // Mode switcher
  modeBarWrap: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modeBar: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  modeBtnDark: { backgroundColor: '#0F172A' },
  modeBtnGreen: { backgroundColor: '#059669' },
  modeTxt: { fontSize: 12, fontWeight: '800', color: '#475569' },
  modeTxtActive: { color: '#FFFFFF' },

  // Pills
  pill: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  pillTxt: { fontSize: 11.5, fontWeight: '800', color: '#475569' },
  pillTxtActive: { color: '#FFFFFF' },

  // Search
  searchBox: {
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: '#0F172A' },

  // Obsidian card
  obsidian: { backgroundColor: '#0B1526', borderRadius: 20, padding: 15, gap: 2 },
  eyebrow: { fontSize: 10, fontWeight: '800', color: '#34D399', letterSpacing: 0.5 },
  obsSub: { fontSize: 11.5, color: '#CBD5E1', marginTop: 2 },
  obsBig: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  obsCallBtn: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.15)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  obsSendBtn: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  obsCallTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },

  // Card
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  muted: { fontSize: 11.5, color: '#64748B' },
  mutedBold: { fontWeight: '700', color: '#0F172A' },

  // Meter card
  meterExpand: {
    marginTop: 2,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  meterToggleTxt: { fontSize: 12, fontWeight: '800', color: '#1D4ED8' },

  // Unit badge
  unitBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitBadgeTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },

  // Per-unit Call button
  unitCallBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Meter input box
  meterBox: {
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  readingInput: {
    width: 78,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#059669',
    textAlign: 'right',
    paddingHorizontal: 8,
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 10,
  },
  photoBtn: {
    height: 38,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
    marginTop: 10,
  },
  photoBtnTxt: { fontSize: 10.5, fontWeight: '800', color: '#475569' },

  // Electricity row
  powerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  powerInput: {
    width: 78,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    textAlign: 'right',
    paddingHorizontal: 8,
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },

  // Service & charges summary
  serviceRow: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  serviceLineTxt: { fontSize: 11, color: '#64748B' },
  serviceLtBold: { fontWeight: '700', color: '#334155' },
  repairLine: { fontSize: 11, fontWeight: '700', color: '#B45309' },

  // Anomaly badge
  anomalyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  anomalyTxt: { fontSize: 11, fontWeight: '600', color: '#92400E', flex: 1 },

  // Action chips
  chipDark: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  chipDarkTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  chipGreen: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  chipGreenTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  chipGray: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  chipGrayTxt: { color: '#0F172A', fontSize: 11.5, fontWeight: '800' },

  // Footer
  footerBar: {
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    flexDirection: 'row',
    gap: 8,
  },
  btnSaveSubmit: {
    height: 46,
    borderRadius: 13,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnDark: {
    height: 42,
    borderRadius: 13,
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnOfficerFooter: {
    height: 46,
    borderRadius: 13,
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnSaveSubmitTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },

  // Modal
  modalBg: { flex: 1, backgroundColor: 'rgba(10,17,30,0.6)', justifyContent: 'flex-end' },
  modalSheet: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    gap: 10,
  },
  modalEyebrow: { fontSize: 10.5, fontWeight: '800', color: '#059669', textTransform: 'uppercase' },
  modalTitle: { fontSize: 15.5, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSummary: {
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  modalSummaryLabel: { fontSize: 12, color: '#334155' },
  modalSummaryVal: { fontSize: 12, fontWeight: '700', color: '#0F172A' },

  // Repository
  repoSummaryEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#34D399',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  repoBillsBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  repoBillsBadgeTxt: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  repoBreakLabel: { fontSize: 10.5, color: '#94A3B8' },
  repoBreakAmt: { fontSize: 11, fontWeight: '700', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  repoGroupHeader: {
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    flexWrap: 'wrap',
  },
  repoGroupTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  repoSheetBtn: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 8,
  },
  repoSheetBtnTxt: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  repoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  unitMini: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitMiniTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  repoName: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  repoAmt: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  pdfMini: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfMiniTxt: { fontSize: 11, fontWeight: '800', color: '#0F172A' },
  repoWaBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Generic layout helpers
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6 },

  // Shared inputs
  input: {
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 4,
  },

  // Variance badge (master meter)
  varianceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    marginTop: 6,
  },
  varianceTxt: { fontSize: 11, fontWeight: '600', color: '#991B1B', flex: 1 },

  // Add lorry delivery button
  addLorryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  addLorryTxt: { fontSize: 12, fontWeight: '700', color: '#1D4ED8' },

  // Lorry delivery form
  lorryForm: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
    marginTop: 8,
  },
  lorryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  // Allocation rule pills
  allocBtn: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  allocBtnActive: {
    borderColor: '#3B82F6',
    backgroundColor: '#EFF6FF',
  },
  allocTxt: { fontSize: 10.5, fontWeight: '600', color: '#64748B', textAlign: 'center' },
  allocTxtActive: { color: '#1D4ED8' },

  // ± stepper buttons
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnTxt: { fontSize: 18, fontWeight: '700', color: '#0F172A', lineHeight: 20 },

  // Officer billable reconciliation card
  reconCard: {
    marginTop: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  reconCardTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#059669',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  reconLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reconLabel: { fontSize: 12, color: '#475569' },
  reconAmt: { fontSize: 12, fontWeight: '700', color: '#0F172A', fontVariant: ['tabular-nums'] },
  reconTotal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  reconTotalLabel: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  reconTotalAmt: {
    fontSize: 14,
    fontWeight: '800',
    color: '#059669',
    fontVariant: ['tabular-nums'],
  },
});
