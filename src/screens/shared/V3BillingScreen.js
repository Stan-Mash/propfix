import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, Keyboard, BackHandler,
} from 'react-native';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import { V3TopBar, StatusPill, fmtKES } from '../../components/V3Chrome';
import V3SideDrawer from '../../components/V3SideDrawer';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { computeV3UnitBilling } from '../../data/v3SeedData';
import { shareFieldOfficerHandoffPdf, openWhatsApp } from '../../utils/v3Exports';
import { tabularNums } from '../../theme';

// ─── Handoff status constants ─────────────────────────────────────────────────
const EMERALD = '#0D6E4F';

const CYCLE_TO_HANDOFF = {
  ready_to_export: 'Draft',
  shared_with_tenant: 'Shared with Tenant',
  exported_to_agent: 'Sent to Field Officer',
  acknowledged_by_agency: 'Acknowledged by Agency',
};

const HANDOFF_NEXT_CYCLE = {
  Draft: 'shared_with_tenant',
  'Shared with Tenant': 'exported_to_agent',
  'Sent to Field Officer': 'acknowledged_by_agency',
};

const HANDOFF_TONES = {
  Draft: 'neutral',
  'Shared with Tenant': 'warning',
  'Sent to Field Officer': 'warning',
  'Acknowledged by Agency': 'success',
};

const FILTER_CHIPS = [
  'All',
  'Draft',
  'Tenant Sent',
  'Officer Sent',
  'Acknowledged',
];
// Map display label → handoff status for filtering
const CHIP_TO_STATUS = {
  'All': 'All',
  'Draft': 'Draft',
  'Tenant Sent': 'Shared with Tenant',
  'Officer Sent': 'Sent to Field Officer',
  'Acknowledged': 'Acknowledged by Agency',
};

function getHandoffStatus(cycleStatus) {
  return CYCLE_TO_HANDOFF[cycleStatus] || 'Draft';
}

