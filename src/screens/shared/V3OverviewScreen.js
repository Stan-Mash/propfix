import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import {
  collection, query, where, onSnapshot, doc,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { V3TopBar, StatusPill, fmtKES, fmtShortDate } from '../../components/V3Chrome';
import { useAuth } from '../../context/AuthContext';

export default function V3OverviewScreen({
  role, profile, onOpenMenu, onNavigateDrawer, onNotify,
  onJumpRepairs, onJumpQuotes, onOpenTenantOverview,
}) {
  const { workspaceId } = useAuth();
  const wsId = workspaceId || profile?.workspaceId;

  const [workspace,  setWorkspace]  = useState(null);
  const [repairs,    setRepairs]    = useState([]);
  const [quotes,     setQuotes]     = useState([]);
  const [properties, setProperties] = useState([]);
  const [billingRuns, setBillingRuns] = useState([]);
  const [vacateNotices, setVacateNotices] = useState([]);

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(doc(db, 'workspaces', wsId), d => d.exists() && setWorkspace({ id: d.id, ...d.data() }));
  }, [wsId]);

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(
      query(collection(db, 'repairs'), where('workspaceId', '==', wsId)),
      s => setRepairs(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))),
      err => console.warn('repairs sub error:', err.code)
    );
  }, [wsId]);

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(
      query(collection(db, 'quotes'), where('workspaceId', '==', wsId)),
      s => setQuotes(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))),
      err => console.warn('quotes sub error:', err.code)
    );
  }, [wsId]);

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(
      query(collection(db, 'properties'), where('workspaceId', '==', wsId)),
      s => setProperties(s.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => console.warn('properties sub error:', err.code)
    );
  }, [wsId]);

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(
      query(collection(db, 'billingRuns'), where('workspaceId', '==', wsId)),
      s => setBillingRuns(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))),
      err => console.warn('billingRuns sub error:', err.code)
    );
  }, [wsId]);

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(
      query(collection(db, 'vacateNotices'), where('workspaceId', '==', wsId)),
      s => setVacateNotices(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))),
      err => console.warn('vacateNotices sub error:', err.code)
    );
  }, [wsId]);

  const approvedRepairs = repairs.filter(r => r.status !== 'draft');
  const totalApprovedSpend = approvedRepairs.reduce((s, r) => s + (r.amount || 0), 0);
  const monthlyBudget = workspace?.repairBudget || 120000;
  const budgetPct = Math.min(Math.round((totalApprovedSpend / monthlyBudget) * 100), 100);

  const pendingQuotesAmt = quotes.filter(q => q.status === 'pending').reduce((s, q) => s + (q.amount || 0), 0);
  const withAccountantAmt = quotes.filter(q => q.status === 'approved').reduce((s, q) => s + (q.amount || 0), 0);

  // Needs your action
  const pendingQuotes = quotes.filter(q => q.status === 'pending');
  const afterPhotoRepairs = repairs.filter(r => r.status === 'pending_signoff');
  const needsActionCount = pendingQuotes.length + afterPhotoRepairs.length;

  const initial = profile?.name ? profile.name[0].toUpperCase() : 'S';
  const wsName = workspace?.name || 'Mwangi Holdings Portfolio';
  const userSubtitle = `${profile?.name || 'Stanely Mwangi'} · ${profile?.role === 'landlord' ? 'Landlord' : profile?.role === 'manager' ? 'Manager' : 'Caretaker'}`;

  return (
    <View style={s.root}>
      <V3TopBar
        title={wsName}
        subtitle={userSubtitle}
        onMenu={onOpenMenu}
        onProfile={() => onNavigateDrawer?.('profile')}
        onSettings={() => onNavigateDrawer?.('defaults')}
        profileInitial={initial}
        hasAlert
      />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* Budget Hero Card */}
        <View style={s.budgetCard}>
          <Text style={s.budgetLabel}>APPROVED REPAIRS SPEND · NOV 2026</Text>
          <Text style={s.budgetAmount}>{fmtKES(totalApprovedSpend)}</Text>
          <Text style={s.budgetSub}>Monthly repair budget: {fmtKES(monthlyBudget)}</Text>
          <View style={s.budgetBarBg}>
            <View style={[s.budgetBarFill, { width: `${budgetPct}%` }]} />
          </View>
          <Text style={s.budgetPct}>{budgetPct}% used</Text>

          <View style={s.budgetStats}>
            <View style={s.budgetStat}>
              <Text style={s.budgetStatLabel}>Pending Quotes</Text>
              <Text style={s.budgetStatVal}>{fmtKES(pendingQuotesAmt)}</Text>
            </View>
            <View style={s.budgetStatDivider} />
            <View style={s.budgetStat}>
              <Text style={s.budgetStatLabel}>With Accountant</Text>
              <Text style={s.budgetStatVal}>{fmtKES(withAccountantAmt)}</Text>
            </View>
            <View style={s.budgetStatDivider} />
            <TouchableOpacity style={s.budgetStat} onPress={() => onNavigateDrawer?.('billing')}>
              <Text style={s.budgetStatLabel}>Bills Archive</Text>
              <Text style={[s.budgetStatVal, { color: '#34D399', fontSize: 11 }]}>View Past -{'>'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={s.quickRow}>
          <QuickBtn icon="tool"       label="New Repair"    onPress={() => onJumpRepairs?.(null)} />
          <QuickBtn icon="file-text"  label="New Quote"     onPress={() => onJumpQuotes?.(null)} />
          <QuickBtn icon="credit-card" label="All Bills"    onPress={() => {}} />
          <QuickBtn icon="plus-circle" label="Add Property" onPress={() => {}} />
        </View>

        {/* Monthly Bills */}
        <View style={s.sectionCard}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>MONTHLY BILLS {'→'} FIELD OFFICER</Text>
            <TouchableOpacity>
              <Text style={s.sectionLink}>All Houses</Text>
            </TouchableOpacity>
          </View>
          {billingRuns.length === 0 ? (
            <Text style={s.emptyText}>No billing runs yet</Text>
          ) : (
            billingRuns.slice(0, 5).map(run => (
              <View key={run.id} style={s.billRow}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.billPropName} numberOfLines={1}>{run.propertyName}</Text>
                  <Text style={s.billOfficer} numberOfLines={1}>Officer: {run.officerName} · {fmtKES(run.totalAmount)}</Text>
                </View>
                <StatusPill label={run.status === 'sent' ? 'Sent' : 'Ready'} tone={run.status === 'sent' ? 'info' : 'success'} dot />
                <TouchableOpacity style={s.pdfBtn}>
                  <Feather name="file" size={12} color="#059669" />
                  <Text style={s.pdfBtnText}>PDF & Excel</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        {/* Vacate Notices & Move-ins */}
        {vacateNotices.length > 0 && (
          <View style={s.sectionCard}>
            <Text style={s.sectionTitle}>TENANT VACATE NOTICES & MOVE-INS ({vacateNotices.length})</Text>
            {vacateNotices.map(n => (
              <View key={n.id} style={s.vacateRow}>
                <View style={[s.vacateTypePill, { backgroundColor: n.type === 'vacate' ? '#FEF2F2' : '#F0FDF4' }]}>
                  <Text style={[s.vacateTypeText, { color: n.type === 'vacate' ? '#991B1B' : '#065F46' }]}>
                    {n.type === 'vacate' ? 'Vacate Notice' : 'New Move-In'}
                  </Text>
                </View>
                <Text style={s.vacateUnit}>{n.unitCode}</Text>
                <Text style={s.vacateTenant}>{n.tenantName} · {n.propertyName}</Text>
                <Text style={s.vacateMeta}>Date: {fmtShortDate(n.vacateDate || n.createdAt)} · Water: {n.waterUnits} units · By {n.recordedBy}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
                  <Text style={s.vacateOfficer}>Officer: {n.officerName} ({n.officerStatus})</Text>
                  <TouchableOpacity style={s.vacateActionBtn}>
                    <Text style={s.vacateActionText}>{n.type === 'vacate' ? 'Notify Officer' : 'View Slip'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Needs Your Action */}
        {needsActionCount > 0 && (
          <View style={s.sectionCard}>
            <Text style={s.sectionTitle}>NEEDS YOUR ACTION ({needsActionCount})</Text>
            {pendingQuotes.map(q => (
              <TouchableOpacity key={q.id} style={s.actionRow} onPress={() => onJumpQuotes?.(q.id)} activeOpacity={0.7}>
                <View style={s.actionType}>
                  <Feather name="file-text" size={13} color="#059669" />
                  <Text style={s.actionTypeText}>Approve Quote</Text>
                </View>
                <Text style={s.actionRef}>{q.quoteNumber}</Text>
                <Text style={s.actionDesc} numberOfLines={2}>{q.description}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                  <Text style={s.actionMeta}>{fmtKES(q.amount)} · {q.vendorName}</Text>
                  <TouchableOpacity style={s.reviewBtn} onPress={() => onJumpQuotes?.(q.id)}>
                    <Text style={s.reviewBtnText}>Review</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
            {afterPhotoRepairs.map(r => (
              <TouchableOpacity key={r.id} style={s.actionRow} onPress={() => onJumpRepairs?.(r.id)} activeOpacity={0.7}>
                <View style={s.actionType}>
                  <Feather name="camera" size={13} color="#F59E0B" />
                  <Text style={[s.actionTypeText, { color: '#92400E' }]}>After-Photo Ready</Text>
                </View>
                <Text style={s.actionDesc} numberOfLines={2}>{r.description}</Text>
                <Text style={s.actionMeta}>{r.propertyName} · Check photos & close job</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Properties Carousel */}
        <View style={s.sectionCard}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>PROPERTIES ({properties.length})</Text>
            <TouchableOpacity><Text style={s.sectionLink}>See all</Text></TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
            {properties.map(prop => {
              const propRepairs = repairs.filter(r => r.propertyId === prop.id && r.status !== 'resolved').length;
              const propBill = billingRuns.find(b => b.propertyId === prop.id);
              return (
                <View key={prop.id} style={s.propCard}>
                  <View style={s.propCardTop}>
                    <View style={s.propInitial}>
                      <Text style={s.propInitialText}>{(prop.name || 'P').substring(0, 3).toUpperCase()}</Text>
                    </View>
                  </View>
                  <Text style={s.propCardName} numberOfLines={2}>{prop.name}</Text>
                  <Text style={s.propCardMeta}>{prop.unitCount || 0} houses · Caretaker: {prop.caretakerName || '—'}</Text>
                  <Text style={s.propCardOfficer}>Officer: {prop.officerName?.split(' ')[0] || '—'}</Text>
                  {propRepairs > 0 && <Text style={s.propCardRepairs}>{propRepairs} repairs</Text>}
                </View>
              );
            })}
          </ScrollView>
        </View>

      </ScrollView>
    </View>
  );
}

function QuickBtn({ icon, label, onPress }) {
  return (
    <TouchableOpacity style={s.quickBtn} onPress={onPress} activeOpacity={0.7}>
      <View style={s.quickBtnIcon}>
        <Feather name={icon} size={16} color="#059669" />
      </View>
      <Text style={s.quickBtnLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, gap: 12, paddingBottom: 32 },

  // Budget Card
  budgetCard: {
    backgroundColor: '#0B1526', borderRadius: 20, padding: 18,
  },
  budgetLabel: { fontSize: 10, fontWeight: '800', color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: 0.6 },
  budgetAmount: { fontSize: 32, fontWeight: '900', color: '#fff', letterSpacing: -1, marginTop: 4 },
  budgetSub: { fontSize: 12, color: 'rgba(255,255,255,0.5)', marginTop: 2 },
  budgetBarBg: { height: 5, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 99, marginTop: 10, overflow: 'hidden' },
  budgetBarFill: { height: '100%', backgroundColor: '#059669', borderRadius: 99 },
  budgetPct: { fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 4 },
  budgetStats: { flexDirection: 'row', marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  budgetStat: { flex: 1, alignItems: 'center' },
  budgetStatDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  budgetStatLabel: { fontSize: 10, color: 'rgba(255,255,255,0.4)', marginBottom: 3, textAlign: 'center' },
  budgetStatVal: { fontSize: 13, fontWeight: '800', color: '#fff', textAlign: 'center' },

  // Quick Actions
  quickRow: { flexDirection: 'row', gap: 8 },
  quickBtn: { flex: 1, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 12, alignItems: 'center', gap: 6 },
  quickBtnIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#F0FDF4', alignItems: 'center', justifyContent: 'center' },
  quickBtnLabel: { fontSize: 10.5, fontWeight: '700', color: '#0F172A', textAlign: 'center' },

  // Section Cards
  sectionCard: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 8 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 10, fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.6 },
  sectionLink: { fontSize: 11, fontWeight: '700', color: '#059669' },
  emptyText: { fontSize: 12, color: '#94A3B8', paddingVertical: 4 },

  // Bills
  billRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  billPropName: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  billOfficer: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
  pdfBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#A7F3D0' },
  pdfBtnText: { fontSize: 10.5, fontWeight: '700', color: '#059669' },

  // Vacate
  vacateRow: { backgroundColor: '#F8FAFC', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 12, gap: 3 },
  vacateTypePill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginBottom: 3 },
  vacateTypeText: { fontSize: 10.5, fontWeight: '700' },
  vacateUnit: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  vacateTenant: { fontSize: 12, color: '#475569' },
  vacateMeta: { fontSize: 11, color: '#64748B' },
  vacateOfficer: { fontSize: 11.5, color: '#64748B' },
  vacateActionBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: '#059669' },
  vacateActionText: { fontSize: 11.5, fontWeight: '700', color: '#fff' },

  // Action rows
  actionRow: { backgroundColor: '#F8FAFC', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 12, gap: 3 },
  actionType: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionTypeText: { fontSize: 11, fontWeight: '700', color: '#059669' },
  actionRef: { fontSize: 12, fontWeight: '700', color: '#475569' },
  actionDesc: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  actionMeta: { fontSize: 11.5, color: '#64748B' },
  reviewBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: '#0F172A' },
  reviewBtnText: { fontSize: 11.5, fontWeight: '700', color: '#fff' },

  // Properties
  propCard: {
    width: 148, backgroundColor: '#F8FAFC', borderRadius: 14, borderWidth: 1,
    borderColor: '#E2E8F0', padding: 12, marginRight: 8, gap: 4,
  },
  propCardTop: { marginBottom: 4 },
  propInitial: {
    width: 40, height: 40, borderRadius: 10, backgroundColor: '#0F172A',
    alignItems: 'center', justifyContent: 'center',
  },
  propInitialText: { fontSize: 12, fontWeight: '900', color: '#fff', letterSpacing: 0.5 },
  propCardName: { fontSize: 12.5, fontWeight: '700', color: '#0F172A', lineHeight: 17 },
  propCardMeta: { fontSize: 10.5, color: '#64748B' },
  propCardOfficer: { fontSize: 10.5, color: '#94A3B8' },
  propCardRepairs: { fontSize: 10.5, fontWeight: '700', color: '#F59E0B' },
});
