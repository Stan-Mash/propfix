import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  Share,
  Modal,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import * as Updates from 'expo-updates';
import { useAuth } from '../../context/AuthContext';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { fmtKES } from '../../data/v3SeedData';
import { dialPhone, openWhatsApp } from '../../utils/v3Exports';
import V3TopBar from '../../components/V3TopBar';

// ─── OTA build info (temp debug — remove after verification) ─────────────────
let OTA_INFO = { updateId: null, embedded: true, channel: null };
try {
  OTA_INFO = {
    updateId:  Updates.updateId   ?? null,
    embedded:  Updates.isEmbeddedLaunch ?? true,
    channel:   Updates.channel    ?? null,
  };
} catch (_) {}

// ─── Shared helpers ───────────────────────────────────────────────────────────

function StatusPill({ label, tone = 'neutral', dot = false }) {
  const tones = {
    success: { bg: '#ECFDF5', text: '#065F46', border: '#A7F3D0' },
    warning: { bg: '#FFFBEB', text: '#92400E', border: '#FDE68A' },
    danger:  { bg: '#FEF2F2', text: '#991B1B', border: '#FECACA' },
    info:    { bg: '#EFF6FF', text: '#1E40AF', border: '#BFDBFE' },
    neutral: { bg: '#F3F4F6', text: '#374151', border: '#E5E7EB' },
  };
  const c = tones[tone] || tones.neutral;
  return (
    <View style={[pill.wrap, { backgroundColor: c.bg, borderColor: c.border }]}>
      {dot && <View style={[pill.dot, { backgroundColor: c.text }]} />}
      <Text style={[pill.txt, { color: c.text }]}>{label}</Text>
    </View>
  );
}
const pill = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1 },
  dot:  { width: 6, height: 6, borderRadius: 99 },
  txt:  { fontSize: 10.5, fontWeight: '700' },
});

function SheetModal({ visible, onClose, children }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={sh.backdrop} activeOpacity={1} onPress={onClose} />
      <View style={sh.sheet}>
        {children}
      </View>
    </Modal>
  );
}
const sh = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(10,17,30,0.6)' },
  sheet:    { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, gap: 10, paddingBottom: 32 },
});

// ─── 1. SETTINGS HUB ─────────────────────────────────────────────────────────

export function V3SettingsHubScreen({ navigation }) {
  const { logout, userProfile } = useAuth();
  const ws = useV3Workspace();

  const phone = userProfile?.phone || '';
  const role = ws.role;
  const roleLabel =
    role === 'landlord' ? 'Landlord · Portfolio Owner'
    : role === 'manager' ? 'Property Manager'
    : 'Caretaker';

  // Dynamic badge counts
  const pendingWorkersBadge =
    role === 'landlord'
      ? (ws.workers || []).filter((w) => w.pendingApproval).length
      : 0;
  const preventiveBadge = (ws.preventive || []).filter(
    (t) => t.status === 'due_soon' || t.status === 'overdue'
  ).length;

  const rows = [
    {
      icon: 'person',
      tint: '#059669',
      label: 'My Profile & Password',
      sub: 'Edit name, phone, email & password',
      dest: 'PersonalProfile',
    },
    ...(role !== 'caretaker'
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
            badge: pendingWorkersBadge > 0 ? pendingWorkersBadge : undefined,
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
      badge: preventiveBadge > 0 ? preventiveBadge : undefined,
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

        {/* Profile card – name + phone + roleLabel */}
        <TouchableOpacity
          style={s.obsidian}
          onPress={() => navigation.navigate('PersonalProfile')}
        >
          <View style={s.avatar}>
            <Text style={s.avatarTxt}>{ws.actorName.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.obsTitle}>{ws.actorName}</Text>
            {!!phone && <Text style={s.obsPhone}>{phone}</Text>}
            <Text style={s.obsRole}>{roleLabel}</Text>
          </View>
          <MaterialIcons name="chevron-right" size={20} color="#94A3B8" />
        </TouchableOpacity>

        {/* Menu rows */}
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
            {typeof r.badge === 'number' && (
              <View style={s.badgeWrap}>
                <Text style={s.badgeTxt}>{r.badge}</Text>
              </View>
            )}
            <MaterialIcons name="chevron-right" size={20} color="#94A3B8" />
          </TouchableOpacity>
        ))}

        {/* Demo data reset */}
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

        {/* ── OTA debug footer (temp — remove after verification) ── */}
        <View style={s.otaFooter}>
          <Text style={s.otaTitle}>OTA Bundle Info</Text>
          <Text style={s.otaRow}>
            <Text style={s.otaKey}>updateId  </Text>
            {OTA_INFO.updateId ? OTA_INFO.updateId : '(embedded / none)'}
          </Text>
          <Text style={s.otaRow}>
            <Text style={s.otaKey}>embedded  </Text>
            {String(OTA_INFO.embedded)}
          </Text>
          <Text style={s.otaRow}>
            <Text style={s.otaKey}>channel   </Text>
            {OTA_INFO.channel ?? '(not set)'}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