function officerInitials(name) {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function fmtKESAbbr(n) {
  const num = Number(n || 0);
  if (num >= 1_000_000) return `KES ${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `KES ${Math.round(num / 1_000)}K`;
  return fmtKES(num);
}

// ─── BillThread sub-screen ───────────────────────────────────────────────────
function BillThread({ prop, units, amount, month, handoffStatus, onBack }) {
  const [note, setNote] = useState('');
  const [notes, setNotes] = useState([]);
  const scrollRef = useRef(null);

  const occupiedCount = units.filter(u => u.occupancy !== 'vacant').length;

  const addNote = () => {
    const trimmed = note.trim();
    if (!trimmed) return;
    setNotes(prev => [...prev, trimmed]);
    setNote('');
    Keyboard.dismiss();
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  };

  return (
    <View style={s.root}>
      <V3TopBar
        title={`Water · ${month}`}
        subtitle={`HANDOFF THREAD · ${prop.codePrefix || prop.id}`}
        onBack={onBack}
      />

      <View style={s.threadRecordBar}>
        <StatusPill label={handoffStatus} tone={HANDOFF_TONES[handoffStatus]} dot />
        <Text style={[s.threadAmount, tabularNums]}>{amount}</Text>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={s.threadLog}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.threadDayDivider}>
          <Text style={s.threadDayText}>{month}</Text>
        </View>

        <View style={s.threadEntry}>
          <View style={s.threadAvatar}>
            <Text style={s.threadAvatarText}>{officerInitials(prop.caretakerName)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={s.threadMeta}>
              <Text style={s.threadSender}>{prop.caretakerName || 'Site Caretaker'}</Text>
              <Text style={s.threadTime}>Caretaker · On site</Text>
            </View>
            <View style={s.threadBubble}>
              <Text style={s.threadBubbleText}>
                Final meter readings recorded for {prop.name}.{' '}
                {occupiedCount} {occupiedCount === 1 ? 'unit' : 'units'} processed.
              </Text>
            </View>
          </View>
        </View>

        <View style={s.threadSystem}>
          <Feather name="file-text" size={13} color="#64748B" />
          <Text style={s.threadSystemText}>
            {'Handoff summary generated · '}
            <Text style={[s.threadSystemBold, tabularNums]}>{amount}</Text>
          </Text>
        </View>

        {notes.map((msg, i) => (
          <View key={`note-${i}`} style={[s.threadEntry, s.threadEntryMine]}>
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <View style={s.threadMeta}>
                <Text style={s.threadSender}>You</Text>
                <Text style={s.threadTime}>Just now</Text>
              </View>
              <View style={[s.threadBubble, s.threadBubbleMine]}>
                <Text style={[s.threadBubbleText, { color: '#fff' }]}>{msg}</Text>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={s.composer}>
        <View style={s.composerInputRow}>
          <TextInput
            style={s.composerInput}
            value={note}
            onChangeText={setNote}
            placeholder="Add handoff note..."
            placeholderTextColor="#94A3B8"
            onSubmitEditing={addNote}
            returnKeyType="send"
            multiline={false}
          />
          <TouchableOpacity style={s.composerSend} onPress={addNote} hitSlop={8} activeOpacity={0.8}>
            <Feather name="send" size={16} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={s.composerActions}>
          <TouchableOpacity style={s.composerActionBtn}>
            <Feather name="camera" size={15} color="#52606D" />
            <Text style={s.composerActionText}>Take Photo</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.composerActionBtn}>
            <Feather name="video" size={15} color="#52606D" />
            <Text style={s.composerActionText}>Record Video</Text>
          </TouchableOpacity>
          <Text style={s.composerMentionHint}>Record-attached</Text>
        </View>
      </View>
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────
const MONTHS = ['All Months', 'Dec 2026', 'Nov 2026', 'Oct 2026', 'Sep 2026', 'Aug 2026', 'Jul 2026', 'Jun 2026', 'May 2026', 'Apr 2026', 'Mar 2026'];

export default function V3BillingScreen({ navigation, route }) {
  const ws = useV3Workspace();
  const properties = useMemo(() => ws?.properties || [], [ws?.properties]);
  const allUnits = useMemo(() => ws?.units || ws?.allUnits || [], [ws?.units, ws?.allUnits]);
  const repairs = useMemo(() => ws?.repairs || [], [ws?.repairs]);
  const billingRuns = useMemo(() => ws?.billingRuns || [], [ws?.billingRuns]);
  const updateProperty = ws?.updateProperty;

  const globalPropId = ws?.globalPropId || 'all';
  const activeScopeLabel = globalPropId !== 'all'
    ? (ws?.allProperties || properties).find(p => p.id === globalPropId)?.name || 'Filtered'
    : null;

  const [subTab, setSubTab] = useState(route?.params?.openRepo ? 'archive' : 'handoffs');
  const [filter, setFilter] = useState('All');
  const [selectedMonth, setSelectedMonth] = useState('All Months');
  const [query, setQuery] = useState('');
  const [threadPropId, setThreadPropId] = useState(null);
  const [notice, setNotice] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [archiveMenuId, setArchiveMenuId] = useState(null);

  // Handle route param to open archive tab
  useEffect(() => {
    if (route?.params?.openRepo) {
      setSubTab('archive');
      navigation.setParams({ openRepo: null });
    }
  }, [route?.params?.openRepo]);

  const month = new Date().toLocaleDateString('en-KE', { month: 'long', year: 'numeric' });

  // Auto-dismiss notice after 3 seconds
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  // Android back: thread → handoffs, drawer close, then native
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (drawerOpen) { setDrawerOpen(false); return true; }
      if (threadPropId) { setThreadPropId(null); return true; }
      return false;
    });
    return () => sub.remove();
  }, [drawerOpen, threadPropId]);

  // Per-property billing totals (memoized)
  const propBillingMap = useMemo(() => {
    const map = {};
    properties.forEach(prop => {
      const propUnits = allUnits.filter(u => u.propertyId === prop.id);
      const occupiedUnits = propUnits.filter(u => u.occupancy !== 'vacant');
      const propRepairs = repairs.filter(r => r.propertyId === prop.id);
      const total = occupiedUnits.reduce(
        (sum, u) => sum + computeV3UnitBilling(u, prop, propRepairs).totalBillable,
        0
      );
      map[prop.id] = { total, occupiedUnits, propUnits, propRepairs };
    });
    return map;
  }, [properties, allUnits, repairs]);

  // Overview summary bar values
  const totalValue = useMemo(
    () => Object.values(propBillingMap).reduce((s, m) => s + m.total, 0),
    [propBillingMap]
  );
  const readyCount = properties.filter(p => getHandoffStatus(p.cycleStatus) !== 'Draft').length;
  const needsActionCount = properties.length - readyCount;

  // Visible bills after filter + search + global scope
  const visibleProps = useMemo(() => {
    return properties.filter(prop => {
      if (globalPropId !== 'all' && prop.id !== globalPropId) return false;
      const hs = getHandoffStatus(prop.cycleStatus);
      if (filter !== 'All' && hs !== (CHIP_TO_STATUS[filter] || filter)) return false;
      if (!query) return true;
      const q = query.toLowerCase();
      return [prop.name, prop.fieldOfficerName, prop.managingAgentName, prop.codePrefix]
        .filter(Boolean).join(' ').toLowerCase().includes(q);
    });
  }, [properties, filter, query, globalPropId]);

  // Advance handoff status (Draft → Shared → Sent → Acknowledged)
  // When advancing to 'Sent to Field Officer', generate PDF + CSV
  const advanceHandoff = useCallback(async (prop) => {
    const hs = getHandoffStatus(prop.cycleStatus);
    const nextCycle = HANDOFF_NEXT_CYCLE[hs];
    if (!nextCycle || !updateProperty) return;
    updateProperty(prop.id, { cycleStatus: nextCycle, lastExportedAt: 'Just now' });
    if (hs === 'Shared with Tenant') {
      const { occupiedUnits, propRepairs } = propBillingMap[prop.id] || {};
      if (occupiedUnits) {
        setNotice(`Generating PDF handoff for ${prop.name}...`);
        await shareFieldOfficerHandoffPdf({
          property: prop,
          units: occupiedUnits,
          repairs: propRepairs || [],
          period: month,
        });
      }
    }
    const toastMsg =
      hs === 'Draft'
        ? `Handoff for ${prop.name} shared with tenants.`
        : `${prop.name} handoff sent to ${prop.fieldOfficerName || 'Field Officer'}.`;
    setNotice(toastMsg);
  }, [updateProperty, propBillingMap, month]);

  // PDF export (wired to v3Exports shareFieldOfficerHandoffPdf)
  const exportPdf = useCallback(async (prop) => {
    const { occupiedUnits, propRepairs } = propBillingMap[prop.id] || {};
    if (!occupiedUnits) return;
    setNotice(`${prop.name} handoff PDF prepared.`);
    await shareFieldOfficerHandoffPdf({
      property: prop,
      units: occupiedUnits,
      repairs: propRepairs || [],
      period: month,
    });
  }, [propBillingMap, month]);

  // Thread sub-screen
  const threadProp = threadPropId ? properties.find(p => p.id === threadPropId) : null;
  if (threadProp) {
    const { occupiedUnits, total } = propBillingMap[threadProp.id] || {};
    return (
      <BillThread
        prop={threadProp}
        units={occupiedUnits || []}
        amount={fmtKES(total || 0)}
        month={month}
        handoffStatus={getHandoffStatus(threadProp.cycleStatus)}
        onBack={() => setThreadPropId(null)}
      />
    );
  }

  return (
    <View style={s.root}>
      <V3TopBar
        title="Bill handoffs"
        subtitle={`${month} · ${properties.length} properties`}
        onMenu={() => setDrawerOpen(true)}
        right={
          <TouchableOpacity
            style={s.exportBtn}
            onPress={() => setNotice('Portfolio handoff report prepared for export.')}
            activeOpacity={0.8}
          >
            <Feather name="download" size={13} color={EMERALD} />
            <Text style={s.exportBtnText}>Export</Text>
          </TouchableOpacity>
        }
      />

      {/* Sub-tab switcher */}
      <View style={s.subTabBar}>
        <TouchableOpacity
          style={[s.subTabBtn, subTab === 'handoffs' && s.subTabBtnActive]}
          onPress={() => setSubTab('handoffs')}
          activeOpacity={0.8}
        >
          <Text style={[s.subTabTxt, subTab === 'handoffs' && s.subTabTxtActive]}>
            Bill Handoffs
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.subTabBtn, subTab === 'readings' && s.subTabBtnActive]}
          onPress={() => navigation.navigate('BillingEntry')}
          activeOpacity={0.8}
        >
          <Text style={[s.subTabTxt, subTab === 'readings' && s.subTabTxtActive]}>
            Record Readings
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.subTabBtn, subTab === 'archive' && s.subTabBtnActive]}
          onPress={() => setSubTab('archive')}
          activeOpacity={0.8}
        >
          <Text style={[s.subTabTxt, subTab === 'archive' && s.subTabTxtActive]}>
            Past Bills
          </Text>
        </TouchableOpacity>
      </View>

      {/* Scope pill */}
      {activeScopeLabel && (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 6, backgroundColor: '#F0FDF4', borderBottomWidth: 1, borderBottomColor: '#BBF7D0', gap: 6 }}>
          <Feather name="filter" size={13} color="#059669" />
          <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: '#059669' }}>{activeScopeLabel}</Text>
          <TouchableOpacity onPress={() => ws.setGlobalPropId('all')}>
            <Feather name="x" size={15} color="#059669" />
          </TouchableOpacity>
        </View>
      )}

      {/* Month selector (shown for both handoffs and archive) */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipsScroll} contentContainerStyle={s.chipsRow}>
        {MONTHS.map(m => (
          <TouchableOpacity
            key={m}
            style={[s.chip, selectedMonth === m && s.chipActive]}
            onPress={() => setSelectedMonth(m)}
            activeOpacity={0.7}
          >
            <Text style={[s.chipText, selectedMonth === m && s.chipTextActive]} numberOfLines={1}>{m}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {subTab === 'handoffs' && (<>
      {/* Search */}
      <View style={s.searchRow}>
        <Feather name="search" size={15} color="#94A3B8" />
        <TextInput
          style={s.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Search property, officer or handoff ID"
          placeholderTextColor="#94A3B8"
          returnKeyType="search"
        />
        {!!query && (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={8}>
            <Feather name="x" size={14} color="#94A3B8" />
          </TouchableOpacity>
        )}
      </View>

      {/* 5-chip status filter bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.chipsScroll}
        contentContainerStyle={s.chipsRow}
      >
        {FILTER_CHIPS.map(chip => (
          <TouchableOpacity
            key={chip}
            style={[s.chip, filter === chip && s.chipActive]}
            onPress={() => setFilter(chip)}
            activeOpacity={0.7}
          >
            <Text style={[s.chipText, filter === chip && s.chipTextActive]} numberOfLines={1}>
              {chip}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Handoff Overview summary bar */}
      <View style={s.overview}>
        <View style={s.overviewCell}>
          <Text style={s.overviewLabel}>READY</Text>
          <Text style={[s.overviewValue, tabularNums]}>
            {readyCount} / {properties.length}
          </Text>
          <Text style={s.overviewSub}>properties</Text>
        </View>
        <View style={[s.overviewCell, s.overviewCellMid]}>
          <Text style={s.overviewLabel}>HANDOFF VALUE</Text>
          <Text style={[s.overviewValue, tabularNums]}>{fmtKESAbbr(totalValue)}</Text>
          <Text style={s.overviewSub}>oversight only</Text>
        </View>
        <View style={s.overviewCell}>
          <Text style={s.overviewLabel}>NEEDS ACTION</Text>
          <Text style={[s.overviewValue, tabularNums]}>{needsActionCount}</Text>
          <Text style={s.overviewSub}>drafts & readings</Text>
        </View>
      </View>

      {/* Action notice toast */}
      {!!notice && (
        <View style={s.actionNotice}>
          <Feather name="check-circle" size={14} color={EMERALD} />
          <Text style={s.actionNoticeText} numberOfLines={2}>{notice}</Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Table header */}
        <View style={s.tableHead}>
          <Text style={s.tableHeadLeft}>PROPERTY / READING</Text>
          <Text style={s.tableHeadRight}>AMOUNT</Text>
        </View>

        {visibleProps.map(prop => {
          const hs = getHandoffStatus(prop.cycleStatus);
          const { total, occupiedUnits } = propBillingMap[prop.id] || { total: 0, occupiedUnits: [] };
          const occupiedCount = (occupiedUnits || []).length;
          const prevReading = prop.masterWaterPrev || 0;
          const currReading = prop.masterWaterCurr || 0;
          const usage = (currReading - prevReading) + (prop.tankerUnits || 0);
          const initials = officerInitials(prop.fieldOfficerName);
          const nextCycle = HANDOFF_NEXT_CYCLE[hs];
          const advanceLabel = hs === 'Draft' ? 'Share' : 'Hand off';

          return (
            <View key={prop.id} style={s.billRow}>
              {/* Title row */}
              <View style={s.billRowTitle}>
                <View style={s.utilityMark}>
                  <Feather name="droplet" size={16} color={EMERALD} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.billPropName} numberOfLines={1}>{prop.name}</Text>
                  <Text style={s.billPropSub} numberOfLines={1}>
                    Water · {month} · <Text style={tabularNums}>{occupiedCount}</Text> units
                  </Text>
                </View>
                <Text style={[s.billAmount, tabularNums]}>{fmtKES(total)}</Text>
              </View>

              {/* Paybill + Account reference */}
              {(prop.paybillNumber || prop.collectionPaybill) && (
                <View style={{ paddingHorizontal: 14, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Feather name="credit-card" size={12} color="#64748B" />
                  <Text style={[{ fontSize: 11.5, color: '#475569', fontWeight: '600' }, tabularNums]}>
                    Paybill {prop.paybillNumber || prop.collectionPaybill}
                  </Text>
                  {(prop.blockCode || prop.codePrefix) && (
                    <Text style={[{ fontSize: 11.5, color: '#475569' }, tabularNums]}>
                      {'· Account '}
                      <Text style={{ fontWeight: '700', color: '#0F172A' }}>{prop.blockCode || prop.codePrefix}-[unit code]</Text>
                    </Text>
                  )}
                </View>
              )}

              {/* Reading block */}
              <View style={s.readingBlock}>
                <Text style={s.readingLabel}>READING</Text>
                <Text style={[s.readingValue, tabularNums]}>
                  {prevReading.toLocaleString('en-KE')} → {currReading.toLocaleString('en-KE')} units
                </Text>
                <Text style={[s.readingUsage, tabularNums]}>
                  {usage.toLocaleString('en-KE')} units used
                </Text>
              </View>

              {/* Field officer block */}
              <View style={s.officerRow}>
                <View style={s.officerAvatar}>
                  <Text style={s.officerAvatarText}>{initials}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.officerLabel}>FIELD OFFICER</Text>
                  <Text style={s.officerName} numberOfLines={1}>
                    {prop.fieldOfficerName || 'Unassigned'}{prop.managingAgentName ? ` · ${prop.managingAgentName}` : ''}
                  </Text>
                </View>
              </View>

              {/* Footer: status pill + actions */}
              <View style={s.billRowFooter}>
                <StatusPill label={hs} tone={HANDOFF_TONES[hs]} dot />
                <View style={s.billActions}>
                  <TouchableOpacity
                    style={s.billActionIcon}
                    onPress={() => setThreadPropId(prop.id)}
                    hitSlop={8}
                    activeOpacity={0.7}
                    accessibilityLabel={`Open handoff thread for ${prop.name}`}
                  >
                    <Feather name="message-circle" size={16} color="#52606D" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={s.billActionPdf}
                    onPress={() => exportPdf(prop)}
                    activeOpacity={0.8}
                  >
                    <Text style={s.billActionPdfText}>PDF</Text>
                  </TouchableOpacity>
                  {hs === 'Shared with Tenant' && prop.agentPhone && (
                    <TouchableOpacity
                      style={[s.advanceBtn, { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#6EE7B7' }]}
                      onPress={() => openWhatsApp(prop.agentPhone, `${prop.name} billing handoff for ${month} is ready. Please acknowledge. — Cantor`)}
                      activeOpacity={0.8}
                    >
                      <FontAwesome5 name="whatsapp" size={12} color="#25D366" />
                      <Text style={[s.advanceBtnText, { color: '#059669', marginLeft: 4 }]}>WA</Text>
                    </TouchableOpacity>
                  )}
                  {!!nextCycle && (
                    <TouchableOpacity
                      style={s.advanceBtn}
                      onPress={() => advanceHandoff(prop)}
                      activeOpacity={0.8}
                    >
                      <Text style={s.advanceBtnText}>{advanceLabel}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>
          );
        })}

        {!visibleProps.length && (
          <View style={s.emptyState}>
            <Feather name="inbox" size={24} color="#94A3B8" />
            <Text style={s.emptyStateText}>No handoffs match this search and status.</Text>
          </View>
        )}
      </ScrollView>
      </>)}

      {subTab === 'archive' && (
        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
            <Feather name="archive" size={15} color="#64748B" />
            <Text style={{ marginLeft: 6, fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Past Bills Archive</Text>
            <Text style={{ marginLeft: 6, fontSize: 11.5, color: '#64748B' }}>
              {selectedMonth !== 'All Months' ? `· ${selectedMonth}` : '· All periods'}
            </Text>
          </View>
          {billingRuns
            .filter(run => selectedMonth === 'All Months' || (run.period && run.period.includes && run.period.includes(selectedMonth)))
            .filter(run => globalPropId === 'all' || run.propertyId === globalPropId)
            .length === 0 ? (
            <View style={s.emptyState}>
              <Feather name="archive" size={24} color="#94A3B8" />
              <Text style={s.emptyStateText}>No archived bills found for this period.</Text>
            </View>
          ) : (
            billingRuns
              .filter(run => selectedMonth === 'All Months' || (run.period && run.period.includes && run.period.includes(selectedMonth)))
              .filter(run => globalPropId === 'all' || run.propertyId === globalPropId)
              .map((run, idx) => {
                const prop = properties.find(p => p.id === run.propertyId);
                const runKey = run.id || `${run.propertyId}_${idx}`;
                return (
                  <View key={runKey} style={s.billRow}>
                    <View style={s.billRowTitle}>
                      <View style={s.utilityMark}>
                        <Feather name="archive" size={14} color={EMERALD} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.billPropName} numberOfLines={1}>{prop?.name || run.propertyId}</Text>
                        <Text style={[s.billPropSub, tabularNums]}>{run.period || '—'}</Text>
                      </View>
                      <Text style={[s.billAmount, tabularNums]}>{run.totalAmount ? fmtKES(run.totalAmount) : '—'}</Text>
                      <TouchableOpacity
                        style={{ padding: 8, marginLeft: 4 }}
                        onPress={() => setArchiveMenuId(id => id === runKey ? null : runKey)}
                        hitSlop={6}
                      >
                        <Feather name="more-vertical" size={16} color="#64748B" />
                      </TouchableOpacity>
                    </View>
                    {archiveMenuId === runKey && (
                      <View style={{ marginHorizontal: 14, marginBottom: 8, borderRadius: 8, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden' }}>
                        <TouchableOpacity
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' }}
                          onPress={() => {
                            setArchiveMenuId(null);
                            if (prop) {
                              const { occupiedUnits, propRepairs } = propBillingMap[prop.id] || {};
                              shareFieldOfficerHandoffPdf({ property: prop, units: occupiedUnits || [], repairs: propRepairs || [], period: run.period || month });
                            }
                          }}
                        >
                          <Feather name="share-2" size={15} color="#0D6E4F" />
                          <Text style={{ fontSize: 13, fontWeight: '600', color: '#0F172A' }}>Re-share PDF</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}
                          onPress={() => {
                            setArchiveMenuId(null);
                            if (prop) openWhatsApp(prop.agentPhone || '', `${prop.name} — ${run.period || '—'} archived bill. Total: ${run.totalAmount ? fmtKES(run.totalAmount) : '—'}`);
                          }}
                        >
                          <FontAwesome5 name="whatsapp" size={15} color="#25D366" />
                          <Text style={{ fontSize: 13, fontWeight: '600', color: '#0F172A' }}>WhatsApp Summary</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                    {(prop?.paybillNumber || prop?.collectionPaybill) && (
                      <View style={{ paddingHorizontal: 14, paddingVertical: 4, flexDirection: 'row', gap: 6 }}>
                        <Feather name="credit-card" size={11} color="#64748B" />
                        <Text style={[{ fontSize: 11, color: '#475569', fontWeight: '600' }, tabularNums]}>
                          Paybill {prop.paybillNumber || prop.collectionPaybill}
                          {(prop.blockCode || prop.codePrefix) ? ` · Code ${prop.blockCode || prop.codePrefix}` : ''}
                        </Text>
                      </View>
                    )}
                    {run.unitsCount != null && (
                      <View style={s.readingBlock}>
                        <Text style={s.readingLabel}>UNITS BILLED</Text>
                        <Text style={[s.readingValue, tabularNums]}>{run.unitsCount} occupied units</Text>
                      </View>
                    )}
                  </View>
                );
              })
          )}
        </ScrollView>
      )}

      <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },
  scroll: { padding: 14, gap: 10, paddingBottom: 48 },

  // Sub-tab switcher
  subTabBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingTop: 8,
    gap: 4,
  },
  subTabBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  subTabBtnActive: { borderBottomColor: EMERALD },
  subTabTxt: { fontSize: 13, fontWeight: '700', color: '#64748B' },
  subTabTxtActive: { color: EMERALD },

  // Export button
  exportBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10,
    backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#A7F3D0',
  },
  exportBtnText: { fontSize: 12, fontWeight: '700', color: EMERALD },

  // Search
  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 14, marginTop: 10, marginBottom: 2,
    paddingHorizontal: 12, height: 42,
    borderRadius: 10, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0',
  },
  searchInput: { flex: 1, fontSize: 13.5, color: '#0F172A', padding: 0 },

  // Filter chips
  chipsScroll: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  chipsRow: { paddingHorizontal: 14, paddingVertical: 10, gap: 8, flexDirection: 'row', alignItems: 'center' },
  chip: {
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, minHeight: 44,
    justifyContent: 'center',
    backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0',
  },
  chipActive: { backgroundColor: EMERALD, borderColor: EMERALD },
  chipText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#fff' },

  // Handoff Overview summary bar
  overview: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
    paddingVertical: 12, paddingHorizontal: 14,
  },
  overviewCell: { flex: 1, alignItems: 'center', gap: 2 },
  overviewCellMid: {
    borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#E2E8F0',
  },
  overviewLabel: {
    fontSize: 9, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5, textTransform: 'uppercase',
  },
  overviewValue: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  overviewSub: { fontSize: 10, color: '#64748B' },

  // Action notice toast
  actionNotice: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 14, marginTop: 8,
    padding: 10, borderRadius: 10,
    backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0',
  },
  actionNoticeText: { flex: 1, fontSize: 12.5, fontWeight: '600', color: '#065F46' },

  // Table header
  tableHead: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingVertical: 2,
  },
  tableHeadLeft: { fontSize: 10, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5 },
  tableHeadRight: { fontSize: 10, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5 },

  // Bill row card
  billRow: {
    backgroundColor: '#fff', borderRadius: 16,
    borderWidth: 1, borderColor: '#E2E8F0', padding: 14, gap: 10,
  },
  billRowTitle: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  utilityMark: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#A7F3D0',
    alignItems: 'center', justifyContent: 'center',
  },
  billPropName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  billPropSub: { fontSize: 11.5, color: '#52606D', marginTop: 2 },
  billAmount: { fontSize: 16, fontWeight: '800', color: '#0F172A', textAlign: 'right' },

  // Reading block
  readingBlock: {
    gap: 2, paddingTop: 8,
    borderTopWidth: 1, borderTopColor: '#F1F5F9',
  },
  readingLabel: { fontSize: 9, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5 },
  readingValue: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  readingUsage: { fontSize: 11.5, color: '#52606D' },

  // Field officer block
  officerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  officerAvatar: {
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0',
    alignItems: 'center', justifyContent: 'center',
  },
  officerAvatarText: { fontSize: 11, fontWeight: '800', color: '#475569' },
  officerLabel: { fontSize: 9, fontWeight: '800', color: '#94A3B8', letterSpacing: 0.5 },
  officerName: { fontSize: 12.5, fontWeight: '600', color: '#0F172A', marginTop: 1 },

  // Bill row footer
  billRowFooter: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9',
  },
  billActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  billActionIcon: {
    width: 34, height: 34, borderRadius: 8,
    backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0',
    alignItems: 'center', justifyContent: 'center',
  },
  billActionPdf: {
    paddingHorizontal: 12, height: 34, borderRadius: 8,
    backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0',
    alignItems: 'center', justifyContent: 'center',
  },
  billActionPdfText: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  advanceBtn: {
    paddingHorizontal: 14, height: 34, borderRadius: 8,
    backgroundColor: EMERALD, alignItems: 'center', justifyContent: 'center',
  },
  advanceBtnText: { fontSize: 12.5, fontWeight: '700', color: '#fff' },

  // Empty state
  emptyState: { alignItems: 'center', paddingVertical: 32, gap: 8 },
  emptyStateText: { fontSize: 13.5, color: '#94A3B8', textAlign: 'center' },

  // ── BillThread ──────────────────────────────────────────────────────────────
  threadRecordBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 10,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E2E8F0',
  },
  threadAmount: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  threadLog: { padding: 14, gap: 12, paddingBottom: 24 },
  threadDayDivider: { alignItems: 'center', paddingVertical: 4 },
  threadDayText: { fontSize: 11, fontWeight: '600', color: '#94A3B8' },
  threadEntry: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  threadEntryMine: { justifyContent: 'flex-end' },
  threadAvatar: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0',
    alignItems: 'center', justifyContent: 'center',
  },
  threadAvatarAgency: { backgroundColor: '#F0FDF4', borderColor: '#A7F3D0' },
  threadAvatarText: { fontSize: 11, fontWeight: '800', color: '#475569' },
  threadMeta: { flexDirection: 'row', gap: 6, alignItems: 'center', marginBottom: 4 },
  threadSender: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  threadTime: { fontSize: 11, color: '#94A3B8' },
  threadBubble: {
    backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10,
    borderWidth: 1, borderColor: '#E2E8F0',
  },
  threadBubbleMine: { backgroundColor: EMERALD, borderColor: EMERALD },
  threadBubbleText: { fontSize: 13, color: '#0F172A', lineHeight: 18 },
  threadSystem: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 6, paddingHorizontal: 12,
    backgroundColor: '#F8FAFC', borderRadius: 8, alignSelf: 'center',
  },
  threadSystemText: { fontSize: 11.5, color: '#64748B' },
  threadSystemBold: { fontWeight: '700', color: '#0F172A' },

  // Composer
  composer: {
    backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#E2E8F0',
    padding: 12, gap: 8,
  },
  composerInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  composerInput: {
    flex: 1, height: 42, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC', paddingHorizontal: 12,
    fontSize: 13.5, color: '#0F172A',
  },
  composerSend: {
    width: 42, height: 42, borderRadius: 10, backgroundColor: EMERALD,
    alignItems: 'center', justifyContent: 'center',
  },
  composerActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  composerActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  composerActionText: { fontSize: 12, fontWeight: '600', color: '#52606D' },
  composerMentionHint: { fontSize: 11, color: '#94A3B8', marginLeft: 'auto' },
});
