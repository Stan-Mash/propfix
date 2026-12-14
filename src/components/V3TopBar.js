import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Platform,
  Modal,
  FlatList,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import CantorWordmark from './CantorWordmark';
import { WalkTarget, useWalkthrough } from './CantorWalkthrough';
import { colors, tabularNums } from '../theme';

const EMERALD = colors.emerald; // '#0D6E4F'

// ─── SCOPE PICKER SHEET ──────────────────────────────────────────────────────
// Lightweight inline bottom-sheet for portfolio scope switching.
// Pass `scopes` as an array of { key, label } and `activeScope` / `onSelect`.
export function ScopePicker({ visible, scopes = [], activeScope, onSelect, onClose }) {
  const insets = useSafeAreaInsets();
  if (!visible) return null;
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={sp.backdrop} onPress={onClose} />
      <View style={[sp.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={sp.handle} />
        <Text style={sp.heading}>Portfolio scope</Text>
        <FlatList
          data={scopes}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => {
            const active = item.key === activeScope;
            return (
              <TouchableOpacity
                style={[sp.row, active && sp.rowActive]}
                onPress={() => { onSelect(item.key); onClose(); }}
                activeOpacity={0.75}
              >
                <Text style={[sp.rowLabel, active && sp.rowLabelActive]}>{item.label}</Text>
                {active && <MaterialIcons name="check" size={18} color={EMERALD} />}
              </TouchableOpacity>
            );
          }}
        />
      </View>
    </Modal>
  );
}

// ─── V3 / V4 TOP BAR ─────────────────────────────────────────────────────────
export default function V3TopBar({
  title,
  subtitle,
  onMenuPress,
  onBackPress,
  showBack,
  rightAction,
  menuBadge,
  onProfilePress,
  // V4 — scope switcher (shows pressable pill in center instead of plain title)
  scopeLabel,       // string — if set, renders scope pill with down-chevron
  onScopePicker,    // () => void — opens the scope picker sheet
  // V4 — notification bell
  onNotification,   // () => void — opens activity inbox
  showHelp = true,
  notifCount,       // number — unread count for badge
  // V4 — compact wordmark (replaces title text on Home)
  showWordmark,     // boolean — renders compact CantorWordmark in center
  // legacy — accepted but gear removed in V4; kept so old callers don't blow up
  onSettingsPress: _onSettingsPress,
}) {
  const insets = useSafeAreaInsets();
  const { userProfile } = useAuth();
  const walk = useWalkthrough();
  const initial = (userProfile?.name || 'S').charAt(0).toUpperCase();

  return (
    <View style={[s.wrap, { paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 8 : 0) }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View style={s.bar}>

        {/* ── Left: Drawer / Back ── */}
        <View style={{ position: 'relative' }}>
          <TouchableOpacity
            style={s.iconBtn}
            onPress={showBack ? onBackPress : onMenuPress}
            activeOpacity={0.75}
          >
            <MaterialIcons
              name={showBack ? 'chevron-left' : 'menu'}
              size={24}
              color="#0F172A"
            />
          </TouchableOpacity>
          {!showBack && menuBadge > 0 && (
            <View style={s.drawerBadge}>
              <Text style={[s.drawerBadgeTxt, tabularNums]}>
                {menuBadge > 9 ? '9+' : menuBadge}
              </Text>
            </View>
          )}
        </View>

        {/* ── Center: Wordmark | Scope pill | Title ── */}
        <View style={s.center}>
          {showWordmark ? (
            <CantorWordmark compact width={96} />
          ) : scopeLabel && onScopePicker ? (
            <WalkTarget id="scope">
              <TouchableOpacity
                style={s.scopePill}
                onPress={onScopePicker}
                activeOpacity={0.8}
              >
                <Text style={s.scopeLabel} numberOfLines={1}>{scopeLabel}</Text>
                <MaterialIcons name="keyboard-arrow-down" size={16} color={EMERALD} />
              </TouchableOpacity>
            </WalkTarget>
          ) : (
            <>
              <Text style={s.title} numberOfLines={1}>{title}</Text>
              {!!subtitle && (
                <Text style={s.subtitle} numberOfLines={1}>{subtitle}</Text>
              )}
            </>
          )}
        </View>

        {/* ── Right: custom | Notification bell | Profile avatar ── */}
        <View style={s.right}>
          {rightAction}
          {showHelp && !showBack && walk && (
            <TouchableOpacity
              style={s.iconBtn}
              onPress={walk.start}
              activeOpacity={0.75}
              accessibilityLabel="App Walkthrough"
            >
              <MaterialIcons name="help-outline" size={22} color="#0D6E4F" />
            </TouchableOpacity>
          )}
          {onNotification && (
            <WalkTarget id="inbox">
            <TouchableOpacity
              style={s.iconBtn}
              onPress={onNotification}
              activeOpacity={0.75}
            >
              <MaterialIcons name="notifications-none" size={22} color="#0F172A" />
              {notifCount > 0 && (
                <View style={s.notifBadge}>
                  <Text style={[s.notifBadgeTxt, tabularNums]}>
                    {notifCount > 9 ? '9+' : notifCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
            </WalkTarget>
          )}
          {onProfilePress && (
            <TouchableOpacity
              style={s.avatar}
              onPress={onProfilePress}
              activeOpacity={0.8}
            >
              <Text style={s.avatarTxt}>{initial}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

// ─── STYLES ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  wrap: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: 12,
    gap: 8,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 99,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  drawerBadgeTxt: { fontSize: 9, fontWeight: '800', color: '#FFFFFF' },
  center: { flex: 1 },
  title: { fontSize: 16.5, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 11.5, fontWeight: '500', color: colors.textSecondary, marginTop: 1 },
  scopePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#E8F5F0',
    borderWidth: 1,
    borderColor: '#A7D9C8',
  },
  scopeLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: EMERALD,
    maxWidth: 180,
  },
  right: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  notifBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 16,
    height: 16,
    borderRadius: 99,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  notifBadgeTxt: { fontSize: 8.5, fontWeight: '800', color: '#FFFFFF' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTxt: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});

// ScopePicker styles
const sp = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15,23,42,0.45)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 99,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 14,
  },
  heading: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  rowActive: { backgroundColor: '#F0FDF4', marginHorizontal: -16, paddingHorizontal: 16, borderRadius: 8 },
  rowLabel: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  rowLabelActive: { color: EMERALD, fontWeight: '700' },
});
