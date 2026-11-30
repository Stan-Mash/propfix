import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useV3Workspace } from '../context/V3WorkspaceContext';

// Inline BrandMark – obsidian square matching reference <BrandMark size={34} />
function BrandMark({ size = 34 }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.29),
        backgroundColor: '#0B1526',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: '#FFFFFF',
          fontSize: Math.round(size * 0.44),
          fontWeight: '900',
          letterSpacing: -0.5,
        }}
      >
        P
      </Text>
    </View>
  );
}

export default function V3SideDrawer({ visible, onClose, navigation }) {
  const insets = useSafeAreaInsets();
  const { userProfile, logout } = useAuth();
  const ws = useV3Workspace();

  if (!visible) return null;

  const role = userProfile?.role || ws?.role || 'landlord';
  const name = userProfile?.name || ws?.actorName || 'User';
  const email = userProfile?.email || '';
  const portfolio = ws?.contacts?.companyName || 'Landlord Operations';

  const roleLabel =
    role === 'landlord'
      ? 'Landlord · Portfolio Owner'
      : role === 'manager'
      ? 'Property Manager'
      : 'Caretaker';

  // Fix: derive badge counts from correct sources
  const workersBadge =
    role === 'landlord'
      ? (ws?.workers || []).filter((w) => w.pendingApproval).length
      : 0;

  const preventiveBadge = (ws?.preventive || []).filter(
    (t) => t.status === 'due_soon' || t.status === 'overdue'
  ).length;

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
        <View style={[s.sheet, { paddingTop: Math.max(insets.top + 8, 24) }]}>

          {/* Header – BrandMark + PropFix + company name + X */}
          <View style={s.header}>
            <View style={s.brandRow}>
              <BrandMark size={34} />
              <View style={{ marginLeft: 10 }}>
                <Text style={s.brand}>PropFix</Text>
                <Text style={s.company} numberOfLines={1}>{portfolio}</Text>
              </View>
            </View>
            <TouchableOpacity style={s.closeBtn} onPress={onClose}>
              <MaterialIcons name="close" size={18} color="#475569" />
            </TouchableOpacity>
          </View>

          {/* Profile card */}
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
              <Text style={s.pRole}>{roleLabel} · Edit Profile</Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color="#94A3B8" />
          </TouchableOpacity>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 20 }}
          >
            {/* Section: Field Team & Assets */}
            <Text style={s.secTitle}>FIELD TEAM & ASSETS</Text>

            {role !== 'caretaker' && (
              <Row
                icon="people"
                label="Workers & Roles"
                sub="Caretakers & managers (internal only)"
                badge={workersBadge}
                onPress={() => go('Workers')}
              />
            )}
            <Row
              icon="verified-user"
              label="Vendor & Fundi Directory"
              sub="KRA PIN, eTIMS & warranty records"
              onPress={() => go('Vendors')}
            />
            <Row
              icon="schedule"
              label="Preventive Schedule"
              sub="Pumps, generators & tank servicing"
              badge={preventiveBadge}
              onPress={() => go('Preventive')}
            />

            {/* Section: External Partners & Account */}
            <Text style={[s.secTitle, { marginTop: 14 }]}>
              EXTERNAL PARTNERS & ACCOUNT
            </Text>

            {role !== 'caretaker' && (
              <Row
                icon="business-center"
                label="Accountant & Mgmt Co."
                sub="Accountant email & Field Officer setup"
                onPress={() => go('ExternalContacts')}
              />
            )}
            <Row
              icon="person"
              label="Personal Profile"
              sub="Update name, phone, email & password"
              onPress={() => go('PersonalProfile')}
            />
            {/* Fix W9: was navigating to 'SettingsHub' – now correctly goes to WorkspaceDefaults */}
            <Row
              icon="settings"
              label="Workspace Defaults"
              sub="Maintenance budget, petty cash & rates"
              onPress={() => go('WorkspaceDefaults')}
            />
          </ScrollView>

          {/* Footer */}
          <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
            <TouchableOpacity
              style={s.signOutBtn}
              onPress={() => { onClose(); logout(); }}
            >
              <MaterialIcons name="logout" size={18} color="#B91C1C" />
              <Text style={s.signOutTxt}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Backdrop tap to close */}
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
      </View>
    </Modal>
  );
}

function Row({ icon, label, sub, badge, onPress }) {
  return (
    <TouchableOpacity style={s.row} onPress={onPress} activeOpacity={0.8}>
      <View style={s.rowIcon}>
        <MaterialIcons name={icon} size={18} color="#0F172A" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.rowLabel}>{label}</Text>
        <Text style={s.rowSub} numberOfLines={1}>{sub}</Text>
      </View>
      {typeof badge === 'number' && badge > 0 && (
        <View style={s.badge}>
          <Text style={s.badgeTxt}>{badge}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  backdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(10,17,30,0.55)',
  },
  sheet: {
    width: '84%',
    maxWidth: 320,
    backgroundColor: '#F8FAFC',
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center' },
  brand: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  company: { fontSize: 11, color: '#64748B', marginTop: 1 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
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
  secTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.9,
    marginBottom: 7,
    paddingHorizontal: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 7,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  rowSub: { fontSize: 10.5, color: '#64748B', marginTop: 2 },
  // Fix badge colour: #D97706 (amber) matching reference
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#D97706',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeTxt: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  footer: {
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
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
