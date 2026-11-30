import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { fmtKES } from '../../data/v3SeedData';
import { dialPhone, openWhatsApp } from '../../utils/v3Exports';
import V3TopBar from '../../components/V3TopBar';

export function V3SettingsHubScreen({ navigation }) {
  const { logout } = useAuth();
  const ws = useV3Workspace();

  const rows = [
    {
      icon: 'person',
      tint: '#059669',
      label: 'My Profile & Password',
      sub: 'Edit name, phone, email & password',
      dest: 'PersonalProfile',
    },
    ...(ws.role !== 'caretaker'
      ? [
          {
            icon: 'business-center',
            tint: '#1D4ED8',
            label: 'Field Officer & Accountant',
            sub: 'Management Company officer & Accountant emails/WhatsApp',
            dest: 'ExternalContacts',
          },
          {
            icon: 'people',
            tint: '#0F172A',
            label: 'Team & Workers',
            sub: 'Managers & Caretakers assigned to buildings',
            dest: 'Workers',
          },
        ]
      : []),
    {
      icon: 'verified-user',
      tint: '#059669',
      label: 'Saved Fundis & Vendors',
      sub: 'Plumbers, electricians, KRA PIN & M-Pesa Tills',
      dest: 'Vendors',
    },
    {
      icon: 'schedule',
      tint: '#B45309',
      label: 'Scheduled Servicing',
      sub: 'Generators, water pumps & tank cleaning',
      dest: 'Preventive',
    },
    {
      icon: 'tune',
      tint: '#475569',
      label: 'Company & Water Rates',
      sub: 'Repair budget & default water price per unit',
      dest: 'WorkspaceDefaults',
    },
  ];

  return (
    <View style={s.root}>
      <V3TopBar
        title="Settings"
        subtitle={ws.contacts.companyName || 'Account & Workspace'}
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={s.scroll}>
        <TouchableOpacity
          style={s.obsidian}
          onPress={() => navigation.navigate('PersonalProfile')}
        >
          <View style={s.avatar}>
            <Text style={s.avatarTxt}>{ws.actorName.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.obsTitle}>{ws.actorName}</Text>
            <Text style={s.obsSub}>{ws.role.toUpperCase()} · Tap to edit profile</Text>
          </View>
          <MaterialIcons name="chevron-right" size={20} color="#94A3B8" />
        </TouchableOpacity>

        {rows.map((r) => (
          <TouchableOpacity
            key={r.dest}
            style={[s.card, s.rowBetween]}
            onPress={() => navigation.navigate(r.dest)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
              <View style={s.iconWrap}>
                <MaterialIcons name={r.icon} size={20} color={r.tint} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.title}>{r.label}</Text>
                <Text style={s.muted}>{r.sub}</Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={20} color="#94A3B8" />
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          style={s.demoBtn}
          onPress={() =>
            Alert.alert(
              'Load Full V3 Test Data?',
              'Restores Kilimani Crest, Westlands Ridge, all sample tenants, Oct/Sep billing history, vacate notices, and sample work orders.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Load V3 Test Data',
                  onPress: () => {
                    ws.resetToDemoData();
                    Alert.alert('Ready', 'Full V3 test data loaded into workspace.');
                  },
                },
              ]
            )
          }
        >
          <Text style={s.demoBtnTxt}>Reload Full V3 Test Data</Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.signOutBtn} onPress={() => logout()}>
          <MaterialIcons name="logout" size={18} color="#B91C1C" />
          <Text style={s.signOutTxt}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

export function V3ExternalContactsScreen({ navigation }) {
  const ws = useV3Workspace();
  const [draft, setDraft] = useState(ws.contacts);
  const set = (k) => (v) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <View style={s.root}>
      <V3TopBar
        title="Field Officer & Accountant"
        subtitle="External recipients for bills & vouchers"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={s.scroll}>
        <View style={[s.card, { gap: 8 }]}>
          <Text style={s.title}>1. Property Management Co. & Field Officer</Text>
          <TextInput style={s.input} value={draft.defaultAgentName} onChangeText={set('defaultAgentName')} placeholder="Management Company" />
          <TextInput style={s.input} value={draft.defaultFieldOfficerName} onChangeText={set('defaultFieldOfficerName')} placeholder="Assigned Field Officer Name" />
          <TextInput style={s.input} value={draft.defaultAgentPhone} onChangeText={set('defaultAgentPhone')} placeholder="Officer WhatsApp" keyboardType="phone-pad" />
          <TextInput style={s.input} value={draft.defaultAgentEmail} onChangeText={set('defaultAgentEmail')} placeholder="Officer Email" autoCapitalize="none" />
          <TextInput style={s.input} value={draft.defaultCollectionPaybill} onChangeText={set('defaultCollectionPaybill')} placeholder="Tenant Paybill" keyboardType="numeric" />
        </View>

        <View style={[s.card, { gap: 8 }]}>
          <Text style={s.title}>2. Client Accountant (Approved Quotes)</Text>
          <TextInput style={s.input} value={draft.accountantFirm} onChangeText={set('accountantFirm')} placeholder="Accounting Firm" />
          <TextInput style={s.input} value={draft.accountantName} onChangeText={set('accountantName')} placeholder="Accountant Name" />
          <TextInput style={s.input} value={draft.accountantPhone} onChangeText={set('accountantPhone')} placeholder="Accountant WhatsApp" keyboardType="phone-pad" />
          <TextInput style={s.input} value={draft.accountantEmail} onChangeText={set('accountantEmail')} placeholder="Accountant Email" autoCapitalize="none" />
        </View>

        <TouchableOpacity
          style={s.btnGreen}
          onPress={() => {
            ws.updateContacts(draft);
            Alert.alert('Saved', 'Field Officer & Accountant contacts saved.');
            navigation.goBack();
          }}
        >
          <Text style={s.btnGreenTxt}>Save Contacts</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

export function V3WorkspaceDefaultsScreen({ navigation }) {
  const ws = useV3Workspace();
  const [draft, setDraft] = useState(ws.contacts);
  const readOnly = ws.role === 'caretaker';

  return (
    <View style={s.root}>
      <V3TopBar
        title="Company & Water Rates"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={s.scroll}>
        <View style={[s.card, { gap: 8 }]}>
          <Text style={s.muted}>Company / Portfolio Name</Text>
          <TextInput
            style={s.input}
            editable={!readOnly}
            value={draft.companyName}
            onChangeText={(v) => setDraft((d) => ({ ...d, companyName: v }))}
          />
          <Text style={s.muted}>Monthly Repair Budget (KES)</Text>
          <TextInput
            style={s.input}
            editable={!readOnly}
            keyboardType="numeric"
            value={String(draft.monthlyMaintenanceBudget || 120000)}
            onChangeText={(v) =>
              setDraft((d) => ({ ...d, monthlyMaintenanceBudget: parseFloat(v) || 0 }))
            }
          />
          <Text style={s.muted}>Default Water Rate (KES per unit)</Text>
          <TextInput
            style={s.input}
            editable={!readOnly}
            keyboardType="numeric"
            value={String(draft.defaultWaterRate || 65)}
            onChangeText={(v) =>
              setDraft((d) => ({ ...d, defaultWaterRate: parseFloat(v) || 0 }))
            }
          />
          {!readOnly && (
            <TouchableOpacity
              style={[s.btnGreen, { marginTop: 6 }]}
              onPress={() => {
                ws.updateContacts(draft);
                Alert.alert('Saved', 'Workspace defaults updated.');
                navigation.goBack();
              }}
            >
              <Text style={s.btnGreenTxt}>Save Changes</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

export function V3WorkersDirectoryScreen({ navigation }) {
  const ws = useV3Workspace();
  return (
    <View style={s.root}>
      <V3TopBar title="Team & Workers" subtitle="Internal team only" showBack onBackPress={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.scroll}>
        {ws.workers.map((w) => (
          <View key={w.id} style={s.card}>
            <View style={s.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={s.title}>{w.name}</Text>
                <Text style={s.muted}>
                  {w.role.toUpperCase()} · {w.phone}
                </Text>
              </View>
              {w.pendingApproval ? (
                <TouchableOpacity
                  style={s.btnGreenSmall}
                  onPress={() =>
                    ws.setWorkers((prev) =>
                      prev.map((x) =>
                        x.id === w.id ? { ...x, pendingApproval: false, active: true } : x
                      )
                    )
                  }
                >
                  <Text style={s.btnGreenSmallTxt}>Approve</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={s.btnGreenSmall} onPress={() => dialPhone(w.phone, w.name)}>
                  <Text style={s.btnGreenSmallTxt}>Call</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

export function V3VendorsDirectoryScreen({ navigation }) {
  const ws = useV3Workspace();
  return (
    <View style={s.root}>
      <V3TopBar title="Saved Fundis & Vendors" showBack onBackPress={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.scroll}>
        {ws.vendors.map((v) => (
          <View key={v.id} style={s.card}>
            <Text style={s.title}>{v.name}</Text>
            <Text style={s.muted}>
              {v.trade} · KRA PIN: {v.kraPin || 'N/A'} · {v.payoutDetails}
            </Text>
            <View style={[s.rowGap, { marginTop: 8 }]}>
              <TouchableOpacity style={s.chipBlue} onPress={() => dialPhone(v.phone, v.name)}>
                <Text style={s.chipBlueTxt}>Call</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.chipGreen}
                onPress={() => openWhatsApp(v.phone, `Hello ${v.name}:`)}
              >
                <Text style={s.chipGreenTxt}>WhatsApp</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

export function V3PreventiveListScreen({ navigation }) {
  const ws = useV3Workspace();
  return (
    <View style={s.root}>
      <V3TopBar title="Scheduled Servicing" showBack onBackPress={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.scroll}>
        {ws.preventive.map((t) => (
          <View key={t.id} style={s.card}>
            <Text style={s.title}>{t.assetName}</Text>
            <Text style={s.muted}>
              {t.propertyName} · {t.frequency} · Next: {t.nextDue} ({fmtKES(t.estimatedCost)})
            </Text>
            {t.status !== 'completed' && (
              <TouchableOpacity
                style={[s.btnGreenSmall, { marginTop: 8, alignSelf: 'flex-start' }]}
                onPress={() => {
                  ws.createRepair({
                    propertyId: t.propertyId,
                    propertyName: t.propertyName,
                    unitCode: '',
                    areaLabel: 'Plant & Equipment',
                    trade: t.trade,
                    priority: 'Routine',
                    title: t.assetName,
                    description: `Scheduled ${t.frequency} servicing.`,
                    reportedBy: ws.actorName,
                    costBearer: 'landlord_opex',
                    estimatedOrApprovedCost: t.estimatedCost,
                    beforePhoto: false,
                    afterPhoto: false,
                    beforeMedia: [],
                    afterMedia: [],
                    notes: [],
                  });
                  ws.setPreventive((prev) =>
                    prev.map((x) => (x.id === t.id ? { ...x, status: 'completed' } : x))
                  );
                  navigation.navigate('Maintenance');
                }}
              >
                <Text style={s.btnGreenSmallTxt}>Start Work Order</Text>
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
  scroll: { padding: 14, paddingBottom: 32, gap: 10 },
  obsidian: { backgroundColor: '#0B1526', borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  obsTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  obsSub: { color: '#34D399', fontSize: 11.5, fontWeight: '700', marginTop: 2 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  iconWrap: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  muted: { fontSize: 11.5, color: '#64748B', marginTop: 2 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { height: 44, borderRadius: 12, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 12, fontSize: 13, color: '#0F172A' },
  btnGreen: { height: 46, borderRadius: 12, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center' },
  btnGreenTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  btnGreenSmall: { height: 34, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center' },
  btnGreenSmallTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  chipBlue: { flex: 1, height: 36, borderRadius: 10, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', alignItems: 'center', justifyContent: 'center' },
  chipBlueTxt: { color: '#1D4ED8', fontSize: 12, fontWeight: '800' },
  chipGreen: { flex: 1, height: 36, borderRadius: 10, backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', alignItems: 'center', justifyContent: 'center' },
  chipGreenTxt: { color: '#065F46', fontSize: 12, fontWeight: '800' },
  demoBtn: { height: 44, borderRadius: 14, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  demoBtnTxt: { color: '#1D4ED8', fontSize: 13, fontWeight: '800' },
  signOutBtn: { height: 46, borderRadius: 14, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  signOutTxt: { color: '#B91C1C', fontSize: 13, fontWeight: '800' },
});
