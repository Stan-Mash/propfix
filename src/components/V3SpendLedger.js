import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { fmtKES } from '../data/v3SeedData';
import { spendSummary, quoteDate, managerLimit } from '../utils/v3Budget';
import { FUNDS_STAGES, getFundsStage } from '../utils/v3Labels';

const monthLabel = (d) => d.toLocaleDateString('en-KE', { month: 'long', year: 'numeric' });

function PropertyBudget({ ws, property, summary }) {
  const budget = Number(property.repairBudget) || 0;
  const [draft, setDraft] = useState(budget ? String(budget) : '');
  const [editing, setEditing] = useState(!budget);
  const canEdit = ws.role === 'landlord';
  const pct = budget > 0 ? Math.round((summary.committed / budget) * 100) : 0;
  const remaining = budget - summary.committed;
  const tone = pct >= 100 ? '#DC2626' : pct >= 85 ? '#D4A017' : '#0D6E4F';

  return (
    <View style={st.block}>
      <View style={st.rowBetween}>
        <Text style={st.propName}>{property.name}</Text>
        {canEdit && !editing && (
          <TouchableOpacity onPress={() => setEditing(true)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Text style={st.link}>Edit budget</Text>
          </TouchableOpacity>
        )}
      </View>
      {editing && canEdit ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            style={st.input}
            value={draft}
            onChangeText={setDraft}
            keyboardType="numeric"
            placeholder="Monthly repair budget (KES)"
            placeholderTextColor="#94A3B8"
          />
          <TouchableOpacity
            style={st.saveBtn}
            onPress={() => {
              ws.updateProperty(property.id, { repairBudget: parseFloat(draft) || 0 });
              setEditing(false);
            }}
          >
            <Text style={st.saveTxt}>Save</Text>
          </TouchableOpacity>
        </View>
      ) : budget > 0 ? (
        <>
          <View style={st.track}><View style={[st.fill, { width: `${Math.min(100, pct)}%`, backgroundColor: tone }]} /></View>
          <View style={st.rowBetween}>
            <Text style={st.sub}>{fmtKES(summary.committed)} of {fmtKES(budget)} ({pct}%)</Text>
            <Text style={[st.sub, { color: remaining < 0 ? '#DC2626' : '#0D6E4F', fontWeight: '800' }]}>
              {remaining < 0 ? `${fmtKES(-remaining)} over` : `${fmtKES(remaining)} left`}
            </Text>
          </View>
        </>
      ) : (
        <Text style={st.sub}>No monthly repair budget set for this property.</Text>
      )}
    </View>
  );
}

function ManagerLimit({ ws }) {
  const limit = managerLimit(ws);
  const [draft, setDraft] = useState(limit ? String(limit) : '');
  const [editing, setEditing] = useState(false);
  if (ws.role !== 'landlord') {
    return (
      <View style={st.block}>
        <Text style={st.propName}>Your approval limit</Text>
        <Text style={st.sub}>
          {limit ? `You can approve quotes up to ${fmtKES(limit)} each, within the property budget. Anything above goes to the landlord.` : 'The landlord approves all quotes. You can escalate them from the Quotes tab.'}
        </Text>
      </View>
    );
  }
  return (
    <View style={st.block}>
      <View style={st.rowBetween}>
        <Text style={st.propName}>Manager approval limit</Text>
        {!editing && (
          <TouchableOpacity onPress={() => setEditing(true)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Text style={st.link}>{limit ? 'Edit limit' : 'Set limit'}</Text>
          </TouchableOpacity>
        )}
      </View>
      {editing ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            style={st.input}
            value={draft}
            onChangeText={setDraft}
            keyboardType="numeric"
            placeholder="Max KES per quote (0 = landlord only)"
            placeholderTextColor="#94A3B8"
          />
          <TouchableOpacity
            style={st.saveBtn}
            onPress={() => {
              ws.updateContacts({ ...ws.contacts, managerApprovalLimit: parseFloat(draft) || 0 });
              setEditing(false);
            }}
          >
            <Text style={st.saveTxt}>Save</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <Text style={st.sub}>
          {limit
            ? `Managers can approve quotes up to ${fmtKES(limit)} each, if the property stays within budget. Larger quotes are escalated to you.`
            : 'Not set: only you can approve quotes. Managers can escalate them to you.'}
        </Text>
      )}
    </View>
  );
}

