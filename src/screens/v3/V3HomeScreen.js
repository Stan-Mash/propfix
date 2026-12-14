import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ImageBackground,
  BackHandler,
  StyleSheet,
} from 'react-native';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusPill } from '../../components/V3Chrome';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { computeV3UnitBilling, fmtKES } from '../../data/v3SeedData';
import { dialPhone, openWhatsApp, shareTenantBillPdf } from '../../utils/v3Exports';
import V3TopBar, { ScopePicker } from '../../components/V3TopBar';
import V3SideDrawer from '../../components/V3SideDrawer';
import V3VacancyRegister from '../../components/V3VacancyRegister';
import { WalkTarget } from '../../components/CantorWalkthrough';
import V3SpendLedger from '../../components/V3SpendLedger';
import { approvalStamp, requestApproval, committedFor, budgetFor } from '../../utils/v3Budget';
import V3ExportsModal from '../../components/V3ExportsModal';
import { propertyNameOf, repairRef, quoteRef, repairLocation, contractorLabel, messagesFor } from '../../utils/v3Labels';

// ---- ACTIVITY INBOX ----
const INBOX_TABS = ['Needs Action', 'Messages', 'Agency Handoffs'];

function ActivityInboxView({ onBack, unreadCount, ws, navigation }) {
  const [activeTab, setActiveTab] = useState('Needs Action');

  const { quotations = [], repairs = [], properties = [], units = [], updateQuote, updateRepair, updateProperty } = ws;

  const pendingQuotes = quotations.filter((q) => q.status === 'pending');
  const signOffRepairs = repairs.filter((r) => r.status === 'pending_signoff');
  const warrantyRepairs = repairs.filter((r) => r.warrantyClaimAlert && r.status !== 'resolved');

  const budgetAlerts = properties
    .filter((p) => Number(p.repairBudget) > 0)
    .map((p) => ({ p, pct: Math.round((committedFor(quotations, p.id) / Number(p.repairBudget)) * 100) }))
    .filter((x) => x.pct >= 85)
    .map(({ p, pct }) => ({
      id: `budget_${p.id}`,
      icon: 'account-balance-wallet',
      title: `${pct >= 100 ? 'Over budget' : 'Budget alert'} — ${p.name} at ${pct}%`,
      body: `${fmtKES(committedFor(quotations, p.id))} of ${fmtKES(Number(p.repairBudget))} monthly repair budget used. Tap the Home budget card for the ledger.`,
      ref: 'Repair budget',
      kind: 'budget',
      amount: 0,
      property: p.name,
      urgent: pct >= 100,
      action: null,
    }));

  const needsActionItems = [
    ...budgetAlerts,
    ...pendingQuotes.map((q) => ({
      id: q.id,
      icon: 'description',
      title: q.escalatedAt
        ? `Escalated by ${q.escalatedBy || 'manager'} — ${q.vendorName || 'Vendor'}`
        : `Quote approval pending — ${q.vendorName || 'Vendor'}`,
      body: `${(repairs.find((r) => r.id === q.repairId) || {}).title || q.description || 'Repair quote'}`,
      ref: quoteRef(q),
      kind: 'quote',
      amount: Number(q.grandTotal) || 0,
      property: (properties.find((p) => p.id === q.propertyId) || {}).name || '—',
      urgent: true,
      action: 'Approve',
    })),
    ...signOffRepairs.map((r) => ({
      id: r.id,
      icon: 'assignment-turned-in',
      title: `Sign-off needed — ${r.title || 'Repair'}`,
      body: `${repairLocation(r)} · ${contractorLabel(r)}`,
      ref: repairRef(r),
      kind: 'repair',
      amount: Number(r.approvedCost) || 0,
      property: (properties.find((p) => p.id === r.propertyId) || {}).name || '—',
      urgent: true,
      action: 'Acknowledge',
    })),
    ...warrantyRepairs.map((r) => ({
      id: r.id,
      icon: 'warning',
      title: `Warranty alert — ${r.title || 'Repair'}`,
      body: `${repairLocation(r)} · ${contractorLabel(r)}`,
      ref: repairRef(r),
      kind: 'repair',
      amount: 0,
      property: (properties.find((p) => p.id === r.propertyId) || {}).name || '—',
      urgent: true,
      action: 'Open Thread',
    })),
  ];

  const messageItems = (() => {
    const byTarget = new Map();
    (ws.messages || []).forEach((m) => byTarget.set(`${m.targetType}:${m.targetId}`, m));
    return Array.from(byTarget.values())
      .sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)))
      .map((m) => {
        const isQuote = m.targetType === 'quote';
        const target = isQuote ? quotations.find((q) => q.id === m.targetId) : repairs.find((r) => r.id === m.targetId);
        if (!target) return null;
        const count = messagesFor(ws.messages, m.targetType, m.targetId).length;
        return {
          id: `thread_${m.targetType}_${m.targetId}`,
          targetId: m.targetId,
          kind: m.targetType,
          icon: 'chat-bubble-outline',
          title: `${isQuote ? 'Quote' : 'Repair'} thread · ${count} message${count !== 1 ? 's' : ''}`,
          body: `${m.sender}: ${m.text}`,
          ref: isQuote ? quoteRef(target) : repairRef(target),
          amount: 0,
          property: m.propertyName || propertyNameOf(properties, target.propertyId) || '—',
          urgent: false,
          action: 'Open Thread',
        };
      })
      .filter(Boolean);
  })();

  const handoffItems = properties
    .filter((p) => p.cycleStatus === 'exported_to_agent' || p.cycleStatus === 'acknowledged_by_agency')
    .map((p) => ({
      id: p.id,
      icon: p.cycleStatus === 'acknowledged_by_agency' ? 'check-circle' : 'schedule',
      title: p.cycleStatus === 'acknowledged_by_agency' ? 'Acknowledged by Agency' : 'Awaiting Acknowledgement',
      body: `${p.name} · ${p.managingAgentName || '—'}`,
      ref: `Billing Handoff`,
      amount: 0,
      property: p.name,
      urgent: p.cycleStatus !== 'acknowledged_by_agency',
      action: p.cycleStatus === 'acknowledged_by_agency' ? null : 'Nudge Officer',
    }));

  const tabContent = {
    'Needs Action': needsActionItems,
    'Messages': messageItems,
    'Agency Handoffs': handoffItems,
  };
  const items = tabContent[activeTab] || [];

  return (
    <View style={{ flex: 1 }}>
      {/* Inbox header */}
      <View style={s.inboxHeader}>
        <TouchableOpacity
          style={s.inboxBackBtn}
          onPress={onBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <MaterialIcons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.inboxEyebrow}>OVERSIGHT</Text>
          <Text style={s.inboxTitle}>Activity Inbox</Text>
        </View>
        {unreadCount > 0 && (
          <View style={s.inboxUnreadPill}>
            <Text style={s.inboxUnreadTxt}>{unreadCount} unread</Text>
          </View>
        )}
      </View>

      {/* Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.inboxTabsRow}
      >
        {INBOX_TABS.map((tab) => {
          const count = (tabContent[tab] || []).length;
          return (
            <TouchableOpacity
              key={tab}
              style={[s.inboxTab, activeTab === tab && s.inboxTabActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[s.inboxTabTxt, activeTab === tab && s.inboxTabTxtActive]}>
                {tab}{count > 0 ? ` (${count})` : ''}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Items */}
      <ScrollView contentContainerStyle={{ padding: 14, gap: 10 }}>
        {items.length === 0 ? (
          <View style={{ padding: 32, alignItems: 'center', gap: 8 }}>
            <MaterialIcons name="check-circle" size={32} color="#059669" />
            <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>All clear</Text>
            <Text style={{ fontSize: 12.5, color: '#64748B', textAlign: 'center' }}>
              {activeTab === 'Messages' ? 'No unread messages.' : 'Nothing waiting for your attention.'}
            </Text>
          </View>
        ) : (
          items.map((item) => (
            <View key={item.id} style={[s.inboxItem, { flexDirection: 'column', gap: 10 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <View style={[s.inboxItemIcon, item.urgent && { backgroundColor: '#FEE2E2' }]}>
                  <MaterialIcons
                    name={item.icon}
                    size={20}
                    color={item.urgent ? '#B91C1C' : '#475569'}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={s.rowGap}>
                    <Text style={[s.inboxItemTitle, { flex: 1 }]}>{item.title}</Text>
                    {item.urgent && <View style={s.unreadDot} />}
                  </View>
                  <Text style={s.inboxItemBody}>{item.body}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2, flexWrap: 'wrap' }}>
                    <Text style={[s.inboxItemMeta, { fontFamily: 'System', fontVariant: ['tabular-nums'] }]}>
                      {item.ref}
                    </Text>
                    {item.amount > 0 && (
                      <Text style={[s.inboxItemMeta, { fontWeight: '700', color: '#0F172A', fontVariant: ['tabular-nums'] }]}>
                        KES {item.amount.toLocaleString()}
                      </Text>
                    )}
                    <Text style={s.inboxItemMeta}>{item.property}</Text>
                  </View>
                </View>
              </View>
              {item.action && (
                <View style={{ flexDirection: 'row', gap: 8, paddingLeft: 42 }}>
                  <TouchableOpacity
                    style={{ height: 32, paddingHorizontal: 14, borderRadius: 8, backgroundColor: item.urgent ? '#0F172A' : '#059669', alignItems: 'center', justifyContent: 'center' }}
                    activeOpacity={0.8}
                    onPress={() => {
                      if (item.action === 'Approve') {
                        requestApproval(ws, quotations.find((q) => q.id === item.id), () => {
                          updateQuote(item.id, { status: 'approved', approvedBy: ws.actorName, ...approvalStamp(ws.role) });
                          onBack();
                          navigation?.navigate('QuotesTab', { quoteId: item.id });
                        });
                      } else if (item.action === 'Acknowledge') {
                        updateRepair(item.id, { status: 'resolved', resolvedAt: 'Just now' });
                      } else if (item.action === 'Nudge Officer') {
                        const prop = properties.find((p) => p.id === item.id);
                        const phone = prop?.agentPhone;
                        if (phone) openWhatsApp(phone, `Reminder: Please acknowledge the billing handoff for ${prop?.name}. — Cantor`);
                        if (updateProperty) updateProperty(item.id, { lastNudgedAt: 'Just now' });
                      } else if (item.action === 'Open Thread') {
                        onBack();
                        const tid = item.targetId || item.id;
                        if (item.kind === 'quote') navigation?.navigate('QuotesTab', { quoteId: tid });
                        else navigation?.navigate('Maintenance', { repairId: tid });
                      }
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' }}>{item.action}</Text>
                  </TouchableOpacity>
                  {item.action !== 'Open Thread' && (
                    <TouchableOpacity
                      style={{ height: 32, paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}
                      activeOpacity={0.8}
                      onPress={() => {
                        onBack();
                        const isQuote = item.kind ? item.kind === 'quote' : quotations.some((q) => q.id === item.id);
                        if (isQuote) navigation?.navigate('QuotesTab', { quoteId: item.id });
                        else navigation?.navigate('Maintenance', { repairId: item.id });
                      }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#475569' }}>Open Thread</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

export default function V3HomeScreen({ navigation }) {
  const ws = useV3Workspace();
  const insets = useSafeAreaInsets();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [exportsPayload, setExportsPayload] = useState(null);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [scopePickerOpen, setScopePickerOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [alertFilter, setAlertFilter] = useState('All');
  const [askComposer, setAskComposer] = useState(null); // { kind:'quote'|'repair', item }
  const [askNote, setAskNote] = useState('');
  const [askSent, setAskSent] = useState(false);
  const carouselRef = useRef(null);

  // Android back: close inbox overlay or scope picker before native back
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (ledgerOpen) { setLedgerOpen(false); return true; }
      if (inboxOpen) { setInboxOpen(false); return true; }
      if (scopePickerOpen) { setScopePickerOpen(false); return true; }
      if (drawerOpen) { setDrawerOpen(false); return true; }
      return false;
    });
    return () => sub.remove();
  }, [ledgerOpen, inboxOpen, scopePickerOpen, drawerOpen]);

  const activeScope = ws.globalPropId;
  const setActiveScope = ws.setGlobalPropId;

  const {
    role,
    actorName,
    contacts,
    properties,
    units,
    repairs,
    quotations,
    occupancyEvents,
    updateProperty,
    updateUnit,
    updateRepair,
    updateQuote,
    markOccupancySent,
  } = ws;

  const period = new Date().toLocaleDateString('en-KE', { month: 'long', year: 'numeric' });

  const matchedUnits = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    return units
      .filter(
        (u) =>
          (u.unitCode || '').toLowerCase().includes(q) ||
          (u.tenantName || '').toLowerCase().includes(q) ||
          (u.tenantPhone || '').includes(q)
      )
      .slice(0, 5);
  }, [units, quickQuery]);

  const scrollCarousel = (nextIdx) => {
    const clamped = Math.max(0, Math.min(properties.length - 1, nextIdx));
    setCarouselIdx(clamped);
    carouselRef.current?.scrollTo({ x: clamped * 288, animated: true });
  };

  // ---- CARETAKER VIEW ----
  if (role === 'caretaker') {
    const site = properties[0];
    const siteUnits = site ? units.filter((u) => u.propertyId === site.id) : [];
    const occupiedUnits = siteUnits.filter((u) => u.occupancy !== 'vacant');
    const sentBillsCount = occupiedUnits.filter((u) => u.tenantSlipShared).length;
    const siteRepairs = site
      ? repairs.filter((r) => r.propertyId === site.id && r.status !== 'resolved')
      : [];
    const menuBadge = occupiedUnits.filter((u) => !u.tenantSlipShared).length;

    return (
      <View style={s.root}>
        <V3TopBar
          title={site ? site.name : 'Home'}
          subtitle={`Caretaker: ${actorName}`}
          menuBadge={menuBadge}
          onMenuPress={() => setDrawerOpen(true)}
          onProfilePress={() => navigation.navigate('PersonalProfile')}
        />

        <ScrollView contentContainerStyle={s.scroll}>
          {!site ? (
            <View style={s.card}>
              <Text style={s.cardTitle}>No building assigned yet</Text>
              <Text style={s.muted}>
                Ask your landlord or manager to assign your building under Settings → Team.
              </Text>
            </View>
          ) : (
            <>
              {/* Obsidian Monthly Tasks */}
              <WalkTarget id="ct-overview"><View style={s.obsidian}>
                <Text style={s.obsEyebrow}>{period.split(' ')[0].toUpperCase()} MONTHLY TASKS</Text>
                <Text style={s.obsTitle}>{site.name}</Text>
                <Text style={s.obsSub}>
                  Field Officer: {site.fieldOfficerName} ({site.managingAgentName})
                </Text>

                <View style={s.rowGap}>
                  <WalkTarget id="ct-bills" style={{ flex: 1 }}>
                    <TouchableOpacity
                      style={s.btnGreen}
                      onPress={() => navigation.navigate('Bills')}
                    >
                      <MaterialIcons name="receipt-long" size={17} color="#FFFFFF" />
                      <Text style={s.btnGreenTxt}>Water & Bills</Text>
                    </TouchableOpacity>
                  </WalkTarget>
                  <WalkTarget id="ct-repair" style={{ flex: 1 }}>
                    <TouchableOpacity
                      style={s.btnWhite}
                      onPress={() => navigation.navigate('Maintenance', { openNew: true })}
                    >
                      <MaterialIcons name="photo-camera" size={17} color="#059669" />
                      <Text style={s.btnWhiteTxt}>Report Repair</Text>
                    </TouchableOpacity>
                  </WalkTarget>
                </View>

                <WalkTarget id="ct-share"><View style={s.obsFooter}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                      Send Building Bills to {(site.fieldOfficerName || 'Officer').split(' ')[0]}
                    </Text>
                    <Text style={{ color: '#94A3B8', fontSize: 11 }}>
                      {sentBillsCount}/{occupiedUnits.length} tenant bills shared
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[s.obsSmallBtn, { flexDirection: 'row', alignItems: 'center', gap: 5 }]}
                    onPress={() =>
                      setExportsPayload({
                        kind: 'mgmt_excel',
                        property: site,
                        units: siteUnits,
                        repairs,
                        period,
                        contacts,
                        onMarkedExported: (pid) =>
                          updateProperty(pid, { cycleStatus: 'exported_to_agent', lastExportedAt: 'Just now' }),
                      })
                    }
                  >
                    <MaterialIcons name="description" size={14} color="#34D399" />
                    <Text style={s.obsSmallBtnTxt}>PDF & Excel</Text>
                  </TouchableOpacity>
                </View></WalkTarget>
              </View></WalkTarget>

              {/* Open Repairs Quick Bar */}
              <TouchableOpacity
                style={[s.card, s.rowBetween]}
                onPress={() => navigation.navigate('Maintenance')}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                  <View style={[s.iconCircle, { backgroundColor: '#FEF3C7' }]}>
                    <MaterialIcons name="handyman" size={20} color="#B45309" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.cardTitle}>
                      {siteRepairs.length} Active Repair{siteRepairs.length !== 1 ? 's' : ''} on Site
                    </Text>
                    <Text style={s.muted}>Tap to add photos, videos or check fundi progress</Text>
                  </View>
                </View>
                <MaterialIcons name="chevron-right" size={20} color="#64748B" />
              </TouchableOpacity>

              {/* Houses List */}
              <View style={s.secHeader}>
                <Text style={s.secHeading}>TAP ANY HOUSE FOR TENANT, VACATE OR MOVE-IN</Text>
                <TouchableOpacity onPress={() => navigation.navigate('Bills')}>
                  <Text style={s.linkTxt}>Enter Readings</Text>
                </TouchableOpacity>
              </View>

              {siteUnits.map((u) => {
                const b = computeV3UnitBilling(u, site, repairs);
                const isVacant = u.occupancy === 'vacant';
                return (
                  <View key={u.id} style={s.card}>
                    <TouchableOpacity
                      style={s.rowBetween}
                      onPress={() => navigation.navigate('TenantOverview', { unitId: u.id })}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                        <View style={s.unitBadge}>
                          <Text style={s.unitBadgeTxt}>{u.unitCode}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Text style={s.cardTitle}>
                              {isVacant ? 'Vacant House (Tap to Move In)' : u.tenantName}
                            </Text>
                            {u.occupancy === 'on_notice' && (
                              <StatusPill label="Vacating" tone="warning" />
                            )}
                          </View>
                          <Text style={s.muted}>
                            Water: <Text style={s.valBold}>{b.waterUsed} units</Text> · Bill:{' '}
                            <Text style={[s.valBold]}>{fmtKES(b.totalBillable)}</Text>
                          </Text>
                        </View>
                      </View>
                      <MaterialIcons name="chevron-right" size={20} color="#64748B" />
                    </TouchableOpacity>

                    {!isVacant ? (
                      <View style={[s.rowGap, { marginTop: 10 }]}>
                        <TouchableOpacity
                          style={s.chipBlue}
                          onPress={() => dialPhone(u.tenantPhone, u.tenantName)}
                        >
                          <MaterialIcons name="phone" size={13} color="#1D4ED8" />
                          <Text style={s.chipBlueTxt}>Call</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={s.chipGreen}
                          onPress={() => {
                            updateUnit(u.id, { tenantSlipShared: true });
                            shareTenantBillPdf({ property: site, unit: u, repairs, period, contacts });
                          }}
                        >
                          <FontAwesome5 name="whatsapp" size={13} color="#25D366" />
                          <Text style={s.chipGreenTxt}>Chat</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={s.chipDark}
                          onPress={() =>
                            setExportsPayload({
                              kind: 'tenant_slip',
                              property: site,
                              unit: u,
                              repairs,
                              period,
                              contacts,
                              onMarkedShared: (uid) => updateUnit(uid, { tenantSlipShared: true }),
                            })
                          }
                        >
                          <MaterialIcons name="description" size={13} color="#FFFFFF" />
                          <Text style={s.chipDarkTxt}>Bill PDF</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={s.chipAmber}
                          onPress={() => navigation.navigate('TenantOverview', { unitId: u.id })}
                        >
                          <MaterialIcons name="notifications" size={13} color="#92400E" />
                          <Text style={s.chipAmberTxt}>Notice</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={[s.btnGreen, { marginTop: 10 }]}
                        onPress={() => navigation.navigate('TenantOverview', { unitId: u.id })}
                      >
                        <MaterialIcons name="person-add" size={15} color="#FFFFFF" />
                        <Text style={s.btnGreenTxt}>Move In New Tenant & Notify Officer</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </>
          )}
        </ScrollView>

        <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
        <V3ExportsModal payload={exportsPayload} onClose={() => setExportsPayload(null)} />
      </View>
    );
  }

  // ---- LANDLORD & MANAGER VIEW ----
  const scopeFilter = (item) => activeScope === 'all' || item.propertyId === activeScope;

  const scopePropId = activeScope === 'all' ? null : activeScope;
  const approvedSpend = committedFor(quotations, scopePropId);
  const propertyBudget = budgetFor(properties, scopePropId);
  const budget = propertyBudget || (scopePropId ? 0 : Number(contacts.monthlyMaintenanceBudget) || 0);
  const budgetPct = budget > 0 ? Math.min(100, Math.round((approvedSpend / budget) * 100)) : 0;
  const pendingQuotes = quotations.filter((q) => q.status === 'pending' && scopeFilter(q));
  const pendingQuotesTotal = pendingQuotes.reduce((sum, q) => sum + (Number(q.grandTotal) || 0), 0);
  const sentToAccountantTotal = quotations
    .filter((q) => q.accountantStatus !== 'not_sent' && scopeFilter(q))
    .reduce((sum, q) => sum + (Number(q.grandTotal) || 0), 0);
  const warrantyAlerts = repairs.filter((r) => r.warrantyClaimAlert && r.status !== 'resolved' && scopeFilter(r));
  const signOffRepairs = repairs.filter((r) => r.status === 'pending_signoff' && scopeFilter(r));
  const needsActionCount = pendingQuotes.length + warrantyAlerts.length + signOffRepairs.length;
  const menuBadge = needsActionCount;

  // Open repairs count for portfolio health
  const openRepairsCount = repairs.filter((r) => r.status !== 'resolved' && scopeFilter(r)).length;
  const repeatFaultCount = repairs.filter((r) => r.isRepeatFault && scopeFilter(r)).length;

  // Alert items with filter-type tagging
  const allAlertItems = [
    ...pendingQuotes.map((q) => ({ ...q, _alertType: 'Quotes' })),
    ...signOffRepairs.map((r) => ({ ...r, _alertType: 'Sign-Offs' })),
    ...warrantyAlerts.map((r) => ({ ...r, _alertType: 'Late Handoffs' })),
  ];
  const visibleAlerts =
    alertFilter === 'All'
      ? allAlertItems
      : allAlertItems.filter((item) => item._alertType === alertFilter);

  const scopeScopes = [
    { key: 'all', label: 'All properties' },
    ...properties.map((p) => ({ key: p.id, label: p.name })),
  ];
  const activeScopeLabel =
    activeScope === 'all'
      ? 'All properties'
      : (properties.find((p) => p.id === activeScope)?.name ?? 'All properties');

  // Map cycleStatus → V4 handoff status label + tone
  const handoffStatusLabel = (cycleStatus) => {
    switch (cycleStatus) {
      case 'acknowledged_by_agency': return { label: 'Acknowledged by Agency', tone: 'success' };
      case 'exported_to_agent': return { label: 'Sent to Field Officer', tone: 'success' };
      case 'shared_with_tenant': return { label: 'Shared with Tenant', tone: 'warning' };
      default: return { label: 'Draft', tone: 'neutral' };
    }
  };

  return (
    <View style={s.root}>
      <V3TopBar
        scopeLabel={activeScopeLabel}
        onScopePicker={() => setScopePickerOpen(true)}
        menuBadge={menuBadge}
        onMenuPress={() => setDrawerOpen(true)}
        onProfilePress={() => navigation.navigate('PersonalProfile')}
        onNotification={() => setInboxOpen(true)}
        notifCount={needsActionCount}
      />
      <ScopePicker
        visible={scopePickerOpen}
        scopes={scopeScopes}
        activeScope={activeScope}
        onSelect={setActiveScope}
        onClose={() => setScopePickerOpen(false)}
      />

      {/* Ask Composer Modal */}
      {askComposer && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)', zIndex: 999, justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <MaterialIcons name="help-outline" size={22} color="#0D6E4F" />
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '800', color: '#0F172A' }}>
                {askComposer.kind === 'quote' ? 'Ask About Quote' : 'Ask About Repair'}
              </Text>
              <TouchableOpacity onPress={() => { setAskComposer(null); setAskNote(''); setAskSent(false); }}>
                <MaterialIcons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>
            {askSent && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#064E3B', borderRadius: 10, padding: 12 }}>
                <MaterialIcons name="check-circle" size={16} color="#34D399" />
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#ECFDF5' }}>Query added to conversation thread</Text>
              </View>
            )}
            <View style={{ backgroundColor: '#F8FAFC', borderRadius: 10, padding: 12, gap: 4 }}>
              {(() => {
                const prop = ws.properties?.find(p => p.id === askComposer.item.propertyId);
                const unitCode = askComposer.item.unitCode || askComposer.item.unitOrArea || askComposer.item.unit;
                const accountRef = (prop?.blockCode || prop?.codePrefix) && unitCode
                  ? `${prop.blockCode || prop.codePrefix}-${unitCode}`
                  : null;
                return (
                  <>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#475569', letterSpacing: 0.5 }}>
                      {askComposer.kind === 'quote' ? 'QUOTE' : 'REPAIR'} · {askComposer.item.refNumber || askComposer.item.workOrderNo || askComposer.item.id?.slice(-6)}
                      {prop ? `  ·  ${prop.name}` : ''}
                    </Text>
                    {accountRef && (
                      <Text style={{ fontSize: 11, color: '#0D6E4F', fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                        Account {accountRef}
                      </Text>
                    )}
                  </>
                );
              })()}
              <Text style={{ fontSize: 13, color: '#0F172A', fontWeight: '600', marginTop: 2 }}>
                {askComposer.item.title || askComposer.item.description || askComposer.item.jobDescription || '—'}
              </Text>
              {(askComposer.item.grandTotal > 0 || askComposer.item.estimatedOrApprovedCost > 0) && (
                <Text style={{ fontSize: 12, color: '#0D6E4F', fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                  KES {Number(askComposer.item.grandTotal || askComposer.item.estimatedOrApprovedCost || 0).toLocaleString()}
                </Text>
              )}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {['Clarify scope', 'Request photos', 'Check warranty', 'Confirm vendor', 'Query amount'].map((chip) => (
                <TouchableOpacity
                  key={chip}
                  style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0' }}
                  onPress={() => setAskNote((n) => n ? n + '. ' + chip : chip)}
                >
                  <Text style={{ fontSize: 12, color: '#065F46', fontWeight: '600' }}>{chip}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={{ borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, padding: 12, minHeight: 72, fontSize: 13.5, color: '#0F172A', textAlignVertical: 'top' }}
              value={askNote}
              onChangeText={setAskNote}
              placeholder="Add a note or question..."
              placeholderTextColor="#94A3B8"
              multiline
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={{ flex: 1, height: 44, borderRadius: 10, backgroundColor: '#0D6E4F', alignItems: 'center', justifyContent: 'center' }}
                onPress={() => {
                  if (!askNote.trim()) return;
                  const it = askComposer.item;
                  ws.addMessage({
                    targetType: askComposer.kind,
                    targetId: it.id,
                    propertyName: propertyNameOf(ws.properties, it.propertyId),
                    unitCode: it.unitCode || '',
                    text: askNote,
                  });
                  setAskNote('');
                  setAskSent(true);
                  setTimeout(() => { setAskSent(false); setAskComposer(null); }, 1600);
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#FFFFFF' }}>Send Query</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, height: 44, borderRadius: 10, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0', alignItems: 'center', justifyContent: 'center' }}
                onPress={() => {
                  const note = `Ask — ${askComposer.kind === 'quote' ? 'Quote' : 'Repair'} ${askComposer.item.refNumber || ''}: ${askNote.trim()}`;
                  const phone = askComposer.item.vendorPhone || ws.contacts?.agentPhone;
                  if (phone) openWhatsApp(phone, note);
                }}
              >
                <FontAwesome5 name="whatsapp" size={16} color="#25D366" />
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#065F46', marginLeft: 4 }}>WhatsApp</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {ledgerOpen && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#F8FAFC', zIndex: 998 }}>
          <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' }}>
            <Text style={{ flex: 1, fontSize: 16, fontWeight: '800', color: '#0F172A' }}>Repair Budget & Spend</Text>
            <TouchableOpacity onPress={() => setLedgerOpen(false)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <MaterialIcons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
            <V3SpendLedger ws={ws} propertyId={scopePropId} />
          </ScrollView>
        </View>
      )}

      {/* Activity Inbox overlay */}
      {inboxOpen ? (
        <ActivityInboxView onBack={() => setInboxOpen(false)} unreadCount={needsActionCount} ws={ws} navigation={navigation} />
      ) : (
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          {/* Quick Find / Scope Bar */}
          <View style={s.searchBox}>
            <MaterialIcons name="search" size={19} color="#64748B" />
            <TextInput
              style={s.searchInput}
              value={quickQuery}
              onChangeText={setQuickQuery}
              placeholder="Quick find tenant or house (Call, WhatsApp, PDF)..."
              placeholderTextColor="#94A3B8"
            />
            {!!quickQuery && (
              <TouchableOpacity onPress={() => setQuickQuery('')}>
                <MaterialIcons name="close" size={18} color="#64748B" />
              </TouchableOpacity>
            )}
          </View>

          {quickQuery.trim() !== '' && (
            <View style={s.card}>
              {matchedUnits.length === 0 ? (
                <Text style={[s.muted, { textAlign: 'center', paddingVertical: 8 }]}>
                  No matching tenant or house found.
                </Text>
              ) : (
                matchedUnits.map((u) => {
                  const prop = properties.find((p) => p.id === u.propertyId);
                  if (!prop) return null;
                  const b = computeV3UnitBilling(u, prop, repairs);
                  const hasPhone = !!u.tenantPhone;
                  return (
                    <View key={u.id} style={s.searchResultItem}>
                      <View style={s.rowBetween}>
                        <TouchableOpacity
                          style={{ flex: 1 }}
                          onPress={() => navigation.navigate('TenantOverview', { unitId: u.id })}
                        >
                          <Text style={s.cardTitle}>
                            House {u.unitCode} · {u.tenantName || 'Vacant'}
                          </Text>
                          <Text style={{ fontSize: 11, color: '#1D4ED8', fontWeight: '700' }}>
                            {prop.name} · Tap for Tenant & Billing History →
                          </Text>
                        </TouchableOpacity>
                        <Text style={[s.cardTitle, { fontVariant: ['tabular-nums'] }]}>
                          {fmtKES(b.totalBillable)}
                        </Text>
                      </View>
                      <View style={[s.rowGap, { marginTop: 8 }]}>
                        <TouchableOpacity
                          style={[s.chipBlue, hasPhone ? null : { opacity: 0.4 }]}
                          onPress={() => hasPhone && dialPhone(u.tenantPhone, u.tenantName)}
                          activeOpacity={hasPhone ? 0.75 : 1}
                        >
                          <MaterialIcons name="phone" size={13} color="#1D4ED8" />
                          <Text style={s.chipBlueTxt}>Call</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[s.chipGreen, hasPhone ? null : { opacity: 0.4 }]}
                          onPress={() =>
                            hasPhone &&
                            openWhatsApp(
                              u.tenantPhone,
                              `Hello ${u.tenantName}, regarding House ${u.unitCode}:`
                            )
                          }
                          activeOpacity={hasPhone ? 0.75 : 1}
                        >
                          <FontAwesome5 name="whatsapp" size={13} color="#25D366" />
                          <Text style={s.chipGreenTxt}>WhatsApp</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={s.chipDark}
                          onPress={() =>
                            setExportsPayload({
                              kind: 'tenant_slip',
                              property: prop,
                              unit: u,
                              repairs,
                              period,
                              contacts,
                              onMarkedShared: (uid) => updateUnit(uid, { tenantSlipShared: true }),
                            })
                          }
                        >
                          <MaterialIcons name="description" size={13} color="#FFFFFF" />
                          <Text style={s.chipDarkTxt}>Bill PDF</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          )}

          {/* Active scope pill */}
          {activeScope !== 'all' && (
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#6EE7B7', gap: 6 }}
              onPress={() => setScopePickerOpen(true)}
            >
              <MaterialIcons name="filter-list" size={14} color="#059669" />
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#059669' }}>{activeScopeLabel}</Text>
              <TouchableOpacity onPress={() => setActiveScope('all')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <MaterialIcons name="close" size={14} color="#059669" />
              </TouchableOpacity>
            </TouchableOpacity>
          )}

          {/* Dark Architectural Emerald Hero Card */}
          <View style={s.heroCard}>
            <View style={s.rowBetween}>
              <TouchableOpacity style={{ flex: 1 }} activeOpacity={0.8} onPress={() => setLedgerOpen(true)}>
                <Text style={s.heroEyebrow}>APPROVED REPAIRS SPEND · {period.toUpperCase()}</Text>
                <Text style={s.heroBig}>{fmtKES(approvedSpend)}</Text>
                <Text style={s.heroSub}>
                  {budget > 0 ? `Monthly repair budget: ${fmtKES(budget)}` : 'No budget set. Tap to set one'} · View ledger →
                </Text>
              </TouchableOpacity>
              <View style={s.pctPill}>
                <Text style={s.pctPillTxt}>{budgetPct}%</Text>
              </View>
            </View>
            <View style={s.progressTrack}>
              <View
                style={[
                  s.progressFill,
                  { width: `${budgetPct}%`, backgroundColor: budgetPct > 85 ? '#EF4444' : '#10B981' },
                ]}
              />
            </View>
            <View style={s.heroMetrics}>
              <TouchableOpacity onPress={() => navigation.navigate('QuotesTab')}>
                <Text style={s.mLabel}>Pending Quotes</Text>
                <Text style={[s.mVal, { color: '#FBBF24' }]}>{fmtKES(pendingQuotesTotal)}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => navigation.navigate('QuotesTab')}>
                <Text style={s.mLabel}>With Accountant</Text>
                <Text style={[s.mVal, { color: '#93C5FD' }]}>{fmtKES(sentToAccountantTotal)}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ alignItems: 'flex-end' }}
                onPress={() => navigation.navigate('Bills', { openRepo: true })}
              >
                <Text style={s.mLabel}>Bills Archive</Text>
                <Text style={[s.mVal, { color: '#34D399' }]}>View Past →</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Quick Actions */}
          <View style={s.quickGrid}>
            {[
              {
                label: 'Report Repair',
                icon: 'photo-camera',
                tint: '#059669',
                onPress: () => navigation.navigate('Maintenance', { openNew: true }),
              },
              {
                label: 'New Quote',
                icon: 'description',
                tint: '#1D4ED8',
                onPress: () => navigation.navigate('QuotesTab', { openNew: true }),
              },
              {
                label: 'Water & Bills',
                icon: 'receipt-long',
                tint: '#0D6E4F',
                onPress: () => navigation.navigate('Bills'),
              },
              {
                label: 'Properties',
                icon: 'domain',
                tint: '#B45309',
                onPress: () => navigation.navigate('Portfolio'),
              },
            ].map((a) => (
              <TouchableOpacity key={a.label} style={s.quickTile} onPress={a.onPress}>
                <View style={s.quickIconWrap}>
                  <MaterialIcons name={a.icon} size={20} color={a.tint} />
                </View>
                <Text style={s.quickLabel}>{a.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Needs Your Action — Priority Queue */}
          {needsActionCount > 0 && (
            <WalkTarget id="queue" style={{ gap: 10 }}>
              <View style={s.secHeader}>
                <View>
                  <Text style={[s.secHeading, { letterSpacing: 0.5 }]}>PRIORITY QUEUE</Text>
                  <Text style={[s.cardTitle, { fontSize: 15 }]}>
                    Needs Your Action
                    {'  '}
                    <Text style={s.queueCountBadge}>{needsActionCount}</Text>
                  </Text>
                </View>
              </View>

              {/* Filter chips */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {['All', 'Quotes', 'Sign-Offs', 'Late Handoffs'].map((f) => (
                  <TouchableOpacity
                    key={f}
                    style={[s.filterChip, alertFilter === f && s.filterChipActive]}
                    onPress={() => setAlertFilter(f)}
                  >
                    <Text style={[s.filterChipTxt, alertFilter === f && s.filterChipTxtActive]}>
                      {f}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Alert cards */}
              {visibleAlerts.map((item) => {
                const isQuote = item._alertType === 'Quotes';
                const isSignOff = item._alertType === 'Sign-Offs';
                const isLateHandoff = item._alertType === 'Late Handoffs';

                const costBearer =
                  item.costBearer === 'tenant_recharge' ? 'Tenant Recharge' : 'Landlord OpEx';
                const costBearerTone = item.costBearer === 'tenant_recharge' ? 'tenant' : 'landlord';
                const hasPhotos = (item.photos || []).length > 0 || (item.afterPhotos || []).length > 0;
                const slaLabel = isLateHandoff
                  ? 'Overdue'
                  : isSignOff
                  ? 'Needs Sign-Off'
                  : 'Approve Quote';
                const slaOverdue = isLateHandoff;

                return (
                  <View key={item.id} style={s.actionCard}>
                    {/* Top row: photo proof + details + SLA */}
                    <View style={[s.rowGap, { alignItems: 'flex-start', gap: 10 }]}>
                      {hasPhotos ? (
                        <View style={s.photoProofThumb}>
                          <MaterialIcons name="photo-camera" size={18} color="#64748B" />
                        </View>
                      ) : (
                        <View style={[s.photoProofThumb, { backgroundColor: '#F1F5F9' }]}>
                          <MaterialIcons name="handyman" size={18} color="#94A3B8" />
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={s.muted} numberOfLines={1}>
                          {item.propertyName || (isQuote ? item.vendorName : '')}
                        </Text>
                        <Text style={s.cardTitle} numberOfLines={2}>
                          {item.title || item.jobDescription || item.issueDescription || item.description || (isQuote ? 'Quote' : 'Repair')}
                        </Text>
                        {isQuote && (
                          <Text style={[s.muted, { marginTop: 2 }]}>
                            <Text style={s.valBold}>{fmtKES(Number(item.grandTotal) || 0)}</Text>
                            {item.refNumber ? ` · ${item.refNumber}` : ''}
                          </Text>
                        )}
                      </View>
                      <View
                        style={[
                          s.slaBadge,
                          slaOverdue && { backgroundColor: '#FEE2E2' },
                        ]}
                      >
                        <Text
                          style={[
                            s.slaTxt,
                            slaOverdue && { color: '#B91C1C' },
                          ]}
                        >
                          {slaLabel}
                        </Text>
                      </View>
                    </View>

                    {/* Meta row: cost bearer + photo proof indicator */}
                    <View style={[s.rowGap, { marginTop: 8 }]}>
                      <View
                        style={[
                          s.costBearerBadge,
                          costBearerTone === 'tenant' && { backgroundColor: '#FEF3C7' },
                        ]}
                      >
                        <Text
                          style={[
                            s.costBearerTxt,
                            costBearerTone === 'tenant' && { color: '#92400E' },
                          ]}
                        >
                          {costBearer}
                        </Text>
                      </View>
                      {hasPhotos && (
                        <View style={s.rowGap}>
                          <MaterialIcons name="photo-camera" size={12} color="#64748B" />
                          <Text style={[s.muted, { marginTop: 0, fontSize: 11 }]}>Photo proof</Text>
                        </View>
                      )}
                    </View>

                    {/* Action buttons */}
                    <View style={[s.rowGap, { marginTop: 10, gap: 8 }]}>
                      {isQuote && (
                        <TouchableOpacity
                          style={s.approveBtn}
                          onPress={() => navigation.navigate('QuotesTab', { quoteId: item.id })}
                        >
                          <MaterialIcons name="check" size={14} color="#FFFFFF" />
                          <Text style={s.approveBtnTxt}>Approve</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={s.reviewBtn}
                        onPress={() =>
                          isQuote
                            ? navigation.navigate('QuotesTab', { quoteId: item.id })
                            : navigation.navigate('Maintenance', { repairId: item.id })
                        }
                      >
                        <Text style={s.reviewBtnText}>Review</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={s.askBtn}
                        onPress={() => { setAskComposer({ kind: isQuote ? 'quote' : 'repair', item }); setAskNote(''); }}
                      >
                        <Text style={s.askBtnTxt}>Ask</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </WalkTarget>
          )}

          {/* Monthly Bills -> Field Officer */}
          {properties.length > 0 && (
            <WalkTarget id="bills" style={{ gap: 8 }}>
              <View style={s.secHeader}>
                <View>
                  <Text style={s.secHeading}>MONTHLY UTILITIES</Text>
                  <Text style={[s.cardTitle, { fontSize: 15 }]}>Monthly Bills → Field Officer</Text>
                </View>
                <TouchableOpacity onPress={() => navigation.navigate('Bills')}>
                  <Text style={s.linkTxt}>View all</Text>
                </TouchableOpacity>
              </View>
              {properties.map((prop) => {
                const pUnits = units.filter((u) => u.propertyId === prop.id);
                const total = pUnits.reduce(
                  (sum, u) => sum + computeV3UnitBilling(u, prop, repairs).totalBillable,
                  0
                );
                const { label: statusLabel, tone: statusTone } = handoffStatusLabel(prop.cycleStatus);
                return (
                  <View key={prop.id} style={[s.card, s.rowBetween, { alignItems: 'center' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, marginRight: 12 }}>
                      <View style={[s.iconCircle, { backgroundColor: '#F0FDF4' }]}>
                        <MaterialIcons name="domain" size={20} color="#059669" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                          <Text style={[s.cardTitle, { flex: 1 }]} numberOfLines={1}>
                            {prop.name}
                          </Text>
                          <StatusPill
                            label={statusLabel}
                            tone={statusTone}
                            dot
                          />
                        </View>
                        <Text style={s.muted} numberOfLines={1}>
                          {'Officer: '}
                          <Text style={s.valBold}>{prop.fieldOfficerName}</Text>
                          {'  ·  '}
                          <Text style={s.valGreen}>{fmtKES(total)}</Text>
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={s.pdfGreenBtn}
                      onPress={() =>
                        setExportsPayload({
                          kind: 'mgmt_excel',
                          property: prop,
                          units: pUnits,
                          repairs,
                          period,
                          contacts,
                          onMarkedExported: (pid) =>
                            updateProperty(pid, { cycleStatus: 'exported_to_agent', lastExportedAt: 'Just now' }),
                        })
                      }
                    >
                      <MaterialIcons name="grid-on" size={15} color="#FFFFFF" />
                      <Text style={s.pdfGreenBtnTxt}>PDF & Excel</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </WalkTarget>
          )}

          <WalkTarget id="vacancy"><V3VacancyRegister ws={ws} /></WalkTarget>

          {/* Tenant Vacate Notices & Move-Ins */}
          {occupancyEvents.length > 0 && (
            <View style={{ gap: 8 }}>
              <View style={s.secHeader}>
                <View>
                  <Text style={s.secHeading}>TENANCY OPERATIONS</Text>
                  <Text style={[s.cardTitle, { fontSize: 15 }]}>
                    Tenant Vacate Notices & Move-Ins
                    {'  '}
                    <Text style={s.queueCountBadge}>{occupancyEvents.length}</Text>
                  </Text>
                </View>
              </View>
              {occupancyEvents.slice(0, 3).map((ev) => {
                const isMovein = ev.type === 'move_in';
                const isMovedOut = ev.type === 'moved_out';
                const typeLabel = isMovein ? 'New Move-In' : isMovedOut ? 'Moved Out' : 'Vacate Notice';
                const tone = isMovein ? 'success' : isMovedOut ? 'danger' : 'warning';
                return (
                  <View key={ev.id} style={s.card}>
                    <TouchableOpacity
                      style={[s.rowBetween, { marginBottom: 7 }]}
                      onPress={() => navigation.navigate('TenantOverview', { unitId: ev.unitId })}
                      activeOpacity={0.8}
                    >
                      <View style={s.rowGap}>
                        <StatusPill label={typeLabel} tone={tone} dot />
                        <Text style={s.houseChipTxt}>House {ev.unitCode}</Text>
                      </View>
                      <MaterialIcons name="chevron-right" size={18} color="#94A3B8" />
                    </TouchableOpacity>

                    <Text style={s.cardTitle} numberOfLines={1}>
                      {ev.tenantName} · {ev.propertyName}
                    </Text>
                    <Text style={[s.muted, { marginTop: 4 }]}>
                      {'Date: '}
                      <Text style={s.valBold}>{ev.effectiveDate}</Text>
                      {'  ·  Water: '}
                      <Text style={s.valBold}>{ev.waterReadingUnits}</Text>
                      {' units'}
                      {ev.recordedBy ? '  ·  By ' + ev.recordedBy.split(' ')[0] : ''}
                    </Text>

                    <View
                      style={[
                        s.rowBetween,
                        { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#E2E8F0' },
                      ]}
                    >
                      <Text style={s.muted}>
                        {'Officer: '}
                        <Text style={s.valBold}>{ev.fieldOfficerName}</Text>
                        {ev.sentToOfficer ? ' (Informed)' : ' (Pending)'}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                        {(() => {
                          const evUnit = units.find((u) => u.id === ev.unitId);
                          const evProp = evUnit ? properties.find((p) => p.id === evUnit.propertyId) : null;
                          const officerPhone = evProp?.agentPhone || ev.fieldOfficerPhone;
                          return officerPhone ? (
                            <TouchableOpacity
                              style={{ height: 32, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#6EE7B7', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4 }}
                              onPress={() => openWhatsApp(officerPhone, `${ev.type === 'move_in' ? 'New move-in' : 'Vacate notice'} at ${evProp?.name || ev.propertyName} — House ${ev.unitCode}, Tenant: ${ev.tenantName}, Date: ${ev.effectiveDate}. Please update your records. — Cantor`)}
                            >
                              <FontAwesome5 name="whatsapp" size={13} color="#25D366" />
                              <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#059669' }}>WA</Text>
                            </TouchableOpacity>
                          ) : null;
                        })()}
                        <TouchableOpacity
                          style={[
                            ev.sentToOfficer ? s.viewSlipBtn : s.btnGreenSmall,
                            { flexDirection: 'row', alignItems: 'center', gap: 4 },
                          ]}
                          onPress={() =>
                            setExportsPayload({
                              kind: 'occupancy_notice',
                              event: ev,
                              onMarkedSentToOfficer: markOccupancySent,
                            })
                          }
                        >
                          <MaterialIcons
                            name="chat"
                            size={14}
                            color={ev.sentToOfficer ? '#0F172A' : '#FFFFFF'}
                          />
                          <Text style={ev.sentToOfficer ? s.viewSlipBtnTxt : s.btnGreenSmallTxt}>
                            {ev.sentToOfficer ? 'View Slip' : 'Notify Officer'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Portfolio Health */}
          <View style={{ gap: 10 }}>
            <View>
              <Text style={s.secHeading}>PORTFOLIO HEALTH</Text>
              <Text style={[s.cardTitle, { fontSize: 15 }]}>Across all properties</Text>
            </View>
            <View style={s.healthGrid}>
              <TouchableOpacity
                style={s.healthTile}
                onPress={() => navigation.navigate('Maintenance')}
              >
                <View style={[s.healthIcon, { backgroundColor: '#FEF3C7' }]}>
                  <MaterialIcons name="handyman" size={18} color="#B45309" />
                </View>
                <Text style={s.healthVal}>{openRepairsCount}</Text>
                <Text style={s.healthLbl}>Open Repairs</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.healthTile}
                onPress={() => navigation.navigate('QuotesTab')}
              >
                <View style={[s.healthIcon, { backgroundColor: '#EFF6FF' }]}>
                  <MaterialIcons name="description" size={18} color="#1D4ED8" />
                </View>
                <Text style={s.healthVal}>{fmtKES(pendingQuotesTotal)}</Text>
                <Text style={s.healthLbl}>Pending Quote Exposure</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.healthTile}
                onPress={() => navigation.navigate('Maintenance')}
              >
                <View
                  style={[
                    s.healthIcon,
                    { backgroundColor: repeatFaultCount > 0 ? '#FEE2E2' : '#F1F5F9' },
                  ]}
                >
                  <MaterialIcons
                    name="warning"
                    size={18}
                    color={repeatFaultCount > 0 ? '#B91C1C' : '#94A3B8'}
                  />
                </View>
                <Text style={[s.healthVal, repeatFaultCount > 0 && { color: '#B91C1C' }]}>
                  {repeatFaultCount}
                </Text>
                <Text style={s.healthLbl}>Repeat-Fault Warnings</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Properties Carousel */}
          <View style={{ gap: 8, paddingBottom: 8 }}>
            <View style={s.secHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={s.secHeading}>PROPERTIES ({properties.length})</Text>
                {properties.length > 1 && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <TouchableOpacity
                      style={s.navArrow}
                      onPress={() => scrollCarousel(carouselIdx - 1)}
                    >
                      <MaterialIcons name="chevron-left" size={16} color="#0F172A" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={s.navArrow}
                      onPress={() => scrollCarousel(carouselIdx + 1)}
                    >
                      <MaterialIcons name="chevron-right" size={16} color="#0F172A" />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
              <TouchableOpacity onPress={() => navigation.navigate('Portfolio')}>
                <Text style={s.linkTxt}>See all</Text>
              </TouchableOpacity>
            </View>

            {properties.length === 0 ? (
              <View style={[s.card, { alignItems: 'center', paddingVertical: 24 }]}>
                <MaterialIcons name="domain" size={28} color="#64748B" />
                <Text style={[s.cardTitle, { marginTop: 8 }]}>No buildings added yet</Text>
                <TouchableOpacity
                  style={[s.btnGreen, { marginTop: 12, paddingHorizontal: 20 }]}
                  onPress={() => navigation.navigate('Portfolio', { openWizard: true })}
                >
                  <Text style={s.btnGreenTxt}>+ Add First Property</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <ScrollView
                ref={carouselRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 12 }}
                onScroll={(e) => {
                  const next = Math.round(e.nativeEvent.contentOffset.x / 288);
                  if (next !== carouselIdx) {
                    setCarouselIdx(Math.max(0, Math.min(properties.length - 1, next)));
                  }
                }}
                scrollEventThrottle={16}
              >
                {properties.map((p) => {
                  const pUnits = units.filter((u) => u.propertyId === p.id);
                  const pRepairCount = repairs.filter(
                    (r) => r.propertyId === p.id && r.status !== 'resolved'
                  ).length;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={s.propCard}
                      activeOpacity={0.9}
                      onPress={() => navigation.navigate('Portfolio', { propId: p.id })}
                    >
                      <ImageBackground source={{ uri: p.image }} style={s.propImg} resizeMode="cover">
                        <View style={s.propOverlay}>
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                            }}
                          >
                            <View style={s.propBadge}>
                              <Text style={s.propBadgeTxt}>
                                Officer: {(p.fieldOfficerName || 'Officer').split(' ')[0]}
                              </Text>
                            </View>
                            {pRepairCount > 0 && (
                              <View style={s.propRepairBadge}>
                                <Text style={s.propRepairBadgeTxt}>
                                  {pRepairCount} repair{pRepairCount !== 1 ? 's' : ''}
                                </Text>
                              </View>
                            )}
                          </View>
                          <View style={s.propBottomBox}>
                            <Text style={s.propName} numberOfLines={1}>
                              {p.name}
                            </Text>
                            <View
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                marginTop: 3,
                              }}
                            >
                              <Text style={s.propMeta} numberOfLines={1}>
                                {pUnits.length} houses · Caretaker:{' '}
                                {(p.caretakerName || 'Site').split(' ')[0]}
                              </Text>
                              {p.codePrefix && (
                                <Text style={s.propCodeTxt}>{p.codePrefix}</Text>
                              )}
                            </View>
                          </View>
                        </View>
                      </ImageBackground>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </ScrollView>
      )}

      <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
      <V3ExportsModal payload={exportsPayload} onClose={() => setExportsPayload(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },
  scroll: { padding: 14, paddingBottom: 32, gap: 14 },

  // Search
  searchBox: {
    height: 46,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A' },
  searchResultItem: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },

  // Hero Card — Architectural Emerald
  heroCard: {
    backgroundColor: '#0D6E4F',
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  heroEyebrow: { fontSize: 10.5, fontWeight: '800', color: '#34D399', letterSpacing: 0.8 },
  heroBig: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  heroSub: { fontSize: 11.5, color: 'rgba(255,255,255,0.75)' },
  heroMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.18)',
  },

  // Caretaker dark card
  obsidian: { backgroundColor: '#0B1526', borderRadius: 22, padding: 16, gap: 12 },
  obsEyebrow: { fontSize: 10.5, fontWeight: '800', color: '#34D399', letterSpacing: 0.8 },
  obsTitle: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  obsSub: { fontSize: 11.5, color: '#CBD5E1' },
  obsFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.14)',
  },
  obsSmallBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  obsSmallBtnTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },

  // Shared progress
  pctPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  pctPillTxt: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  progressTrack: {
    height: 9,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.18)',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 99 },
  mLabel: { fontSize: 10.5, color: 'rgba(255,255,255,0.65)', fontWeight: '600' },
  mVal: { fontSize: 13, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] },

  // Quick Actions
  quickGrid: { flexDirection: 'row', gap: 8 },
  quickTile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: { fontSize: 10.5, fontWeight: '800', color: '#0F172A', textAlign: 'center' },

  // Filter chips
  filterChip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: { backgroundColor: '#0D6E4F', borderColor: '#0D6E4F' },
  filterChipTxt: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  filterChipTxtActive: { color: '#FFFFFF' },

  // Action card (Needs Your Action)
  actionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  photoProofThumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slaBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#FEF3C7',
    alignSelf: 'flex-start',
  },
  slaTxt: { fontSize: 10.5, fontWeight: '800', color: '#B45309' },
  costBearerBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  costBearerTxt: { fontSize: 10.5, fontWeight: '700', color: '#475569' },
  approveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#0D6E4F',
  },
  approveBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  reviewBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewBtnText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  askBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  askBtnTxt: { fontSize: 12, fontWeight: '700', color: '#475569' },

  // Portfolio Health
  healthGrid: { flexDirection: 'row', gap: 8 },
  healthTile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  healthIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  healthVal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  healthLbl: { fontSize: 10, fontWeight: '600', color: '#64748B', textAlign: 'center', lineHeight: 13 },

  // Queue count badge (inline text badge)
  queueCountBadge: {
    fontSize: 12,
    fontWeight: '800',
    color: '#B45309',
  },

  // Section headers
  secHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  secHeading: { fontSize: 11.5, fontWeight: '800', color: '#475569', letterSpacing: 0.6 },
  linkTxt: { fontSize: 12, fontWeight: '800', color: '#0D6E4F' },

  // Cards
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  muted: { fontSize: 11.5, color: '#64748B', marginTop: 2 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconCircle: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  unitBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitBadgeTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },

  // Buttons
  btnGreen: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnGreenTxt: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  btnWhite: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnWhiteTxt: { color: '#0F172A', fontSize: 12.5, fontWeight: '800' },
  btnGreenSmall: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnGreenSmallTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },

  // Chips
  chipBlue: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  chipBlueTxt: { color: '#1D4ED8', fontSize: 11.5, fontWeight: '800' },
  chipGreen: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  chipGreenTxt: { color: '#065F46', fontSize: 11.5, fontWeight: '800' },
  chipDark: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  chipDarkTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  chipAmber: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  chipAmberTxt: { color: '#92400E', fontSize: 11.5, fontWeight: '800' },

  // Property carousel
  propCard: { width: 276, height: 170, borderRadius: 20, overflow: 'hidden', backgroundColor: '#0F172A' },
  propImg: { flex: 1 },
  propOverlay: {
    flex: 1,
    padding: 10,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(10,17,30,0.32)',
  },
  propBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(10,17,30,0.82)',
  },
  propBadgeTxt: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '700' },
  propRepairBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(234,88,12,0.90)',
  },
  propRepairBadgeTxt: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '700' },
  propBottomBox: { padding: 10, borderRadius: 14, backgroundColor: 'rgba(10,17,30,0.85)' },
  propName: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  propMeta: { color: '#CBD5E1', fontSize: 11, marginTop: 2 },
  propCodeTxt: { color: '#34D399', fontSize: 11, fontWeight: '800', marginLeft: 8 },
  navArrow: {
    width: 28,
    height: 28,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // PDF/Export button
  pdfGreenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#059669',
  },
  pdfGreenBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  viewSlipBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewSlipBtnTxt: { color: '#0F172A', fontSize: 11.5, fontWeight: '800' },

  // Value text
  valBold: { fontWeight: '800', color: '#0F172A' },
  valGreen: { fontWeight: '800', color: '#059669' },
  houseChipTxt: { fontSize: 11.5, fontWeight: '700', color: '#475569' },

  // Activity Inbox
  inboxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  inboxBackBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inboxEyebrow: { fontSize: 10.5, fontWeight: '800', color: '#0D6E4F', letterSpacing: 0.6 },
  inboxTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  inboxUnreadPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: '#FEF3C7',
  },
  inboxUnreadTxt: { fontSize: 11.5, fontWeight: '800', color: '#B45309' },
  inboxTabsRow: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  inboxTab: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 99,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inboxTabActive: { backgroundColor: '#0D6E4F' },
  inboxTabTxt: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  inboxTabTxtActive: { color: '#FFFFFF' },
  inboxItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  inboxItemIcon: {
    width: 42,
    height: 42,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inboxItemTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  inboxItemBody: { fontSize: 12, color: '#52606D', marginTop: 1 },
  inboxItemMeta: { fontSize: 11, color: '#94A3B8', marginTop: 2 },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0D6E4F',
    marginTop: 3,
  },
});
