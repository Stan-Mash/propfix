import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { collection, query, where, getDocs, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { useV3Workspace } from '../context/V3WorkspaceContext';
import { useWalkthrough } from './CantorWalkthrough';
import { colors, tabularNums } from '../theme';

const EMERALD = colors.emerald;
const GOLD = colors.gold;

// ── Accordion section ─────────────────────────────────────────────────────────
function Section({ title, sub, icon, badge, initialOpen, children }) {
  const [open, setOpen] = useState(!!initialOpen);
  return (
    <View style={sec.wrap}>
      <TouchableOpacity
        style={sec.header}
        onPress={() => setOpen((v) => !v)}
        activeOpacity={0.8}
      >
        <View style={sec.iconBox}>
          <MaterialIcons name={icon} size={18} color={EMERALD} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={sec.title}>{title}</Text>
            {badge > 0 && (
              <View style={sec.badge}>
                <Text style={[sec.badgeTxt, tabularNums]}>{badge}</Text>
              </View>
            )}
          </View>
          <Text style={sec.sub} numberOfLines={1}>{sub}</Text>
        </View>
        <MaterialIcons
          name={open ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
          size={18}
          color="#94A3B8"
        />
      </TouchableOpacity>
      {open && <View style={sec.body}>{children}</View>}
    </View>
  );
}

// ── Workers & PIN Reset panel ──────────────────────────────────────────────────
function PinResetPanel({ caretakers, onManage }) {
  const ws = useV3Workspace();
  const [selectedId, setSelectedId] = useState(null);
  const [pin, setPin] = useState('');
  const [saving, setSaving] = useState(false);

  const selected = caretakers.find((w) => w.id === selectedId);

  const generatePin = () => {
    const len = 4 + Math.floor(Math.random() * 3); // 4, 5, or 6
    const p = String(Math.floor(Math.random() * Math.pow(10, len))).padStart(len, '0');
    setPin(p);
  };

  const savePin = async () => {
    if (!selected || pin.length < 4) return;
    setSaving(true);
    try {
      // Write to users Firestore doc (looked up by phone — same field auth uses)
      const q = query(collection(db, 'users'), where('phone', '==', selected.phone));
      const snap = await getDocs(q);
      if (!snap.empty) {
        await updateDoc(snap.docs[0].ref, { pin });
      }
      // Mirror to workspace workers array so the roster shows the change
      ws.setWorkers((prev) =>
        prev.map((w) => (w.id === selected.id ? { ...w, pin } : w))
      );
      Alert.alert(
        'PIN set',
        `${selected.name}'s PIN is now ${pin}.\n\nTell them verbally — no SMS will be sent.`
      );
      setPin('');
      setSelectedId(null);
    } catch {
      Alert.alert('Could not save', 'Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View>
      {caretakers.length === 0 ? (
        <Text style={pr.empty}>No active caretakers in this workspace.</Text>
      ) : (
        caretakers.map((w) => {
          const active = w.id === selectedId;
          return (
            <View key={w.id}>
              <TouchableOpacity
                style={[pr.ctRow, active && pr.ctRowActive]}
                onPress={() => { setSelectedId(active ? null : w.id); setPin(''); }}
                activeOpacity={0.8}
              >
                <View style={pr.ctAvatar}>
                  <Text style={pr.ctAvatarTxt}>{w.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={pr.ctName}>{w.name}</Text>
                  <Text style={[pr.ctPhone, tabularNums]}>{w.phone}</Text>
                </View>
                <MaterialIcons
                  name={active ? 'expand-less' : 'expand-more'}
                  size={18}
                  color="#94A3B8"
                />
              </TouchableOpacity>

              {active && (
                <View style={pr.pinForm}>
                  <Text style={pr.pinLabel}>New PIN for {w.name}</Text>
                  <View style={pr.pinRow}>
                    <TextInput
                      style={[pr.pinInput, tabularNums]}
                      value={pin}
                      onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 6))}
                      placeholder="4–6 digits"
                      keyboardType="number-pad"
                      maxLength={6}
                      placeholderTextColor="#94A3B8"
                    />
                    <TouchableOpacity
                      style={pr.genBtn}
                      onPress={generatePin}
                      activeOpacity={0.8}
                    >
                      <MaterialIcons name="casino" size={15} color={GOLD} />
                      <Text style={pr.genTxt}>Generate</Text>
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    style={[pr.setBtn, (pin.length < 4 || saving) && pr.setBtnOff]}
                    onPress={savePin}
                    disabled={pin.length < 4 || saving}
                    activeOpacity={0.8}
                  >
                    {saving
                      ? <ActivityIndicator size="small" color="#FFFFFF" />
                      : <Text style={pr.setBtnTxt}>Set PIN</Text>}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })
      )}

      <TouchableOpacity style={pr.manageBtn} onPress={onManage} activeOpacity={0.8}>
        <Text style={pr.manageTxt}>Manage full team roster</Text>
        <MaterialIcons name="arrow-forward" size={14} color={EMERALD} />
      </TouchableOpacity>
    </View>
  );
}

// ── Main Drawer ────────────────────────────────────────────────────────────────
export default function V3SideDrawer({ visible, onClose, navigation }) {
  const insets = useSafeAreaInsets();
  const { userProfile, logout } = useAuth();
  const walk = useWalkthrough();
  const ws = useV3Workspace();

  if (!visible) return null;

  const role = userProfile?.role || ws?.role || 'landlord';
  const name = userProfile?.name || ws?.actorName || 'User';
  const email = userProfile?.email || '';

  const roleLabel =
    role === 'landlord'
      ? 'Landlord · Portfolio Owner'
      : role === 'manager'
      ? 'Property Manager'
      : 'Caretaker';

  const allProps = ws?.allProperties || ws?.properties || [];
  const allUnits = ws?.allUnits || ws?.units || [];
  const workers = ws?.workers || [];
  const contacts = ws?.contacts || {};

  const propCount = allProps.length;
  const unitCount = allUnits.length;
  const caretakers = workers.filter((w) => w.role === 'caretaker' && w.active !== false);
  const pendingCount = workers.filter((w) => w.pendingApproval).length;

  const agentName = contacts.defaultAgentName || 'Field Agency';
  const officerName = contacts.defaultFieldOfficerName || '';

  const go = (screen) => {
    onClose();
    navigation.navigate(screen);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={s.backdrop}>
        {/* ── Drawer sheet ── */}
        <View style={[s.sheet, { paddingTop: Math.max(insets.top + 8, 24) }]}>

          {/* Header – CantorWordmark + close */}
          <View style={s.header}>
            <Text style={s.wordmark}>CANTOR</Text>
            <TouchableOpacity style={s.closeBtn} onPress={onClose} activeOpacity={0.8}>
              <MaterialIcons name="close" size={18} color="#475569" />
            </TouchableOpacity>
          </View>

          {/* Profile card – obsidian background */}
          <TouchableOpacity
            style={s.profileCard}
            onPress={() => go('PersonalProfile')}
            activeOpacity={0.85}
          >
            <View style={s.avatar}>
              <Text style={s.avatarTxt}>{name.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.pName} numberOfLines={1}>{name}</Text>
              <Text style={s.pEmail} numberOfLines={1}>{email}</Text>
              <Text style={s.pRole}>{roleLabel}</Text>
            </View>
            <MaterialIcons name="chevron-right" size={16} color="rgba(255,255,255,0.4)" />
          </TouchableOpacity>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 20 }}
            showsVerticalScrollIndicator={false}
          >

            {/* 1. Portfolio & Scope */}
            <Section
              icon="domain"
              title="Portfolio & Scope"
              sub={`${propCount} propert${propCount !== 1 ? 'ies' : 'y'} · ${unitCount} units`}
            >
              <Text style={sec.bodyLabel}>DEFAULT SCOPE</Text>
              <Text style={sec.bodyValue}>All {propCount} Properties</Text>
              <TouchableOpacity style={sec.actionBtn} onPress={() => { onClose(); navigation.navigate('Portfolio'); }} activeOpacity={0.8}>
                <Text style={sec.actionTxt}>Manage properties</Text>
                <MaterialIcons name="arrow-forward" size={14} color={EMERALD} />
              </TouchableOpacity>
            </Section>

            {/* 2. Workers & PIN Reset – landlord/manager only */}
            {role !== 'caretaker' && (
              <Section
                icon="people"
                title="Workers & PIN Reset"
                sub="Caretakers, access and forgotten PINs"
                badge={pendingCount}
              >
                <PinResetPanel
                  caretakers={caretakers}
                  onManage={() => go('Workers')}
                />
              </Section>
            )}

            {/* 3. External Agencies – landlord/manager only */}
            {role !== 'caretaker' && (
              <Section
                icon="business"
                title="External Agencies"
                sub={agentName + (officerName ? ` · ${officerName}` : '')}
              >
                <Text style={sec.bodyLabel}>MANAGING AGENT</Text>
                <Text style={sec.bodyValue} numberOfLines={1}>{agentName}</Text>
                {!!officerName && (
                  <>
                    <Text style={[sec.bodyLabel, { marginTop: 8 }]}>FIELD OFFICER</Text>
                    <Text style={sec.bodyValue}>{officerName}</Text>
                  </>
                )}
                <TouchableOpacity
                  style={sec.actionBtn}
                  onPress={() => go('ExternalContacts')}
                  activeOpacity={0.8}
                >
                  <Text style={sec.actionTxt}>Manage agency contacts</Text>
                  <MaterialIcons name="arrow-forward" size={14} color={EMERALD} />
                </TouchableOpacity>
              </Section>
            )}

            {/* 4. Handoff & Export Preferences */}
            <Section
              icon="file-upload"
              title="Handoff & Export Preferences"
              sub="PDF layout, recipients and records"
            >
              <Text style={sec.bodyLabel}>HANDOFF STAGES</Text>
              <Text style={sec.bodyValue}>Draft → Shared → Sent to Field Officer → Acknowledged</Text>
              <TouchableOpacity
                style={sec.actionBtn}
                onPress={() => go('WorkspaceDefaults')}
                activeOpacity={0.8}
              >
                <Text style={sec.actionTxt}>Manage preferences</Text>
                <MaterialIcons name="arrow-forward" size={14} color={EMERALD} />
              </TouchableOpacity>
            </Section>

            {!!walk && (
              <TouchableOpacity
                style={s.profileLink}
                onPress={() => { onClose(); setTimeout(walk.start, 350); }}
                activeOpacity={0.8}
              >
                <MaterialIcons name="help-outline" size={16} color="#0D6E4F" />
                <Text style={[s.profileLinkTxt, { color: '#0D6E4F', fontWeight: '800' }]}>App Walkthrough (How It Works)</Text>
                <MaterialIcons name="chevron-right" size={14} color="#94A3B8" />
              </TouchableOpacity>
            )}

            {/* Profile link (always accessible) */}
            <TouchableOpacity
              style={s.profileLink}
              onPress={() => go('PersonalProfile')}
              activeOpacity={0.8}
            >
              <MaterialIcons name="person-outline" size={16} color="#64748B" />
              <Text style={s.profileLinkTxt}>Personal profile & password</Text>
              <MaterialIcons name="chevron-right" size={14} color="#94A3B8" />
            </TouchableOpacity>

          </ScrollView>

          {/* Footer – Sign Out */}
          <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
            <TouchableOpacity
              style={s.signOutBtn}
              onPress={() => { onClose(); logout(); }}
              activeOpacity={0.8}
            >
              <MaterialIcons name="logout" size={18} color="#B91C1C" />
              <Text style={s.signOutTxt}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Backdrop tap-to-close */}
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
      </View>
    </Modal>
  );
}

// ── Section styles ─────────────────────────────────────────────────────────────
const sec = StyleSheet.create({
  wrap: {
    marginBottom: 8,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
    minHeight: 56,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E8F5F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 13, fontWeight: '800', color: colors.text },
  sub: { fontSize: 10.5, color: colors.textSecondary, marginTop: 2 },
  badge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeTxt: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },
  body: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bodyLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.6,
    marginTop: 10,
    marginBottom: 2,
  },
  bodyValue: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.text,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#E8F5F0',
    alignSelf: 'flex-start',
  },
  actionTxt: { fontSize: 12, fontWeight: '700', color: EMERALD },
});

