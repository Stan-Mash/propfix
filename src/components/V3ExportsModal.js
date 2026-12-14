import React, { useState } from 'react';
import { Modal, View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, StyleSheet } from 'react-native';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  shareTenantBillPdf,
  shareFieldOfficerPackBothFiles,
  shareFieldOfficerExcelCsv,
  shareAccountantVoucherPdf,
  shareOccupancyNoticePdf,
  shareSavedUnitBillPdf,
  shareSavedBuildingRunWhatsApp,
  exportSavedBuildingRunCsv,
  exportAccountantVoucherCsv,
  openEmail,
} from '../utils/v3Exports';
import { computeV3UnitBilling, computeLorryChargesPerUnit, fmtKES } from '../data/v3SeedData';

// ─── Color tokens ─────────────────────────────────────────────────────────────
const C = {
  obsidian: '#0A111E',
  panel: '#162133',
  border: 'rgba(255,255,255,0.08)',
  textWhite: '#FFFFFF',
  textMuted: '#94A3B8',
  green: '#059669',
  greenDark: '#064E3B',
  greenBorder: '#059669',
  greenText: '#ECFDF5',
  greenMedium: '#34D399',
  btnGreen: '#059669',
  btnWhite: '#FFFFFF',
  btnGhost: 'rgba(255,255,255,0.08)',
  a4bg: '#FFFFFF',
  a4border: '#CBD5E1',
  a4text: '#0A111E',
  a4muted: '#475569',
  a4faint: '#94A3B8',
  a4line: '#E2E8F0',
  a4green: '#059669',
  a4greenBg: '#ECFDF5',
  a4greenBorder: '#A7F3D0',
  a4greenText: '#065F46',
  a4blue: '#1D4ED8',
  a4amber: '#92400E',
  a4amberBg: '#FFFBEB',
  a4amberBorder: '#FDE68A',
  tableHead: '#0F172A',
};

// ─── Flash banner ─────────────────────────────────────────────────────────────
function FlashBanner({ msg }) {
  if (!msg) return null;
  return (
    <View style={s.flashBanner}>
      <MaterialIcons name="check-circle" size={16} color={C.greenText} />
      <Text style={s.flashText}>{msg}</Text>
    </View>
  );
}

