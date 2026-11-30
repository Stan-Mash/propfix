import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, FlatList,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import { V3TopBar, fmtKES } from '../../components/V3Chrome';
import { useAuth } from '../../context/AuthContext';

export default function V3PropertiesScreen({ role, profile, onOpenMenu, onNotify, onOpenTenantOverview }) {
  const { workspaceId } = useAuth();
  const wsId = workspaceId || profile?.workspaceId;

  const [properties, setProperties] = useState([]);
  const [units,      setUnits]      = useState([]);
  const [repairs,    setRepairs]    = useState([]);
  const [selected,   setSelected]   = useState(null);

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(
      query(collection(db, 'properties'), where('workspaceId', '==', wsId)),
      s => setProperties(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
  }, [wsId]);

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(
      query(collection(db, 'units'), where('workspaceId', '==', wsId)),
      s => setUnits(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
  }, [wsId]);

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(
      query(collection(db, 'repairs'), where('workspaceId', '==', wsId)),
      s => setRepairs(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
  }, [wsId]);

  if (selected) {
    const propUnits = units.filter(u => u.propertyId === selected.id);
    const propRepairs = repairs.filter(r => r.propertyId === selected.id && r.status !== 'resolved');
    return (
      <PropertyDetail
        property={selected}
        units={propUnits}
        repairs={propRepairs}
        onBack={() => setSelected(null)}
        onOpenTenantOverview={onOpenTenantOverview}
      />
    );
  }

  return (
    <View style={s.root}>
      <V3TopBar
        title="Properties"
        subtitle={`${properties.length} building${properties.length !== 1 ? 's' : ''}`}
        onMenu={onOpenMenu}
        right={
          <TouchableOpacity style={s.addBtn} activeOpacity={0.8}>
            <Feather name="plus" size={14} color="#fff" />
            <Text style={s.addBtnText}>Add</Text>
          </TouchableOpacity>
        }
      />
      <FlatList
        data={properties}
        keyExtractor={item => item.id}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<Text style={s.emptyText}>No properties yet</Text>}
        renderItem={({ item }) => {
          const propUnits = units.filter(u => u.propertyId === item.id);
          const propRepairs = repairs.filter(r => r.propertyId === item.id && r.status !== 'resolved').length;
          const unitTypes = [...new Set(propUnits.map(u => u.type).filter(Boolean))];

          return (
            <TouchableOpacity style={s.propCard} onPress={() => setSelected(item)} activeOpacity={0.7}>
              <View style={s.propCardTop}>
                <View style={s.propInitial}>
                  <Text style={s.propInitialText}>{(item.name || 'P').substring(0, 3).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.propName} numberOfLines={1}>{item.name}</Text>
                  <Text style={s.propOfficer} numberOfLines={1}>
                    Field Officer: {item.officerName} ({item.managementCompany || '—'})
                  </Text>
                </View>
                <Feather name="chevron-right" size={16} color="#CBD5E1" />
              </View>

              {unitTypes.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={s.typeRow}>
                    {unitTypes.map(t => (
                      <View key={t} style={s.typeChip}>
                        <Text style={s.typeChipText}>{t}</Text>
                      </View>
                    ))}
                  </View>
                </ScrollView>
              )}

              <View style={s.propFooter}>
                <Text style={s.propHouseCount}>{propUnits.length} houses · Caretaker: {item.caretakerName || '—'}</Text>
                <Text style={s.propBillAmt}>{fmtKES(item.billingTotal || 0)}</Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

function PropertyDetail({ property, units, repairs, onBack, onOpenTenantOverview }) {
  return (
    <View style={s.root}>
      <V3TopBar title={property.name} subtitle={`${units.length} units`} onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: 40 }}>
        <View style={s.detailHero}>
          <Text style={s.detailLabel}>FIELD OFFICER</Text>
          <Text style={s.detailOfficer}>{property.officerName}</Text>
          <Text style={s.detailMgmt}>{property.managementCompany}</Text>
          <View style={s.detailStats}>
            <StatCell label="Units" val={units.length.toString()} />
            <StatCell label="Active Repairs" val={repairs.length.toString()} />
            <StatCell label="Caretaker" val={property.caretakerName || '—'} />
          </View>
        </View>

        <Text style={s.sectionLabel}>UNITS</Text>
        {units.map(unit => (
          <TouchableOpacity
            key={unit.id}
            style={s.unitRow}
            onPress={() => onOpenTenantOverview?.(unit.id)}
            activeOpacity={0.7}
          >
            <View style={s.unitCodeBox}>
              <Text style={s.unitCodeText}>{unit.code}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.unitTenantName} numberOfLines={1}>{unit.tenantName || 'Vacant'}</Text>
              <Text style={s.unitTypeText} numberOfLines={1}>{unit.type || '—'}</Text>
            </View>
            {unit.status === 'vacating' && (
              <View style={s.vacatingBadge}><Text style={s.vacatingText}>Vacating</Text></View>
            )}
            <Feather name="chevron-right" size={14} color="#CBD5E1" />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

function StatCell({ label, val }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</Text>
      <Text style={{ fontSize: 15, fontWeight: '800', color: '#fff', marginTop: 2 }}>{val}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },

  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#059669', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  addBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },

  list: { padding: 14, gap: 10, paddingBottom: 32 },
  emptyText: { fontSize: 13, color: '#94A3B8', textAlign: 'center', paddingVertical: 24 },

  propCard: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10 },
  propCardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  propInitial: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  propInitialText: { fontSize: 12, fontWeight: '900', color: '#fff', letterSpacing: 0.5 },
  propName: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  propOfficer: { fontSize: 11.5, color: '#64748B', marginTop: 2 },
  typeRow: { flexDirection: 'row', gap: 6 },
  typeChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' },
  typeChipText: { fontSize: 11.5, fontWeight: '600', color: '#475569' },
  propFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  propHouseCount: { fontSize: 12, color: '#64748B' },
  propBillAmt: { fontSize: 15, fontWeight: '800', color: '#0F172A', letterSpacing: -0.3 },

  // Detail
  detailHero: { backgroundColor: '#0B1526', borderRadius: 16, padding: 16, gap: 6 },
  detailLabel: { fontSize: 10, fontWeight: '800', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: 0.5 },
  detailOfficer: { fontSize: 16, fontWeight: '800', color: '#fff' },
  detailMgmt: { fontSize: 12, color: 'rgba(255,255,255,0.5)' },
  detailStats: { flexDirection: 'row', marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  sectionLabel: { fontSize: 10.5, fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.6, paddingLeft: 2 },
  unitRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 12 },
  unitCodeBox: { width: 36, height: 36, borderRadius: 9, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  unitCodeText: { fontSize: 12, fontWeight: '800', color: '#0F172A' },
  unitTenantName: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  unitTypeText: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
  vacatingBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' },
  vacatingText: { fontSize: 10.5, fontWeight: '700', color: '#B91C1C' },
});