// ── PIN reset styles ───────────────────────────────────────────────────────────
const pr = StyleSheet.create({
  empty: {
    fontSize: 12,
    color: colors.textMuted,
    paddingVertical: 8,
    paddingHorizontal: 2,
  },
  ctRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 2,
    borderRadius: 10,
    marginVertical: 1,
  },
  ctRowActive: { backgroundColor: '#F0FDF4', paddingHorizontal: 8, marginHorizontal: -6 },
  ctAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: EMERALD,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctAvatarTxt: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  ctName: { fontSize: 12.5, fontWeight: '700', color: colors.text },
  ctPhone: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  pinForm: {
    marginBottom: 6,
    marginLeft: 44,
    gap: 8,
  },
  pinLabel: { fontSize: 11, fontWeight: '700', color: colors.textSecondary, marginBottom: 2 },
  pinRow: { flexDirection: 'row', gap: 8 },
  pinInput: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: 12,
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: 4,
    backgroundColor: '#F8FAFC',
  },
  genBtn: {
    height: 40,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#E8D48A',
    backgroundColor: '#FEFCE8',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  genTxt: { fontSize: 11.5, fontWeight: '700', color: '#92400E' },
  setBtn: {
    height: 40,
    borderRadius: 10,
    backgroundColor: EMERALD,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setBtnOff: { backgroundColor: '#94A3B8' },
  setBtnTxt: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  manageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  manageTxt: { fontSize: 11.5, fontWeight: '700', color: EMERALD },
});

// ── Drawer styles ──────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  backdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(10,17,30,0.55)',
  },
  sheet: {
    width: '84%',
    maxWidth: 320,
    backgroundColor: colors.background,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  wordmark: {
    fontSize: 18,
    fontWeight: '900',
    color: EMERALD,
    letterSpacing: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileCard: {
    margin: 14,
    padding: 14,
    borderRadius: 18,
    backgroundColor: '#0B1526',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTxt: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  pName: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  pEmail: { fontSize: 11, color: '#94A3B8', marginTop: 2 },
  pRole: { fontSize: 10.5, fontWeight: '700', color: '#34D399', marginTop: 4 },
  profileLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 4,
    marginTop: 4,
  },
  profileLinkTxt: { flex: 1, fontSize: 12.5, fontWeight: '600', color: '#475569' },
  footer: {
    padding: 14,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  signOutBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#FFF5F5',
    borderWidth: 1.5,
    borderColor: '#FCA5A5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  signOutTxt: { fontSize: 13, fontWeight: '800', color: '#B91C1C' },
});
