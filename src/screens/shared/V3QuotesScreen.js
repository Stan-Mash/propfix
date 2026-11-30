import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, FlatList, Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import {
  collection, query, where, onSnapshot, doc, updateDoc, serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { V3TopBar, StatusPill, fmtKES, fmtShortDate } from '../../components/V3Chrome';
import { useAuth } from '../../context/AuthContext';

const STATUS_TABS = [
  { key: 'pending',  label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'declined', label: 'Declined' },
];

const STATUS_TONE = {
  pending:  'warning',
  approved: 'success',
  declined: 'danger',
};

export default function V3QuotesScreen({ role, profile, onOpenMenu, onNotify, deepLinkQuoteId, onConsumeDeepLink }) {
  const { workspaceId } = useAuth();
  const wsId = workspaceId || profile?.workspaceId;

  const [quotes,    setQuotes]    = useState([]);
  const [statusTab, setStatusTab] = useState('pending');
  const [selected,  setSelected]  = useState(null);
  const [acting,    setActing]    = useState(false);

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(
      query(collection(db, 'quotes'), where('workspaceId', '==', wsId)),
      s => setQuotes(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))),
      err => console.warn('quotes sub error:', err.code)
    );
  }, [wsId]);

  useEffect(() => {
    if (deepLinkQuoteId) {
      const q = quotes.find(x => x.id === deepLinkQuoteId);
      if (q) { setSelected(q); onConsumeDeepLink?.(); }
    }
  }, [deepLinkQuoteId, quotes]);

  const counts = {
    pending:  quotes.filter(q => q.status === 'pending').length,
    approved: quotes.filter(q => q.status === 'approved').length,
    declined: quotes.filter(q => q.status === 'declined').length,
  };

  const list = quotes.filter(q => q.status === statusTab);

  const approveQuote = async (quoteId) => {
    setActing(true);
    try {
      await updateDoc(doc(db, 'quotes', quoteId), { status: 'approved', approvedAt: serverTimestamp() });
      onNotify?.('Quote approved.');
      setSelected(null);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setActing(false);
    }
  };

  const declineQuote = async (quoteId) => {
    setActing(true);
    try {
      await updateDoc(doc(db, 'quotes', quoteId), { status: 'declined', declinedAt: serverTimestamp() });
      onNotify?.('Quote declined.');
      setSelected(null);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setActing(false);
    }
  };

  if (selected) {
    return (
      <View style={s.root}>
        <V3TopBar title={selected.quoteNumber || 'Quote'} subtitle={selected.unitCode} onBack={() => setSelected(null)} />
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
          <View style={s.detailHero}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <Text style={s.detailRef}>{selected.quoteNumber}</Text>
              <StatusPill label={selected.status} tone={STATUS_TONE[selected.status] || 'neutral'} dot />
            </View>
            <Text style={s.detailDesc}>{selected.description}</Text>
            <Text style={s.detailAmt}>{fmtKES(selected.amount || 0)}</Text>
            <Text style={s.detailVendor}>{selected.vendorName}</Text>
            <Text style={s.detailProp}>{selected.propertyName}</Text>
          </View>

          <View style={s.infoCard}>
            <Text style={s.infoLabel}>QUOTE DETAILS</Text>
            {[
              { key: 'Unit', val: selected.unitCode },
              { key: 'Vendor', val: selected.vendorName },
              { key: 'Amount', val: fmtKES(selected.amount || 0) },
              { key: 'Submitted', val: fmtShortDate(selected.createdAt?.toDate?.() || selected.createdAt) },
              { key: 'Status', val: selected.status },
            ].filter(r => r.val).map(r => (
              <View key={r.key} style={s.infoRow}>
                <Text style={s.infoKey}>{r.key}</Text>
                <Text style={s.infoVal}>{r.val}</Text>
              </View>
            ))}
          </View>

          {selected.status === 'pending' && (
            <View style={{ gap: 10 }}>
              <TouchableOpacity
                style={[s.approveBtn, acting && { opacity: 0.6 }]}
                onPress={() => approveQuote(selected.id)}
                disabled={acting}
                activeOpacity={0.8}
              >
                <Feather name="check" size={15} color="#fff" />
                <Text style={s.approveBtnText}>Approve Quote</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.declineBtn, acting && { opacity: 0.6 }]}
                onPress={() => Alert.alert('Decline Quote', 'Are you sure?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Decline', style: 'destructive', onPress: () => declineQuote(selected.id) },
                ])}
                disabled={acting}
                activeOpacity={0.8}
              >
                <Feather name="x" size={15} color="#B91C1C" />
                <Text style={s.declineBtnText}>Decline</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={s.root}>
      <V3TopBar
        title="Quotes"
        subtitle="Fundi BoQs & Accountant Vouchers"
        onMenu={onOpenMenu}
        right={
          <TouchableOpacity style={s.newBtn} activeOpacity={0.8}>
            <Feather name="plus" size={14} color="#fff" />
            <Text style={s.newBtnText}>New</Text>
          </TouchableOpacity>
        }
      />

      {/* Status tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.tabsScroll} contentContainerStyle={s.tabsRow}>
        {STATUS_TABS.map(t => (
          <TouchableOpacity
            key={t.key}
            style={[s.statusTab, statusTab === t.key && s.statusTabActive]}
            onPress={() => setStatusTab(t.key)}
            activeOpacity={0.7}
          >
            <Text style={[s.statusTabText, statusTab === t.key && s.statusTabTextActive]}>
              {t.label} ({counts[t.key]})
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FlatList
        data={list}
        keyExtractor={item => item.id}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<Text style={s.emptyText}>No {statusTab} quotes</Text>}
        renderItem={({ item }) => (
          <View style={s.quoteCard}>
            <View style={s.quoteTop}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.quoteRef}>{item.quoteNumber} · {item.unitCode}</Text>
                <Text style={s.quoteDesc} numberOfLines={2}>{item.description}</Text>
                <Text style={s.quoteVendor} numberOfLines={1}>{item.vendorName} · {item.propertyName}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Text style={s.quoteAmt}>{fmtKES(item.amount || 0)}</Text>
                <StatusPill label={item.status} tone={STATUS_TONE[item.status] || 'neutral'} dot />
              </View>
            </View>
            {item.status === 'pending' && (
              <View style={s.quoteActions}>
                <TouchableOpacity style={s.pdfBtn}>
                  <Feather name="file-text" size={12} color="#059669" />
                  <Text style={s.pdfBtnText}>Quote PDF</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={s.approveSmBtn}
                  onPress={() => approveQuote(item.id)}
                  activeOpacity={0.8}
                >
                  <Text style={s.approveSmBtnText}>Approve</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.detailBtn} onPress={() => setSelected(item)}>
                  <Text style={s.detailBtnText}>Review</Text>
                  <Feather name="chevron-right" size={12} color="#059669" />
                </TouchableOpacity>
              </View>
            )}
            {item.status !== 'pending' && (
              <TouchableOpacity style={s.quoteActions} onPress={() => setSelected(item)}>
                <Text style={s.detailBtnText}>View Details</Text>
                <Feather name="chevron-right" size={12} color="#059669" />
              </TouchableOpacity>
            )}
          </View>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },

  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#059669', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  newBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },

  tabsScroll: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  tabsRow: { paddingHorizontal: 14, paddingVertical: 8, gap: 6, flexDirection: 'row' },
  statusTab: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#F1F5F9' },
  statusTabActive: { backgroundColor: '#0F172A' },
  statusTabText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  statusTabTextActive: { color: '#fff' },

  list: { padding: 14, gap: 10, paddingBottom: 32 },
  emptyText: { fontSize: 13, color: '#94A3B8', textAlign: 'center', paddingVertical: 24 },

  quoteCard: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden' },
  quoteTop: { flexDirection: 'row', gap: 12, padding: 14 },
  quoteRef: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 2 },
  quoteDesc: { fontSize: 13.5, fontWeight: '700', color: '#0F172A', lineHeight: 19 },
  quoteVendor: { fontSize: 11.5, color: '#64748B', marginTop: 3 },
  quoteAmt: { fontSize: 15, fontWeight: '800', color: '#0F172A', letterSpacing: -0.3 },
  quoteActions: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9', backgroundColor: '#F8FAFC' },
  pdfBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#A7F3D0' },
  pdfBtnText: { fontSize: 11.5, fontWeight: '700', color: '#059669' },
  approveSmBtn: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 10, backgroundColor: '#059669' },
  approveSmBtnText: { fontSize: 12.5, fontWeight: '700', color: '#fff' },
  detailBtn: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  detailBtnText: { fontSize: 12, fontWeight: '700', color: '#059669' },

  // Detail
  detailHero: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 16, gap: 4 },
  detailRef: { fontSize: 12, fontWeight: '700', color: '#475569' },
  detailDesc: { fontSize: 15, fontWeight: '700', color: '#0F172A', lineHeight: 22 },
  detailAmt: { fontSize: 24, fontWeight: '900', color: '#0F172A', letterSpacing: -0.5, marginTop: 4 },
  detailVendor: { fontSize: 13, color: '#475569' },
  detailProp: { fontSize: 12, color: '#94A3B8' },
  infoCard: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10 },
  infoLabel: { fontSize: 10.5, fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.6 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  infoKey: { fontSize: 12.5, color: '#64748B' },
  infoVal: { fontSize: 12.5, fontWeight: '600', color: '#0F172A' },
  approveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 14, backgroundColor: '#059669' },
  approveBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  declineBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44, borderRadius: 14, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' },
  declineBtnText: { fontSize: 14, fontWeight: '700', color: '#B91C1C' },
});
