import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  StyleSheet,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { fmtKES } from '../../data/v3SeedData';
import { shareAccountantVoucherPdf } from '../../utils/v3Exports';
import V3TopBar from '../../components/V3TopBar';
import V3SideDrawer from '../../components/V3SideDrawer';

const ledgerLabel = (bearer) => {
  if (bearer === 'landlord_capex') return 'CAPEX';
  if (bearer === 'tenant') return 'TENANT';
  return 'OPEX REPAIR';
};

export default function V3QuotesScreen({ route, navigation }) {
  const ws = useV3Workspace();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tab, setTab] = useState('pending');
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState('');
  const [newOpen, setNewOpen] = useState(Boolean(route?.params?.openNew));

  const [qUnit, setQUnit] = useState('House A1');
  const [qTitle, setQTitle] = useState('');
  const [qVendor, setQVendor] = useState('');
  const [qKra, setQKra] = useState('');
  const [qPayout, setQPayout] = useState('M-Pesa Till ');
  const [qAmt, setQAmt] = useState('');

  useEffect(() => {
    if (route?.params?.openNew) setNewOpen(true);
  }, [route?.params?.openNew]);

  useEffect(() => {
    if (route?.params?.quoteId) {
      setSelectedId(route.params.quoteId);
      navigation.setParams({ quoteId: null });
    }
  }, [route?.params?.quoteId]);


  const selected = ws.quotations.find((q) => q.id === selectedId);

  const sendToAccountant = (q) => {
    ws.updateQuote(q.id, { accountantStatus: 'sent_to_accountant', accountantSentAt: 'Just now' });
    shareAccountantVoucherPdf(q, ws.contacts);
  };

  const approve = (id) =>
    ws.updateQuote(id, { status: 'approved', approvedBy: ws.actorName, approvedAt: 'Just now' });

  // ── VOUCHER DETAIL ──────────────────────────────────────────────
  if (selected) {
    const portfolio = ws.contacts?.companyName || 'Mwangi Holdings Portfolio';
    const accName = ws.contacts?.accountantName || 'Grace Wanjiru';
    const accFirm = ws.contacts?.accountantFirm || 'Wanjiru & Associates Accountants';
    const statusLabel =
      selected.status === 'approved' ? 'APPROVED' :
      selected.status === 'rejected' ? 'DECLINED' : 'PENDING';
    const statusColor =
      selected.status === 'approved' ? '#059669' :
      selected.status === 'rejected' ? '#B91C1C' : '#D97706';
    const statusBg =
      selected.status === 'approved' ? '#D1FAE5' :
      selected.status === 'rejected' ? '#FEF2F2' : '#FEF3C7';

    return (
      <View style={s.root}>
        {/* Voucher top bar */}
        <View style={s.vBar}>
          <View style={{ flex: 1 }}>
            <Text style={s.vBarTitle}>ACCOUNTANT PAYMENT VOUCHER (PDF + CSV)</Text>
            <Text style={s.vBarSub} numberOfLines={1}>
              {selected.refNumber} · {accFirm}
            </Text>
          </View>
          <TouchableOpacity style={s.closeBtn} onPress={() => setSelectedId(null)}>
            <MaterialIcons name="close" size={18} color="#475569" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={s.vScroll}>
          <View style={s.vDoc}>
            {/* Doc header row */}
            <View style={s.rowBetween}>
              <Text style={s.vSection}>MAINTENANCE PAYMENT REQUISITION & BOQ</Text>
              <Text style={s.vRef}>{selected.refNumber}</Text>
            </View>

            <Text style={s.vPortfolio}>{portfolio}</Text>

            {/* Accountant row */}
            <View style={s.vAccRow}>
              <Text style={s.vAccTxt} numberOfLines={2}>
                {'To: '}<Text style={{ fontWeight: '800' }}>{accName}</Text>
                {' (Accountant) ('}{accFirm}{')'}
              </Text>
              <View style={[s.statusBadge, { backgroundColor: statusBg }]}>
                <Text style={[s.statusBadgeTxt, { color: statusColor }]}>{statusLabel}</Text>
              </View>
            </View>

            <View style={s.divider} />

            {/* Work details */}
            <Text style={s.vWorkTitle}>{selected.title}</Text>
            <Text style={s.vWorkSub}>
              {selected.propertyName} · {selected.unitOrArea}
              {selected.workOrderNo ? ` · Work Order ${selected.workOrderNo}` : ''}
            </Text>

            {/* Tags */}
            <View style={s.tagsRow}>
              <View style={s.tagGray}>
                <Text style={s.tagGrayTxt}>Ledger: {ledgerLabel(selected.costBearer)}</Text>
              </View>
              {selected.etimsReady && (
                <View style={s.tagGreen}>
                  <MaterialIcons name="check-circle" size={11} color="#059669" />
                  <Text style={s.tagGreenTxt}>KRA eTIMS Tax Invoice Ready</Text>
                </View>
              )}
            </View>

            <View style={s.divider} />

            {/* Payee info */}
            <View style={s.payeeTable}>
              {[
                { label: 'PAYEE VENDOR', val: `${selected.vendorName}${selected.vendorPhone ? ` (${selected.vendorPhone})` : ''}` },
                { label: 'KRA PIN', val: selected.vendorKraPin || '—' },
                { label: 'DISBURSEMENT\nTO', val: selected.vendorPaymentDetails || '—' },
              ].map((row, i) => (
                <View key={i} style={s.payeeRow}>
                  <Text style={s.payeeLabel}>{row.label}</Text>
                  <Text style={s.payeeVal}>{row.val}</Text>
                </View>
              ))}
            </View>

            <View style={s.divider} />

            {/* BOQ table */}
            <View style={s.boqHead}>
              <Text style={[s.boqHeadTxt, { flex: 1 }]}>BOQ ITEM</Text>
              <Text style={[s.boqHeadTxt, { width: 52, textAlign: 'center' }]}>QTY</Text>
              <Text style={[s.boqHeadTxt, { width: 80, textAlign: 'right' }]}>{'TOTAL\n(KES)'}</Text>
            </View>
            {(selected.items || []).map((it, idx) => (
              <View key={idx} style={s.boqRow}>
                <Text style={[s.boqItem, { flex: 1 }]}>{it.description}</Text>
                <Text style={[s.boqQty, { width: 52, textAlign: 'center' }]}>{it.qty} {it.unit}</Text>
                <Text style={[s.boqAmt, { width: 80, textAlign: 'right' }]}>{(it.total || 0).toLocaleString()}</Text>
              </View>
            ))}
            <View style={s.boqTotalRow}>
              <Text style={[s.boqTotalLabel, { flex: 1 }]}>TOTAL</Text>
              <Text style={[s.boqGrandTotal, { width: 80, textAlign: 'right' }]}>{fmtKES(selected.grandTotal)}</Text>
            </View>
          </View>

          {/* Comparative bids (pending only) */}
          {(selected.comparativeBids || []).length > 1 && selected.status === 'pending' && (
            <View style={[s.vDoc, { marginTop: 12 }]}>
              <Text style={s.vSection}>COMPARE FUNDI QUOTES</Text>
              {selected.comparativeBids.map((bid) => (
                <View key={bid.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: 4 }}>
                  <View style={s.rowBetween}>
                    <Text style={s.vWorkTitle}>{bid.vendorName}</Text>
                    <Text style={s.vWorkTitle}>{fmtKES(bid.total)}</Text>
                  </View>
                  <Text style={s.vWorkSub}>{bid.warrantyDays}-day guarantee · {bid.etimsReady ? 'eTIMS Ready' : 'No eTIMS'}</Text>
                  {ws.role === 'landlord' && (
                    <TouchableOpacity
                      style={[s.btnGreen, { height: 38, marginTop: 6, flexDirection: 'row', gap: 6 }]}
                      onPress={() => ws.updateQuote(selected.id, {
                        vendorName: bid.vendorName, vendorKraPin: bid.kraPin,
                        etimsReady: bid.etimsReady, grandTotal: bid.total,
                        status: 'approved', approvedBy: ws.actorName, approvedAt: 'Just now',
                      })}
                    >
                      <Text style={s.btnGreenTxt}>Choose & Approve ({fmtKES(bid.total)})</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </View>
          )}

          <View style={{ height: 20 }} />
        </ScrollView>

        {/* Bottom actions */}
        <View style={s.vActions}>
          {selected.status === 'pending' && ws.role === 'landlord' ? (
            <>
              <TouchableOpacity
                style={[s.btnGreen, { flexDirection: 'row', gap: 8 }]}
                onPress={() => approve(selected.id)}
              >
                <MaterialIcons name="check" size={16} color="#FFFFFF" />
                <Text style={s.btnGreenTxt}>Approve Quote</Text>
              </TouchableOpacity>
              <View style={[s.rowGap, { gap: 8 }]}>
                <TouchableOpacity style={[s.outlineBtn, { flex: 1 }]} onPress={() => sendToAccountant(selected)}>
                  <MaterialIcons name="picture-as-pdf" size={14} color="#0F172A" />
                  <Text style={s.outlineBtnTxt}>Send PDF Voucher</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.redBtn, { flex: 1 }]} onPress={() => ws.updateQuote(selected.id, { status: 'rejected' })}>
                  <Text style={s.redBtnTxt}>Decline</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              <TouchableOpacity style={[s.btnGreen, { flexDirection: 'row', gap: 8 }]} onPress={() => sendToAccountant(selected)}>
                <MaterialIcons name="share" size={16} color="#FFFFFF" />
                <Text style={s.btnGreenTxt}>Send PDF Voucher to Accountant</Text>
              </TouchableOpacity>
              <View style={[s.rowGap, { gap: 8 }]}>
                <TouchableOpacity style={[s.outlineBtn, { flex: 1 }]} onPress={() => sendToAccountant(selected)}>
                  <MaterialIcons name="file-download" size={14} color="#0F172A" />
                  <Text style={s.outlineBtnTxt}>Download .CSV</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.outlineBtnGreen, { flex: 1 }]} onPress={() => sendToAccountant(selected)}>
                  <MaterialIcons name="chat" size={14} color="#059669" />
                  <Text style={s.outlineBtnGreenTxt}>WhatsApp Accountant</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </View>
    );
  }

  // ── LIST VIEW ───────────────────────────────────────────────────
  const visible = ws.quotations
    .filter((q) => q.status === tab)
    .filter((q) => {
      if (!search) return true;
      const q_ = search.toLowerCase();
      return (
        q.title?.toLowerCase().includes(q_) ||
        q.vendorName?.toLowerCase().includes(q_) ||
        q.refNumber?.toLowerCase().includes(q_)
      );
    });

  return (
    <View style={s.root}>
      <V3TopBar
        title="Quotes"
        subtitle="Fundi BoQs & Accountant Vouchers"
        onMenuPress={() => setDrawerOpen(true)}
        onSettingsPress={() => navigation.navigate('SettingsHub')}
        rightAction={
          <TouchableOpacity style={s.btnGreenSmall} onPress={() => setNewOpen(true)}>
            <Text style={s.btnGreenSmallTxt}>+ New</Text>
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={s.scroll}>
        {/* Segment tabs */}
        <View style={s.segBar}>
          {[
            { k: 'pending', l: 'Pending', count: ws.quotations.filter(q => q.status === 'pending').length },
            { k: 'approved', l: 'Approved', count: ws.quotations.filter(q => q.status === 'approved').length },
            { k: 'rejected', l: 'Declined', count: ws.quotations.filter(q => q.status === 'rejected').length },
          ].map((t) => (
            <TouchableOpacity key={t.k} style={[s.segBtn, tab === t.k && s.segBtnActive]} onPress={() => setTab(t.k)}>
              <Text style={[s.segTxt, tab === t.k && s.segTxtActive]}>{t.l} ({t.count})</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Search */}
        <View style={s.searchBar}>
          <MaterialIcons name="search" size={16} color="#94A3B8" />
          <TextInput
            style={s.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search quote or fundi..."
            placeholderTextColor="#94A3B8"
          />
        </View>

        {/* Cards */}
        {visible.map((q) => (
          <TouchableOpacity key={q.id} style={s.card} onPress={() => setSelectedId(q.id)} activeOpacity={0.85}>
            {/* Ref + Amount */}
            <View style={s.rowBetween}>
              <Text style={s.muted}>{q.refNumber} · {q.unitOrArea}</Text>
              <Text style={s.amount}>KES {(q.grandTotal || 0).toLocaleString()}</Text>
            </View>
            {/* Title */}
            <Text style={s.cardTitle}>{q.title}</Text>
            {/* Vendor + Property */}
            <Text style={s.muted}>{q.vendorName} · {q.propertyName}</Text>

            {/* Action row */}
            <View style={[s.rowBetween, { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' }]}>
              <TouchableOpacity
                style={s.graySmall}
                onPress={() => setSelectedId(q.id)}
              >
                <MaterialIcons name="description" size={14} color="#475569" />
                <Text style={s.graySmallTxt}>Quote PDF</Text>
              </TouchableOpacity>

              {q.status === 'pending' && ws.role === 'landlord' ? (
                <TouchableOpacity
                  style={s.btnGreenSmall}
                  onPress={() => approve(q.id)}
                >
                  <MaterialIcons name="check" size={14} color="#FFFFFF" />
                  <Text style={s.btnGreenSmallTxt}>Approve</Text>
                </TouchableOpacity>
              ) : q.status === 'approved' ? (
                <TouchableOpacity style={s.btnGreenSmall} onPress={() => sendToAccountant(q)}>
                  <Text style={s.btnGreenSmallTxt}>To Accountant</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* New Quote Modal */}
      <Modal visible={newOpen} animationType="slide" onRequestClose={() => setNewOpen(false)}>
        <View style={s.root}>
          <V3TopBar title="New Fundi Quotation" showBack onBackPress={() => setNewOpen(false)} />
          <ScrollView contentContainerStyle={s.scroll}>
            <View style={[s.card, { gap: 10 }]}>
              <TextInput style={s.input} value={qUnit} onChangeText={setQUnit} placeholder="House / Area" />
              <TextInput style={s.input} value={qTitle} onChangeText={setQTitle} placeholder="Work description" />
              <TextInput style={s.input} value={qVendor} onChangeText={setQVendor} placeholder="Fundi / Vendor Name" />
              <TextInput style={s.input} value={qAmt} onChangeText={setQAmt} keyboardType="numeric" placeholder="Total KES" />
              <TextInput style={s.input} value={qKra} onChangeText={setQKra} placeholder="KRA PIN (optional)" />
              <TextInput style={s.input} value={qPayout} onChangeText={setQPayout} placeholder="M-Pesa Till / Paybill" />
              <TouchableOpacity
                style={s.btnGreen}
                onPress={() => {
                  const amt = parseFloat(qAmt) || 0;
                  if (!qTitle.trim() || amt <= 0) return;
                  const prop = ws.properties[0];
                  ws.createQuote({
                    propertyId: prop?.id || 'v3_kilimani',
                    propertyName: prop?.name || 'Portfolio',
                    unitOrArea: qUnit.trim(),
                    title: qTitle.trim(),
                    costBearer: 'landlord_opex',
                    vendorName: qVendor.trim() || 'Site Fundi',
                    vendorPhone: '+254722100450',
                    vendorKraPin: qKra.trim().toUpperCase(),
                    etimsReady: Boolean(qKra.trim()),
                    vendorPaymentDetails: qPayout.trim(),
                    paymentSchedule: '50% Deposit / 50% on Sign-Off',
                    items: [{ description: qTitle.trim(), qty: 1, unit: 'job', unitPrice: amt, total: amt }],
                    grandTotal: amt,
                  });
                  setQTitle('');
                  setQAmt('');
                  setNewOpen(false);
                }}
              >
                <Text style={s.btnGreenTxt}>Submit Quotation</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, paddingBottom: 32, gap: 12 },

  // List
  segBar: { flexDirection: 'row', backgroundColor: '#FFFFFF', padding: 4, borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', gap: 4 },
  segBtn: { flex: 1, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segBtnActive: { backgroundColor: '#0F172A' },
  segTxt: { fontSize: 11.5, fontWeight: '800', color: '#64748B' },
  segTxtActive: { color: '#FFFFFF' },

  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 12, height: 42 },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A' },

  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', gap: 4 },
  amount: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', lineHeight: 20 },
  muted: { fontSize: 11.5, color: '#64748B' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowGap: { flexDirection: 'row', alignItems: 'center' },

  btnGreen: { height: 46, borderRadius: 12, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  btnGreenTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  btnGreenSmall: { height: 36, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 5 },
  btnGreenSmallTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  graySmall: { height: 36, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 5 },
  graySmallTxt: { color: '#475569', fontSize: 11.5, fontWeight: '800' },
  redBtn: { height: 46, borderRadius: 12, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', alignItems: 'center', justifyContent: 'center' },
  redBtnTxt: { color: '#B91C1C', fontSize: 13, fontWeight: '800' },
  outlineBtn: { height: 44, borderRadius: 12, backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  outlineBtnTxt: { color: '#0F172A', fontSize: 12, fontWeight: '800' },
  outlineBtnGreen: { height: 44, borderRadius: 12, backgroundColor: '#F0FDF4', borderWidth: 1.5, borderColor: '#6EE7B7', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  outlineBtnGreenTxt: { color: '#059669', fontSize: 12, fontWeight: '800' },
  input: { height: 44, borderRadius: 12, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 12, fontSize: 13, color: '#0F172A' },

  // Voucher
  vBar: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0', paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  vBarTitle: { fontSize: 11, fontWeight: '800', color: '#0F172A', letterSpacing: 0.4 },
  vBarSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  closeBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },

  vScroll: { padding: 14, paddingBottom: 20 },
  vDoc: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E2E8F0', gap: 10 },

  vSection: { fontSize: 9.5, fontWeight: '800', color: '#059669', letterSpacing: 0.6, flex: 1 },
  vRef: { fontSize: 10.5, fontWeight: '800', color: '#475569' },
  vPortfolio: { fontSize: 18, fontWeight: '900', color: '#0F172A', marginTop: 2 },

  vAccRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  vAccTxt: { flex: 1, fontSize: 11.5, color: '#475569', lineHeight: 17 },
  statusBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  statusBadgeTxt: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },

  divider: { height: 1, backgroundColor: '#E2E8F0' },

  vWorkTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  vWorkSub: { fontSize: 11.5, color: '#64748B' },

  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tagGray: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F1F5F9', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 },
  tagGrayTxt: { fontSize: 10.5, fontWeight: '700', color: '#475569' },
  tagGreen: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#F0FDF4', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4, borderWidth: 1, borderColor: '#6EE7B7' },
  tagGreenTxt: { fontSize: 10.5, fontWeight: '700', color: '#059669' },

  payeeTable: { gap: 8 },
  payeeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  payeeLabel: { fontSize: 9.5, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5, width: 90, paddingTop: 1 },
  payeeVal: { flex: 1, fontSize: 12.5, fontWeight: '700', color: '#0F172A' },

  boqHead: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 8, padding: 8 },
  boqHeadTxt: { fontSize: 9.5, fontWeight: '800', color: '#64748B', letterSpacing: 0.5 },
  boqRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  boqItem: { fontSize: 12.5, color: '#0F172A' },
  boqQty: { fontSize: 12, color: '#475569' },
  boqAmt: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  boqTotalRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 8 },
  boqTotalLabel: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  boqGrandTotal: { fontSize: 14, fontWeight: '900', color: '#059669' },

  vActions: { backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E2E8F0', padding: 14, gap: 8 },
});
