import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  StyleSheet,
} from 'react-native';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { computeV3UnitBilling, fmtKES } from '../../data/v3SeedData';
import { dialPhone, shareTenantBillPdf, shareSavedUnitBillPdf } from '../../utils/v3Exports';
import V3TopBar from '../../components/V3TopBar';
import V3ExportsModal from '../../components/V3ExportsModal';

// ─── Status pill ─────────────────────────────────────────────────────────────
function StatusPill({ label, tone, dot }) {
  const cfg = {
    success: { bg: '#F0FDF4', border: '#BBF7D0', txt: '#065F46', dot: '#059669' },
    warning: { bg: '#FFFBEB', border: '#FDE68A', txt: '#92400E', dot: '#D97706' },
    neutral: { bg: '#F1F5F9', border: '#E2E8F0', txt: '#475569', dot: '#94A3B8' },
  };
  const c = cfg[tone] || cfg.neutral;
  return (
    <View style={[s.pill, { backgroundColor: c.bg, borderColor: c.border }]}>
      {dot && <View style={[s.pillDot, { backgroundColor: c.dot }]} />}
      <Text style={[s.pillTxt, { color: c.txt }]}>{label}</Text>
    </View>
  );
}

export default function V3TenantOverviewScreen({ route, navigation }) {
  const ws = useV3Workspace();
  const currentPeriod = new Date().toLocaleDateString('en-KE', { month: 'long', year: 'numeric' });
  const unitId = route?.params?.unitId;
  const unit = ws.allUnits.find((u) => u.id === unitId) || ws.units[0];
  const property = unit ? ws.allProperties.find((p) => p.id === unit.propertyId) : null;

  // Sheet state
  const [sheet, setSheet] = useState(null); // 'notice' | 'move_in' | 'move_out' | 'specifics' | 'charges'

  // V3ExportsModal payload
  const [exportPayload, setExportPayload] = useState(null);

  // Save toast
  const [saveMsg, setSaveMsg] = useState(null);

  // Sheet A — Notice to Vacate
  const [vacateDate, setVacateDate] = useState('30 Dec 2026');
  const [vacateNotes, setVacateNotes] = useState(
    'Tenant informed caretaker of plan to vacate; schedule house inspection & closing water reading.'
  );

  // Sheet B — Move-In
  const [miName, setMiName] = useState('');
  const [miPhone, setMiPhone] = useState('+254');
  const [miEmail, setMiEmail] = useState('');
  const [miDate, setMiDate] = useState('01 Dec 2026');
  const [miWater, setMiWater] = useState('');
  const [miNotes, setMiNotes] = useState('Keys handed over; opening water reading verified at meter.');

  // Sheet C — Move-Out
  const [moWater, setMoWater] = useState('');
  const [moNotes, setMoNotes] = useState('Keys returned to caretaker; closing water units recorded.');

  // Sheet D — Edit Specifics
  const [spName, setSpName] = useState('');
  const [spPhone, setSpPhone] = useState('');
  const [spEmail, setSpEmail] = useState('');
  const [spTier, setSpTier] = useState('');
  const [spFloor, setSpFloor] = useState('');
  const [spSerial, setSpSerial] = useState('');
  const [spParking, setSpParking] = useState('');
  const [spRent, setSpRent] = useState('');

  // Sheet E — Charges
  const [customLabel, setCustomLabel] = useState('');
  const [customAmt, setCustomAmt] = useState('');

  if (!unit || !property) {
    return (
      <View style={s.root}>
        <V3TopBar title="House Overview" showBack onBackPress={() => navigation.goBack()} />
        <View style={{ padding: 24 }}>
          <Text style={s.cardTitle}>House not found</Text>
        </View>
      </View>
    );
  }

  const currentBill = computeV3UnitBilling(unit, property, ws.repairs);
  const isVacant = unit.occupancy === 'vacant';
  const isOnNotice = unit.occupancy === 'on_notice';

  const pastBills = ws.billingRuns
    .filter((r) => r.propertyId === property.id)
    .sort((a, b) => b.sortOrder - a.sortOrder)
    .map((run) => ({
      run,
      bill: (run.unitBills || []).find(
        (b) => b.unitId === unit.id || b.unitCode === unit.unitCode
      ),
    }))
    .filter((x) => Boolean(x.bill));

  const unitRepairs = ws.repairs.filter(
    (r) => r.propertyId === property.id && r.unitCode === unit.unitCode
  );

  const unitEvents = (ws.occupancyEvents || []).filter((e) => e.unitId === unit.id);
  const latestEvent = unitEvents[0] || null;

  const openSpecificsEditor = () => {
    setSpName(unit.tenantName || '');
    setSpPhone(unit.tenantPhone || '+254');
    setSpEmail(unit.tenantEmail || '');
    setSpTier(unit.tierName || '');
    setSpFloor(unit.floorLabel || '1st Floor');
    setSpSerial(unit.waterMeterSerial || `WM-${unit.unitCode}`);
    setSpParking(unit.parkingSlot || 'None');
    setSpRent(String(unit.baseRentRef || 0));
    setSheet('specifics');
  };

  const openExport = (payload) => setExportPayload(payload);

  const flashSave = (msg) => {
    setSaveMsg(msg);
    setTimeout(() => setSaveMsg(null), 2200);
  };

  // After occupancy event: open export immediately (replaces the old Alert approach)
  const saveOccupancyAndExport = (eventInput, unitPatch) => {
    const ev = ws.recordOccupancyEvent(eventInput, unitPatch);
    openExport({
      kind: 'occupancy_notice',
      event: ev,
      onMarkedSentToOfficer: (evId) => {
        ws.markOccupancySent(evId);
        ws.updateUnit(unit.id, { officerNotifiedOfOccupancy: true });
      },
    });
  };

  return (
    <View style={s.root}>
      {/* ── Top Bar ─────────────────────────────────────────────────────────── */}
      <V3TopBar
        title={`House ${unit.unitCode} · ${isVacant ? 'Vacant' : unit.tenantName}`}
        subtitle={`${property.name} · Acct ${property.codePrefix}-${unit.unitCode}`}
        showBack
        onBackPress={() => navigation.goBack()}
        rightAction={
          <TouchableOpacity style={s.editBtn} onPress={openSpecificsEditor}>
            <MaterialIcons name="edit" size={14} color="#0F172A" />
            <Text style={s.editBtnTxt}>Edit</Text>
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={s.scroll}>

        {/* ── 1. TENANT & OCCUPANCY HERO CARD ─────────────────────────────── */}
        <View style={s.obsidian}>
          <View style={s.rowBetween}>
            <View style={{ flex: 1 }}>
              {/* Account code badge */}
              <View style={s.acctBadgeRow}>
                <View style={s.acctBadge}>
                  <Text style={s.acctBadgeTxt}>
                    {property.codePrefix}-{unit.unitCode}
                  </Text>
                </View>
                <StatusPill
                  label={
                    isOnNotice
                      ? `Vacating ${unit.plannedMoveOutDate || 'Soon'}`
                      : isVacant
                      ? 'Vacant House'
                      : 'Occupied'
                  }
                  tone={isOnNotice ? 'warning' : isVacant ? 'neutral' : 'success'}
                  dot
                />
              </View>
              <Text style={s.heroName}>{isVacant ? 'No Current Tenant' : unit.tenantName}</Text>
              {!isVacant && (
                <Text style={s.heroSub}>
                  {unit.tenantPhone}
                  {unit.moveInDate ? ` · Moved in ${unit.moveInDate}` : ''}
                </Text>
              )}
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={s.novLabel}>NOV BILL</Text>
              <Text style={s.heroAmt}>{fmtKES(currentBill.totalBillable)}</Text>
            </View>
          </View>

          {!isVacant ? (
            <View style={s.rowGap}>
              <TouchableOpacity
                style={s.heroBtn}
                onPress={() => dialPhone(unit.tenantPhone, unit.tenantName)}
              >
                <MaterialIcons name="phone" size={14} color="#93C5FD" />
                <Text style={s.heroBtnTxt}>Call</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.heroBtn, { backgroundColor: '#059669' }]}
                onPress={() => {
                  ws.updateUnit(unit.id, { tenantSlipShared: true });
                  shareTenantBillPdf({
                    property,
                    unit,
                    repairs: ws.repairs,
                    period: currentPeriod,
                    contacts: ws.contacts,
                  });
                }}
              >
                <FontAwesome5 name="whatsapp" size={14} color="#FFFFFF" />
                <Text style={s.heroBtnTxt}>WhatsApp</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.heroBtn, { backgroundColor: '#FFFFFF' }]}
                onPress={() =>
                  openExport({
                    kind: 'tenant_slip',
                    property,
                    unit,
                    repairs: ws.repairs,
                    period: currentPeriod,
                    contacts: ws.contacts,
                    onMarkedShared: (uid) => ws.updateUnit(uid, { tenantSlipShared: true }),
                  })
                }
              >
                <MaterialIcons name="picture-as-pdf" size={14} color="#0F172A" />
                <Text style={[s.heroBtnTxt, { color: '#0F172A' }]}>Bill PDF</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[s.heroBtn, { backgroundColor: '#059669', height: 44 }]}
              onPress={() => {
                setMiWater(String(unit.waterCurr || 0));
                setSheet('move_in');
              }}
            >
              <MaterialIcons name="person-add" size={16} color="#FFFFFF" />
              <Text style={s.heroBtnTxt}>Move In New Tenant & Notify Field Officer</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ── 2. OCCUPANCY & FIELD OFFICER SYNC CARD ──────────────────────── */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Occupancy & Field Officer Sync</Text>
          <Text style={s.muted}>
            Field Officer: <Text style={{ fontWeight: '800' }}>{property.fieldOfficerName}</Text>{' '}
            ({property.managingAgentName})
          </Text>

          {isOnNotice && (
            <View style={s.amberBox}>
              <View style={s.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={s.amberTitle}>
                    Vacate Notice Active · Leaving {unit.plannedMoveOutDate || 'Soon'}
                  </Text>
                  <Text style={s.amberTxt}>{unit.vacateReason || 'Notice recorded on site.'}</Text>
                </View>
                <StatusPill
                  label={unit.officerNotifiedOfOccupancy ? 'Officer Informed' : 'Notify Officer'}
                  tone={unit.officerNotifiedOfOccupancy ? 'success' : 'warning'}
                />
              </View>
              {latestEvent && (
                <TouchableOpacity
                  style={s.sendNoticeBtn}
                  onPress={() =>
                    openExport({
                      kind: 'occupancy_notice',
                      event: latestEvent,
                      onMarkedSentToOfficer: (evId) => {
                        ws.markOccupancySent(evId);
                        ws.updateUnit(unit.id, { officerNotifiedOfOccupancy: true });
                      },
                    })
                  }
                >
                  <MaterialIcons name="send" size={14} color="#FFFFFF" />
                  <Text style={s.sendNoticeTxt}>
                    Send Vacate Notice to {property.fieldOfficerName.split(' ')[0]}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <View style={[s.rowGap, { marginTop: 10 }]}>
            {!isVacant && !isOnNotice && (
              <TouchableOpacity style={s.amberBtn} onPress={() => setSheet('notice')}>
                <MaterialIcons name="event" size={14} color="#92400E" />
                <Text style={s.amberBtnTxt}>Give Vacate Notice</Text>
              </TouchableOpacity>
            )}
            {!isVacant && (
              <TouchableOpacity
                style={[s.redBtn, isOnNotice && { flex: 1 }]}
                onPress={() => {
                  setMoWater(String(unit.waterCurr || 0));
                  setSheet('move_out');
                }}
              >
                <MaterialIcons name="exit-to-app" size={14} color="#B91C1C" />
                <Text style={s.redBtnTxt}>Record Move-Out & Closing Meter</Text>
              </TouchableOpacity>
            )}
          </View>

          {!isVacant && (
            <TouchableOpacity
              style={[s.grayBtn, { marginTop: 8 }]}
              onPress={() => {
                setMiWater(String(unit.waterCurr || 0));
                setSheet('move_in');
              }}
            >
              <MaterialIcons name="how-to-reg" size={14} color="#059669" />
              <Text style={s.grayBtnTxt}>Replace with New Incoming Tenant</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ── 3. HOUSE SPECIFICS & APPLICABLE MONTHLY CHARGES ─────────────── */}
        <View style={s.card}>
          <View style={s.rowBetween}>
            <Text style={s.cardTitle}>House Specifics & Charges</Text>
            <TouchableOpacity style={s.bluePill} onPress={() => setSheet('charges')}>
              <MaterialIcons name="tune" size={12} color="#1D4ED8" />
              <Text style={s.bluePillTxt}>Edit Charges</Text>
            </TouchableOpacity>
          </View>

          <View style={s.specGrid}>
            <View style={s.specCell}>
              <Text style={s.specLabel}>HOUSE TYPE & FLOOR</Text>
              <Text style={s.specVal}>{unit.tierName}</Text>
              <Text style={s.muted}>{unit.floorLabel || 'Standard Floor'}</Text>
            </View>
            <View style={s.specCell}>
              <Text style={s.specLabel}>WATER METER</Text>
              <Text style={s.specVal}>{unit.waterMeterSerial || `WM-${unit.unitCode}`}</Text>
              <Text style={s.muted}>Current: {unit.waterCurr} units</Text>
            </View>
            <View style={s.specCell}>
              <Text style={s.specLabel}>PARKING SLOT</Text>
              <Text style={s.specVal}>{unit.parkingSlot || 'None'}</Text>
            </View>
            <View style={s.specCell}>
              <Text style={s.specLabel}>REFERENCE RENT</Text>
              <Text style={s.specVal}>{fmtKES(unit.baseRentRef)}</Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {(unit.billables || [])
              .filter((b) => b.enabled !== false)
              .map((b) => (
                <View key={b.id} style={s.ruleTag}>
                  <Text style={s.ruleTagTxt}>
                    {b.label}:{' '}
                    {b.kind === 'fixed'
                      ? fmtKES(b.amount)
                      : `KES ${b.amount}/${b.unitLabel || 'units'}`}
                  </Text>
                </View>
              ))}
          </View>
        </View>

        {/* ── 4. BILLING HISTORY ───────────────────────────────────────────── */}
        <View style={s.card}>
          <Text style={s.cardTitle}>
            Billing History ({pastBills.length + (isVacant ? 0 : 1)} Months)
          </Text>
          <Text style={s.muted}>Tap any month to open PDF or resend on WhatsApp</Text>

          {/* Current active month */}
          {!isVacant && (
            <View style={[s.histRow, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={s.histPeriod}>{currentPeriod}</Text>
                  <StatusPill
                    label={unit.tenantSlipShared ? 'Sent' : 'Current'}
                    tone={unit.tenantSlipShared ? 'success' : 'warning'}
                  />
                </View>
                <Text style={s.muted}>
                  Water: {currentBill.waterUsed} units ({unit.waterPrev}→{unit.waterCurr})
                  {currentBill.tenantRepairRecharge > 0
                    ? ` · +Repair ${fmtKES(currentBill.tenantRepairRecharge)}`
                    : ''}
                </Text>
              </View>
              <Text style={s.histAmt}>{fmtKES(currentBill.totalBillable)}</Text>
              <TouchableOpacity
                style={s.pdfMini}
                onPress={() =>
                  openExport({
                    kind: 'tenant_slip',
                    property,
                    unit,
                    repairs: ws.repairs,
                    period: currentPeriod,
                    contacts: ws.contacts,
                    onMarkedShared: (uid) => ws.updateUnit(uid, { tenantSlipShared: true }),
                  })
                }
              >
                <Text style={s.pdfMiniTxt}>PDF</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Past archived months */}
          {pastBills.map(({ run, bill }) => (
            <View key={bill.id} style={s.histRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.histPeriod}>{run.period}</Text>
                <Text style={s.muted}>
                  {bill.tenantName} · Water: {bill.waterUsed} units ({bill.waterPrev}→
                  {bill.waterCurr})
                </Text>
              </View>
              <Text style={s.histAmt}>{fmtKES(bill.totalBill)}</Text>
              <TouchableOpacity
                style={[s.pdfMini, { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }]}
                onPress={() => openExport({ kind: 'saved_unit_bill', run, bill })}
              >
                <Text style={[s.pdfMiniTxt, { color: '#0F172A' }]}>PDF</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.pdfMini, { backgroundColor: '#059669' }]}
                onPress={() => shareSavedUnitBillPdf(run, bill, bill.tenantPhone || unit.tenantPhone)}
              >
                <Text style={s.pdfMiniTxt}>WA</Text>
              </TouchableOpacity>
            </View>
          ))}

          {/* Empty state: vacant with no past bills */}
          {isVacant && pastBills.length === 0 && (
            <Text style={[s.muted, { textAlign: 'center', paddingVertical: 8 }]}>
              No past bills recorded for this house yet.
            </Text>
          )}
        </View>

        {/* ── 5. HOUSE REPAIR HISTORY ──────────────────────────────────────── */}
        <View style={s.card}>
          <View style={s.rowBetween}>
            <Text style={s.cardTitle}>House Repairs ({unitRepairs.length})</Text>
            <TouchableOpacity
              style={s.iconTextBtn}
              onPress={() =>
                navigation.navigate('Maintenance', {
                  openNew: true,
                  propertyId: property.id,
                  unitCode: unit.unitCode,
                })
              }
            >
              <MaterialIcons name="build" size={13} color="#059669" />
              <Text style={s.linkTxt}>+ Report Issue</Text>
            </TouchableOpacity>
          </View>

          {unitRepairs.length === 0 ? (
            <Text style={s.muted}>No open or recent repairs on House {unit.unitCode}.</Text>
          ) : (
            unitRepairs.map((r) => (
              <View key={r.id} style={s.histRow}>
                <View style={{ flex: 1 }}>
                  <View style={s.rowBetween}>
                    <Text style={s.muted}>{r.workOrderNo}</Text>
                    <StatusPill
                      label={
                        r.costBearer === 'tenant_recharge' ? 'Billed to Tenant' : 'Landlord'
                      }
                      tone={r.costBearer === 'tenant_recharge' ? 'warning' : 'neutral'}
                    />
                  </View>
                  <Text style={s.histPeriod}>{r.title}</Text>
                </View>
                <Text style={[s.histAmt, { color: '#059669' }]}>
                  {fmtKES(r.estimatedOrApprovedCost)}
                </Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* ── Save toast ───────────────────────────────────────────────────────── */}
      {saveMsg ? (
        <View style={s.toast}>
          <MaterialIcons name="check-circle" size={15} color="#34D399" />
          <Text style={s.toastTxt}>{saveMsg}</Text>
        </View>
      ) : null}

      {/* ── V3ExportsModal ───────────────────────────────────────────────────── */}
      <V3ExportsModal payload={exportPayload} onClose={() => setExportPayload(null)} />

      {/* ── BOTTOM SHEET MODALS (A-E) ─────────────────────────────────────── */}
      <Modal
        visible={Boolean(sheet)}
        transparent
        animationType="slide"
        onRequestClose={() => setSheet(null)}
      >
        <View style={s.modalBg}>
          <View style={s.modalSheet}>

            {/* ─── SHEET A: RECORD NOTICE TO VACATE ───────────────────────── */}
            {sheet === 'notice' && (
              <>
                <View style={s.sheetHeader}>
                  <View>
                    <Text style={s.sheetEyebrowAmber}>
                      House {unit.unitCode} · {unit.tenantName}
                    </Text>
                    <Text style={s.sheetTitle}>Record Notice to Vacate</Text>
                  </View>
                  <TouchableOpacity style={s.closeCircle} onPress={() => setSheet(null)}>
                    <MaterialIcons name="close" size={18} color="#0F172A" />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  style={{ maxHeight: 440 }}
                  contentContainerStyle={{ gap: 10, paddingVertical: 10 }}
                >
                  <Text style={s.inputLabel}>Planned Move-Out Date</Text>
                  <TextInput
                    style={s.input}
                    value={vacateDate}
                    onChangeText={setVacateDate}
                  />
                  <Text style={s.inputLabel}>Note for Field Officer & Landlord</Text>
                  <TextInput
                    style={[s.input, { height: 72 }]}
                    multiline
                    value={vacateNotes}
                    onChangeText={setVacateNotes}
                  />

                  <TouchableOpacity
                    style={s.primaryBtn}
                    onPress={() => {
                      setSheet(null);
                      saveOccupancyAndExport(
                        {
                          propertyId: property.id,
                          propertyName: property.name,
                          codePrefix: property.codePrefix,
                          fieldOfficerName: property.fieldOfficerName,
                          fieldOfficerPhone: property.agentPhone,
                          fieldOfficerEmail: property.agentBillingEmail,
                          unitId: unit.id,
                          unitCode: unit.unitCode,
                          tierName: unit.tierName,
                          type: 'notice_given',
                          tenantName: unit.tenantName,
                          tenantPhone: unit.tenantPhone,
                          effectiveDate: vacateDate.trim() || '30 Dec 2026',
                          waterReadingUnits: unit.waterCurr,
                          notes: vacateNotes.trim(),
                          recordedBy: `${ws.actorName} (${ws.role})`,
                          recordedRole: ws.role,
                        },
                        {
                          occupancy: 'on_notice',
                          vacateNoticeDate: 'Today',
                          plannedMoveOutDate: vacateDate.trim() || '30 Dec 2026',
                          vacateReason: vacateNotes.trim(),
                          officerNotifiedOfOccupancy: true,
                        }
                      );
                    }}
                  >
                    <FontAwesome5 name="whatsapp" size={16} color="#FFFFFF" />
                    <Text style={s.primaryBtnTxt}>Save Notice & Send to Field Officer</Text>
                  </TouchableOpacity>
                </ScrollView>
              </>
            )}

            {/* ─── SHEET B: MOVE-IN ────────────────────────────────────────── */}
            {sheet === 'move_in' && (
              <>
                <View style={s.sheetHeader}>
                  <View>
                    <Text style={s.sheetEyebrowGreen}>
                      House {unit.unitCode} · New Occupancy
                    </Text>
                    <Text style={s.sheetTitle}>Move In Tenant & Notify Officer</Text>
                  </View>
                  <TouchableOpacity style={s.closeCircle} onPress={() => setSheet(null)}>
                    <MaterialIcons name="close" size={18} color="#0F172A" />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  style={{ maxHeight: 480 }}
                  contentContainerStyle={{ gap: 10, paddingVertical: 10 }}
                >
                  <TextInput
                    style={s.input}
                    value={miName}
                    onChangeText={setMiName}
                    placeholder="New Tenant Full Name"
                    placeholderTextColor="#94A3B8"
                  />

                  {/* Phone + Date — 2-col grid */}
                  <View style={s.twoCol}>
                    <TextInput
                      style={[s.input, s.colHalf]}
                      value={miPhone}
                      onChangeText={setMiPhone}
                      placeholder="+254..."
                      keyboardType="phone-pad"
                    />
                    <TextInput
                      style={[s.input, s.colHalf]}
                      value={miDate}
                      onChangeText={setMiDate}
                      placeholder="Move-In Date"
                    />
                  </View>

                  {/* Email + Opening Water — 2-col grid */}
                  <View style={s.twoCol}>
                    <TextInput
                      style={[s.input, s.colHalf]}
                      value={miEmail}
                      onChangeText={setMiEmail}
                      placeholder="Email (optional)"
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                    <TextInput
                      style={[s.input, s.colHalf]}
                      value={miWater}
                      onChangeText={setMiWater}
                      placeholder="Opening Water (units)"
                      keyboardType="numeric"
                    />
                  </View>

                  {/* Notes textarea */}
                  <TextInput
                    style={[s.input, { height: 64 }]}
                    multiline
                    value={miNotes}
                    onChangeText={setMiNotes}
                    placeholder="Notes (keys, meter verification...)"
                    placeholderTextColor="#94A3B8"
                  />

                  <TouchableOpacity
                    style={[s.primaryBtn, !miName.trim() && { opacity: 0.45 }]}
                    disabled={!miName.trim()}
                    onPress={() => {
                      const openU = parseFloat(miWater) || unit.waterCurr || 0;
                      setSheet(null);
                      saveOccupancyAndExport(
                        {
                          propertyId: property.id,
                          propertyName: property.name,
                          codePrefix: property.codePrefix,
                          fieldOfficerName: property.fieldOfficerName,
                          fieldOfficerPhone: property.agentPhone,
                          fieldOfficerEmail: property.agentBillingEmail,
                          unitId: unit.id,
                          unitCode: unit.unitCode,
                          tierName: unit.tierName,
                          type: 'move_in',
                          tenantName: miName.trim(),
                          tenantPhone: miPhone.trim(),
                          effectiveDate: miDate.trim() || 'Today',
                          waterReadingUnits: openU,
                          notes: miNotes.trim(),
                          recordedBy: `${ws.actorName} (${ws.role})`,
                          recordedRole: ws.role,
                        },
                        {
                          occupancy: 'occupied',
                          tenantName: miName.trim(),
                          tenantPhone: miPhone.trim(),
                          tenantEmail: miEmail.trim(),
                          moveInDate: miDate.trim() || 'Today',
                          openingWaterUnits: openU,
                          waterPrev: openU,
                          waterCurr: openU,
                          vacateNoticeDate: null,
                          plannedMoveOutDate: null,
                          vacateReason: null,
                          officerNotifiedOfOccupancy: true,
                          tenantSlipShared: false,
                        }
                      );
                    }}
                  >
                    <MaterialIcons name="send" size={16} color="#FFFFFF" />
                    <Text style={s.primaryBtnTxt}>Save Move-In & Notify Field Officer</Text>
                  </TouchableOpacity>
                </ScrollView>
              </>
            )}

            {/* ─── SHEET C: COMPLETE MOVE-OUT ──────────────────────────────── */}
            {sheet === 'move_out' && (
              <>
                <View style={s.sheetHeader}>
                  <Text style={s.sheetTitle}>Complete Move-Out (House {unit.unitCode})</Text>
                  <TouchableOpacity style={s.closeCircle} onPress={() => setSheet(null)}>
                    <MaterialIcons name="close" size={18} color="#0F172A" />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  style={{ maxHeight: 380 }}
                  contentContainerStyle={{ gap: 10, paddingVertical: 10 }}
                >
                  <Text style={s.inputLabel}>Final Closing Water Reading (units)</Text>
                  <TextInput
                    style={s.input}
                    value={moWater}
                    onChangeText={setMoWater}
                    keyboardType="numeric"
                  />
                  <TextInput
                    style={[s.input, { height: 64 }]}
                    multiline
                    value={moNotes}
                    onChangeText={setMoNotes}
                    placeholder="Notes..."
                    placeholderTextColor="#94A3B8"
                  />

                  <TouchableOpacity
                    style={[s.primaryBtn, { backgroundColor: '#B91C1C' }]}
                    onPress={() => {
                      const closeU = parseFloat(moWater) || unit.waterCurr || 0;
                      setSheet(null);
                      saveOccupancyAndExport(
                        {
                          propertyId: property.id,
                          propertyName: property.name,
                          codePrefix: property.codePrefix,
                          fieldOfficerName: property.fieldOfficerName,
                          fieldOfficerPhone: property.agentPhone,
                          fieldOfficerEmail: property.agentBillingEmail,
                          unitId: unit.id,
                          unitCode: unit.unitCode,
                          tierName: unit.tierName,
                          type: 'moved_out',
                          tenantName: unit.tenantName || 'Outgoing Tenant',
                          tenantPhone: unit.tenantPhone || '',
                          effectiveDate: 'Today',
                          waterReadingUnits: closeU,
                          notes: moNotes.trim(),
                          recordedBy: `${ws.actorName} (${ws.role})`,
                          recordedRole: ws.role,
                        },
                        {
                          occupancy: 'vacant',
                          vacantSince: new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' }),
                          vacancyStatus: 'not_shared',
                          vacancySharedAt: null,
                          vacancyConfirmedAt: null,
                          tenantName: '',
                          tenantPhone: '',
                          tenantEmail: '',
                          waterPrev: closeU,
                          waterCurr: closeU,
                          plannedMoveOutDate: null,
                          vacateNoticeDate: null,
                          officerNotifiedOfOccupancy: true,
                        }
                      );
                    }}
                  >
                    <MaterialIcons name="exit-to-app" size={16} color="#FFFFFF" />
                    <Text style={s.primaryBtnTxt}>Mark Vacant & Notify Field Officer</Text>
                  </TouchableOpacity>
                </ScrollView>
              </>
            )}

            {/* ─── SHEET D: EDIT SPECIFICS ─────────────────────────────────── */}
            {sheet === 'specifics' && (
              <>
                <View style={s.sheetHeader}>
                  <Text style={s.sheetTitle}>Edit House {unit.unitCode} Specifics</Text>
                  <TouchableOpacity style={s.closeCircle} onPress={() => setSheet(null)}>
                    <MaterialIcons name="close" size={18} color="#0F172A" />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  style={{ maxHeight: 500 }}
                  contentContainerStyle={{ gap: 10, paddingVertical: 10 }}
                >
                  {!isVacant && (
                    <>
                      <TextInput
                        style={s.input}
                        value={spName}
                        onChangeText={setSpName}
                        placeholder="Tenant Name"
                        placeholderTextColor="#94A3B8"
                      />
                      {/* Phone + Email — 2-col grid */}
                      <View style={s.twoCol}>
                        <TextInput
                          style={[s.input, s.colHalf]}
                          value={spPhone}
                          onChangeText={setSpPhone}
                          placeholder="Phone"
                          keyboardType="phone-pad"
                        />
                        <TextInput
                          style={[s.input, s.colHalf]}
                          value={spEmail}
                          onChangeText={setSpEmail}
                          placeholder="Email"
                          autoCapitalize="none"
                          keyboardType="email-address"
                        />
                      </View>
                    </>
                  )}

                  {/* House Type + Floor — 2-col grid */}
                  <View style={s.twoCol}>
                    <TextInput
                      style={[s.input, s.colHalf]}
                      value={spTier}
                      onChangeText={setSpTier}
                      placeholder="House Type (e.g. 2-Bedroom)"
                    />
                    <TextInput
                      style={[s.input, s.colHalf]}
                      value={spFloor}
                      onChangeText={setSpFloor}
                      placeholder="Floor / Wing"
                    />
                  </View>

                  {/* Meter Serial + Parking — 2-col grid */}
                  <View style={s.twoCol}>
                    <TextInput
                      style={[s.input, s.colHalf]}
                      value={spSerial}
                      onChangeText={setSpSerial}
                      placeholder="Water Meter Serial"
                    />
                    <TextInput
                      style={[s.input, s.colHalf]}
                      value={spParking}
                      onChangeText={setSpParking}
                      placeholder="Parking Bay"
                    />
                  </View>

                  <Text style={s.inputLabel}>Reference Monthly Rent (KES)</Text>
                  <TextInput
                    style={s.input}
                    value={spRent}
                    onChangeText={setSpRent}
                    placeholder="Reference Rent (KES)"
                    keyboardType="numeric"
                  />

                  <TouchableOpacity
                    style={s.primaryBtn}
                    onPress={() => {
                      ws.updateUnit(unit.id, {
                        ...(isVacant
                          ? {}
                          : {
                              tenantName: spName.trim() || unit.tenantName,
                              tenantPhone: spPhone.trim(),
                              tenantEmail: spEmail.trim(),
                            }),
                        tierName: spTier.trim() || unit.tierName,
                        floorLabel: spFloor.trim(),
                        waterMeterSerial: spSerial.trim(),
                        parkingSlot: spParking.trim(),
                        baseRentRef: parseFloat(spRent) || unit.baseRentRef,
                      });
                      setSheet(null);
                      flashSave(`Saved House ${unit.unitCode} specifics.`);
                    }}
                  >
                    <Text style={s.primaryBtnTxt}>Save House Specifics</Text>
                  </TouchableOpacity>
                </ScrollView>
              </>
            )}

            {/* ─── SHEET E: EDIT APPLICABLE MONTHLY CHARGES ───────────────── */}
            {sheet === 'charges' && (
              <>
                <View style={s.sheetHeader}>
                  <Text style={s.sheetTitle}>House {unit.unitCode} Applicable Charges</Text>
                  <TouchableOpacity style={s.closeCircle} onPress={() => setSheet(null)}>
                    <MaterialIcons name="close" size={18} color="#0F172A" />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  style={{ maxHeight: 480 }}
                  contentContainerStyle={{ gap: 10, paddingVertical: 10 }}
                >
                  {(unit.billables || []).map((rule) => (
                    <View key={rule.id} style={s.rowBetween}>
                      <TouchableOpacity
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}
                        onPress={() => {
                          const next = (unit.billables || []).map((x) =>
                            x.id === rule.id ? { ...x, enabled: !x.enabled } : x
                          );
                          ws.updateUnit(unit.id, { billables: next });
                        }}
                      >
                        <MaterialIcons
                          name={rule.enabled !== false ? 'check-box' : 'check-box-outline-blank'}
                          size={22}
                          color="#059669"
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>
                            {rule.label}
                          </Text>
                          <Text style={s.muted}>
                            {rule.kind === 'fixed'
                              ? 'Fixed monthly KES'
                              : `KES per ${rule.unitLabel || 'unit'}`}
                          </Text>
                        </View>
                      </TouchableOpacity>
                      <TextInput
                        style={[s.input, { width: 88, textAlign: 'right' }]}
                        value={String(rule.amount || 0)}
                        keyboardType="numeric"
                        editable={rule.enabled !== false}
                        onChangeText={(v) => {
                          const next = (unit.billables || []).map((x) =>
                            x.id === rule.id ? { ...x, amount: parseFloat(v) || 0 } : x
                          );
                          ws.updateUnit(unit.id, { billables: next });
                        }}
                      />
                    </View>
                  ))}

                  {/* Custom charge row */}
                  <View style={[s.rowGap, { borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 10 }]}>
                    <TextInput
                      style={[s.input, { flex: 1 }]}
                      value={customLabel}
                      onChangeText={setCustomLabel}
                      placeholder="Extra charge name"
                      placeholderTextColor="#94A3B8"
                    />
                    <TextInput
                      style={[s.input, { width: 80 }]}
                      value={customAmt}
                      onChangeText={setCustomAmt}
                      placeholder="KES"
                      keyboardType="numeric"
                    />
                    <TouchableOpacity
                      style={s.addBtn}
                      onPress={() => {
                        const amt = parseFloat(customAmt) || 0;
                        if (!customLabel.trim() || amt <= 0) return;
                        ws.updateUnit(unit.id, {
                          billables: [
                            ...(unit.billables || []),
                            {
                              id: `c_${Date.now()}`,
                              label: customLabel.trim(),
                              kind: 'fixed',
                              amount: amt,
                              enabled: true,
                            },
                          ],
                        });
                        setCustomLabel('');
                        setCustomAmt('');
                      }}
                    >
                      <Text style={s.addBtnTxt}>Add</Text>
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity style={s.primaryBtn} onPress={() => setSheet(null)}>
                    <Text style={s.primaryBtnTxt}>Done</Text>
                  </TouchableOpacity>
                </ScrollView>
              </>
            )}

          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, paddingBottom: 32, gap: 12 },

  // Top bar
  editBtn: {
    height: 36,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  editBtnTxt: { fontSize: 12, fontWeight: '800', color: '#0F172A' },

  // Status pill
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    gap: 4,
  },
  pillDot: { width: 5, height: 5, borderRadius: 3 },
  pillTxt: { fontSize: 10.5, fontWeight: '700' },

  // Hero card
  obsidian: { backgroundColor: '#0B1526', borderRadius: 20, padding: 16, gap: 12 },
  acctBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  acctBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  acctBadgeTxt: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  heroName: { fontSize: 18, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  heroSub: { fontSize: 12, color: '#CBD5E1', marginTop: 2 },
  novLabel: { color: '#94A3B8', fontSize: 10.5, fontWeight: '700', textTransform: 'uppercase' },
  heroAmt: { fontSize: 18, fontWeight: '800', color: '#34D399', fontVariant: ['tabular-nums'] },
  heroBtn: {
    flex: 1,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  heroBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },

  // Cards
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  cardTitle: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  muted: { fontSize: 11.5, color: '#64748B' },
  linkTxt: { fontSize: 12, fontWeight: '800', color: '#1D4ED8' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconTextBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },

  // Occupancy card
  amberBox: {
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginTop: 4,
    gap: 8,
  },
  amberTitle: { fontSize: 12, fontWeight: '800', color: '#92400E' },
  amberTxt: { fontSize: 11, color: '#92400E', marginTop: 2 },
  sendNoticeBtn: {
    height: 36,
    borderRadius: 10,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sendNoticeTxt: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  amberBtn: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  amberBtnTxt: { fontSize: 11.5, fontWeight: '800', color: '#92400E' },
  redBtn: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  redBtnTxt: { fontSize: 11.5, fontWeight: '800', color: '#B91C1C' },
  grayBtn: {
    height: 38,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  grayBtnTxt: { fontSize: 12, fontWeight: '800', color: '#0F172A' },

  // House specifics
  bluePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 7,
    backgroundColor: '#EFF6FF',
  },
  bluePillTxt: { fontSize: 11, fontWeight: '800', color: '#1D4ED8' },
  specGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  specCell: {
    width: '48%',
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  specLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  specVal: { fontSize: 12.5, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  ruleTag: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  ruleTagTxt: { fontSize: 11, fontWeight: '700', color: '#0F172A' },

  // Billing + repair rows
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 6,
  },
  histPeriod: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  histAmt: { fontSize: 12.5, fontWeight: '800', color: '#0F172A', fontVariant: ['tabular-nums'] },
  pdfMini: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfMiniTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },

  // Toast
  toast: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#064E3B',
    borderWidth: 1,
    borderColor: '#059669',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    elevation: 10,
  },
  toastTxt: { fontSize: 12, fontWeight: '700', color: '#ECFDF5', flex: 1 },

  // Modal / sheets
  modalBg: { flex: 1, backgroundColor: 'rgba(10,17,30,0.6)', justifyContent: 'flex-end' },
  modalSheet: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sheetEyebrowAmber: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#B45309',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  sheetEyebrowGreen: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#059669',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  closeCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputLabel: { fontSize: 11.5, fontWeight: '700', color: '#334155', marginBottom: -4 },
  input: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#0F172A',
  },
  twoCol: { flexDirection: 'row', gap: 8 },
  colHalf: { flex: 1 },
  primaryBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  primaryBtnTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  addBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
});
