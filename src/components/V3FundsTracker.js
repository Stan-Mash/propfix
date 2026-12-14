import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { FUNDS_STAGES, getFundsStage, todayLabel } from '../utils/v3Labels';
import { shareAccountantVoucherPdf } from '../utils/v3Exports';

export const sendQuoteToAccountant = async (ws, quote) => {
  const ok = await shareAccountantVoucherPdf(quote, ws.contacts);
  if (ok) {
    ws.updateQuote(quote.id, {
      accountantStatus: 'sent_to_accountant',
      accountantSentAt: `${todayLabel()}, ${new Date().toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })}`,
    });
  }
  return ok;
};

export default function V3FundsTracker({ ws, quote }) {
  const stage = getFundsStage(quote);
  const [ref, setRef] = useState('');
  const [date, setDate] = useState(todayLabel());
  if (!stage) return null;

  const idx = FUNDS_STAGES.findIndex((x) => x.key === stage);
  const canAct = ws.role === 'landlord' || ws.role === 'manager';
  const place = quote.unitOrArea || quote.propertyName || '';

  const logDisbursement = () => {
    if (!ref.trim()) {
      Alert.alert('Reference needed', 'Enter the M-Pesa or bank reference for the disbursement.');
      return;
    }
    ws.updateQuote(quote.id, {
      accountantStatus: 'disbursed',
      fundsDisbursedRef: ref.trim(),
      fundsDisbursedDate: date.trim() || todayLabel(),
      fundsLoggedBy: ws.actorName,
    });
    setRef('');
  };

  const confirmReceipt = () =>
    ws.updateQuote(quote.id, { managerReceiptAt: todayLabel(), managerReceiptBy: ws.actorName });

  const complete = () => ws.updateQuote(quote.id, { fundsCompletedAt: todayLabel() });

  const disbRef = quote.fundsDisbursedRef || quote.accountantPaymentRef;

  return (
    <View style={st.wrap}>
      <Text style={st.label}>REPAIR FUNDS TRACKER{place ? ` · ${place}` : ''}</Text>
      {FUNDS_STAGES.map((x, i) => {
        const done = i < idx || stage === 'completed';
        const active = i === idx && stage !== 'completed';
        return (
          <View key={x.key} style={st.row}>
            <View style={[st.dot, done && st.dotDone, active && st.dotActive]}>
              {done ? <MaterialIcons name="check" size={12} color="#FFFFFF" /> : <Text style={st.dotTxt}>{i + 1}</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[st.stepTxt, (done || active) && st.stepTxtOn]}>{x.label}</Text>
              {x.key === 'sent' && !!quote.accountantSentAt && (i <= idx) && <Text style={st.sub}>{quote.accountantSentAt}</Text>}
              {x.key === 'disbursed' && !!disbRef && i <= idx && (
                <Text style={st.sub}>Ref {disbRef}{quote.fundsDisbursedDate ? ` · ${quote.fundsDisbursedDate}` : ''}</Text>
              )}
              {x.key === 'received' && !!quote.managerReceiptAt && (
                <Text style={st.sub}>{quote.managerReceiptBy || 'Manager'} · {quote.managerReceiptAt}</Text>
              )}
              {x.key === 'completed' && !!quote.fundsCompletedAt && <Text style={st.sub}>{quote.fundsCompletedAt}</Text>}
            </View>
          </View>
        );
      })}

      {canAct && stage === 'approved' && (
        <TouchableOpacity style={st.btn} onPress={() => sendQuoteToAccountant(ws, quote)}>
          <MaterialIcons name="send" size={16} color="#FFFFFF" />
          <Text style={st.btnTxt}>Send Approved Quote to Accountant</Text>
        </TouchableOpacity>
      )}
      {canAct && stage === 'sent' && (
        <View style={{ gap: 8 }}>
          <TextInput style={st.input} value={ref} onChangeText={setRef} placeholder="Disbursement ref (M-Pesa / bank)" placeholderTextColor="#94A3B8" autoCapitalize="characters" />
          <TextInput style={st.input} value={date} onChangeText={setDate} placeholder="Date disbursed" placeholderTextColor="#94A3B8" />
          <TouchableOpacity style={st.btn} onPress={logDisbursement}>
            <Text style={st.btnTxt}>Log Disbursement</Text>
          </TouchableOpacity>
        </View>
      )}
      {canAct && stage === 'disbursed' && (
        <TouchableOpacity style={st.btn} onPress={confirmReceipt}>
          <Text style={st.btnTxt}>Confirm Funds Received</Text>
        </TouchableOpacity>
      )}
      {canAct && stage === 'received' && (
        <TouchableOpacity style={st.btn} onPress={complete}>
          <Text style={st.btnTxt}>Mark Completed</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { gap: 10, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 14 },
  label: { fontSize: 11, fontWeight: '800', color: '#475569', letterSpacing: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: '#0D6E4F' },
  dotActive: { backgroundColor: '#D4A017' },
  dotTxt: { fontSize: 11, fontWeight: '800', color: '#64748B', fontVariant: ['tabular-nums'] },
  stepTxt: { fontSize: 13, color: '#94A3B8', fontWeight: '600' },
  stepTxtOn: { color: '#0F172A', fontWeight: '800' },
  sub: { fontSize: 11.5, color: '#64748B', fontVariant: ['tabular-nums'] },
  input: { height: 44, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, fontSize: 13.5, color: '#0F172A', backgroundColor: '#F8FAFC' },
  btn: { height: 44, borderRadius: 10, backgroundColor: '#0D6E4F', flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  btnTxt: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});
