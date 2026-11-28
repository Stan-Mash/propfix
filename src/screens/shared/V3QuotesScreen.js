import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Modal, TextInput, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import {
  collection, onSnapshot, addDoc, updateDoc, doc,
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
const ACCT_STATUS = { not_sent: 'Not Sent', sent_to_accountant: 'With Accountant', disbursed: 'Disbursed' };
const ACCT_COLOR = { not_sent: colors.textMuted || '#6B7280', sent_to_accountant: '#F59E0B', disbursed: '#22C55E' };

const fmtKES = (n) => n ? 'KES ' + Number(n).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : 'KES 0';

const emptyBoqLine = () => ({ id: Date.now().toString(), description: '', qty: '1', unit: 'No.', unitRate: '', lineTotal: 0 });

export default function V3QuotesScreen({ navigation }) {
  const { user, userProfile, workspaceId } = useAuth();
  const { properties } = usePortfolio();
  const [quotes, setQuotes] = useState([]);
  const [repairs, setRepairs] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(0);
  const [detail, setDetail] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [showDecline, setShowDecline] = useState(false);

  const role = userProfile?.role || 'caretaker';
  const canApprove = role === 'landlord' || role === 'manager';

  const [form, setForm] = useState({
    propertyId: '', repairId: '', title: '',
    vendorName: '', vendorKraPin: '', etimsReady: false,
    payoutAccount: '', payoutBank: '',
    items: [emptyBoqLine()],
  });

  useEffect(() => {
    if (!workspaceId) return;
    const q = query(collection(db, 'workspaces', workspaceId, 'quotations'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, snap => {
      setQuotes(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    const unsub1 = onSnapshot(collection(db, 'workspaces', workspaceId, 'repairs'), snap =>
      setRepairs(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    const unsub2 = onSnapshot(collection(db, 'workspaces', workspaceId, 'vendors'), snap =>
      setVendors(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
    return () => { unsub1(); unsub2(); };
  }, [workspaceId]);

  // Keep detail in sync
  useEffect(() => {
    if (detail) {
      const updated = quotes.find(q => q.id === detail.id);
      if (updated) setDetail(updated);
    }
  }, [quotes]);

  const TAB_STATUS = [['pending'], ['approved'], ['declined']];
  const filtered = quotes.filter(q => TAB_STATUS[tab].includes(q.status));

  const computeTotal = (items) => items.reduce((s, it) => {
    const lt = (parseFloat(it.qty) || 0) * (parseFloat(it.unitRate) || 0);
    return s + lt;
  }, 0);

  const updateLine = (idx, key, val) => {
    const items = [...form.items];
    items[idx] = { ...items[idx], [key]: val };
    if (key === 'qty' || key === 'unitRate') {
      items[idx].lineTotal = (parseFloat(items[idx].qty) || 0) * (parseFloat(items[idx].unitRate) || 0);
    }
    setForm(f => ({ ...f, items }));
  };

  const submitQuote = async () => {
    if (!form.title.trim()) { Alert.alert('Title required'); return; }
    if (!form.vendorName.trim()) { Alert.alert('Vendor name required'); return; }
    const totalKes = computeTotal(form.items);
    const refNumber = 'QT-' + Date.now().toString().slice(-6);
    try {
      await addDoc(collection(db, 'workspaces', workspaceId, 'quotations'), {
        refNumber,
        propertyId: form.propertyId,
        repairId: form.repairId,
        title: form.title.trim(),
        vendorName: form.vendorName.trim(),
        vendorKraPin: form.vendorKraPin.trim(),
        etimsReady: form.etimsReady,
        payoutAccount: form.payoutAccount.trim(),
        payoutBank: form.payoutBank.trim(),
        status: 'pending',
        accountantStatus: 'not_sent',
        items: form.items.map(it => ({ ...it, lineTotal: (parseFloat(it.qty) || 0) * (parseFloat(it.unitRate) || 0) })),
        comparativeBids: [],
        totalKes,
        createdAt: serverTimestamp(),
        createdBy: user.uid,
      });
      setShowNew(false);
      setForm({ propertyId: '', repairId: '', title: '', vendorName: '', vendorKraPin: '', etimsReady: false, payoutAccount: '', payoutBank: '', items: [emptyBoqLine()] });
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  const approve = async (id) => {
    if (!canApprove) return;
    await updateDoc(doc(db, 'workspaces', workspaceId, 'quotations', id), { status: 'approved' });
  };

  const decline = async (id) => {
    if (!canApprove) return;
    await updateDoc(doc(db, 'workspaces', workspaceId, 'quotations', id), { status: 'declined', declineReason });
    setShowDecline(false);
    setDeclineReason('');
    setDetail(null);
  };

  const sendToAccountant = async (id) => {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'quotations', id), { accountantStatus: 'sent_to_accountant' });
  };

  if (loading) return (
    <View style={s.root}>
      <V3TopBar title="Quotes" onMenuPress={() => setDrawerOpen(true)} onSettingsPress={() => navigation.navigate('SettingsHub')} onProfilePress={() => navigation.navigate('PersonalProfile')} />
      <ActivityIndicator style={{ flex: 1 }} color={GREEN} />
      <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );

  if (detail) {
    const totalKes = detail.totalKes || computeTotal(detail.items || []);
    return (
      <View style={s.root}>
        <View style={s.detailBar}>
          <TouchableOpacity style={s.iconBtn} onPress={() => setDetail(null)}>
            <MaterialIcons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1, paddingHorizontal: 8 }}>
            <Text style={s.detailTitle} numberOfLines={1}>{detail.title}</Text>
            <Text style={s.detailSub}>{detail.refNumber}</Text>
          </View>
        </View>
        <ScrollView contentContainerStyle={s.detailPad}>
          {/* Vendor info */}
          <View style={s.vendorCard}>
            <Text style={s.vendorMain}>{detail.vendorName}</Text>
            {detail.vendorKraPin && <Text style={s.vendorKra}>KRA PIN: <Text style={{ fontVariant: ['tabular-nums'] }}>{detail.vendorKraPin}</Text></Text>}
            {detail.etimsReady && (
              <View style={s.etimsBadge}><MaterialIcons name="verified" size={12} color={GREEN} /><Text style={s.etimsTxt}>eTIMS Compliant</Text></View>
            )}
          </View>

          {/* BoQ table */}
          <Text style={s.sectionHead}>Bill of Quantities</Text>
          <View style={s.boqHeader}>
            <Text style={[s.boqCol, { flex: 3 }]}>Description</Text>
            <Text style={[s.boqCol, { flex: 1, textAlign: 'right' }]}>Qty</Text>
            <Text style={[s.boqCol, { flex: 2, textAlign: 'right' }]}>Rate</Text>
            <Text style={[s.boqCol, { flex: 2, textAlign: 'right' }]}>Total</Text>
          </View>
          {(detail.items || []).map((it, i) => (
            <View key={i} style={s.boqRow}>
              <Text style={[s.boqCell, { flex: 3 }]}>{it.description}</Text>
              <Text style={[s.boqCell, { flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] }]}>{it.qty}</Text>
              <Text style={[s.boqCell, { flex: 2, textAlign: 'right', fontVariant: ['tabular-nums'] }]}>{Number(it.unitRate || 0).toLocaleString()}</Text>
              <Text style={[s.boqCell, { flex: 2, textAlign: 'right', fontVariant: ['tabular-nums'] }]}>{Number(it.lineTotal || 0).toLocaleString()}</Text>
            </View>
          ))}
          <View style={s.boqTotal}>
            <Text style={s.boqTotalLabel}>Total</Text>
            <Text style={s.boqTotalVal}>{fmtKES(totalKes)}</Text>
          </View>

          {/* Comparative bids */}
          {(detail.comparativeBids || []).length > 0 && (
            <>
              <Text style={s.sectionHead}>Comparative Bids</Text>
              {detail.comparativeBids.map((b, i) => (
                <View key={i} style={s.bidRow}>
                  <Text style={s.bidName}>{b.vendorName}</Text>
                  <Text style={s.bidKes}>{fmtKES(b.totalKes)}</Text>
                </View>
              ))}
            </>
          )}

          {/* Accountant status */}
          {detail.status === 'approved' && (
            <View style={s.acctRow}>
              <MaterialIcons name="account-balance" size={16} color={ACCT_COLOR[detail.accountantStatus] || colors.textMuted} />
              <Text style={[s.acctTxt, { color: ACCT_COLOR[detail.accountantStatus] }]}>{ACCT_STATUS[detail.accountantStatus] || detail.accountantStatus}</Text>
              {detail.accountantStatus === 'not_sent' && canApprove && (
                <TouchableOpacity style={s.acctBtn} onPress={() => sendToAccountant(detail.id)}>
                  <Text style={s.acctBtnTxt}>Send to Accountant</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Actions */}
          {canApprove && detail.status === 'pending' && (
            <View style={s.actionRow}>
              <TouchableOpacity style={[s.actionBtn, s.approveBtn]} onPress={() => approve(detail.id)}>
                <MaterialIcons name="check" size={16} color="#fff" />
                <Text style={s.approveTxt}>Approve</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.actionBtn, s.declineBtn]} onPress={() => setShowDecline(true)}>
                <MaterialIcons name="close" size={16} color="#EF4444" />
                <Text style={s.declineTxt}>Decline</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Decline reason */}
          {detail.status === 'declined' && detail.declineReason && (
            <View style={s.declinedNote}>
              <Text style={s.declinedNoteLabel}>Decline reason:</Text>
              <Text style={s.declinedNoteTxt}>{detail.declineReason}</Text>
            </View>
          )}
        </ScrollView>

        {/* Decline modal */}
        <Modal visible={showDecline} transparent animationType="fade">
          <View style={s.declineOverlay}>
            <View style={s.declineCard}>
              <Text style={s.declineTitle}>Reason for Declining</Text>
              <TextInput style={s.declineInput} value={declineReason} onChangeText={setDeclineReason}
                placeholder="Enter reason..." placeholderTextColor={colors.textMuted} multiline autoFocus />
              <View style={s.declineBtns}>
                <TouchableOpacity style={s.declineCancelBtn} onPress={() => setShowDecline(false)}>
                  <Text style={s.declineCancelTxt}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.declineConfirmBtn} onPress={() => decline(detail.id)}>
                  <Text style={s.declineConfirmTxt}>Decline</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <View style={s.root}>
      <V3TopBar
        title="Quotes"
        onMenuPress={() => setDrawerOpen(true)}
        onSettingsPress={() => navigation.navigate('SettingsHub')}
        onProfilePress={() => navigation.navigate('PersonalProfile')}
      />

      <View style={s.tabRow}>
        {['Pending', 'Approved', 'Declined'].map((t, i) => (
          <TouchableOpacity key={i} style={[s.tabBtn, tab === i && s.tabActive]} onPress={() => setTab(i)}>
            <Text style={[s.tabTxt, tab === i && s.tabActiveTxt]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={q => q.id}
        contentContainerStyle={{ padding: 12, gap: 10 }}
        ListEmptyComponent={<Text style={s.empty}>No quotes in this tab.</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity style={s.card} onPress={() => setDetail(item)} activeOpacity={0.8}>
            <View style={s.cardHeader}>
              <Text style={s.refNo}>{item.refNumber}</Text>
              {item.etimsReady && (
                <View style={s.etimsBadge}><MaterialIcons name="verified" size={11} color={GREEN} /><Text style={s.etimsTxt}>eTIMS</Text></View>
              )}
            </View>
            <Text style={s.cardTitle}>{item.title}</Text>
            <Text style={s.cardVendor}>{item.vendorName}</Text>
            <View style={s.cardFooter}>
              <Text style={s.cardTotal}>{fmtKES(item.totalKes)}</Text>
              {item.status === 'approved' && (
                <View style={[s.acctChip, { backgroundColor: ACCT_COLOR[item.accountantStatus] + '20' }]}>
                  <Text style={[s.acctChipTxt, { color: ACCT_COLOR[item.accountantStatus] }]}>{ACCT_STATUS[item.accountantStatus]}</Text>
                </View>
              )}
              {canApprove && item.status === 'pending' && (
                <TouchableOpacity style={s.quickApprove} onPress={(e) => { e.stopPropagation?.(); approve(item.id); }}>
                  <MaterialIcons name="check-circle" size={22} color={GREEN} />
                </TouchableOpacity>
              )}
            </View>
          </TouchableOpacity>
        )}
      />

      {canApprove && (
        <TouchableOpacity style={s.fab} onPress={() => setShowNew(true)} activeOpacity={0.85}>
          <MaterialIcons name="add" size={28} color="#fff" />
        </TouchableOpacity>
      )}

      {/* New Quote Modal */}
      <Modal visible={showNew} animationType="slide" onRequestClose={() => setShowNew(false)}>
        <View style={s.modalRoot}>
          <View style={s.modalHeader}>
            <Text style={s.modalTitle}>New Quotation</Text>
            <TouchableOpacity onPress={() => setShowNew(false)}>
              <MaterialIcons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
            <FieldLabel>Property</FieldLabel>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
              {properties.map(p => (
                <TouchableOpacity key={p.id} style={[s.pill, form.propertyId === p.id && s.pillActive]}
                  onPress={() => setForm(f => ({ ...f, propertyId: p.id }))}>
                  <Text style={[s.pillTxt, form.propertyId === p.id && s.pillActiveTxt]}>{p.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <FieldLabel>Linked Repair (optional)</FieldLabel>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
              {repairs.filter(r => !form.propertyId || r.propertyId === form.propertyId).slice(0, 10).map(r => (
                <TouchableOpacity key={r.id} style={[s.pill, form.repairId === r.id && s.pillActive]}
                  onPress={() => setForm(f => ({ ...f, repairId: r.id, title: f.title || r.title }))}>
                  <Text style={[s.pillTxt, form.repairId === r.id && s.pillActiveTxt]} numberOfLines={1}>{r.workOrderNo}: {r.title}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <FieldLabel>Quote Title</FieldLabel>
            <TextInput style={s.input} value={form.title} onChangeText={v => setForm(f => ({ ...f, title: v }))}
              placeholder="e.g. Kitchen tap replacement" placeholderTextColor={colors.textMuted} />

            <FieldLabel>Vendor Name</FieldLabel>
            <TextInput style={s.input} value={form.vendorName} onChangeText={v => setForm(f => ({ ...f, vendorName: v }))}
              placeholder="Vendor / Fundi name" placeholderTextColor={colors.textMuted} />

            <FieldLabel>Vendor KRA PIN</FieldLabel>
            <TextInput style={[s.input, { fontVariant: ['tabular-nums'] }]} value={form.vendorKraPin}
              onChangeText={v => setForm(f => ({ ...f, vendorKraPin: v }))}
              placeholder="A0123456789B" placeholderTextColor={colors.textMuted} autoCapitalize="characters" />

            <FieldLabel>Payout Account</FieldLabel>
            <TextInput style={[s.input, { fontVariant: ['tabular-nums'] }]} value={form.payoutAccount}
              onChangeText={v => setForm(f => ({ ...f, payoutAccount: v }))}
              placeholder="Account number" placeholderTextColor={colors.textMuted} keyboardType="number-pad" />
            <TextInput style={s.input} value={form.payoutBank}
              onChangeText={v => setForm(f => ({ ...f, payoutBank: v }))}
              placeholder="Bank name" placeholderTextColor={colors.textMuted} />

            <TouchableOpacity style={s.etimsToggle} onPress={() => setForm(f => ({ ...f, etimsReady: !f.etimsReady }))}>
              <MaterialIcons name={form.etimsReady ? 'check-box' : 'check-box-outline-blank'} size={22} color={form.etimsReady ? GREEN : colors.textMuted} />
              <Text style={s.etimsToggleTxt}>eTIMS Compliant Vendor</Text>
            </TouchableOpacity>

            {/* BoQ lines */}
            <Text style={s.sectionHead}>Bill of Quantities</Text>
            {form.items.map((it, idx) => (
              <View key={it.id} style={s.boqInputRow}>
                <TextInput style={[s.boqInput, { flex: 3 }]} placeholder="Description"
                  placeholderTextColor={colors.textMuted} value={it.description}
                  onChangeText={v => updateLine(idx, 'description', v)} />
                <TextInput style={[s.boqInput, { flex: 1, fontVariant: ['tabular-nums'] }]} placeholder="Qty"
                  placeholderTextColor={colors.textMuted} value={String(it.qty)}
                  onChangeText={v => updateLine(idx, 'qty', v)} keyboardType="numeric" />
                <TextInput style={[s.boqInput, { flex: 2, fontVariant: ['tabular-nums'] }]} placeholder="Rate"
                  placeholderTextColor={colors.textMuted} value={String(it.unitRate)}
                  onChangeText={v => updateLine(idx, 'unitRate', v)} keyboardType="numeric" />
                <TouchableOpacity style={s.boqRemove} onPress={() => setForm(f => ({ ...f, items: f.items.filter((_, i2) => i2 !== idx) }))}>
                  <MaterialIcons name="remove-circle-outline" size={20} color="#EF4444" />
                </TouchableOpacity>
              </View>
            ))}
            <TouchableOpacity style={s.addLineBtn} onPress={() => setForm(f => ({ ...f, items: [...f.items, emptyBoqLine()] }))}>
              <MaterialIcons name="add" size={16} color={GREEN} />
              <Text style={s.addLineTxt}>Add Line</Text>
            </TouchableOpacity>
            <View style={s.boqTotal}>
              <Text style={s.boqTotalLabel}>Total</Text>
              <Text style={s.boqTotalVal}>{fmtKES(computeTotal(form.items))}</Text>
            </View>

            <TouchableOpacity style={s.saveBtn} onPress={submitQuote}>
              <Text style={s.saveTxt}>Save Quotation</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
}

function FieldLabel({ children }) {
  return <Text style={s.fieldLabel}>{children}</Text>;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  tabRow: { flexDirection: 'row', backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  tabBtn: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  tabActive: { borderBottomWidth: 2, borderBottomColor: GREEN },
  tabTxt: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  tabActiveTxt: { color: GREEN },
  card: { backgroundColor: colors.surface, borderRadius: 10, padding: 14, borderWidth: 1, borderColor: colors.border },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  refNo: { fontSize: 11, fontWeight: '700', color: colors.textMuted, fontVariant: ['tabular-nums'] },
  cardTitle: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 3 },
  cardVendor: { fontSize: 12, color: colors.textMuted, marginBottom: 8 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTotal: { fontSize: 15, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'], flex: 1 },
  acctChip: { borderRadius: 4, paddingHorizontal: 7, paddingVertical: 2 },
  acctChipTxt: { fontSize: 10, fontWeight: '700' },
  quickApprove: { padding: 2 },
  etimsBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: GREEN + '15', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  etimsTxt: { fontSize: 10, fontWeight: '700', color: GREEN },
  empty: { textAlign: 'center', color: colors.textMuted, padding: 40 },
  fab: { position: 'absolute', bottom: 24, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  modalRoot: { flex: 1, backgroundColor: colors.background },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  modalTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  modalBody: { padding: 16, paddingBottom: 40 },
  fieldLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, marginTop: 14 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, marginBottom: 4 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  pillActive: { borderColor: GREEN, backgroundColor: GREEN + '18' },
  pillTxt: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  pillActiveTxt: { color: GREEN },
  etimsToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  etimsToggleTxt: { fontSize: 14, color: colors.text },
  sectionHead: { fontSize: 13, fontWeight: '700', color: colors.text, marginTop: 20, marginBottom: 10 },
  boqInputRow: { flexDirection: 'row', gap: 4, marginBottom: 6, alignItems: 'center' },
  boqInput: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 8, fontSize: 12, color: colors.text },
  boqRemove: { padding: 2 },
  addLineBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8 },
  addLineTxt: { fontSize: 13, fontWeight: '600', color: GREEN },
  boqHeader: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: 4 },
  boqCol: { fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' },
  boqRow: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border + '50' },
  boqCell: { fontSize: 13, color: colors.text },
  boqTotal: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 2, borderTopColor: colors.border, marginTop: 4 },
  boqTotalLabel: { fontSize: 14, fontWeight: '700', color: colors.text },
  boqTotalVal: { fontSize: 16, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  saveBtn: { backgroundColor: GREEN, borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  saveTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
  // Detail view
  detailBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0B1320', height: 56, paddingHorizontal: 4 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  detailTitle: { fontSize: 15, fontWeight: '700', color: '#fff' },
  detailSub: { fontSize: 11, color: 'rgba(255,255,255,0.5)', fontVariant: ['tabular-nums'] },
  detailPad: { padding: 16, paddingBottom: 40 },
  vendorCard: { backgroundColor: colors.surface, borderRadius: 10, padding: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 16 },
  vendorMain: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 4 },
  vendorKra: { fontSize: 12, color: colors.textMuted, marginBottom: 4 },
  acctRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 10, padding: 12, marginTop: 16, borderWidth: 1, borderColor: colors.border },
  acctTxt: { fontSize: 13, fontWeight: '600', flex: 1 },
  acctBtn: { backgroundColor: '#22C55E20', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 },
  acctBtnTxt: { fontSize: 12, fontWeight: '700', color: GREEN },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 20 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 10, paddingVertical: 12, borderWidth: 1, borderColor: colors.border },
  approveBtn: { backgroundColor: GREEN, borderColor: GREEN },
  approveTxt: { fontSize: 14, fontWeight: '700', color: '#fff' },
  declineBtn: { borderColor: '#EF4444' },
  declineTxt: { fontSize: 14, fontWeight: '700', color: '#EF4444' },
  declinedNote: { backgroundColor: '#EF444415', borderRadius: 8, padding: 12, marginTop: 12 },
  declinedNoteLabel: { fontSize: 11, fontWeight: '700', color: '#EF4444', marginBottom: 4 },
  declinedNoteTxt: { fontSize: 13, color: colors.text },
  bidRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  bidName: { fontSize: 13, color: colors.text },
  bidKes: { fontSize: 13, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  declineOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  declineCard: { backgroundColor: colors.surface, borderRadius: 12, padding: 20 },
  declineTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 12 },
  declineInput: { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 12, fontSize: 14, color: colors.text, minHeight: 80, textAlignVertical: 'top', marginBottom: 16 },
  declineBtns: { flexDirection: 'row', gap: 10 },
  declineCancelBtn: { flex: 1, padding: 12, alignItems: 'center', borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  declineCancelTxt: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  declineConfirmBtn: { flex: 1, padding: 12, alignItems: 'center', borderRadius: 8, backgroundColor: '#EF4444' },
  declineConfirmTxt: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
