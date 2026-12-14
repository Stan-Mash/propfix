import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { shareVacancyListPdf } from '../utils/v3Exports';
import { unitLabel, vacantSinceOf, VACANCY_STATUS } from '../utils/v3Labels';

const stamp = () =>
  `${new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' })}, ${new Date().toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })}`;

export default function V3VacancyRegister({ ws, propertyId }) {
  const props = (ws.properties || []).filter((p) => !propertyId || p.id === propertyId);
  const propIds = new Set(props.map((p) => p.id));
  const vacant = (ws.units || []).filter((u) => u.occupancy === 'vacant' && propIds.has(u.propertyId));

  const statusOf = (u) => u.vacancyStatus || 'not_shared';
  const notified = vacant.filter((u) => statusOf(u) !== 'not_shared').length;
  const pending = vacant.filter((u) => statusOf(u) === 'shared').length;

  const share = async (property, units) => {
    const vacancies = units.map((u) => ({
      label: unitLabel(u),
      tierName: u.tierName,
      since: vacantSinceOf(u, ws.occupancyEvents),
      status: VACANCY_STATUS[statusOf(u)],
    }));
    if (await shareVacancyListPdf({ property, vacancies })) {
      const at = stamp();
      units.forEach((u) => {
        if (statusOf(u) !== 'confirmed') ws.updateUnit(u.id, { vacancyStatus: 'shared', vacancySharedAt: at });
      });
    }
  };

  const toggleConfirm = (u) =>
    statusOf(u) === 'confirmed'
      ? ws.updateUnit(u.id, { vacancyStatus: 'shared', vacancyConfirmedAt: null })
      : ws.updateUnit(u.id, { vacancyStatus: 'confirmed', vacancyConfirmedAt: stamp(), vacancySharedAt: u.vacancySharedAt || stamp() });

  return (
    <View style={st.card}>
      <Text style={st.eyebrow}>VACANCY REGISTER</Text>
      <View style={st.stats}>
        <View style={st.stat}><Text style={st.num}>{vacant.length}</Text><Text style={st.cap}>Total Vacants On-Site</Text></View>
        <View style={st.stat}><Text style={st.num}>{notified}</Text><Text style={st.cap}>Notified to Chabrin</Text></View>
        <View style={st.stat}><Text style={[st.num, pending > 0 && { color: '#B45309' }]}>{pending}</Text><Text style={st.cap}>Pending Confirmation</Text></View>
      </View>

      {vacant.length === 0 ? (
        <Text style={st.empty}>No vacant units. Everything is occupied.</Text>
      ) : (
        props.map((p) => {
          const units = vacant.filter((u) => u.propertyId === p.id);
          if (units.length === 0) return null;
          return (
            <View key={p.id} style={{ gap: 8 }}>
              {!propertyId && <Text style={st.propName}>{p.name}</Text>}
              {units.map((u) => {
                const status = statusOf(u);
                return (
                  <View key={u.id} style={st.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={st.unit}>{unitLabel(u)}</Text>
                      <Text style={st.sub}>Vacant since {vacantSinceOf(u, ws.occupancyEvents)}</Text>
                      {!!u.vacancySharedAt && status !== 'not_shared' && <Text style={st.sub}>Shared {u.vacancySharedAt}</Text>}
                    </View>
                    <TouchableOpacity onPress={() => toggleConfirm(u)} style={[st.pill, status === 'confirmed' ? st.pillOk : status === 'shared' ? st.pillWarn : st.pillOff]} disabled={status === 'not_shared'}>
                      <Text style={[st.pillTxt, status === 'confirmed' ? { color: '#065F46' } : status === 'shared' ? { color: '#92400E' } : { color: '#64748B' }]}>{VACANCY_STATUS[status]}</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
              <TouchableOpacity style={st.shareBtn} onPress={() => share(p, units)} activeOpacity={0.85}>
                <FontAwesome5 name="whatsapp" size={15} color="#FFFFFF" />
                <Text style={st.shareTxt}>Share Vacancy List (PDF)</Text>
              </TouchableOpacity>
              {units.some((u) => statusOf(u) === 'shared') && (
                <Text style={st.hint}>Tap a Shared status once the agency confirms to mark it Confirmed by Agency.</Text>
              )}
            </View>
          );
        })
      )}
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 12 },
  eyebrow: { fontSize: 11, fontWeight: '800', color: '#0D6E4F', letterSpacing: 0.8 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10, gap: 2 },
  num: { fontSize: 22, fontWeight: '800', color: '#0F172A', fontVariant: ['tabular-nums'] },
  cap: { fontSize: 10.5, fontWeight: '700', color: '#64748B' },
  empty: { fontSize: 13, color: '#64748B' },
  propName: { fontSize: 12, fontWeight: '800', color: '#334155' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  unit: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  sub: { fontSize: 11.5, color: '#64748B', fontVariant: ['tabular-nums'] },
  pill: { paddingHorizontal: 10, minHeight: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pillOk: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  pillWarn: { backgroundColor: '#FFFBEB', borderColor: '#D4A017' },
  pillOff: { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' },
  pillTxt: { fontSize: 11, fontWeight: '800' },
  shareBtn: { height: 44, borderRadius: 10, backgroundColor: '#0D6E4F', flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  shareTxt: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  hint: { fontSize: 11, color: '#64748B' },
});