export default function V3SpendLedger({ ws, propertyId }) {
  const month = new Date();
  const props = (ws.properties || []).filter((p) => !propertyId || p.id === propertyId);
  const s = spendSummary(ws, propertyId, month);
  const propName = (id) => (ws.properties.find((p) => p.id === id) || {}).name || '';
  const tradeOf = (q) => {
    const r = ws.repairs.find((x) => x.id === q.repairId || (q.workOrderNo && x.workOrderNo === q.workOrderNo));
    return (r && r.trade) || 'General';
  };

  const charged = s.lines.filter((q) => q.costBearer !== 'tenant_recharge');
  const byCat = {};
  charged.forEach((q) => {
    const c = tradeOf(q);
    byCat[c] = (byCat[c] || 0) + (Number(q.grandTotal) || 0);
  });
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);

  return (
    <View style={{ gap: 12 }}>
      <Text style={st.eyebrow}>REPAIR SPEND LEDGER · {monthLabel(month).toUpperCase()}</Text>

      <View style={st.stats}>
        <View style={st.stat}><Text style={st.num}>{fmtKES(s.committed)}</Text><Text style={st.cap}>Approved</Text></View>
        <View style={st.stat}><Text style={st.num}>{fmtKES(s.disbursed)}</Text><Text style={st.cap}>Disbursed</Text></View>
        <View style={st.stat}><Text style={[st.num, { color: '#B45309' }]}>{fmtKES(s.pending)}</Text><Text style={st.cap}>Awaiting approval</Text></View>
      </View>

      <ManagerLimit ws={ws} />

      {props.map((p) => (
        <PropertyBudget key={p.id} ws={ws} property={p} summary={spendSummary(ws, p.id, month)} />
      ))}

      {cats.length > 0 && (
        <View style={st.block}>
          <Text style={st.propName}>Where the money went</Text>
          {cats.map(([c, amt]) => (
            <View key={c} style={{ gap: 3 }}>
              <View style={st.rowBetween}><Text style={st.sub}>{c}</Text><Text style={st.amt}>{fmtKES(amt)}</Text></View>
              <View style={st.track}><View style={[st.fill, { width: `${Math.round((amt / s.committed) * 100)}%`, backgroundColor: '#0D6E4F' }]} /></View>
            </View>
          ))}
        </View>
      )}

      <View style={st.block}>
        <Text style={st.propName}>Every shilling, line by line</Text>
        {s.lines.length === 0 ? (
          <Text style={st.sub}>No approved repairs this month yet.</Text>
        ) : (
          s.lines.map((q) => {
            const stage = getFundsStage(q);
            const stageLabel = (FUNDS_STAGES.find((x) => x.key === stage) || {}).label;
            const ref = q.fundsDisbursedRef || q.accountantPaymentRef;
            return (
              <View key={q.id} style={st.line}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={st.lineTitle} numberOfLines={2}>{q.title}</Text>
                  <Text style={st.sub}>
                    {q.refNumber} · {q.vendorName || 'Vendor'} · {tradeOf(q)}{!propertyId && propName(q.propertyId) ? ` · ${propName(q.propertyId)}` : ''}
                  </Text>
                  <Text style={st.sub}>
                    {quoteDate(q).toLocaleDateString('en-KE', { day: '2-digit', month: 'short' })}
                    {q.costBearer === 'tenant_recharge' ? ' · Recharged to tenant' : q.costBearer === 'landlord_capex' ? ' · Capex' : ' · Opex'}
                  </Text>
                  <Text style={[st.sub, { color: '#0D6E4F', fontWeight: '700' }]}>
                    {stageLabel}{ref ? ` · Ref ${ref}` : ''}
                  </Text>
                  {q.approvedBy ? (
                    <Text style={st.sub}>
                      Approved by {q.approvedBy}{q.approvedByRole === 'manager' ? ' (Manager)' : q.approvedByRole === 'landlord' ? ' (Landlord)' : ''}
                    </Text>
                  ) : null}
                </View>
                <Text style={st.amt}>{fmtKES(q.grandTotal)}</Text>
              </View>
            );
          })
        )}
        {s.recoverable > 0 && (
          <Text style={[st.sub, { marginTop: 4 }]}>Recoverable from tenants (not counted against budget): {fmtKES(s.recoverable)}</Text>
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  eyebrow: { fontSize: 11, fontWeight: '800', color: '#0D6E4F', letterSpacing: 0.8 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, padding: 10, gap: 2 },
  num: { fontSize: 14.5, fontWeight: '800', color: '#0F172A', fontVariant: ['tabular-nums'] },
  cap: { fontSize: 10.5, fontWeight: '700', color: '#64748B' },
  block: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, padding: 12, gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  propName: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  link: { fontSize: 12, fontWeight: '800', color: '#0D6E4F' },
  sub: { fontSize: 12, color: '#64748B', fontVariant: ['tabular-nums'] },
  amt: { fontSize: 13, fontWeight: '800', color: '#0F172A', fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 4, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  input: { flex: 1, height: 44, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, fontSize: 14, color: '#0F172A', backgroundColor: '#F8FAFC' },
  saveBtn: { paddingHorizontal: 18, height: 44, borderRadius: 10, backgroundColor: '#0D6E4F', alignItems: 'center', justifyContent: 'center' },
  saveTxt: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  line: { flexDirection: 'row', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  lineTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
});
