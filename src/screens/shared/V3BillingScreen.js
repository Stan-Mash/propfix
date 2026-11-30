import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput,
  Alert, Linking,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import {
  collection, query, where, orderBy, onSnapshot, doc, updateDoc, serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { V3TopBar, StatusPill, fmtKES } from '../../components/V3Chrome';
import { useAuth } from '../../context/AuthContext';

export default function V3BillingScreen({ role, profile, onOpenMenu, onNotify }) {
  const { workspaceId } = useAuth();
  const wsId = workspaceId || profile?.workspaceId;

  const [properties,  setProperties]  = useState([]);
  const [units,       setUnits]       = useState([]);
  const [selectedPropIdx, setSelectedPropIdx] = useState(0);
  const [includeRent, setIncludeRent] = useState(false);
  const [saving,      setSaving]      = useState(false);
  const [readings,    setReadings]    = useState({});

  useEffect(() => {
    if (!wsId) return;
    return onSnapshot(
      query(collection(db, 'properties'), where('workspaceId', '==', wsId)),
      s => setProperties(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
  }, [wsId]);

  const selectedProp = properties[selectedPropIdx];

  useEffect(() => {
    if (!selectedProp?.id) return;
    return onSnapshot(
      query(collection(db, 'units'), where('propertyId', '==', selectedProp.id)),
      s => setUnits(s.docs.map(d => ({ id: d.id, ...d.data() })))
    );
  }, [selectedProp?.id]);

  const month = new Date().toLocaleDateString('en-KE', { month: 'long', year: 'numeric' });
  const sentCount = units.filter(u => u.billSent).length;
  const totalWater = units.reduce((s, u) => s + (Number(readings[u.id]) || u.currentMeter || 0), 0);
  const totalBill = selectedProp?.billingTotal || 0;

  const statusTone = selectedProp?.billStatus === 'sent' ? 'info' : 'success';
  const statusLabel = selectedProp?.billStatus === 'sent' ? 'Sent to Officer' : 'Ready to Send';

  return (
    <View style={s.root}>
      <V3TopBar
        title="Water & Bills"
        subtitle={`${month} · ${sentCount}/${units.length} tenant bills sent`}
        onMenu={onOpenMenu}
        right={
          <TouchableOpacity style={s.enterBtn} activeOpacity={0.8}>
            <Feather name="edit-3" size={13} color="#059669" />
            <Text style={s.enterBtnText}>Enter Readings</Text>
          </TouchableOpacity>
        }
      />

      {/* Property tabs */}
      {properties.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.propTabsScroll} contentContainerStyle={s.propTabsRow}>
          {properties.map((prop, i) => (
            <TouchableOpacity
              key={prop.id}
              style={[s.propTab, selectedPropIdx === i && s.propTabActive]}
              onPress={() => setSelectedPropIdx(i)}
              activeOpacity={0.7}
            >
              <Text style={[s.propTabText, selectedPropIdx === i && s.propTabTextActive]} numberOfLines={1}>
                {prop.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* Property Bill Summary */}
        {selectedProp && (
          <View style={s.propSummaryCard}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={s.fieldOfficerLabel}>FIELD OFFICER: {(selectedProp.officerName || '').toUpperCase()}</Text>
                <Text style={s.propMgmtCo}>{selectedProp.managementCompany || 'HassPrime Property Management'} · Paybill {selectedProp.paybill || '522533'}</Text>
              </View>
              <StatusPill label={statusLabel} tone={statusTone} dot />
            </View>
            <Text style={s.propTotalAmt}>{fmtKES(totalBill)}</Text>

            {/* Action buttons */}
            <View style={s.propActionRow}>
              <TouchableOpacity style={s.propActionBtn} onPress={() => {
                if (selectedProp.officerPhone) Linking.openURL(`tel:${selectedProp.officerPhone}`);
              }}>
                <Feather name="phone" size={13} color="#059669" />
                <Text style={s.propActionText}>Call</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.propActionBtn}>
                <Feather name="file-text" size={13} color="#059669" />
                <Text style={s.propActionText}>Send Sheet</Text>
              </TouchableOpacity>
            </View>

            {/* Toggles */}
            <View style={s.toggleRow}>
              <TouchableOpacity
                style={[s.toggle, !includeRent && s.toggleActive]}
                onPress={() => setIncludeRent(false)}
              >
                <Text style={[s.toggleText, !includeRent && s.toggleTextActive]}>Water & Charges Only</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.toggle, includeRent && s.toggleActive]}
                onPress={() => setIncludeRent(true)}
              >
                <Text style={[s.toggleText, includeRent && s.toggleTextActive]}>Include Monthly Rent</Text>
              </TouchableOpacity>
            </View>

            <Text style={s.totalWaterText}>Total Water: {totalWater} units across houses</Text>
            <Text style={s.mainMeterRow}>Main Meter</Text>
          </View>
        )}

        {/* Units */}
        {units.map(unit => {
          const waterUsed = Number(readings[unit.id]) || unit.waterUsed || 0;
          const waterCost = waterUsed * (selectedProp?.waterRate || 65);
          const totalBillAmt = waterCost + (unit.garbageCharge || 0) + (unit.serviceCharge || 0) + (unit.repairDeduction || 0);
          const isVacating = unit.status === 'vacating';
          const isSent = unit.billSent;

          return (
            <View key={unit.id} style={s.unitCard}>
              <View style={s.unitHeader}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={s.unitCode}>{unit.code}</Text>
                    {isVacating && <StatusPill label="Vacating" tone="vacating" />}
                    {isSent && <StatusPill label="Sent" tone="info" dot />}
                  </View>
                  <Text style={s.unitTenant} numberOfLines={1}>{unit.tenantName || 'Vacant'}</Text>
                  <TouchableOpacity>
                    <Text style={s.unitType}>{unit.type || '—'} · Tap for tenant history →</Text>
                  </TouchableOpacity>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={s.unitTotal}>{fmtKES(totalBillAmt)}</Text>
                  <Text style={s.unitTotalLabel}>Total bill</Text>
                </View>
              </View>

              {/* Water detail */}
              <View style={s.waterRow}>
                <Text style={s.waterDetail}>
                  Water Used: {waterUsed} units ({fmtKES(waterCost)})
                </Text>
                <Text style={s.prevMeter}>Previous: {unit.previousMeter || 0} units</Text>
              </View>

              {/* Current reading input */}
              <View style={s.readingRow}>
                <Text style={s.readingLabel}>CURRENT UNITS</Text>
                <TextInput
                  style={s.readingInput}
                  value={readings[unit.id] ?? ''}
                  onChangeText={v => setReadings(r => ({ ...r, [unit.id]: v }))}
                  keyboardType="numeric"
                  placeholder="—"
                  placeholderTextColor="#94A3B8"
                />
                <TouchableOpacity style={s.okBtn}>
                  <Text style={s.okBtnText}>OK</Text>
                </TouchableOpacity>
              </View>

              {/* Charges */}
              <Text style={s.chargesText}>
                Garbage & Service: {fmtKES((unit.garbageCharge || 0) + (unit.serviceCharge || 0))}
                {unit.repairDeduction > 0 ? ` · +Repair ${fmtKES(unit.repairDeduction)}` : ''}
              </Text>

              {unit.highWaterAlert && (
                <Text style={s.alertText}>Unusually high water units compared to normal month</Text>
              )}

              {/* Bill actions */}
              <View style={s.billActionRow}>
                <TouchableOpacity style={s.billActionBtn}>
                  <Feather name="file-text" size={12} color="#059669" />
                  <Text style={s.billActionText}>Bill PDF</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.billActionBtn} onPress={() => {
                  if (unit.tenantPhone) {
                    const ph = unit.tenantPhone.replace(/\D/g, '').replace(/^0/, '254');
                    Linking.openURL(`https://wa.me/${ph}`);
                  }
                }}>
                  <Feather name="message-circle" size={12} color="#25D366" />
                  <Text style={[s.billActionText, { color: '#25D366' }]}>WhatsApp</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.billActionBtn} onPress={() => {
                  if (unit.tenantEmail) Linking.openURL(`mailto:${unit.tenantEmail}`);
                }}>
                  <Feather name="mail" size={12} color="#3B82F6" />
                  <Text style={[s.billActionText, { color: '#3B82F6' }]}>Email</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}

        {/* Footer buttons */}
        <View style={s.footerRow}>
          <TouchableOpacity style={s.saveSubmitBtn} activeOpacity={0.8}>
            <Text style={s.saveSubmitText}>Save & Submit Bills</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.officerSheetBtn} activeOpacity={0.8}>
            <Text style={s.officerSheetText}>Officer Sheet</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, gap: 10, paddingBottom: 40 },

  enterBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#A7F3D0' },
  enterBtnText: { fontSize: 12, fontWeight: '700', color: '#059669' },

  // Property tabs
  propTabsScroll: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E2E8F0', maxHeight: 46 },
  propTabsRow: { paddingHorizontal: 14, paddingVertical: 8, gap: 6, flexDirection: 'row' },
  propTab: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#F1F5F9' },
  propTabActive: { backgroundColor: '#0F172A' },
  propTabText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  propTabTextActive: { color: '#fff' },

  // Property summary
  propSummaryCard: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10 },
  fieldOfficerLabel: { fontSize: 10, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5 },
  propMgmtCo: { fontSize: 11.5, color: '#475569', marginTop: 2 },
  propTotalAmt: { fontSize: 28, fontWeight: '900', color: '#0F172A', letterSpacing: -0.5 },
  propActionRow: { flexDirection: 'row', gap: 8 },
  propActionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 36, borderRadius: 10, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#A7F3D0' },
  propActionText: { fontSize: 12.5, fontWeight: '700', color: '#059669' },

  // Toggles
  toggleRow: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 10, padding: 3, gap: 3 },
  toggle: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  toggleActive: { backgroundColor: '#fff', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 1, elevation: 1 },
  toggleText: { fontSize: 11, fontWeight: '600', color: '#94A3B8' },
  toggleTextActive: { color: '#0F172A' },

  totalWaterText: { fontSize: 11.5, color: '#64748B' },
  mainMeterRow: { fontSize: 12, fontWeight: '700', color: '#475569', paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' },

  // Unit card
  unitCard: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 8 },
  unitHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  unitCode: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  unitTenant: { fontSize: 13, fontWeight: '600', color: '#475569', marginTop: 2 },
  unitType: { fontSize: 11, color: '#94A3B8', marginTop: 1 },
  unitTotal: { fontSize: 18, fontWeight: '800', color: '#0F172A', letterSpacing: -0.3 },
  unitTotalLabel: { fontSize: 10, color: '#94A3B8', marginTop: 1 },
  waterRow: { gap: 2 },
  waterDetail: { fontSize: 12.5, color: '#475569' },
  prevMeter: { fontSize: 11.5, color: '#94A3B8' },
  readingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  readingLabel: { fontSize: 10, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5 },
  readingInput: { flex: 1, height: 36, borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', paddingHorizontal: 10, fontSize: 14, color: '#0F172A' },
  okBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#059669' },
  okBtnText: { fontSize: 12.5, fontWeight: '700', color: '#fff' },
  chargesText: { fontSize: 12, color: '#475569' },
  alertText: { fontSize: 11.5, color: '#D97706', backgroundColor: '#FFFBEB', borderRadius: 8, padding: 8 },
  billActionRow: { flexDirection: 'row', gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  billActionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 34, borderRadius: 8, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' },
  billActionText: { fontSize: 11.5, fontWeight: '700', color: '#059669' },

  // Footer
  footerRow: { gap: 8, paddingTop: 4 },
  saveSubmitBtn: { height: 48, borderRadius: 14, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center' },
  saveSubmitText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  officerSheetBtn: { height: 44, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' },
  officerSheetText: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
});