// ─── Close button ─────────────────────────────────────────────────────────────
function CloseBtn({ onClose }) {
  return (
    <TouchableOpacity onPress={onClose} style={s.closeBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
      <MaterialIcons name="close" size={16} color={C.textWhite} />
    </TouchableOpacity>
  );
}

// ─── A4 card wrapper ──────────────────────────────────────────────────────────
function A4Card({ children }) {
  return <View style={s.a4Card}>{children}</View>;
}

// ─── Main component ───────────────────────────────────────────────────────────
function BusyBtn({ onPress, busy, busyKey, myKey, style, children }) {
  const isMe = busyKey === myKey;
  return (
    <TouchableOpacity style={[style, (busy && !isMe) && { opacity: 0.5 }]} onPress={onPress} disabled={!!busy} activeOpacity={0.8}>
      {isMe ? <ActivityIndicator size="small" color="#FFFFFF" /> : children}
    </TouchableOpacity>
  );
}

export default function V3ExportsModal({ payload, onClose }) {
  const [feedback, setFeedback] = useState(null);
  const [agentSheetView, setAgentSheetView] = useState('pdf');
  const [busy, setBusy] = useState(null);

  if (!payload) return null;

  const flash = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2600);
  };

  const run = async (key, fn) => {
    if (busy) return;
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      Alert.alert('Error', e?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. MGMT EXCEL — Building billing sheet (PDF + Excel tabs)
  // ═══════════════════════════════════════════════════════════════════════════
  if (payload.kind === 'mgmt_excel') {
    const { property, units, repairs, period, contacts, onMarkedExported } = payload;
    const lorryChargeMap = computeLorryChargesPerUnit(property, units);
    const computedRows = units.map((u) => ({ u, b: computeV3UnitBilling(u, property, repairs, lorryChargeMap.get(u.id) || 0) }));
    const totalWaterUnits = computedRows.reduce((s, r) => s + r.b.waterUsed, 0);
    const totalWaterKes = computedRows.reduce((s, r) => s + r.b.waterCharge, 0);
    const totalFixedKes = computedRows.reduce((s, r) => s + r.b.fixedBillablesTotal, 0);
    const totalPowerKes = computedRows.reduce((s, r) => s + r.b.powerCharge, 0);
    const totalRechargeKes = computedRows.reduce((s, r) => s + r.b.tenantRepairRecharge, 0);
    const totalLorryKes = computedRows.reduce((s, r) => s + r.b.lorryCharge, 0);
    const grandInvoiceTotal = computedRows.reduce((s, r) => s + r.b.totalBillable, 0);
    const masterInputUnits = Math.max(0, (property.masterWaterCurr || 0) - (property.masterWaterPrev || 0)) + (property.tankerUnits || 0);
    const varianceUnits = Math.max(0, masterInputUnits - totalWaterUnits);

    const handleWhatsApp = () => run('wa', async () => {
      await shareFieldOfficerPackBothFiles({ property, units, repairs, period, contacts });
      onMarkedExported(property.id);
      flash(`Sent ${period} billing handoff to Officer ${property.fieldOfficerName} on WhatsApp.`);
    });
    const handleExcel = () => run('csv', async () => {
      await shareFieldOfficerExcelCsv({ property, units, repairs, period });
      onMarkedExported(property.id);
      flash('Excel (.CSV) exported successfully.');
    });
    const handleEmail = () => run('email', async () => {
      openEmail(contacts?.officerEmail || '', `${property.name} — ${period} Billing Sheet`, `Dear ${property.fieldOfficerName},\n\nPlease find the ${period} billing summary for ${property.name} attached.\n\nTotal to Invoice: ${fmtKES(grandInvoiceTotal)}\n\n${property.managingAgentName}`);
      onMarkedExported(property.id);
      flash(`Email to Field Officer opened.`);
    });
    const handlePrintPdf = () => run('pdf', async () => {
      await shareFieldOfficerPackBothFiles({ property, units, repairs, period, contacts });
      onMarkedExported(property.id);
      flash('PDF saved / shared.');
    });

    return (
      <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
        <View style={[s.shell, { backgroundColor: C.obsidian }]}>
          {/* Header */}
          <SafeHeader>
            <View style={s.headerText}>
              <Text style={s.eyebrow}>Monthly Agent Billing Sheet · {period}</Text>
              <Text style={s.title} numberOfLines={1}>{property.name}</Text>
            </View>
            <CloseBtn onClose={onClose} />
          </SafeHeader>

          {/* Tab switcher */}
          <View style={s.tabRow}>
            {['pdf', 'excel'].map((tab) => (
              <TouchableOpacity key={tab} style={[s.tab, agentSheetView === tab && s.tabActive]} onPress={() => setAgentSheetView(tab)}>
                <Text style={[s.tabText, agentSheetView === tab && s.tabTextActive]}>
                  {tab === 'pdf' ? 'PDF Preview' : 'Excel Preview'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent}>
            <A4Card>
              {agentSheetView === 'pdf' ? (
                <View>
                  {/* PDF A4 header */}
                  <View style={s.a4HeaderRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.a4Eyebrow, { color: C.a4green }]}>MONTHLY METER READINGS & TENANT BILLING HANDOFF SHEET</Text>
                      <Text style={s.a4Heading}>{property.name}</Text>
                      <Text style={s.a4Sub}>Attn: {property.fieldOfficerName} ({property.managingAgentName})</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={s.a4Muted}>{period}</Text>
                      <Text style={s.a4BigAmt}>{fmtKES(grandInvoiceTotal)}</Text>
                      <Text style={[s.a4Eyebrow, { color: C.a4green }]}>Paybill {property.collectionPaybill}</Text>
                    </View>
                  </View>
                  {/* Table */}
                  <View style={s.tableWrap}>
                    <View style={s.tHead}>
                      {['House', 'Tenant', 'Prev→Now', 'Units', 'Water', 'Other', 'Total KES'].map((h, i) => (
                        <Text key={h} style={[s.th, i >= 3 && s.thRight, i === 0 && { flex: 0.7 }]}>{h}</Text>
                      ))}
                    </View>
                    {computedRows.map(({ u, b }) => {
                      const other = b.fixedBillablesTotal + b.powerCharge + b.tenantRepairRecharge + b.lorryCharge;
                      const isVacant = u.occupancy === 'vacant';
                      return (
                        <View key={u.id || u.unitCode} style={[s.tRow, isVacant && { opacity: 0.45 }]}>
                          <Text style={[s.td, s.tdBold, { flex: 0.7 }]}>{u.unitCode}</Text>
                          <Text style={s.td} numberOfLines={1}>{isVacant ? 'Vacant' : u.tenantName}</Text>
                          <Text style={[s.td, s.tdRight, { fontSize: 9 }]}>{u.waterPrev}→{u.waterCurr}</Text>
                          <Text style={[s.td, s.tdRight]}>{b.waterUsed}</Text>
                          <Text style={[s.td, s.tdRight]}>{b.waterCharge.toLocaleString()}</Text>
                          <Text style={[s.td, s.tdRight]}>{other.toLocaleString()}</Text>
                          <Text style={[s.td, s.tdRight, s.tdBold]}>{b.totalBillable.toLocaleString()}</Text>
                        </View>
                      );
                    })}
                    {/* Totals row */}
                    <View style={s.tTotals}>
                      <Text style={[s.tdTot, { flex: 2.7 }]}>TOTAL TO INVOICE</Text>
                      <Text style={[s.tdTot, s.tdRight]}>{totalWaterUnits}</Text>
                      <Text style={[s.tdTot, s.tdRight]}>{totalWaterKes.toLocaleString()}</Text>
                      <Text style={[s.tdTot, s.tdRight]}>{(totalFixedKes + totalPowerKes + totalRechargeKes + totalLorryKes).toLocaleString()}</Text>
                      <Text style={[s.tdTot, s.tdRight]}>{grandInvoiceTotal.toLocaleString()}</Text>
                    </View>
                  </View>
                  {/* Reconciliation footer */}
                  <View style={s.reconRow}>
                    <Text style={s.reconText}>Main Gate + Tanker: <Text style={s.reconBold}>{masterInputUnits} units</Text></Text>
                    <Text style={s.reconText}>House Meters: <Text style={s.reconBold}>{totalWaterUnits} units</Text></Text>
                    {varianceUnits > 0 && <Text style={[s.reconText, { color: '#B45309' }]}>Variance: {varianceUnits} units</Text>}
                  </View>
                </View>
              ) : (
                // Excel preview
                <View>
                  <Text style={[s.a4Eyebrow, { color: C.a4green, marginBottom: 8 }]}>EXCEL SPREADSHEET PREVIEW</Text>
                  <View style={s.tableWrap}>
                    <View style={[s.tHead, { backgroundColor: '#1E3A5F' }]}>
                      {['Acct', 'Unit', 'Tenant', 'Water', 'Fixed+Pwr', 'Recharge', 'To Invoice'].map((h, i) => (
                        <Text key={h} style={[s.th, i >= 3 && s.thRight]}>{h}</Text>
                      ))}
                    </View>
                    {computedRows.map(({ u, b }) => (
                      <View key={u.id || u.unitCode} style={s.tRow}>
                        <Text style={[s.td, { fontSize: 9 }]}>{property.codePrefix}-{u.unitCode}</Text>
                        <Text style={[s.td, s.tdBold, { flex: 0.6 }]}>{u.unitCode}</Text>
                        <Text style={s.td} numberOfLines={1}>{u.tenantName || 'Vacant'}</Text>
                        <Text style={[s.td, s.tdRight]}>{b.waterCharge.toLocaleString()}</Text>
                        <Text style={[s.td, s.tdRight]}>{(b.fixedBillablesTotal + b.powerCharge).toLocaleString()}</Text>
                        <Text style={[s.td, s.tdRight]}>{b.tenantRepairRecharge.toLocaleString()}</Text>
                        <Text style={[s.td, s.tdRight, s.tdBold]}>{b.totalBillable.toLocaleString()}</Text>
                      </View>
                    ))}
                    <View style={[s.tTotals, { backgroundColor: '#1E3A5F' }]}>
                      <Text style={[s.tdTot, { flex: 3 }]}>TOTALS</Text>
                      <Text style={[s.tdTot, s.tdRight]}>{totalWaterKes.toLocaleString()}</Text>
                      <Text style={[s.tdTot, s.tdRight]}>{(totalFixedKes + totalPowerKes).toLocaleString()}</Text>
                      <Text style={[s.tdTot, s.tdRight]}>{totalRechargeKes.toLocaleString()}</Text>
                      <Text style={[s.tdTot, s.tdRight]}>{grandInvoiceTotal.toLocaleString()}</Text>
                    </View>
                  </View>
                </View>
              )}
            </A4Card>
          </ScrollView>

          {/* Bottom action bar */}
          <View style={s.actionBar}>
            <FlashBanner msg={feedback} />
            <View style={s.actionRow}>
              <BusyBtn style={[s.btn, s.btnGreen]} onPress={handleWhatsApp} busy={busy} busyKey={busy} myKey="wa">
                <FontAwesome5 name="whatsapp" size={15} color="#FFF" />
                <Text style={s.btnGreenText}>WhatsApp Officer</Text>
              </BusyBtn>
              <BusyBtn style={[s.btn, s.btnWhite]} onPress={handleExcel} busy={busy} busyKey={busy} myKey="csv">
                <MaterialIcons name="download" size={15} color={C.obsidian} />
                <Text style={s.btnWhiteText}>Excel (.CSV)</Text>
              </BusyBtn>
            </View>
            <View style={s.actionRow}>
              <BusyBtn style={[s.btn, s.btnGhost]} onPress={handleEmail} busy={busy} busyKey={busy} myKey="email">
                <MaterialIcons name="email" size={15} color="#FFF" />
                <Text style={s.btnGhostText}>Email Officer</Text>
              </BusyBtn>
              <BusyBtn style={[s.btn, s.btnGhost]} onPress={handlePrintPdf} busy={busy} busyKey={busy} myKey="pdf">
                <MaterialIcons name="picture-as-pdf" size={15} color="#FFF" />
                <Text style={s.btnGhostText}>Print / Save PDF</Text>
              </BusyBtn>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. TENANT SLIP — Individual monthly bill
  // ═══════════════════════════════════════════════════════════════════════════
  if (payload.kind === 'tenant_slip') {
    const { property, unit, repairs, period, contacts, onMarkedShared } = payload;
    const lorryCharge = computeLorryChargesPerUnit(property, [unit]).get(unit.id) || 0;
    const b = computeV3UnitBilling(unit, property, repairs, lorryCharge);
    const acct = `${property.codePrefix}-${unit.unitCode}`;
    const billTitle = 'MONTHLY WATER & SERVICE CHARGES BILL';
    const paybill = property.collectionPaybill || contacts?.defaultCollectionPaybill || '759625';

    const handleWhatsApp = () => run('wa', async () => {
      await shareTenantBillPdf({ property, unit, repairs, period, contacts, useSystemShare: false });
      onMarkedShared?.(unit.id);
      flash(`Bill sent to ${unit.tenantName} on WhatsApp.`);
    });
    const handleEmail = () => run('email', async () => {
      openEmail(unit.tenantEmail || '', `${property.name} — House ${unit.unitCode} ${period} Bill`, `Dear ${unit.tenantName || 'Tenant'},\n\nYour ${period} bill is attached.\n\nAmount Due: ${fmtKES(b.totalBillable)}\nPay via M-Pesa Paybill ${paybill}, Account ${acct}\n\nThank you,\n${property.managingAgentName}`);
      onMarkedShared?.(unit.id);
      flash('Email opened.');
    });
    const handleSavePdf = () => run('pdf', async () => {
      await shareTenantBillPdf({ property, unit, repairs, period, contacts, useSystemShare: true });
      flash('PDF saved / shared.');
    });

    return (
      <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
        <View style={[s.shell, { backgroundColor: C.obsidian }]}>
          <SafeHeader>
            <View style={s.headerText}>
              <Text style={s.eyebrow}>Tenant Bill · {period}</Text>
              <Text style={s.title} numberOfLines={1}>House {unit.unitCode} — {unit.tenantName || 'Tenant'}</Text>
            </View>
            <CloseBtn onClose={onClose} />
          </SafeHeader>

          <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent}>
            <A4Card>
              {/* Bill header */}
              <View style={s.a4HeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.a4Eyebrow, { color: C.a4green }]}>{billTitle}</Text>
                  <Text style={s.a4Heading}>{property.name}</Text>
                  <Text style={s.a4Sub}>Invoiced by {property.managingAgentName}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={s.a4Muted}>AMOUNT DUE</Text>
                  <Text style={s.a4BigAmt}>{fmtKES(b.totalBillable)}</Text>
                  <Text style={s.a4Muted}>{period}</Text>
                </View>
              </View>

              {/* Info box */}
              <View style={s.infoBox}>
                <Text style={s.infoText}><Text style={s.infoBold}>House {unit.unitCode} ({unit.tierName})</Text> · Tenant: <Text style={s.infoBold}>{unit.tenantName || 'Tenant'}</Text></Text>
                <Text style={s.infoText}>Water Meter: Prev <Text style={s.infoBold}>{unit.waterPrev}</Text> → Now <Text style={s.infoBold}>{unit.waterCurr}</Text> = <Text style={s.infoBold}>{b.waterUsed} units</Text> @ KES {b.waterRate}/unit</Text>
                <View style={[s.meterBadge, { backgroundColor: unit.meterPhotoVerified ? '#D1FAE5' : '#FEF3C7' }]}>
                  <Text style={[s.meterBadgeText, { color: unit.meterPhotoVerified ? '#065F46' : '#92400E' }]}>
                    {unit.meterPhotoVerified ? 'Meter Photo Checked' : 'Recorded on Site'}
                  </Text>
                </View>
              </View>

              {/* Line items */}
              <View style={{ marginTop: 8 }}>
                <View style={s.lineRow}>
                  <Text style={s.lineLabel}>Water Used ({b.waterUsed} units × KES {b.waterRate})</Text>
                  <Text style={s.lineAmt}>{fmtKES(b.waterCharge)}</Text>
                </View>
                {b.powerCharge > 0 && (
                  <View style={s.lineRow}>
                    <Text style={s.lineLabel}>Electricity ({b.powerUsed} kWh × KES {b.powerRate})</Text>
                    <Text style={s.lineAmt}>{fmtKES(b.powerCharge)}</Text>
                  </View>
                )}
                {(b.fixedBillables || []).map((f, i) => (
                  <View key={i} style={s.lineRow}>
                    <Text style={s.lineLabel}>{f.label}</Text>
                    <Text style={s.lineAmt}>{fmtKES(f.amount)}</Text>
                  </View>
                ))}
                {b.tenantRepairRecharge > 0 && (
                  <View style={s.lineRow}>
                    <Text style={[s.lineLabel, { color: '#92400E', fontWeight: '700' }]}>House Repair Charge</Text>
                    <Text style={[s.lineAmt, { color: '#92400E' }]}>{fmtKES(b.tenantRepairRecharge)}</Text>
                  </View>
                )}
              </View>

              {/* Total due */}
              <View style={s.totalDue}>
                <Text style={s.totalDueLabel}>TOTAL DUE</Text>
                <Text style={s.totalDueAmt}>{fmtKES(b.totalBillable)}</Text>
              </View>

              {/* Payment instructions */}
              <View style={s.paybillBox}>
                <Text style={[s.a4Eyebrow, { color: C.a4greenText, marginBottom: 4 }]}>PAY DIRECTLY TO {(property.managingAgentName || '').toUpperCase()}</Text>
                <Text style={s.paybillText}>M-Pesa Paybill: <Text style={s.infoBold}>{paybill}</Text> · Account No: <Text style={s.infoBold}>{acct}</Text></Text>
              </View>
            </A4Card>
          </ScrollView>

          <View style={s.actionBar}>
            <FlashBanner msg={feedback} />
            <View style={s.actionRow3}>
              <BusyBtn style={[s.btn, s.btnGreen]} onPress={handleWhatsApp} busy={busy} busyKey={busy} myKey="wa">
                <FontAwesome5 name="whatsapp" size={15} color="#FFF" />
                <Text style={s.btnGreenText}>WhatsApp</Text>
              </BusyBtn>
              <BusyBtn style={[s.btn, s.btnGhost]} onPress={handleEmail} busy={busy} busyKey={busy} myKey="email">
                <MaterialIcons name="email" size={15} color="#FFF" />
                <Text style={s.btnGhostText}>Email</Text>
              </BusyBtn>
              <BusyBtn style={[s.btn, s.btnGhost]} onPress={handleSavePdf} busy={busy} busyKey={busy} myKey="pdf">
                <MaterialIcons name="picture-as-pdf" size={15} color="#FFF" />
                <Text style={s.btnGhostText}>Save PDF</Text>
              </BusyBtn>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. OCCUPANCY NOTICE — Move-in / Notice / Move-out
  // ═══════════════════════════════════════════════════════════════════════════
  if (payload.kind === 'occupancy_notice') {
    const { event, onMarkedSentToOfficer } = payload;
    const eventTitle =
      event.type === 'move_in' ? 'NEW TENANT OCCUPANCY & OPENING METER HANDOVER'
      : event.type === 'notice_given' ? 'TENANT NOTICE TO VACATE ADVISORY'
      : 'TENANT MOVE-OUT & CLOSING METER HANDOVER';
    const dateLabel = event.type === 'move_in' ? 'Occupancy Date' : event.type === 'notice_given' ? 'Notice Date' : 'Move-Out Date';

    const handleWhatsApp = async () => {
      await shareOccupancyNoticePdf(event);
      onMarkedSentToOfficer(event.id);
      flash(`Occupancy notice sent to Field Officer on WhatsApp.`);
    };
    const handleEmail = () => {
      openEmail('', `${event.propertyName} — House ${event.unitCode} Occupancy Notice`, `${eventTitle}\n\nProperty: ${event.propertyName}\nHouse: ${event.unitCode}\nTenant: ${event.tenantName}\nDate: ${event.effectiveDate}\nMeter Reading: ${event.waterReadingUnits} units\n\nNotes: ${event.notes}`);
      onMarkedSentToOfficer(event.id);
      flash('Email opened.');
    };
    const handleSavePdf = async () => {
      await shareOccupancyNoticePdf(event);
      flash('PDF saved / shared.');
    };

    const infoGrid = [
      ['House & Type', `${event.unitCode} (${event.tierName || ''})`],
      ['Account Code', `${event.codePrefix}-${event.unitCode}`],
      ['Tenant Name', event.tenantName],
      ['Phone', event.tenantPhone || 'N/A'],
      [dateLabel, event.effectiveDate],
      ['Water Reading', `${event.waterReadingUnits} units`],
    ];

    return (
      <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
        <View style={[s.shell, { backgroundColor: C.obsidian }]}>
          <SafeHeader>
            <View style={s.headerText}>
              <Text style={s.eyebrow}>Occupancy Notice · {event.propertyName}</Text>
              <Text style={s.title} numberOfLines={1}>House {event.unitCode} · {event.tenantName}</Text>
            </View>
            <CloseBtn onClose={onClose} />
          </SafeHeader>

          <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent}>
            <A4Card>
              <Text style={[s.a4Eyebrow, { color: C.a4green }]}>{eventTitle}</Text>
              <Text style={s.a4Heading}>{event.propertyName} · House {event.unitCode}</Text>
              <Text style={[s.a4Sub, { marginBottom: 12 }]}>Attention Field Officer: {event.fieldOfficerName}</Text>
              <View style={s.infoGrid}>
                {infoGrid.map(([label, val]) => (
                  <View key={label} style={s.infoGridCell}>
                    <Text style={s.infoGridLabel}>{label}</Text>
                    <Text style={s.infoGridVal}>{val}</Text>
                  </View>
                ))}
              </View>
              {event.notes ? (
                <View style={[s.infoBox, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A', marginTop: 10 }]}>
                  <Text style={[s.infoBold, { color: '#92400E', marginBottom: 4 }]}>Notes</Text>
                  <Text style={[s.infoText, { color: '#78350F' }]}>{event.notes}</Text>
                </View>
              ) : null}
            </A4Card>
          </ScrollView>

          <View style={s.actionBar}>
            <FlashBanner msg={feedback} />
            <TouchableOpacity style={[s.btn, s.btnGreen, { marginBottom: 8 }]} onPress={handleWhatsApp}>
              <FontAwesome5 name="whatsapp" size={15} color="#FFF" />
              <Text style={s.btnGreenText}>WhatsApp Field Officer</Text>
            </TouchableOpacity>
            <View style={s.actionRow}>
              <TouchableOpacity style={[s.btn, s.btnGhost]} onPress={handleEmail}>
                <MaterialIcons name="email" size={15} color="#FFF" />
                <Text style={s.btnGhostText}>Email Officer</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.btn, s.btnGhost]} onPress={handleSavePdf}>
                <MaterialIcons name="picture-as-pdf" size={15} color="#FFF" />
                <Text style={s.btnGhostText}>Save PDF</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. SAVED UNIT BILL — Historical archived individual bill
  // ═══════════════════════════════════════════════════════════════════════════
  if (payload.kind === 'saved_unit_bill') {
    const { run, bill } = payload;

    const handleWhatsApp = async () => {
      await shareSavedUnitBillPdf(run, bill, bill.tenantPhone);
      flash(`${run.period} bill for House ${bill.unitCode} sent on WhatsApp.`);
    };
    const handleEmail = () => {
      openEmail('', `${run.propertyName} — House ${bill.unitCode} ${run.period} Archived Bill`, `Archived ${run.period} bill for House ${bill.unitCode}.\nTenant: ${bill.tenantName}\nTotal: ${fmtKES(bill.totalBill)}`);
      flash('Email opened.');
    };
    const handleSavePdf = async () => {
      await shareSavedUnitBillPdf(run, bill);
      flash('PDF saved / shared.');
    };

    return (
      <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
        <View style={[s.shell, { backgroundColor: C.obsidian }]}>
          <SafeHeader>
            <View style={s.headerText}>
              <Text style={s.eyebrow}>Archived Bill · {run.period}</Text>
              <Text style={s.title} numberOfLines={1}>{run.propertyName} · House {bill.unitCode}</Text>
            </View>
            <CloseBtn onClose={onClose} />
          </SafeHeader>

          <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent}>
            <A4Card>
              <View style={s.a4HeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.a4Eyebrow, { color: C.a4green }]}>ARCHIVED MONTHLY BILL — {(run.period || '').toUpperCase()}</Text>
                  <Text style={s.a4Heading}>{run.propertyName}</Text>
                  <Text style={s.a4Sub}>House {bill.unitCode} ({bill.tierName}) · {bill.tenantName}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={s.a4BigAmt}>{fmtKES(bill.totalBill)}</Text>
                </View>
              </View>
              <View style={s.infoBox}>
                <Text style={s.infoText}>Account: <Text style={s.infoBold}>{bill.accountCode}</Text></Text>
                <Text style={s.infoText}>Water: Prev <Text style={s.infoBold}>{bill.waterPrev}</Text> → Now <Text style={s.infoBold}>{bill.waterCurr}</Text> = <Text style={s.infoBold}>{bill.waterUsed} units</Text> @ KES {bill.waterRate}</Text>
              </View>
              <View style={{ marginTop: 8 }}>
                <View style={s.lineRow}>
                  <Text style={s.lineLabel}>Water Charge</Text>
                  <Text style={s.lineAmt}>{fmtKES(bill.waterCharge)}</Text>
                </View>
                {(bill.otherFixedCharges || []).map((f, i) => (
                  <View key={i} style={s.lineRow}>
                    <Text style={s.lineLabel}>{f.label}</Text>
                    <Text style={s.lineAmt}>{fmtKES(f.amount)}</Text>
                  </View>
                ))}
                {(bill.tenantRepairCharge || 0) > 0 && (
                  <View style={s.lineRow}>
                    <Text style={s.lineLabel}>House Repair Charge</Text>
                    <Text style={s.lineAmt}>{fmtKES(bill.tenantRepairCharge)}</Text>
                  </View>
                )}
              </View>
              <View style={s.totalDue}>
                <Text style={s.totalDueLabel}>TOTAL BILLED</Text>
                <Text style={s.totalDueAmt}>{fmtKES(bill.totalBill)}</Text>
              </View>
              <Text style={[s.a4Muted, { marginTop: 8, fontSize: 11 }]}>Paybill {run.collectionPaybill} · Account {bill.accountCode}</Text>
            </A4Card>
          </ScrollView>

          <View style={s.actionBar}>
            <FlashBanner msg={feedback} />
            <View style={s.actionRow3}>
              <BusyBtn style={[s.btn, s.btnGreen]} onPress={handleWhatsApp} busy={busy} busyKey={busy} myKey="wa">
                <FontAwesome5 name="whatsapp" size={15} color="#FFF" />
                <Text style={s.btnGreenText}>WhatsApp</Text>
              </BusyBtn>
              <BusyBtn style={[s.btn, s.btnGhost]} onPress={handleEmail} busy={busy} busyKey={busy} myKey="email">
                <MaterialIcons name="email" size={15} color="#FFF" />
                <Text style={s.btnGhostText}>Email</Text>
              </BusyBtn>
              <BusyBtn style={[s.btn, s.btnGhost]} onPress={handleSavePdf} busy={busy} busyKey={busy} myKey="pdf">
                <MaterialIcons name="picture-as-pdf" size={15} color="#FFF" />
                <Text style={s.btnGhostText}>Save PDF</Text>
              </BusyBtn>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. SAVED BUILDING RUN — Historical archived building sheet
  // ═══════════════════════════════════════════════════════════════════════════
  if (payload.kind === 'saved_building_run') {
    const { run } = payload;
    const totalUnitsUsed = (run.unitBills || []).reduce((s, b) => s + b.waterUsed, 0);
    const totalWaterKes = (run.unitBills || []).reduce((s, b) => s + b.waterCharge, 0);
    const totalOtherKes = (run.unitBills || []).reduce((s, b) => s + (b.powerCharge || 0) + (b.garbageAndServiceCharge || 0) + (b.parkingCharge || 0) + (b.tenantRepairCharge || 0), 0);
    const grandRunKes = (run.unitBills || []).reduce((s, b) => s + b.totalBill, 0);

    const handleWhatsApp = async () => {
      await shareSavedBuildingRunWhatsApp(run);
      flash(`Resent ${run.period} Summary on WhatsApp to Field Officer ${run.fieldOfficerName}`);
    };
    const handleExcel = async () => {
      await exportSavedBuildingRunCsv(run);
      flash(`Downloaded ${run.period} Excel (.CSV) sheet.`);
    };

    return (
      <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
        <View style={[s.shell, { backgroundColor: C.obsidian }]}>
          <SafeHeader>
            <View style={s.headerText}>
              <Text style={s.eyebrow}>Archived Building Billing Sheet · {run.period}</Text>
              <Text style={s.title} numberOfLines={1}>{run.propertyName} · Officer: {run.fieldOfficerName}</Text>
            </View>
            <CloseBtn onClose={onClose} />
          </SafeHeader>

          <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent}>
            <A4Card>
              <View style={s.a4HeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.a4Eyebrow, { color: C.a4green }]}>ARCHIVED BUILDING BILLS SUMMARY ({(run.period || '').toUpperCase()})</Text>
                  <Text style={s.a4Heading}>{run.propertyName}</Text>
                  <Text style={s.a4Sub}>Field Officer: <Text style={s.infoBold}>{run.fieldOfficerName}</Text> · Saved {run.savedAt || ''}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={s.a4BigAmt}>{fmtKES(grandRunKes)}</Text>
                  <Text style={[s.a4Eyebrow, { color: C.a4green }]}>{totalUnitsUsed} units water</Text>
                </View>
              </View>
              <View style={s.tableWrap}>
                <View style={s.tHead}>
                  {['House', 'Tenant', 'Units', 'Water', 'Other', 'Total KES'].map((h, i) => (
                    <Text key={h} style={[s.th, i >= 2 && s.thRight]}>{h}</Text>
                  ))}
                </View>
                {(run.unitBills || []).map((b) => {
                  const other = (b.powerCharge || 0) + (b.garbageAndServiceCharge || 0) + (b.parkingCharge || 0) + (b.tenantRepairCharge || 0);
                  return (
                    <View key={b.id || b.unitCode} style={s.tRow}>
                      <Text style={[s.td, s.tdBold, { flex: 0.7 }]}>{b.unitCode}</Text>
                      <Text style={s.td} numberOfLines={1}>{b.tenantName}</Text>
                      <Text style={[s.td, s.tdRight, { flex: 0.7 }]}>{b.waterUsed}</Text>
                      <Text style={[s.td, s.tdRight]}>{b.waterCharge.toLocaleString()}</Text>
                      <Text style={[s.td, s.tdRight]}>{other.toLocaleString()}</Text>
                      <Text style={[s.td, s.tdRight, s.tdBold]}>{b.totalBill.toLocaleString()}</Text>
                    </View>
                  );
                })}
                <View style={s.tTotals}>
                  <Text style={[s.tdTot, { flex: 1.7 }]}>{run.period} Totals</Text>
                  <Text style={[s.tdTot, s.tdRight, { flex: 0.7 }]}>{totalUnitsUsed}</Text>
                  <Text style={[s.tdTot, s.tdRight]}>{totalWaterKes.toLocaleString()}</Text>
                  <Text style={[s.tdTot, s.tdRight]}>{totalOtherKes.toLocaleString()}</Text>
                  <Text style={[s.tdTot, s.tdRight]}>{grandRunKes.toLocaleString()}</Text>
                </View>
              </View>
            </A4Card>
          </ScrollView>

          <View style={s.actionBar}>
            <FlashBanner msg={feedback} />
            <View style={s.actionRow}>
              <TouchableOpacity style={[s.btn, s.btnGreen]} onPress={handleWhatsApp}>
                <FontAwesome5 name="whatsapp" size={15} color="#FFF" />
                <Text style={s.btnGreenText}>WhatsApp Officer</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.btn, s.btnWhite]} onPress={handleExcel}>
                <MaterialIcons name="download" size={15} color={C.obsidian} />
                <Text style={s.btnWhiteText}>Excel (.CSV)</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. ACCOUNTANT VOUCHER — Approved quotation payment voucher
  // ═══════════════════════════════════════════════════════════════════════════
  if (payload.kind === 'accountant_voucher') {
    const { quotation, contacts, onMarkedSentToAccountant } = payload;
    const depositAmt = quotation.paymentSchedule === '50% Deposit / 50% on Sign-Off' ? Math.round(quotation.grandTotal * 0.5) : 0;
    const balanceAmt = quotation.grandTotal - depositAmt;
    const ledgerTag = quotation.costBearer === 'tenant_recharge' ? 'TENANT RECOVERABLE' : quotation.costBearer === 'landlord_capex' ? 'CAPEX IMPROVEMENT' : 'OPEX REPAIR';
    const ledgerStyle = quotation.costBearer === 'tenant_recharge'
      ? { bg: '#FEF3C7', text: '#92400E', border: '#FDE68A' }
      : quotation.costBearer === 'landlord_capex'
      ? { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE' }
      : { bg: '#F0FDF4', text: '#065F46', border: '#A7F3D0' };

    const handleSendToAccountant = async () => {
      if (await shareAccountantVoucherPdf(quotation, contacts)) {
        onMarkedSentToAccountant(quotation.id);
        flash(`PDF Voucher ${quotation.refNumber} sent to ${contacts.accountantName || 'Accountant'}.`);
      }
    };
    const handleWhatsAppAccountant = async () => {
      if (await shareAccountantVoucherPdf(quotation, contacts)) {
        onMarkedSentToAccountant(quotation.id);
        flash(`Voucher sent to Accountant on WhatsApp.`);
      }
    };
    const handleDownloadCsv = async () => {
      await exportAccountantVoucherCsv(quotation);
      flash('Downloaded Accountant Voucher .CSV for QuickBooks / Xero.');
    };

    return (
      <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
        <View style={[s.shell, { backgroundColor: C.obsidian }]}>
          <SafeHeader>
            <View style={s.headerText}>
              <Text style={s.eyebrow}>Accountant Payment Voucher (PDF + CSV)</Text>
              <Text style={s.title} numberOfLines={1}>{quotation.refNumber} · {contacts.accountantFirm || 'Client Accountant'}</Text>
            </View>
            <CloseBtn onClose={onClose} />
          </SafeHeader>

          <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent}>
            <A4Card>
              {/* Voucher header */}
              <View style={s.a4HeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.a4Eyebrow, { color: C.a4blue }]}>MAINTENANCE PAYMENT REQUISITION & BOQ</Text>
                  <Text style={s.a4Heading}>{contacts.companyName || 'Landlord Portfolio'}</Text>
                  <Text style={s.a4Sub}>To: {contacts.accountantName || 'Client Accountant'} ({contacts.accountantFirm || 'Accounting'})</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[s.a4Sub, { fontWeight: '700' }]}>{quotation.refNumber}</Text>
                  <View style={[s.badge, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
                    <Text style={[s.badgeText, { color: '#065F46' }]}>{(quotation.status || '').toUpperCase()}</Text>
                  </View>
                </View>
              </View>

              {/* Badges row */}
              <View style={s.badgeRow}>
                <View style={[s.badge, { backgroundColor: ledgerStyle.bg, borderColor: ledgerStyle.border }]}>
                  <Text style={[s.badgeText, { color: ledgerStyle.text }]}>{ledgerTag}</Text>
                </View>
                <View style={[s.badge, { backgroundColor: quotation.etimsReady ? '#ECFDF5' : '#FFFBEB', borderColor: quotation.etimsReady ? '#A7F3D0' : '#FDE68A' }]}>
                  <Text style={[s.badgeText, { color: quotation.etimsReady ? '#065F46' : '#92400E' }]}>
                    eTIMS: {quotation.etimsReady ? 'COMPLIANT' : 'PENDING — WHT APPLY'}
                  </Text>
                </View>
              </View>

              {/* Work details */}
              <View style={[s.lineRow, { borderBottomWidth: 1, borderBottomColor: C.a4line, paddingBottom: 8, marginBottom: 8, flexDirection: 'column' }]}>
                <Text style={[s.infoBold, { fontSize: 13 }]}>{quotation.title}</Text>
                <Text style={s.a4Muted}>{quotation.propertyName} · {quotation.unitOrArea}{quotation.workOrderNo ? ` · Work Order ${quotation.workOrderNo}` : ''}</Text>
                <Text style={s.infoText}>Vendor: <Text style={s.infoBold}>{quotation.vendorName}</Text> · KRA PIN: {quotation.vendorKraPin || 'N/A'}</Text>
                <Text style={s.infoText}>Pay To: <Text style={s.infoBold}>{quotation.vendorPaymentDetails}</Text> ({quotation.paymentSchedule})</Text>
              </View>

              {/* BoQ table */}
              <View style={s.tableWrap}>
                <View style={s.tHead}>
                  <Text style={[s.th, { flex: 2 }]}>Item</Text>
                  <Text style={[s.th, s.thRight, { flex: 0.5 }]}>Qty</Text>
                  <Text style={[s.th, s.thRight]}>Total</Text>
                </View>
                {(quotation.items || []).map((item, i) => (
                  <View key={i} style={s.tRow}>
                    <Text style={[s.td, { flex: 2 }]} numberOfLines={2}>{item.description}</Text>
                    <Text style={[s.td, s.tdRight, { flex: 0.5 }]}>{item.qty} {item.unit}</Text>
                    <Text style={[s.td, s.tdRight]}>{fmtKES(item.total)}</Text>
                  </View>
                ))}
                {depositAmt > 0 && (
                  <>
                    <View style={[s.tRow, { backgroundColor: '#F8FAFC' }]}>
                      <Text style={[s.td, { flex: 2, color: C.a4muted, fontSize: 11 }]}>Tranche 1 — Deposit on Commencement</Text>
                      <Text style={[s.td, s.tdRight, { flex: 0.5 }]} />
                      <Text style={[s.td, s.tdRight, s.tdBold]}>{fmtKES(depositAmt)}</Text>
                    </View>
                    <View style={[s.tRow, { backgroundColor: '#F8FAFC' }]}>
                      <Text style={[s.td, { flex: 2, color: C.a4muted, fontSize: 11 }]}>Tranche 2 — Retention on Sign-Off</Text>
                      <Text style={[s.td, s.tdRight, { flex: 0.5 }]} />
                      <Text style={[s.td, s.tdRight, s.tdBold]}>{fmtKES(balanceAmt)}</Text>
                    </View>
                  </>
                )}
                <View style={[s.tTotals, { backgroundColor: C.tableHead }]}>
                  <Text style={[s.tdTot, { flex: 2.5 }]}>GRAND TOTAL</Text>
                  <Text style={[s.tdTot, s.tdRight]}>{fmtKES(quotation.grandTotal)}</Text>
                </View>
              </View>

              {/* Authorized by */}
              {quotation.approvedBy ? (
                <View style={[s.paybillBox, { marginTop: 12 }]}>
                  <Text style={[s.a4Eyebrow, { color: C.a4greenText, marginBottom: 4 }]}>LANDLORD AUTHORIZATION</Text>
                  <Text style={s.infoBold}>{quotation.approvedBy}{quotation.approvedAt ? ` · ${quotation.approvedAt}` : ''}</Text>
                </View>
              ) : null}
            </A4Card>
          </ScrollView>

          <View style={s.actionBar}>
            <FlashBanner msg={feedback} />
            <TouchableOpacity style={[s.btn, s.btnGreen, { marginBottom: 8 }]} onPress={handleSendToAccountant}>
              <MaterialIcons name="send" size={15} color="#FFF" />
              <Text style={s.btnGreenText}>Send PDF Voucher to Accountant</Text>
            </TouchableOpacity>
            <View style={s.actionRow}>
              <TouchableOpacity style={[s.btn, s.btnGhost]} onPress={handleDownloadCsv}>
                <MaterialIcons name="download" size={15} color="#FFF" />
                <Text style={s.btnGhostText}>Download .CSV</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.btn, s.btnGhost]} onPress={handleWhatsAppAccountant}>
                <FontAwesome5 name="whatsapp" size={15} color="#25D366" />
                <Text style={[s.btnGhostText, { color: C.btnGreen }]}>WhatsApp Accountant</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  return null;
}

// ─── Styles ──────────────────────────────────────────────────────────────────
function SafeHeader({ children }) {
  const insets = useSafeAreaInsets();
  return <View style={[s.header, { paddingTop: insets.top + 12 }]}>{children}</View>;
}

const s = StyleSheet.create({
  shell: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  headerText: { flex: 1, minWidth: 0, marginRight: 8 },
  eyebrow: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1.2, color: '#34D399', lineHeight: 14 },
  title: { fontSize: 14, fontWeight: '700', color: '#FFFFFF', marginTop: 2 },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.10)', alignItems: 'center', justifyContent: 'center' },
  tabRow: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 8, gap: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)', backgroundColor: '#0A111E' },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center' },
  tabActive: { backgroundColor: '#1E3A5F' },
  tabText: { fontSize: 12, fontWeight: '600', color: '#94A3B8' },
  tabTextActive: { color: '#FFFFFF' },
  scroll: { flex: 1, backgroundColor: '#162133' },
  scrollContent: { padding: 12, paddingBottom: 24 },
  a4Card: { backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', padding: 16, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  a4HeaderRow: { flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 12, borderBottomWidth: 2, borderBottomColor: '#0F172A', marginBottom: 10 },
  a4Eyebrow: { fontSize: 8.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1.2 },
  a4Heading: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginTop: 4, marginBottom: 2 },
  a4Sub: { fontSize: 10, color: '#475569' },
  a4Muted: { fontSize: 10, color: '#94A3B8' },
  a4BigAmt: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  a4blue: '#1D4ED8',
  infoBox: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 10, marginVertical: 8 },
  infoText: { fontSize: 11.5, color: '#475569', lineHeight: 18 },
  infoBold: { fontWeight: '700', color: '#0F172A' },
  meterBadge: { alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  meterBadgeText: { fontSize: 10, fontWeight: '700' },
  lineRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  lineLabel: { fontSize: 12, color: '#475569', flex: 1 },
  lineAmt: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  totalDue: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, padding: 12, backgroundColor: '#0F172A', borderRadius: 8 },
  totalDueLabel: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  totalDueAmt: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  paybillBox: { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', borderRadius: 8, padding: 10, marginTop: 10 },
  paybillText: { fontSize: 13, color: '#0F172A' },
  tableWrap: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, overflow: 'hidden', marginTop: 8 },
  tHead: { flexDirection: 'row', backgroundColor: '#0F172A', paddingVertical: 7, paddingHorizontal: 4 },
  th: { flex: 1, fontSize: 8.5, fontWeight: '800', color: '#FFFFFF', textTransform: 'uppercase', letterSpacing: 0.5, paddingHorizontal: 4 },
  thRight: { textAlign: 'right' },
  tRow: { flexDirection: 'row', paddingVertical: 6, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  td: { flex: 1, fontSize: 10.5, color: '#0F172A', paddingHorizontal: 4 },
  tdRight: { textAlign: 'right' },
  tdBold: { fontWeight: '700' },
  tTotals: { flexDirection: 'row', backgroundColor: '#ECFDF5', paddingVertical: 8, paddingHorizontal: 4 },
  tdTot: { flex: 1, fontSize: 10.5, fontWeight: '800', color: '#065F46', paddingHorizontal: 4 },
  reconRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingTop: 8, marginTop: 6, borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  reconText: { fontSize: 10.5, color: '#475569' },
  reconBold: { fontWeight: '700', color: '#0F172A' },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', marginVertical: 8, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, overflow: 'hidden' },
  infoGridCell: { width: '50%', padding: 8, borderRightWidth: 1, borderBottomWidth: 1, borderColor: '#E2E8F0' },
  infoGridLabel: { fontSize: 8, color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  infoGridVal: { fontSize: 11.5, fontWeight: '700', color: '#0F172A' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, borderWidth: 1 },
  badgeText: { fontSize: 10, fontWeight: '800' },
  flashBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#064E3B', borderWidth: 1, borderColor: '#059669', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 8 },
  flashText: { fontSize: 11.5, fontWeight: '600', color: '#ECFDF5', flex: 1 },
  actionBar: { padding: 12, backgroundColor: '#0A111E', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' },
  actionRow: { flexDirection: 'row', gap: 8 },
  actionRow3: { flexDirection: 'row', gap: 6 },
  btn: { flex: 1, height: 44, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 8 },
  btnGreen: { backgroundColor: '#059669' },
  btnGreenText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  btnWhite: { backgroundColor: '#FFFFFF' },
  btnWhiteText: { fontSize: 12, fontWeight: '700', color: '#0A111E' },
  btnGhost: { backgroundColor: 'rgba(255,255,255,0.08)' },
  btnGhostText: { fontSize: 12, fontWeight: '600', color: '#FFFFFF' },
});
