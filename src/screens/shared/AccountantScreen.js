import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, Alert, Linking,
} from 'react-native';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { V3TopBar } from '../../components/V3Chrome';
import { useAuth } from '../../context/AuthContext';

export default function AccountantScreen({ role, profile, onBack, onNotify }) {
  const { workspaceId } = useAuth();
  const wsId = workspaceId || profile?.workspaceId;

  const [accountantName,  setAccountantName]  = useState('');
  const [accountantEmail, setAccountantEmail] = useState('');
  const [accountantPhone, setAccountantPhone] = useState('');
  const [mgmtCompany,     setMgmtCompany]     = useState('');
  const [paybill,         setPaybill]         = useState('');
  const [saving,          setSaving]          = useState(false);
  const [loaded,          setLoaded]          = useState(false);

  useEffect(() => {
    if (!wsId) return;
    getDoc(doc(db, 'workspaces', wsId)).then(d => {
      if (d.exists()) {
        const data = d.data();
        setAccountantName(data.accountantName || '');
        setAccountantEmail(data.accountantEmail || '');
        setAccountantPhone(data.accountantPhone || '');
        setMgmtCompany(data.managementCompany || '');
        setPaybill(data.paybill || '');
        setLoaded(true);
      }
    });
  }, [wsId]);

  const save = async () => {
    setSaving(true);
    try {
      await updateDoc(doc(db, 'workspaces', wsId), {
        accountantName:   accountantName.trim(),
        accountantEmail:  accountantEmail.trim(),
        accountantPhone:  accountantPhone.trim(),
        managementCompany: mgmtCompany.trim(),
        paybill:          paybill.trim(),
      });
      onNotify?.('Saved.');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={s.root}>
      <V3TopBar
        title="Accountant & Mgmt Co."
        subtitle="Accountant email & Field Officer setup"
        onBack={onBack}
      />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        <View style={s.section}>
          <Text style={s.sectionLabel}>ACCOUNTANT</Text>
          <Field label="Full Name" value={accountantName} onChangeText={setAccountantName} placeholder="e.g. CPA Jane Muthoni" />
          <Field label="Email Address" value={accountantEmail} onChangeText={setAccountantEmail} placeholder="accountant@email.com" keyboardType="email-address" />
          <Field label="Phone Number" value={accountantPhone} onChangeText={setAccountantPhone} placeholder="+254..." keyboardType="phone-pad" />
          {accountantPhone ? (
            <View style={s.contactBtns}>
              <TouchableOpacity style={s.contactBtn} onPress={() => Linking.openURL(`tel:${accountantPhone}`)}>
                <Feather name="phone" size={13} color="#059669" />
                <Text style={s.contactBtnText}>Call</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.contactBtn} onPress={() => {
                const ph = accountantPhone.replace(/\D/g, '').replace(/^0/, '254');
                Linking.openURL(`https://wa.me/${ph}`);
              }}>
                <FontAwesome5 name="whatsapp" size={13} color="#25D366" />
                <Text style={[s.contactBtnText, { color: '#25D366' }]}>WhatsApp</Text>
              </TouchableOpacity>
              {accountantEmail ? (
                <TouchableOpacity style={s.contactBtn} onPress={() => Linking.openURL(`mailto:${accountantEmail}`)}>
                  <Feather name="mail" size={13} color="#3B82F6" />
                  <Text style={[s.contactBtnText, { color: '#3B82F6' }]}>Email</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={s.section}>
          <Text style={s.sectionLabel}>MANAGEMENT COMPANY</Text>
          <Field label="Company Name" value={mgmtCompany} onChangeText={setMgmtCompany} placeholder="e.g. HassPrime Property Management" />
          <Field label="Paybill Number" value={paybill} onChangeText={setPaybill} placeholder="e.g. 759625" keyboardType="numeric" />
        </View>

        <TouchableOpacity style={[s.saveBtn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving} activeOpacity={0.8}>
          <Feather name="check" size={15} color="#fff" />
          <Text style={s.saveBtnText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}

function Field({ label, value, onChangeText, placeholder, keyboardType }) {
  return (
    <View style={{ gap: 4, marginBottom: 10 }}>
      <Text style={s.fieldLabel}>{label}</Text>
      <TextInput
        style={s.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={keyboardType}
        autoCapitalize="none"
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, gap: 14, paddingBottom: 48 },
  section: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 16 },
  sectionLabel: { fontSize: 10.5, fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 12 },
  fieldLabel: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  input: { height: 44, borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', paddingHorizontal: 12, fontSize: 13.5, color: '#0F172A' },
  contactBtns: { flexDirection: 'row', gap: 8, marginTop: 2 },
  contactBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 36, borderRadius: 10, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#A7F3D0' },
  contactBtnText: { fontSize: 12.5, fontWeight: '700', color: '#059669' },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 14, backgroundColor: '#059669' },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
