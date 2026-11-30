import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, FlatList,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import { V3TopBar, StatusPill, fmtKES, fmtShortDate } from '../../components/V3Chrome';
import { useAuth } from '../../context/AuthContext';

const TRADES = ['All', 'Plumbing', 'Electrical', 'Masonry', 'Carpentry', 'Painting', 'Mechanical'];
const STATUS_TABS = [
  { key: 'action',    label: 'Needs Action' },
  { key: 'ongoing',   label: 'Ongoing' },
  { key: 'completed', label: 'Completed' },
  { key: 'all',       label: 'All' },
];

const URGENCY_COLORS = {
  Emergency: '#DC2626',
  Urgent:    '#D97706',
  Routine:   '#059669',
};

export default function V3RepairsScreen({ role, profile, onOpenMenu, onNotify, deepLinkRepairId, onConsumeDeepLink }) {
  const { workspaceId } = useAuth();
  const wsId = workspaceId || profile?.workspaceId;

  const [repairs,   setRepairs]   = useState([]);
  const [statusTab, setStatusTab] = useState('action');
  const [trade,     setTrade]     = useState('All');
  const [search,    setSearch]    = useState('');
  const [selected,  setSelected]  = useState(null);

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(
      query(collection(db, 'repairs'), where('workspaceId', '==', wsId)),
      s => setRepairs(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))),
      err => console.warn('repairs sub error:', err.code)
    );
  }, [wsId]);

  useEffect(() => {
    if (deepLinkRepairId) {
      const r = repairs.find(x => x.id === deepLinkRepairId);
      if (r) { setSelected(r); onConsumeDeepLink?.(); }
    }
  }, [deepLinkRepairId, repairs]);

  const needsAction  = repairs.filter(r => r.status === 'reported' || r.status === 'pending_signoff');
  const ongoing      = repairs.filter(r => r.status === 'in_progress');
  const completed    = repairs.filter(r => r.status === 'resolved');

  const counts = { action: needsAction.length, ongoing: ongoing.length, completed: completed.length, all: repairs.length };

  let list = statusTab === 'action' ? needsAction : statusTab === 'ongoing' ? ongoing : statusTab === 'completed' ? completed : repairs;
  if (trade !== 'All') list = list.filter(r => r.trade === trade);
  if (search.trim()) {
    const q = search.toLowerCase();
    list = list.filter(r =>
      r.woNumber?.toLowerCase().includes(q) ||
      r.description?.toLowerCase().includes(q) ||
      r.unitCode?.toLowerCase().includes(q) ||
      r.propertyName?.toLowerCase().includes(q)
    );
  }

  if (selected) {
    return <RepairDetail repair={selected} onBack={() => setSelected(null)} />;
  }

  return (
    <View style={s.root}>
      <V3TopBar
        title="Repairs"
        subtitle={`${repairs.length} work order${repairs.length !== 1 ? 's' : ''}`}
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

      {/* Search */}
      <View style={s.searchRow}>
        <Feather name="search" size={15} color="#94A3B8" style={{ marginLeft: 12 }} />
        <TextInput
          style={s.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search house, issue or WO number..."
          placeholderTextColor="#94A3B8"
        />
      </View>

      {/* Trade filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.tradeScroll} contentContainerStyle={s.tradeRow}>
        {TRADES.map(t => (
          <TouchableOpacity
            key={t}
            style={[s.tradeChip, trade === t && s.tradeChipActive]}
            onPress={() => setTrade(t)}
            activeOpacity={0.7}
          >
            {t !== 'All' && <Feather name={TRADE_ICON[t]} size={12} color={trade === t ? '#fff' : '#475569'} />}
            <Text style={[s.tradeChipText, trade === t && s.tradeChipTextActive]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FlatList
        data={list}
        keyExtractor={item => item.id}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<Text style={s.emptyText}>No repairs in this category</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity style={s.repairCard} onPress={() => setSelected(item)} activeOpacity={0.7}>
            <View style={s.repairCardTop}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                  <Text style={s.woNum}>{item.woNumber || 'WO-????'}</Text>
                  <Text style={s.woUnit}>· {item.unitCode || item.location || '—'}</Text>
                  <View style={[s.urgencyPill, { backgroundColor: URGENCY_COLORS[item.urgency] || '#94A3B8' }]}>
                    <Text style={s.urgencyText}>{item.urgency || 'Routine'}</Text>
                  </View>
                </View>
                <Text style={s.repairDesc} numberOfLines={2}>{item.description}</Text>
                <Text style={s.repairPropName} numberOfLines={1}>{item.propertyName}</Text>
                {(item.photoCount > 0 || item.videoCount > 0) && (
                  <Text style={s.mediaCount}>
                    {item.photoCount > 0 ? `${item.photoCount} photo${item.photoCount > 1 ? 's' : ''}` : ''}
                    {item.photoCount > 0 && item.videoCount > 0 ? ', ' : ''}
                    {item.videoCount > 0 ? `${item.videoCount} video` : ''}
                  </Text>
                )}
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Text style={s.repairAmt}>{fmtKES(item.amount || 0)}</Text>
                <StatusPill label={item.assignee === 'fundi' ? 'Fundi' : item.assignee || '—'} tone="neutral" />
              </View>
            </View>
            <TouchableOpacity style={s.openJobBtn} onPress={() => setSelected(item)}>
              <Text style={s.openJobText}>Open Job</Text>
              <Feather name="chevron-right" size={13} color="#059669" />
            </TouchableOpacity>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

function RepairDetail({ repair, onBack }) {
  return (
    <View style={s.root}>
      <V3TopBar title={repair.woNumber || 'Repair'} subtitle={repair.unitCode} onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        <View style={s.detailCard}>
          <View style={[s.urgencyPill, { backgroundColor: URGENCY_COLORS[repair.urgency] || '#94A3B8', alignSelf: 'flex-start', marginBottom: 8 }]}>
            <Text style={s.urgencyText}>{repair.urgency || 'Routine'}</Text>
          </View>
          <Text style={s.detailDesc}>{repair.description}</Text>
          <Text style={s.detailProp}>{repair.propertyName}</Text>
        </View>

        <InfoSection label="DETAILS" rows={[
          { key: 'Work Order', val: repair.woNumber },
          { key: 'Unit', val: repair.unitCode },
          { key: 'Trade', val: repair.trade },
          { key: 'Amount', val: fmtKES(repair.amount || 0) },
          { key: 'Status', val: repair.status?.replace(/_/g, ' ') },
          { key: 'Assigned To', val: repair.assigneeName || repair.assignee },
          { key: 'Date Reported', val: fmtShortDate(repair.createdAt?.toDate?.() || repair.createdAt) },
        ]} />
      </ScrollView>
    </View>
  );
}

function InfoSection({ label, rows }) {
  return (
    <View style={s.infoSection}>
      <Text style={s.infoSectionLabel}>{label}</Text>
      {rows.filter(r => r.val).map(r => (
        <View key={r.key} style={s.infoRow}>
          <Text style={s.infoKey}>{r.key}</Text>
          <Text style={s.infoVal}>{r.val}</Text>
        </View>
      ))}
    </View>
  );
}

const TRADE_ICON = {
  Plumbing: 'droplet', Electrical: 'zap', Masonry: 'layers',
  Carpentry: 'tool', Painting: 'edit-3', Mechanical: 'settings',
};

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },

  // Header
  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#059669', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  newBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },

  // Tabs
  tabsScroll: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  tabsRow: { paddingHorizontal: 14, paddingVertical: 8, gap: 6, flexDirection: 'row' },
  statusTab: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#F1F5F9' },
  statusTabActive: { backgroundColor: '#0F172A' },
  statusTabText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  statusTabTextActive: { color: '#fff' },

  // Search
  searchRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E2E8F0', height: 44 },
  searchInput: { flex: 1, paddingHorizontal: 10, fontSize: 13.5, color: '#0F172A', height: '100%' },

  // Trades
  tradeScroll: { backgroundColor: '#F8FAFC', borderBottomWidth: 1, borderBottomColor: '#E2E8F0', maxHeight: 46 },
  tradeRow: { paddingHorizontal: 12, paddingVertical: 8, gap: 6, flexDirection: 'row' },
  tradeChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E2E8F0' },
  tradeChipActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  tradeChipText: { fontSize: 11.5, fontWeight: '600', color: '#475569' },
  tradeChipTextActive: { color: '#fff' },

  // List
  list: { padding: 14, gap: 10, paddingBottom: 32 },
  emptyText: { fontSize: 13, color: '#94A3B8', textAlign: 'center', paddingVertical: 24 },

  // Repair Card
  repairCard: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden' },
  repairCardTop: { flexDirection: 'row', gap: 12, padding: 14 },
  woNum: { fontSize: 12, fontWeight: '800', color: '#475569' },
  woUnit: { fontSize: 12, color: '#94A3B8' },
  urgencyPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 },
  urgencyText: { fontSize: 10.5, fontWeight: '700', color: '#fff' },
  repairDesc: { fontSize: 13.5, fontWeight: '700', color: '#0F172A', lineHeight: 19 },
  repairPropName: { fontSize: 11.5, color: '#64748B', marginTop: 2 },
  mediaCount: { fontSize: 11, color: '#94A3B8', marginTop: 2 },
  repairAmt: { fontSize: 15, fontWeight: '800', color: '#0F172A', letterSpacing: -0.3 },
  openJobBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9', backgroundColor: '#F8FAFC' },
  openJobText: { fontSize: 12.5, fontWeight: '700', color: '#059669' },

  // Detail
  detailCard: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 16 },
  detailDesc: { fontSize: 15, fontWeight: '700', color: '#0F172A', lineHeight: 22 },
  detailProp: { fontSize: 12, color: '#64748B', marginTop: 4 },
  infoSection: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10 },
  infoSectionLabel: { fontSize: 10.5, fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.6 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  infoKey: { fontSize: 12.5, color: '#64748B' },
  infoVal: { fontSize: 12.5, fontWeight: '600', color: '#0F172A', flex: 1, textAlign: 'right' },
});
