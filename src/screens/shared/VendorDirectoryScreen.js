import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, Linking,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import { V3TopBar } from '../../components/V3Chrome';
import { useAuth } from '../../context/AuthContext';

export default function VendorDirectoryScreen({ role, profile, onBack, onNotify }) {
  const { workspaceId } = useAuth();
  const wsId = workspaceId || profile?.workspaceId;

  const [vendors, setVendors] = useState([]);
  const [search,  setSearch]  = useState('');

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(
      query(collection(db, 'vendors'), where('workspaceId', '==', wsId)),
      s => setVendors(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
  }, [wsId]);

  const filtered = search.trim()
    ? vendors.filter(v => v.name?.toLowerCase().includes(search.toLowerCase()) || v.trade?.toLowerCase().includes(search.toLowerCase()))
    : vendors;

  const tradeIcon = { Plumbing: 'droplet', Electrical: 'zap', Masonry: 'layers', Carpentry: 'tool', Painting: 'edit-3', Mechanical: 'settings' };

  return (
    <View style={s.root}>
      <V3TopBar
        title="Vendor & Fundi Directory"
        subtitle="KRA PIN, eTIMS & warranty records"
        onBack={onBack}
      />
      <View style={s.searchRow}>
        <Feather name="search" size={15} color="#94A3B8" style={{ marginLeft: 12 }} />
        <TextInput
          style={s.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search vendors or trade..."
          placeholderTextColor="#94A3B8"
        />
      </View>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {filtered.length === 0 && (
          <View style={s.empty}>
            <Feather name="briefcase" size={28} color="#CBD5E1" />
            <Text style={s.emptyTitle}>No vendors yet</Text>
            <Text style={s.emptyDesc}>Add your trusted fundis and suppliers</Text>
          </View>
        )}
        {filtered.map(v => (
          <View key={v.id} style={s.vendorCard}>
            <View style={s.vendorIcon}>
              <Feather name={tradeIcon[v.trade] || 'briefcase'} size={16} color="#059669" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.vendorName} numberOfLines={1}>{v.name}</Text>
              <Text style={s.vendorTrade}>{v.trade || 'General'}</Text>
              {v.kraPIN && <Text style={s.vendorKra}>KRA: {v.kraPIN}</Text>}
            </View>
            {v.phone && (
              <TouchableOpacity style={s.callBtn} onPress={() => Linking.openURL(`tel:${v.phone}`)}>
                <Feather name="phone" size={13} color="#059669" />
              </TouchableOpacity>
            )}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  searchRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E2E8F0', height: 44 },
  searchInput: { flex: 1, paddingHorizontal: 10, fontSize: 13.5, color: '#0F172A', height: '100%' },
  scroll: { padding: 14, gap: 10, paddingBottom: 40 },
  empty: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: '#475569' },
  emptyDesc: { fontSize: 12.5, color: '#94A3B8', textAlign: 'center', maxWidth: 240 },
  vendorCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 14 },
  vendorIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#A7F3D0', alignItems: 'center', justifyContent: 'center' },
  vendorName: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  vendorTrade: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
  vendorKra: { fontSize: 11, color: '#94A3B8', marginTop: 1 },
  callBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#A7F3D0', alignItems: 'center', justifyContent: 'center' },
});