// ─── 2. EXTERNAL CONTACTS ─────────────────────────────────────────────────────

export function V3ExternalContactsScreen({ navigation }) {
  const ws = useV3Workspace();
  const [draft, setDraft] = useState(ws.contacts);
  const set = (k) => (v) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <View style={s.root}>
      <V3TopBar
        title="Field Officer & Accountant"
        subtitle="Where bills & approved quotes are sent"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={s.scroll}>

        <View style={[s.card, { gap: 8 }]}>
          <Text style={s.title}>1. Property Management Co. & Field Officer</Text>
          <TextInput style={s.input} value={draft.defaultAgentName} onChangeText={set('defaultAgentName')} placeholder="Management Company" />
          <TextInput style={s.input} value={draft.defaultFieldOfficerName} onChangeText={set('defaultFieldOfficerName')} placeholder="Assigned Field Officer Name" />
          {/* Phone + Paybill in 2-col grid */}
          <View style={s.row2col}>
            <TextInput style={[s.input, { flex: 1 }]} value={draft.defaultAgentPhone} onChangeText={set('defaultAgentPhone')} placeholder="Officer WhatsApp" keyboardType="phone-pad" />
            <TextInput style={[s.input, { flex: 1 }]} value={draft.defaultCollectionPaybill} onChangeText={set('defaultCollectionPaybill')} placeholder="Tenant Paybill" keyboardType="numeric" />
          </View>
          <TextInput style={s.input} value={draft.defaultAgentEmail} onChangeText={set('defaultAgentEmail')} placeholder="Field Officer Email" autoCapitalize="none" keyboardType="email-address" />
        </View>

        <View style={[s.card, { gap: 8 }]}>
          <Text style={s.title}>2. Client Accountant (Approved Quotes)</Text>
          <TextInput style={s.input} value={draft.accountantFirm} onChangeText={set('accountantFirm')} placeholder="Accounting Firm" />
          {/* Accountant Name + Phone in 2-col grid */}
          <View style={s.row2col}>
            <TextInput style={[s.input, { flex: 1 }]} value={draft.accountantName} onChangeText={set('accountantName')} placeholder="Accountant Name" />
            <TextInput style={[s.input, { flex: 1 }]} value={draft.accountantPhone} onChangeText={set('accountantPhone')} placeholder="WhatsApp / Phone" keyboardType="phone-pad" />
          </View>
          <TextInput style={s.input} value={draft.accountantEmail} onChangeText={set('accountantEmail')} placeholder="Accountant Email" autoCapitalize="none" keyboardType="email-address" />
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

// ─── 3. WORKSPACE DEFAULTS (Company & Water Rates) ───────────────────────────

export function V3WorkspaceDefaultsScreen({ navigation }) {
  const { logout } = useAuth();
  const ws = useV3Workspace();
  const [draft, setDraft] = useState(ws.contacts);
  const readOnly = ws.role === 'caretaker';

  return (
    <View style={s.root}>
      <V3TopBar
        title="Company & Water Rates"
        subtitle="Budgets & default prices"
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
          <Text style={s.muted}>Manager Approval Limit (KES per quote, 0 = landlord only)</Text>
          <TextInput
            style={s.input}
            editable={ws.role === 'landlord'}
            keyboardType="numeric"
            value={draft.managerApprovalLimit ? String(draft.managerApprovalLimit) : ''}
            placeholder="0"
            onChangeText={(v) =>
              setDraft((d) => ({ ...d, managerApprovalLimit: parseFloat(v) || 0 }))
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

        {/* Sign Out – W60 */}
        <TouchableOpacity style={s.signOutBtn} onPress={() => logout()}>
          <MaterialIcons name="logout" size={18} color="#B91C1C" />
          <Text style={s.signOutTxt}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

// ─── 4. WORKERS DIRECTORY ─────────────────────────────────────────────────────

export function V3WorkersDirectoryScreen({ navigation }) {
  const ws = useV3Workspace();
  const role = ws.role;

  const [editingWorker, setEditingWorker] = useState(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  // Invite form state
  const [invName, setInvName] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invPhone, setInvPhone] = useState('+254');
  const [invRole, setInvRole] = useState('caretaker');

  // Edit form state derived from editingWorker
  const [editRole, setEditRole] = useState('caretaker');
  const [editProps, setEditProps] = useState([]);

  const openEdit = (w) => {
    setEditingWorker(w);
    setEditRole(w.role);
    setEditProps(w.assignedPropertyIds || []);
  };

  const pending = (ws.workers || []).filter((w) => w.pendingApproval);
  const active  = (ws.workers || []).filter((w) => !w.pendingApproval);

  const toggleProp = (pid) =>
    setEditProps((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );

  const handleApprove = (w) => {
    ws.setWorkers((prev) =>
      prev.map((x) => (x.id === w.id ? { ...x, pendingApproval: false, active: true } : x))
    );
    Alert.alert('Approved', `${w.name} has been approved.`);
  };

  const handleDecline = (w) => {
    ws.setWorkers((prev) =>
      prev.map((x) => (x.id === w.id ? { ...x, pendingApproval: false, active: false } : x))
    );
    Alert.alert('Declined', 'Request declined.');
  };

  const handleSaveEdit = () => {
    if (!editingWorker) return;
    ws.setWorkers((prev) =>
      prev.map((x) =>
        x.id === editingWorker.id
          ? { ...x, role: editRole, assignedPropertyIds: editProps }
          : x
      )
    );
    setEditingWorker(null);
    Alert.alert('Updated', 'Worker updated.');
  };

  const handleInvite = async () => {
    if (!invName.trim() || !invEmail.trim()) return;
    const newWorker = {
      id: `w_${Date.now()}`,
      name: invName.trim(),
      email: invEmail.trim(),
      phone: invPhone.trim(),
      role: invRole,
      assignedPropertyIds: ws.properties?.length ? [ws.properties[0].id] : [],
      active: true,
      pendingApproval: false,
    };
    ws.setWorkers((prev) => [...prev, newWorker]);
    const inviteMsg = `You have been invited to PropFix as a ${invRole}. Download and register with ${invEmail.trim()} to get started.`;
    try {
      await Share.share({ message: inviteMsg });
    } catch (_) {
      Alert.alert('Invited', `${invName.trim()} added. Share the invite link manually.`);
    }
    setInvName('');
    setInvEmail('');
    setInvPhone('+254');
    setInvRole('caretaker');
    setInviteOpen(false);
  };

  const assignedNames = (w) => {
    if (w.role === 'landlord') return 'Owner · All Buildings';
    const names = (w.assignedPropertyIds || [])
      .map((pid) => (ws.properties || []).find((p) => p.id === pid)?.name)
      .filter(Boolean)
      .join(', ');
    return names || 'No building assigned';
  };

  const workerPill = (w) => {
    if (!w.active) return { label: 'Inactive', tone: 'danger' };
    if (w.role === 'landlord') return { label: 'Landlord', tone: 'info' };
    if (w.role === 'manager') return { label: 'Manager', tone: 'success' };
    return { label: 'Caretaker', tone: 'neutral' };
  };

  return (
    <View style={s.root}>
      <V3TopBar
        title="Team & Workers"
        subtitle="Landlord, Managers & Caretakers"
        showBack
        onBackPress={() => navigation.goBack()}
        rightAction={
          role === 'landlord' ? (
            <TouchableOpacity
              style={s.btnGreenSmall}
              onPress={() => setInviteOpen(true)}
            >
              <MaterialIcons name="person-add" size={15} color="#FFFFFF" />
              <Text style={s.btnGreenSmallTxt}>Invite</Text>
            </TouchableOpacity>
          ) : null
        }
      />

      <ScrollView contentContainerStyle={s.scroll}>

        {/* Pending Approval section */}
        {pending.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text style={s.sectionHead}>
              WAITING APPROVAL ({pending.length})
            </Text>
            {pending.map((w) => (
              <View key={w.id} style={[s.card, s.pendingCard]}>
                <View style={s.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.title}>{w.name}</Text>
                    <Text style={s.muted}>{w.email} · {w.phone}</Text>
                  </View>
                  <StatusPill label={w.role} tone="warning" />
                </View>
                <View style={s.row2col}>
                  <TouchableOpacity
                    style={[s.btnGreen, { flex: 1 }]}
                    onPress={() => handleApprove(w)}
                  >
                    <Text style={s.btnGreenTxt}>Approve</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.btnRed, { flex: 1 }]}
                    onPress={() => handleDecline(w)}
                  >
                    <Text style={s.btnRedTxt}>Decline</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Active Team section */}
        <View style={{ gap: 8 }}>
          <Text style={s.sectionHead}>
            ACTIVE TEAM ({active.length})
          </Text>
          {active.length === 0 && (
            <View style={s.emptyState}>
              <MaterialIcons name="people" size={28} color="#CBD5E1" />
              <Text style={s.emptyTitle}>No team members yet</Text>
              <Text style={s.emptyDesc}>Invite a manager or caretaker to get started.</Text>
            </View>
          )}
          {active.map((w) => {
            const pill = workerPill(w);
            return (
              <View key={w.id} style={s.card}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={s.workerAvatar}>
                    <Text style={s.workerAvatarTxt}>{w.name[0]}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.title} numberOfLines={1}>{w.name}</Text>
                    <Text style={s.muted} numberOfLines={1}>{assignedNames(w)}</Text>
                  </View>
                  <StatusPill label={pill.label} tone={pill.tone} />
                </View>
                <View style={[s.rowBetween, { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' }]}>
                  <Text style={[s.muted, { fontVariant: ['tabular-nums'] }]}>{w.phone}</Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      style={s.chipBlue}
                      onPress={() => dialPhone(w.phone, w.name)}
                    >
                      <MaterialIcons name="phone" size={13} color="#1D4ED8" />
                      <Text style={s.chipBlueTxt}>Call</Text>
                    </TouchableOpacity>
                    {role === 'landlord' && w.role !== 'landlord' && (
                      <TouchableOpacity
                        style={s.chipSlate}
                        onPress={() => openEdit(w)}
                      >
                        <Text style={s.chipSlateTxt}>Assign Building</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Edit Worker sheet */}
      <SheetModal visible={!!editingWorker} onClose={() => setEditingWorker(null)}>
        <View style={s.sheetHeader}>
          <Text style={s.sheetTitle}>Edit {editingWorker?.name}</Text>
          <TouchableOpacity style={s.sheetClose} onPress={() => setEditingWorker(null)}>
            <MaterialIcons name="close" size={18} color="#475569" />
          </TouchableOpacity>
        </View>
        {/* Role picker */}
        <View style={s.row2col}>
          {['manager', 'caretaker'].map((r) => (
            <TouchableOpacity
              key={r}
              style={[s.roleBtn, editRole === r && s.roleBtnActive]}
              onPress={() => setEditRole(r)}
            >
              <Text style={[s.roleBtnTxt, editRole === r && s.roleBtnTxtActive]}>
                {r.charAt(0).toUpperCase() + r.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {/* Property checkboxes */}
        {(ws.properties || []).map((p) => {
          const checked = editProps.includes(p.id);
          return (
            <TouchableOpacity
              key={p.id}
              style={[s.checkRow]}
              onPress={() => toggleProp(p.id)}
            >
              <Text style={[s.title, { flex: 1 }]}>{p.name}</Text>
              <View style={[s.checkbox, checked && s.checkboxChecked]}>
                {checked && <MaterialIcons name="check" size={14} color="#FFFFFF" />}
              </View>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity style={s.btnGreen} onPress={handleSaveEdit}>
          <Text style={s.btnGreenTxt}>Save Changes</Text>
        </TouchableOpacity>
      </SheetModal>

      {/* Invite Worker sheet */}
      <SheetModal visible={inviteOpen} onClose={() => setInviteOpen(false)}>
        <View style={s.sheetHeader}>
          <Text style={s.sheetTitle}>Invite Worker</Text>
          <TouchableOpacity style={s.sheetClose} onPress={() => setInviteOpen(false)}>
            <MaterialIcons name="close" size={18} color="#475569" />
          </TouchableOpacity>
        </View>
        <TextInput
          style={s.input}
          value={invName}
          onChangeText={setInvName}
          placeholder="Full Name"
        />
        <View style={s.row2col}>
          <TextInput
            style={[s.input, { flex: 1 }]}
            value={invEmail}
            onChangeText={setInvEmail}
            placeholder="Email"
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TextInput
            style={[s.input, { flex: 1 }]}
            value={invPhone}
            onChangeText={setInvPhone}
            placeholder="+2547..."
            keyboardType="phone-pad"
          />
        </View>
        <View style={s.row2col}>
          {['caretaker', 'manager'].map((r) => (
            <TouchableOpacity
              key={r}
              style={[s.roleBtn, invRole === r && s.roleBtnActive]}
              onPress={() => setInvRole(r)}
            >
              <Text style={[s.roleBtnTxt, invRole === r && s.roleBtnTxtActive]}>
                {r.charAt(0).toUpperCase() + r.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity
          style={[s.btnGreen, (!invName.trim() || !invEmail.trim()) && { opacity: 0.45 }]}
          disabled={!invName.trim() || !invEmail.trim()}
          onPress={handleInvite}
        >
          <MaterialIcons name="content-copy" size={16} color="#FFFFFF" />
          <Text style={[s.btnGreenTxt, { marginLeft: 6 }]}>Invite & Copy Link</Text>
        </TouchableOpacity>
      </SheetModal>
    </View>
  );
}

// ─── 5. VENDORS DIRECTORY ─────────────────────────────────────────────────────

const TRADES = ['Plumbing', 'Electrical', 'Masonry', 'Carpentry', 'Painting', 'Mechanical'];

export function V3VendorsDirectoryScreen({ navigation }) {
  const ws = useV3Workspace();
  const role = ws.role;

  const [addOpen, setAddOpen] = useState(false);
  const [vName, setVName] = useState('');
  const [vTrade, setVTrade] = useState('Plumbing');
  const [vPhone, setVPhone] = useState('+254');
  const [vKra, setVKra] = useState('');
  const [vPayout, setVPayout] = useState('M-Pesa Till ');

  const handleAddVendor = () => {
    if (!vName.trim()) return;
    ws.setVendors((prev) => [
      ...prev,
      {
        id: `v_${Date.now()}`,
        name: vName.trim(),
        trade: vTrade,
        phone: vPhone.trim(),
        kraPin: vKra.trim().toUpperCase(),
        etimsCompliant: Boolean(vKra.trim()),
        payoutDetails: vPayout.trim(),
        jobsCompleted: 0,
        onTimeRate: 100,
        warrantyClaims: 0,
      },
    ]);
    setVName('');
    setVKra('');
    setVPayout('M-Pesa Till ');
    setVPhone('+254');
    setAddOpen(false);
    Alert.alert('Saved', 'Fundi saved.');
  };

  return (
    <View style={s.root}>
      <V3TopBar
        title="Saved Fundis & Vendors"
        subtitle="Plumbers, electricians & technicians"
        showBack
        onBackPress={() => navigation.goBack()}
        rightAction={
          role !== 'caretaker' ? (
            <TouchableOpacity
              style={s.btnGreenSmall}
              onPress={() => setAddOpen(true)}
            >
              <MaterialIcons name="add" size={16} color="#FFFFFF" />
              <Text style={s.btnGreenSmallTxt}>Add</Text>
            </TouchableOpacity>
          ) : null
        }
      />

      <ScrollView contentContainerStyle={s.scroll}>
        {ws.vendors.length === 0 && (
          <View style={s.emptyState}>
            <MaterialIcons name="verified-user" size={28} color="#CBD5E1" />
            <Text style={s.emptyTitle}>No fundis saved yet</Text>
            <Text style={s.emptyDesc}>Add plumbers, electricians and technicians here.</Text>
          </View>
        )}
        {ws.vendors.map((v) => (
          <View key={v.id} style={s.card}>
            <View style={[s.rowBetween, { alignItems: 'flex-start' }]}>
              <View style={{ flex: 1 }}>
                <Text style={s.title}>{v.name}</Text>
                <Text style={s.muted}>{v.trade} · {v.payoutDetails}</Text>
              </View>
              <StatusPill
                label={v.etimsCompliant ? 'eTIMS Ready' : 'Standard'}
                tone={v.etimsCompliant ? 'success' : 'neutral'}
              />
            </View>
            <View style={[s.row2col, { marginTop: 10 }]}>
              <TouchableOpacity
                style={[s.chipBlue, { flex: 1 }]}
                onPress={() => dialPhone(v.phone, v.name)}
              >
                <MaterialIcons name="phone" size={14} color="#1D4ED8" />
                <Text style={s.chipBlueTxt}>Call</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.chipGreen, { flex: 1 }]}
                onPress={() => openWhatsApp(v.phone, `Hello ${v.name}:`)}
              >
                <FontAwesome5 name="whatsapp" size={14} color="#25D366" />
                <Text style={s.chipGreenTxt}>WhatsApp</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Add Fundi sheet */}
      <SheetModal visible={addOpen} onClose={() => setAddOpen(false)}>
        <Text style={s.sheetTitle}>Save New Fundi</Text>
        <TextInput
          style={s.input}
          value={vName}
          onChangeText={setVName}
          placeholder="Fundi or Business Name"
        />
        <View style={s.row2col}>
          <View style={[s.input, { flex: 1, padding: 0, overflow: 'hidden' }]}>
            <Picker
              selectedValue={vTrade}
              onValueChange={(v) => setVTrade(v)}
              style={{ height: 44 }}
            >
              {TRADES.map((t) => (
                <Picker.Item key={t} label={t} value={t} />
              ))}
            </Picker>
          </View>
          <TextInput
            style={[s.input, { flex: 1 }]}
            value={vPhone}
            onChangeText={setVPhone}
            placeholder="+2547..."
            keyboardType="phone-pad"
          />
        </View>
        <View style={s.row2col}>
          <TextInput
            style={[s.input, { flex: 1 }]}
            value={vKra}
            onChangeText={(v) => setVKra(v.toUpperCase())}
            placeholder="KRA PIN (optional)"
            autoCapitalize="characters"
          />
          <TextInput
            style={[s.input, { flex: 1 }]}
            value={vPayout}
            onChangeText={setVPayout}
            placeholder="M-Pesa Till / Bank"
          />
        </View>
        <TouchableOpacity
          style={[s.btnGreen, !vName.trim() && { opacity: 0.45 }]}
          disabled={!vName.trim()}
          onPress={handleAddVendor}
        >
          <Text style={s.btnGreenTxt}>Save Fundi</Text>
        </TouchableOpacity>
      </SheetModal>
    </View>
  );
}

// ─── 6. PREVENTIVE SCHEDULE ───────────────────────────────────────────────────

export function V3PreventiveListScreen({ navigation }) {
  const ws = useV3Workspace();

  const statusPill = (status) => {
    if (status === 'due_soon' || status === 'overdue')
      return { label: 'Due Soon', tone: 'warning' };
    if (status === 'completed')
      return { label: 'Done', tone: 'success' };
    return { label: 'Scheduled', tone: 'neutral' };
  };

  return (
    <View style={s.root}>
      <V3TopBar
        title="Scheduled Servicing"
        subtitle="Generators, pumps & water tanks"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={s.scroll}>
        {ws.preventive.length === 0 && (
          <View style={s.emptyState}>
            <MaterialIcons name="schedule" size={28} color="#CBD5E1" />
            <Text style={s.emptyTitle}>No scheduled tasks</Text>
            <Text style={s.emptyDesc}>Preventive maintenance tasks will appear here.</Text>
          </View>
        )}
        {ws.preventive.map((t) => {
          const sp = statusPill(t.status);
          return (
            <View key={t.id} style={s.card}>
              <View style={[s.rowBetween, { alignItems: 'flex-start' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.title}>{t.assetName}</Text>
                  <Text style={s.muted}>
                    {t.propertyName} · {t.frequency}
                  </Text>
                </View>
                <StatusPill label={sp.label} tone={sp.tone} dot />
              </View>
              <View style={[s.rowBetween, { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' }]}>
                <Text style={s.muted}>
                  Next: <Text style={{ color: '#0F172A', fontWeight: '700' }}>{t.nextDue}</Text>
                  {' · '}<Text style={{ fontWeight: '700' }}>{fmtKES(t.estimatedCost)}</Text>
                </Text>
                {t.status !== 'completed' && (
                  <TouchableOpacity
                    style={s.btnGreenSmall}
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
                    <MaterialIcons name="handyman" size={14} color="#FFFFFF" />
                    <Text style={s.btnGreenSmallTxt}>Start Job</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ─── Shared styles ────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root:   { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, paddingBottom: 36, gap: 10 },

  obsidian: { backgroundColor: '#0B1526', borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar:   { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  avatarTxt:{ color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  obsTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  obsPhone: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  obsRole:  { color: '#34D399', fontSize: 11, fontWeight: '700', marginTop: 2 },

  card:   { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  iconWrap:{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  title:  { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  muted:  { fontSize: 11.5, color: '#64748B', marginTop: 2 },

  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  row2col:    { flexDirection: 'row', gap: 8 },

  input: { height: 44, borderRadius: 12, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 12, fontSize: 13, color: '#0F172A' },

  btnGreen:    { height: 46, borderRadius: 12, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  btnGreenTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },

  btnGreenSmall:    { height: 34, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4 },
  btnGreenSmallTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },

  btnRed:    { height: 46, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#FECACA', alignItems: 'center', justifyContent: 'center' },
  btnRedTxt: { color: '#B91C1C', fontSize: 13, fontWeight: '800' },

  chipBlue:    { height: 36, borderRadius: 10, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4 },
  chipBlueTxt: { color: '#1D4ED8', fontSize: 12, fontWeight: '800' },

  chipGreen:    { height: 36, borderRadius: 10, backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4 },
  chipGreenTxt: { color: '#065F46', fontSize: 12, fontWeight: '800' },

  chipSlate:    { height: 36, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  chipSlateTxt: { color: '#0F172A', fontSize: 11.5, fontWeight: '800' },

  demoBtn:    { height: 44, borderRadius: 14, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  demoBtnTxt: { color: '#1D4ED8', fontSize: 13, fontWeight: '800' },

  signOutBtn: { height: 46, borderRadius: 14, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  signOutTxt: { color: '#B91C1C', fontSize: 13, fontWeight: '800' },

  // OTA debug footer
  otaFooter: { marginTop: 8, padding: 12, backgroundColor: '#0F172A', borderRadius: 12, gap: 3 },
  otaTitle:  { fontSize: 10, fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 },
  otaRow:    { fontSize: 10.5, color: '#CBD5E1', fontFamily: 'monospace' },
  otaKey:    { fontWeight: '700', color: '#7DD3FC' },

  badgeWrap: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: '#D97706', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeTxt:  { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },

  sectionHead: { fontSize: 11.5, fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5 },
  pendingCard: { borderColor: '#FDE68A', backgroundColor: '#FFFBEB' },

  workerAvatar:    { width: 40, height: 40, borderRadius: 12, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' },
  workerAvatarTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },

  emptyState: { alignItems: 'center', paddingVertical: 32, gap: 8 },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  emptyDesc:  { fontSize: 12, color: '#64748B', textAlign: 'center', maxWidth: 240 },

  // Sheet modal elements
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  sheetTitle:  { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  sheetClose:  { width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },

  roleBtn:        { flex: 1, height: 42, borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  roleBtnActive:  { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  roleBtnTxt:     { fontSize: 13, fontWeight: '700', color: '#334155', textTransform: 'capitalize' },
  roleBtnTxtActive:{ color: '#FFFFFF' },

  checkRow:    { flexDirection: 'row', alignItems: 'center', height: 44, paddingHorizontal: 4, borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', paddingLeft: 12 },
  checkbox:    { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: '#059669', borderColor: '#059669' },
});
