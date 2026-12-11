import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { computeV3UnitBilling, fmtKES } from '../../data/v3SeedData';
import {
  openEmail,
  shareFieldOfficerHandoffPdf,
  shareFieldOfficerHandoffCsv,
  shareFieldOfficerPackBothFiles,
} from '../../utils/v3Exports';

const PERIOD = new Date().toLocaleDateString('en-KE', { month: 'long', year: 'numeric' });

export default function V3FieldOfficerPackScreen({ route, navigation }) {
  const ws = useV3Workspace();
  const { propertyId } = route?.params || {};
  const [tab, setTab] = useState('pdf');

  const prop = useMemo(
    () => ws.properties.find((p) => p.id === propertyId) || ws.properties[0],
    [ws.properties, propertyId]
  );

  const propUnits = useMemo(
    () => (prop ? ws.units.filter((u) => u.propertyId === prop.id) : []),
    [ws.units, prop]
  );

  const rows = useMemo(
    () =>
      propUnits.map((u) => {
        const b = computeV3UnitBilling(u, prop, ws.repairs);
        return { u, b };
      }),
    [propUnits, prop, ws.repairs]
  );

  const totalWater = rows.reduce((s, { b }) => s + (b.waterUsed || 0), 0);
  const totalWaterCharge = rows.reduce((s, { b }) => s + (b.waterCharge || 0), 0);
  const grandTotal = rows.reduce((s, { b }) => s + (b.totalBillable || 0), 0);
  const mainGate = (prop?.masterWaterCurr || 0) - (prop?.masterWaterPrev || 0);
  const tanker = prop?.tankerUnits || 0;

  if (!prop) {
    return (
      <View style={s.root}>
        <Text style={{ padding: 20 }}>No property found.</Text>
      </View>
    );
  }

  const handleWhatsApp = () => {
    shareFieldOfficerPackBothFiles({
      property: prop,
      units: propUnits,
      repairs: ws.repairs,
      period: PERIOD,
    });
  };

  const handleExcelCsv = () => {
    shareFieldOfficerHandoffCsv({ property: prop, units: propUnits, repairs: ws.repairs, period: PERIOD });
  };

  const handleEmail = () => {
    openEmail(
      prop.agentBillingEmail,
      `${prop.name} - ${PERIOD} Monthly Billing Handoff`,
      `Dear ${prop.fieldOfficerName},\n\nPlease find the ${PERIOD} billing summary for ${prop.name}.\n\nTotal to Invoice Tenants: ${fmtKES(grandTotal)}\nTotal Water Used: ${totalWater} units\nPaybill: ${prop.collectionPaybill}\n\nPrepared by: ${prop.caretakerName || 'Site Manager'}`
    );
  };

  const handlePrintPdf = () => {
    shareFieldOfficerHandoffPdf({ property: prop, units: propUnits, repairs: ws.repairs, period: PERIOD });
  };

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      {/* Top Bar */}
      <View style={s.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={s.topEyebrow}>FIELD OFFICER PACK · PDF & EXCEL</Text>
          <Text style={s.topTitle} numberOfLines={1}>
            To: {prop.fieldOfficerName} ({prop.managingAgentName})
          </Text>
        </View>
        <TouchableOpacity style={s.closeBtn} onPress={() => navigation.goBack()}>
          <MaterialIcons name="close" size={20} color="#0F172A" />
        </TouchableOpacity>
      </View>

      {/* Tab Switcher */}
      <View style={s.tabRow}>
        <TouchableOpacity
          style={[s.tabBtn, tab === 'pdf' && s.tabBtnActive]}
          onPress={() => setTab('pdf')}
        >
          <MaterialIcons
            name="picture-as-pdf"
            size={15}
            color={tab === 'pdf' ? '#FFFFFF' : '#475569'}
          />
          <Text style={[s.tabTxt, tab === 'pdf' && s.tabTxtActive]}>Building Bills PDF</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.tabBtn, tab === 'csv' && s.tabBtnActive]}
          onPress={() => setTab('csv')}
        >
          <MaterialIcons
            name="table-chart"
            size={15}
            color={tab === 'csv' ? '#FFFFFF' : '#475569'}
          />
          <Text style={[s.tabTxt, tab === 'csv' && s.tabTxtActive]}>Excel Sheet (.CSV)</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {tab === 'pdf' ? (
          /* ---- PDF DOCUMENT VIEW ---- */
          <View style={s.docCard}>
            {/* Document Header */}
            <View style={s.docHeader}>
              <View style={{ flex: 1 }}>
                <Text style={s.docEyebrow}>MONTHLY METER READINGS & TENANT BILLING</Text>
                <Text style={s.docEyebrow}>HANDOFF SHEET</Text>
              </View>
              <Text style={s.docPeriod}>{PERIOD.toUpperCase()}</Text>
            </View>

            {/* Property Title Row */}
            <View style={s.docTitleRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.docPropName}>{prop.name}</Text>
                <Text style={s.docAttn}>
                  Attention: {prop.fieldOfficerName} ({prop.managingAgentName})
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.docKES}>KES</Text>
                <Text style={s.docAmount}>{grandTotal.toLocaleString()}</Text>
                <Text style={s.docPaybill}>Paybill</Text>
                <Text style={s.docPaybillNum}>{prop.collectionPaybill}</Text>
              </View>
            </View>

            <View style={s.divider} />

            {/* Meta Row */}
            <View style={s.metaRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.metaLabel}>Prepared By Site</Text>
                <Text style={s.metaVal}>{prop.caretakerName || 'Site Caretaker'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.metaLabel}>Field Officer</Text>
                <Text style={s.metaVal}>{prop.fieldOfficerName}</Text>
              </View>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text style={s.metaLabel}>Total Water Used</Text>
                <Text style={s.metaVal}>{totalWater} units</Text>
              </View>
            </View>

            <View style={s.divider} />

            {/* Table Header */}
            <View style={s.tableHeader}>
              <Text style={[s.th, { width: 36 }]}>HOUSE</Text>
              <Text style={[s.th, { flex: 1 }]}>TENANT</Text>
              <Text style={[s.th, { width: 72 }]}>PREV/NOW</Text>
              <Text style={[s.th, { width: 42, textAlign: 'right' }]}>UNITS</Text>
              <Text style={[s.th, { width: 54, textAlign: 'right' }]}>WATER</Text>
            </View>

            {/* Table Rows */}
            {rows.map(({ u, b }) => {
              const isVacant = u.occupancy === 'vacant';
              return (
                <View
                  key={u.id}
                  style={[s.tableRow, isVacant && { opacity: 0.45 }]}
                >
                  <Text style={[s.td, s.tdBold, { width: 36 }]}>{u.unitCode}</Text>
                  <Text style={[s.td, { flex: 1 }]} numberOfLines={1}>
                    {isVacant ? 'Vacant' : u.tenantName}
                  </Text>
                  <Text style={[s.td, { width: 72, fontSize: 10 }]}>
                    {u.waterPrev}-&gt;{u.waterCurr}
                  </Text>
                  <Text style={[s.td, { width: 42, textAlign: 'right' }]}>{b.waterUsed}</Text>
                  <Text style={[s.td, { width: 54, textAlign: 'right' }]}>
                    {b.waterCharge.toLocaleString()}
                  </Text>
                </View>
              );
            })}

            {/* Total Row */}
            <View style={s.totalRow}>
              <Text style={[s.totalLabel, { flex: 1 }]}>TOTAL TO INVOICE TENANTS</Text>
              <Text style={[s.totalVal, { width: 42, textAlign: 'right' }]}>{totalWater}</Text>
              <Text style={[s.totalVal, { width: 54, textAlign: 'right' }]}>
                {totalWaterCharge.toLocaleString()}
              </Text>
            </View>

            <View style={s.divider} />

            {/* Footer meter reconciliation */}
            <View style={s.footerRecon}>
              <Text style={s.reconTxt}>
                Main Gate + Tanker:{' '}
                <Text style={s.reconBold}>{mainGate + tanker} units</Text>
              </Text>
              <Text style={s.reconTxt}>
                House Meters:{' '}
                <Text style={s.reconBold}>{totalWater} units</Text>
              </Text>
            </View>
          </View>
        ) : (
          /* ---- CSV / EXCEL VIEW ---- */
          <View style={s.docCard}>
            <Text style={s.csvTitle}>{prop.name}</Text>
            <Text style={s.csvSub}>{PERIOD} · Excel Sheet (.CSV)</Text>

            <View style={s.divider} />

            {/* CSV Table Header */}
            <View style={[s.tableHeader, { paddingVertical: 6 }]}>
              <Text style={[s.th, { width: 36 }]}>HSE</Text>
              <Text style={[s.th, { flex: 1 }]}>TENANT</Text>
              <Text style={[s.th, { width: 52, textAlign: 'right' }]}>WATER</Text>
              <Text style={[s.th, { width: 52, textAlign: 'right' }]}>SVC</Text>
              <Text style={[s.th, { width: 60, textAlign: 'right' }]}>TOTAL</Text>
            </View>

            {rows.map(({ u, b }) => {
              const isVacant = u.occupancy === 'vacant';
              const svc =
                (b.fixedBillablesTotal || 0) - (b.fixedBillables || []).filter((f) => f.label.toLowerCase().includes('parking')).reduce((a, f) => a + f.amount, 0);
              return (
                <View key={u.id} style={[s.tableRow, isVacant && { opacity: 0.4 }]}>
                  <Text style={[s.td, s.tdBold, { width: 36 }]}>{u.unitCode}</Text>
                  <Text style={[s.td, { flex: 1 }]} numberOfLines={1}>
                    {isVacant ? 'Vacant' : u.tenantName}
                  </Text>
                  <Text style={[s.td, { width: 52, textAlign: 'right' }]}>{b.waterCharge.toLocaleString()}</Text>
                  <Text style={[s.td, { width: 52, textAlign: 'right' }]}>{svc.toLocaleString()}</Text>
                  <Text style={[s.td, s.tdBold, { width: 60, textAlign: 'right', color: '#059669' }]}>
                    {b.totalBillable.toLocaleString()}
                  </Text>
                </View>
              );
            })}

            <View style={s.totalRow}>
              <Text style={[s.totalLabel, { flex: 1 }]}>GRAND TOTAL</Text>
              <Text style={[s.totalVal, { width: 60, textAlign: 'right' }]}>
                {fmtKES(grandTotal)}
              </Text>
            </View>

            <View style={s.divider} />
            <TouchableOpacity style={s.csvExportBtn} onPress={handleExcelCsv}>
              <MaterialIcons name="download" size={18} color="#FFFFFF" />
              <Text style={s.csvExportTxt}>Export / Share CSV File</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Bottom Action Bar */}
      <View style={s.actionBar}>
        <TouchableOpacity style={s.btnGreen} onPress={handleWhatsApp}>
          <FontAwesome5 name="whatsapp" size={16} color="#FFFFFF" />
          <Text style={s.btnTxt}>WhatsApp Officer</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.btnDark} onPress={handleExcelCsv}>
          <MaterialIcons name="download" size={16} color="#FFFFFF" />
          <Text style={s.btnTxt}>Excel (.CSV)</Text>
        </TouchableOpacity>
        <View style={s.actionRow2}>
          <TouchableOpacity style={[s.btnGray, { flex: 1 }]} onPress={handleEmail}>
            <MaterialIcons name="email" size={16} color="#0F172A" />
            <Text style={s.btnGrayTxt}>Email Officer</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.btnGray, { flex: 1 }]} onPress={handlePrintPdf}>
            <MaterialIcons name="print" size={16} color="#0F172A" />
            <Text style={s.btnGrayTxt}>Print / Save PDF</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  topBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  topEyebrow: { fontSize: 10, fontWeight: '800', color: '#059669', letterSpacing: 0.5 },
  topTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabBtnActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  tabTxt: { fontSize: 11.5, fontWeight: '800', color: '#475569' },
  tabTxtActive: { color: '#FFFFFF' },
  scroll: { padding: 14, paddingBottom: 24 },

  /* Document card */
  docCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  docHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  docEyebrow: { fontSize: 8.5, fontWeight: '800', color: '#059669', letterSpacing: 0.6 },
  docPeriod: { fontSize: 9, fontWeight: '800', color: '#475569' },
  docTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 10 },
  docPropName: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  docAttn: { fontSize: 10.5, color: '#475569', marginTop: 3 },
  docKES: { fontSize: 10, fontWeight: '800', color: '#475569' },
  docAmount: { fontSize: 20, fontWeight: '800', color: '#0F172A', fontVariant: ['tabular-nums'] },
  docPaybill: { fontSize: 9, fontWeight: '700', color: '#059669', marginTop: 2 },
  docPaybillNum: { fontSize: 12, fontWeight: '800', color: '#059669' },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 10 },
  metaRow: { flexDirection: 'row', gap: 4 },
  metaLabel: { fontSize: 9, fontWeight: '700', color: '#94A3B8', textTransform: 'uppercase' },
  metaVal: { fontSize: 11, fontWeight: '800', color: '#0F172A', marginTop: 2 },

  /* Table */
  tableHeader: {
    flexDirection: 'row',
    paddingVertical: 5,
    backgroundColor: '#F8FAFC',
    borderRadius: 6,
    paddingHorizontal: 4,
    marginBottom: 2,
  },
  th: { fontSize: 9, fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase' },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    alignItems: 'center',
  },
  td: { fontSize: 11, color: '#374151' },
  tdBold: { fontWeight: '800', color: '#0F172A' },
  totalRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 4,
    backgroundColor: '#F0FDF4',
    borderRadius: 6,
    marginTop: 4,
    alignItems: 'center',
  },
  totalLabel: { fontSize: 10, fontWeight: '800', color: '#059669', textTransform: 'uppercase' },
  totalVal: { fontSize: 11, fontWeight: '800', color: '#059669' },
  footerRecon: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 2 },
  reconTxt: { fontSize: 10.5, color: '#64748B' },
  reconBold: { fontWeight: '800', color: '#0F172A' },

  /* CSV tab extras */
  csvTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  csvSub: { fontSize: 11.5, color: '#64748B', marginTop: 2 },
  csvExportBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  csvExportTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },

  /* Action bar */
  actionBar: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    padding: 12,
    gap: 8,
  },
  btnGreen: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnDark: {
    height: 44,
    borderRadius: 14,
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionRow2: { flexDirection: 'row', gap: 8 },
  btnGray: {
    height: 42,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  btnGrayTxt: { color: '#0F172A', fontSize: 12.5, fontWeight: '800' },
});
