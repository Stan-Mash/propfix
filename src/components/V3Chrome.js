import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Dimensions, ScrollView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width: SCREEN_W } = Dimensions.get('window');
const DRAWER_W = Math.min(SCREEN_W * 0.84, 308);

// ─── V3 TOP BAR ──────────────────────────────────────────────────────────────
export function V3TopBar({ title, subtitle, onMenu, onBack, onSettings, onProfile, profileInitial, right, hasAlert }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.topBar, { paddingTop: insets.top + 10 }]}>
      <View style={s.topBarInner}>
        {onMenu && (
          <TouchableOpacity style={s.iconBtn} onPress={onMenu} hitSlop={8}>
            <Feather name="menu" size={18} color="#0F172A" />
            {hasAlert && <View style={s.alertDot} />}
          </TouchableOpacity>
        )}
        {onBack && (
          <TouchableOpacity style={s.iconBtnBack} onPress={onBack} hitSlop={8}>
            <Feather name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <View style={s.topBarTitles}>
          <Text style={s.topBarTitle} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={s.topBarSub} numberOfLines={1}>{subtitle}</Text> : null}
        </View>
        {right && <View style={s.topBarRight}>{right}</View>}
        {onProfile && !right && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TouchableOpacity style={s.avatarCircle} onPress={onProfile} hitSlop={8}>
              <Text style={s.avatarText}>{profileInitial || 'S'}</Text>
            </TouchableOpacity>
            {onSettings && (
              <TouchableOpacity style={s.iconBtn} onPress={onSettings} hitSlop={8}>
                <Feather name="settings" size={17} color="#475569" />
                {hasAlert && <View style={s.alertDot} />}
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

// ─── V3 BOTTOM BAR ───────────────────────────────────────────────────────────
const TABS = [
  { key: 'overview',    icon: 'home',           label: 'Home' },
  { key: 'repairs',     icon: 'tool',           label: 'Repairs' },
  { key: 'quotes',      icon: 'file-text',      label: 'Quotes' },
  { key: 'billing',     icon: 'credit-card',    label: 'Bills' },
  { key: 'properties',  icon: 'grid',           label: 'Properties' },
];

export function V3BottomBar({ activeTab, onTabPress, badges = {} }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.bottomBar, { paddingBottom: insets.bottom + 6 }]}>
      {TABS.map(tab => {
        const active = tab.key === activeTab;
        return (
          <TouchableOpacity
            key={tab.key}
            style={[s.tabItem, active && s.tabItemActive]}
            onPress={() => onTabPress(tab.key)}
            activeOpacity={0.7}
          >
            {active && <View style={s.tabActiveLine} />}
            <View style={{ position: 'relative' }}>
              <Feather name={tab.icon} size={20} color={active ? '#059669' : '#94A3B8'} />
              {badges[tab.key] > 0 && (
                <View style={s.badge}>
                  <Text style={s.badgeText}>{badges[tab.key] > 9 ? '9+' : badges[tab.key]}</Text>
                </View>
              )}
            </View>
            <Text style={[s.tabLabel, active && s.tabLabelActive]}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ─── V3 SIDE DRAWER ──────────────────────────────────────────────────────────
const DRAWER_SECTIONS = [
  {
    title: 'FIELD TEAM & ASSETS',
    items: [
      { key: 'workers',    icon: 'users',      label: 'Workers & Roles',          sub: 'Caretakers & managers (internal only)', badge: 1 },
      { key: 'vendors',    icon: 'briefcase',  label: 'Vendor & Fundi Directory',  sub: 'KRA PIN, eTIMS & warranty records' },
      { key: 'preventive', icon: 'calendar',   label: 'Preventive Schedule',       sub: 'Pumps, generators & tank servicing', badge: 1 },
    ],
  },
  {
    title: 'EXTERNAL PARTNERS & ACCOUNT',
    items: [
      { key: 'accountant', icon: 'briefcase',  label: 'Accountant & Mgmt Co.',     sub: 'Accountant email & Field Officer setup' },
      { key: 'profile',    icon: 'user',       label: 'Personal Profile',           sub: 'Update name, phone, email & password' },
      { key: 'defaults',   icon: 'sliders',    label: 'Workspace Defaults',         sub: 'Maintenance budget, petty cash & rates' },
    ],
  },
];

export function V3SideDrawer({ visible, onClose, activeScreen, onNavigate, onSignOut, profile }) {
  const insets = useSafeAreaInsets();
  if (!visible) return null;

  const initial = profile?.name ? profile.name[0].toUpperCase() : 'S';
  const roleLabel = profile?.role === 'landlord' ? 'Landlord · Portfolio Owner' : profile?.role === 'manager' ? 'Property Manager' : 'Caretaker';

  return (
    <View style={StyleSheet.absoluteFill}>
      <TouchableOpacity style={s.drawerBackdrop} activeOpacity={1} onPress={onClose} />
      <View style={[s.drawerPanel, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={s.drawerHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
            <Text style={s.drawerLogo}>PropFix</Text>
            <TouchableOpacity onPress={onClose} hitSlop={10} style={{ marginLeft: 'auto' }}>
              <Feather name="x" size={16} color="rgba(255,255,255,0.5)" />
            </TouchableOpacity>
          </View>
          <Text style={s.drawerWsName} numberOfLines={1}>{profile?.workspaceName || 'Mwangi Holdings Portfolio'}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 10 }}>
            <View style={s.drawerAvatar}>
              <Text style={s.drawerAvatarText}>{initial}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.drawerName} numberOfLines={1}>{profile?.name || 'Stanely Mwangi'}</Text>
              <Text style={s.drawerEmail} numberOfLines={1}>{profile?.email || ''}</Text>
              <Text style={s.drawerRoleLabel}>{roleLabel} · <Text style={s.drawerEditLink}>Edit Profile</Text></Text>
            </View>
          </View>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
          {DRAWER_SECTIONS.map((sec, si) => (
            <View key={si} style={s.drawerSection}>
              <Text style={s.drawerSectionTitle}>{sec.title}</Text>
              {sec.items.map((item, ii) => (
                <TouchableOpacity
                  key={item.key}
                  style={[
                    s.drawerItem,
                    ii < sec.items.length - 1 && s.drawerItemBorder,
                    activeScreen === item.key && s.drawerItemActive,
                  ]}
                  onPress={() => { onNavigate(item.key); onClose(); }}
                  activeOpacity={0.7}
                >
                  <View style={[s.drawerItemIcon, activeScreen === item.key && s.drawerItemIconActive]}>
                    <Feather name={item.icon} size={15} color={activeScreen === item.key ? '#059669' : '#475569'} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[s.drawerItemText, activeScreen === item.key && s.drawerItemTextActive]}>
                      {item.label}
                    </Text>
                    <Text style={s.drawerItemSub} numberOfLines={1}>{item.sub}</Text>
                  </View>
                  {item.badge > 0 && (
                    <View style={s.drawerBadge}>
                      <Text style={s.drawerBadgeText}>{item.badge}</Text>
                    </View>
                  )}
                  <Feather name="chevron-right" size={14} color="#CBD5E1" />
                </TouchableOpacity>
              ))}
            </View>
          ))}

          {/* Sign Out */}
          <View style={{ paddingHorizontal: 14, marginTop: 12 }}>
            <TouchableOpacity style={s.drawerSignOut} onPress={onSignOut} activeOpacity={0.8}>
              <Feather name="log-out" size={15} color="#B91C1C" />
              <Text style={s.drawerSignOutText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

// ─── UTILITY COMPONENTS ──────────────────────────────────────────────────────
export function StatusPill({ label, tone = 'neutral', dot = false }) {
  const tones = {
    success:  { bg: '#ECFDF5', text: '#065F46', border: '#A7F3D0' },
    warning:  { bg: '#FFFBEB', text: '#92400E', border: '#FDE68A' },
    danger:   { bg: '#FEF2F2', text: '#991B1B', border: '#FECACA' },
    info:     { bg: '#EFF6FF', text: '#1E40AF', border: '#BFDBFE' },
    neutral:  { bg: '#F3F4F6', text: '#374151', border: '#E5E7EB' },
    purple:   { bg: '#F5F3FF', text: '#5B21B6', border: '#DDD6FE' },
    vacating: { bg: '#FFF7ED', text: '#9A3412', border: '#FED7AA' },
  };
  const c = tones[tone] || tones.neutral;
  return (
    <View style={[s.pill, { backgroundColor: c.bg, borderColor: c.border }]}>
      {dot && <View style={[s.pillDot, { backgroundColor: c.text }]} />}
      <Text style={[s.pillText, { color: c.text }]}>{label}</Text>
    </View>
  );
}

export function SegmentedTabs({ items, value, onChange }) {
  return (
    <View style={s.segments}>
      {items.map(item => {
        const active = item.key === value;
        return (
          <TouchableOpacity
            key={item.key}
            style={[s.segItem, active && s.segItemActive]}
            onPress={() => onChange(item.key)}
            activeOpacity={0.7}
          >
            <Text style={[s.segText, active && s.segTextActive]} numberOfLines={1}>
              {item.label}
            </Text>
            {typeof item.count === 'number' && (
              <View style={[s.segBadge, active && s.segBadgeActive]}>
                <Text style={[s.segBadgeText, active && s.segBadgeTextActive]}>{item.count}</Text>
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function EmptyBlock({ icon, title, description, actionLabel, onAction }) {
  return (
    <View style={s.emptyBlock}>
      <View style={s.emptyIcon}>
        <Feather name={icon} size={20} color="#64748B" />
      </View>
      <Text style={s.emptyTitle}>{title}</Text>
      <Text style={s.emptyDesc}>{description}</Text>
      {actionLabel && onAction && (
        <TouchableOpacity style={s.emptyAction} onPress={onAction} activeOpacity={0.8}>
          <Text style={s.emptyActionText}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export function fmtKES(n, decimals = 0) {
  const num = Number(n || 0);
  return `KES ${num.toLocaleString('en-KE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function fmtShortDate(iso) {
  if (!iso) return 'N/A';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ─── STYLES ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  // TopBar
  topBar: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  topBarInner: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 14, paddingBottom: 10, minHeight: 36,
  },
  iconBtn: {
    width: 38, height: 38, borderRadius: 11, backgroundColor: '#F1F5F9',
    alignItems: 'center', justifyContent: 'center', flexShrink: 0, position: 'relative',
  },
  iconBtnBack: {
    width: 38, height: 38, borderRadius: 11, backgroundColor: '#F1F5F9',
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  alertDot: {
    position: 'absolute', top: 6, right: 6,
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: '#F97316', borderWidth: 1.5, borderColor: '#fff',
  },
  avatarCircle: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 14, fontWeight: '800', color: '#fff' },
  topBarTitles: { flex: 1, minWidth: 0 },
  topBarTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', letterSpacing: -0.3, lineHeight: 20 },
  topBarSub: { fontSize: 11, fontWeight: '500', color: '#64748B', marginTop: 1 },
  topBarRight: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },

  // BottomBar
  bottomBar: {
    flexDirection: 'row', backgroundColor: '#FFFFFF',
    borderTopWidth: 1, borderTopColor: '#E2E8F0',
    paddingHorizontal: 4, paddingTop: 6,
  },
  tabItem: {
    flex: 1, height: 50, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', gap: 2,
    position: 'relative', overflow: 'hidden',
  },
  tabItemActive: { backgroundColor: 'rgba(15,23,42,0.05)' },
  tabActiveLine: {
    position: 'absolute', top: 0, left: 10, right: 10,
    height: 2.5, borderRadius: 99, backgroundColor: '#059669',
  },
  tabLabel: { fontSize: 10, fontWeight: '500', color: '#94A3B8' },
  tabLabelActive: { fontWeight: '800', color: '#0F172A' },
  badge: {
    position: 'absolute', top: -5, right: -10,
    minWidth: 15, height: 15, paddingHorizontal: 3,
    borderRadius: 99, backgroundColor: '#DC2626',
    alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '700' },

  // Drawer
  drawerBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15,23,42,0.5)' },
  drawerPanel: {
    position: 'absolute', left: 0, top: 0, bottom: 0,
    width: DRAWER_W, backgroundColor: '#F6F8FB',
  },
  drawerHeader: {
    backgroundColor: '#0B1526', paddingHorizontal: 16, paddingVertical: 16,
    marginBottom: 2,
  },
  drawerLogo: { fontSize: 15, fontWeight: '900', color: '#fff', letterSpacing: -0.4 },
  drawerWsName: { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  drawerAvatar: {
    width: 40, height: 40, borderRadius: 20, flexShrink: 0,
    backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  drawerAvatarText: { fontSize: 15, fontWeight: '800', color: '#fff' },
  drawerName: { fontSize: 14, fontWeight: '700', color: '#fff' },
  drawerEmail: { fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 1 },
  drawerRoleLabel: { fontSize: 11, color: 'rgba(255,255,255,0.55)', marginTop: 2 },
  drawerEditLink: { color: '#34D399' },
  drawerSection: { paddingHorizontal: 10, marginTop: 10 },
  drawerSectionTitle: {
    fontSize: 10, fontWeight: '800', color: '#94A3B8',
    textTransform: 'uppercase', letterSpacing: 0.6,
    paddingHorizontal: 4, marginBottom: 5,
  },
  drawerItem: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 12, paddingVertical: 11,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  drawerItemBorder: {},
  drawerItemActive: { backgroundColor: '#F0FDF4' },
  drawerItemIcon: {
    width: 32, height: 32, borderRadius: 8,
    backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  drawerItemIconActive: { backgroundColor: '#ECFDF5' },
  drawerItemText: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  drawerItemTextActive: { color: '#059669' },
  drawerItemSub: { fontSize: 11, color: '#64748B', marginTop: 1 },
  drawerBadge: {
    minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5,
    backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center',
  },
  drawerBadgeText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  drawerSignOut: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, height: 44, borderRadius: 12,
    borderWidth: 1, borderColor: '#FECACA', backgroundColor: 'rgba(254,242,242,0.75)',
  },
  drawerSignOutText: { fontSize: 13.5, fontWeight: '700', color: '#B91C1C' },

  // StatusPill
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1,
  },
  pillDot: { width: 6, height: 6, borderRadius: 99 },
  pillText: { fontSize: 10.5, fontWeight: '600', lineHeight: 14 },

  // SegmentedTabs
  segments: { flexDirection: 'row', backgroundColor: '#E8ECF2', borderRadius: 10, padding: 4, gap: 2 },
  segItem: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 4, paddingVertical: 8, paddingHorizontal: 4, borderRadius: 7,
  },
  segItemActive: {
    backgroundColor: '#fff',
    shadowColor: '#0B1320', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08, shadowRadius: 2, elevation: 1,
  },
  segText: { fontSize: 11.5, fontWeight: '600', color: '#475569' },
  segTextActive: { color: '#0B1320' },
  segBadge: {
    paddingHorizontal: 5, paddingVertical: 1, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.75)',
  },
  segBadgeActive: { backgroundColor: '#0B1320' },
  segBadgeText: { fontSize: 10, fontWeight: '600', color: '#64748B' },
  segBadgeTextActive: { color: '#fff' },

  // EmptyBlock
  emptyBlock: {
    backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#E4E7EC',
    paddingVertical: 32, paddingHorizontal: 20, alignItems: 'center',
  },
  emptyIcon: {
    width: 44, height: 44, borderRadius: 12, backgroundColor: '#F3F5F8',
    borderWidth: 1, borderColor: '#E4E7EC', alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  emptyTitle: { fontSize: 13.5, fontWeight: '700', color: '#0B1320', textAlign: 'center' },
  emptyDesc: { fontSize: 12, color: '#64748B', lineHeight: 18, textAlign: 'center', marginTop: 4, maxWidth: 240 },
  emptyAction: {
    marginTop: 16, height: 36, paddingHorizontal: 16, borderRadius: 10,
    backgroundColor: '#0B1320', alignItems: 'center', justifyContent: 'center',
  },
  emptyActionText: { fontSize: 12, fontWeight: '600', color: '#fff' },
});
