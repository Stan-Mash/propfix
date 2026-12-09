import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Linking, Alert } from 'react-native';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import { doc, onSnapshot, collection, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import { V3TopBar, StatusPill, fmtKES, fmtShortDate } from '../../components/V3Chrome';

export default function V3TenantOverviewScreen({ unitId, workspaceId, onBack, onNavigateRepair, onNavigateQuote }) {
  const [unit, setUnit]       = useState(null);
  const [repairs, setRepairs] = useState([]);
  const [billing, setBilling] = useState([]);

  useEffect(() => {
    if (!unitId) return;
    return onSnapshot(doc(db, 'units', unitId), d => d.exists() && setUnit({ id: d.id, ...d.data() }));
  }, [unitId]);

  useEffect(() => {
    if (!unitId) return;
    return onSnapshot(
      query(collection(db, 'repairs'), where('unitId', '==', unitId)),
      s => setRepairs(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))),
      err => console.warn('repairs sub error:', err.code)
    );
  }, [unitId]);

  useEffect(() => {
    if (!unitId) return;
    return onSnapshot(
      query(collection(db, 'billingRuns'), where('unitId', '==', unitId)),
      s => setBilling(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))),
      err => console.warn('billingRuns sub error:', err.code)
    );
  }, [unitId]);

  if (!unit) return (
    <View style={[s.root, { alignItems: 'center', justifyContent: 'center' }]}>
      <Feather name="loader" size={24} color="#94A3B8" />
    </View>
  );

  const tenantName = unit.tenantName || 'Vacant';
  const isOccupied = !!unit.tenantName;
  const statusTone = isOccupied ? 'success' : 'neutral';

  const callTenant = () => {
    if (!unit.tenantPhone) return Alert.alert('No phone', 'No phone number on record');
    Linking.openURL(`tel:${unit.tenantPhone}`);
  };
  const whatsappTenant = () => {
    if (!unit.tenantPhone) return Alert.alert('No phone', 'No phone number on record');
    const ph = unit.tenantPhone.replace(/\D/g, '').replace(/^0/, '254');
    Linking.openURL(`https://wa.me/${ph}`);
  };

  const repairStatusColor = { reported: '#D97706', in_progress: '#3B82F6', pending_signoff: '#7C3AED', resolved: '#059669' };
  const latestBill = billing[0];

  return (
    <View style={s.root}>
      <V3TopBar title={unit.code || 'Unit'} subtitle={tenantName} onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>

        {/* Hero card */}
        <View style={s.heroCard}>
          <View style={s.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={s.heroUnit}>{unit.code}</Text>
              <Text style={s.heroTenant}>{tenantName}</Text>
              <StatusPill label={isOccupied ? 'Occupied' : 'Vacant'} tone={statusTone} dot />
            </View>
            <View style={s.heroRent}>
              <Text style={s.heroRentLabel}>Rent</Text>
              <Text style={s.heroRentAmt}>{fmtKES(unit.rentAmount || 0)}</Text>
            </View>
          </View>
          {isOccupied && (
            <View style={s.heroBtns}>
              <TouchableOpacity style={s.heroBtn} onPress={callTenant}>
                <Feather name="phone" size={15} color="#34D399" />
                <Text style={s.heroBtnText}>Call</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.heroBtn} onPress={whatsappTenant}>
                <FontAwesome5 name="whatsapp" size={15} color="#25D366" />
                <Text style={s.heroBtnText}>WhatsApp</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Occupancy details */}
        <View style={s.section}>
          <Text style={s.sectionLabel}>Occupancy Details</Text>
          <View style={s.grid2}>
            <InfoCell label="Move-in Date" value={unit.moveInDate ? fmtShortDate(unit.moveInDate) : '—'} />
            <InfoCell label="Lease Type"   value={unit.leaseType || 'Monthly'} />
            <InfoCell label="Deposit"      value={unit.depositAmount ? fmtKES(unit.depositAmount) : '—'} />
            <InfoCell label="Floor"        value={unit.floor || '—'} />
          </View>
        </View>

        {/* Latest billing */}
        {latestBill && (
          <View style={s.section}>
            <Text style={s.sectionLabel}>Latest Bill</Text>
            <View style={s.billRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.billDate}>{fmtShortDate(latestBill.createdAt?.toDate?.() || latestBill.createdAt)}</Text>
                <Text style={s.billSub}>Water: {latestBill.waterUsed ?? '—'} m³</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.billAmt}>{fmtKES(latestBill.totalAmount || 0)}</Text>
                <StatusPill label={latestBill.paid ? 'Paid' : 'Pending'} tone={latestBill.paid ? 'success' : 'warning'} dot />
              </View>
            </View>
          </View>
        )}

        {/* Billing history */}
        {billing.length > 1 && (
          <View style={s.section}>
            <Text style={s.sectionLabel}>Billing History</Text>
            {billing.slice(1, 5).map(b => (
              <View key={b.id} style={s.histRow}>
                <Text style={s.histDate}>{fmtShortDate(b.createdAt?.toDate?.() || b.createdAt)}</Text>
                <Text style={[s.histAmt, { color: b.paid ? '#059669' : '#D97706' }]}>{fmtKES(b.totalAmount || 0)}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Repairs */}
        <View style={s.section}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={s.sectionLabel}>Repairs ({repairs.length})</Text>
            {onNavigateRepair && (
              <TouchableOpacity onPress={() => onNavigateRepair(unitId)}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#059669' }}>View All</Text>
              </TouchableOpacity>
            )}
          </View>
          {repairs.length === 0 && <Text style={{ fontSize: 12.5, color: '#94A3B8', paddingVertical: 4 }}>No repairs on record</Text>}
          {repairs.slice(0, 4).map(r => (
            <View key={r.id} style={s.repairRow}>
              <View style={[s.repairDot, { backgroundColor: repairStatusColor[r.status] || '#94A3B8' }]} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.repairTitle} numberOfLines={1}>{r.title || r.description || 'Repair'}</Text>
                <Text style={s.repairMeta}>{r.trade || 'General'} · {fmtShortDate(r.createdAt?.toDate?.() || r.createdAt)}</Text>
              </View>
              <StatusPill label={r.status?.replace(/_/g, ' ') || 'reported'} tone={r.status === 'resolved' ? 'success' : r.status === 'in_progress' ? 'info' : 'warning'} />
            </View>
          ))}
        </View>

      </ScrollView>
    </View>
  );
}

function InfoCell({ label, value }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.4 }}>{label}</Text>
      <Text style={{ fontSize: 13, fontWeight: '600', color: '#0F172A' }}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  heroCard: { backgroundColor: '#0B1526', borderRadius: 16, padding: 18, gap: 14 },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  heroUnit: { fontSize: 22, fontWeight: '800', color: '#fff', letterSpacing: -0.4 },
  heroTenant: { fontSize: 14, color: 'rgba(255,255,255,0.7)', marginTop: 2, marginBottom: 6 },
  heroRent: { alignItems: 'flex-end' },
  heroRentLabel: { fontSize: 10.5, fontWeight: '700', color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: 0.5 },
  heroRentAmt: { fontSize: 18, fontWeight: '800', color: '#fff', letterSpacing: -0.3, marginTop: 2 },
  heroBtns: { flexDirection: 'row', gap: 10 },
  heroBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 38, borderRadius: 10, backgroundColor: 'rgba(52,211,153,0.15)', borderWidth: 1, borderColor: 'rgba(52,211,153,0.3)' },
  heroBtnText: { fontSize: 13, fontWeight: '700', color: '#34D399' },
  section: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10 },
  sectionLabel: { fontSize: 11, fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.6 },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  billRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  billDate: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  billSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  billAmt: { fontSize: 16, fontWeight: '800', color: '#0F172A', letterSpacing: -0.3, marginBottom: 4 },
  histRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  histDate: { fontSize: 12.5, color: '#64748B' },
  histAmt: { fontSize: 12.5, fontWeight: '700' },
  repairRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  repairDot: { width: 8, height: 8, borderRadius: 99, flexShrink: 0 },
  repairTitle: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  repairMeta: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
});
