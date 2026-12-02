import React, { useMemo, useState, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ImageBackground,
  StyleSheet,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { StatusPill } from '../../components/V3Chrome';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { computeV3UnitBilling, fmtKES } from '../../data/v3SeedData';
import { dialPhone, openWhatsApp } from '../../utils/v3Exports';
import V3TopBar, { ScopePicker } from '../../components/V3TopBar';
import V3SideDrawer from '../../components/V3SideDrawer';
import V3ExportsModal from '../../components/V3ExportsModal';

export default function V3HomeScreen({ navigation }) {
  const ws = useV3Workspace();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [exportsPayload, setExportsPayload] = useState(null);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [scopePickerOpen, setScopePickerOpen] = useState(false);
  const [activeScope, setActiveScope] = useState('all');
  const carouselRef = useRef(null);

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
    markOccupancySent,
  } = ws;

  const period = 'November 2026';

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
              <View style={s.obsidian}>
                <Text style={s.obsEyebrow}>NOVEMBER MONTHLY TASKS</Text>
                <Text style={s.obsTitle}>{site.name}</Text>
                <Text style={s.obsSub}>
                  Field Officer: {site.fieldOfficerName} ({site.managingAgentName})
                </Text>

                <View style={s.rowGap}>
                  <TouchableOpacity
                    style={[s.btnGreen, { flex: 1 }]}
                    onPress={() => navigation.navigate('Bills')}
                  >
                    <MaterialIcons name="receipt-long" size={17} color="#FFFFFF" />
                    <Text style={s.btnGreenTxt}>Water & Bills</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.btnWhite, { flex: 1 }]}
                    onPress={() => navigation.navigate('Maintenance', { openNew: true })}
                  >
                    <MaterialIcons name="photo-camera" size={17} color="#059669" />
                    <Text style={s.btnWhiteTxt}>Report Repair</Text>
                  </TouchableOpacity>
                </View>

                <View style={s.obsFooter}>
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
                </View>
              </View>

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
                            openWhatsApp(
                              u.tenantPhone,
                              `Hello ${u.tenantName}, your November water & charges bill for House ${u.unitCode} is ${fmtKES(b.totalBillable)}. Paybill ${site.collectionPaybill}, Account ${site.codePrefix}-${u.unitCode}.`
                            );
                          }}
                        >
                          <MaterialIcons name="chat" size={13} color="#065F46" />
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
  const approvedSpend = quotations
    .filter((q) => q.status === 'approved' && q.costBearer !== 'tenant_recharge')
    .reduce((sum, q) => sum + (Number(q.grandTotal) || 0), 0);
  const budget = Number(contacts.monthlyMaintenanceBudget) || 120000;
  const budgetPct = budget > 0 ? Math.min(100, Math.round((approvedSpend / budget) * 100)) : 0;
  const pendingQuotes = quotations.filter((q) => q.status === 'pending');
  const pendingQuotesTotal = pendingQuotes.reduce((sum, q) => sum + (Number(q.grandTotal) || 0), 0);
  const sentToAccountantTotal = quotations
    .filter((q) => q.accountantStatus !== 'not_sent')
    .reduce((sum, q) => sum + (Number(q.grandTotal) || 0), 0);
  const warrantyAlerts = repairs.filter((r) => r.warrantyClaimAlert && r.status !== 'resolved');
  const signOffRepairs = repairs.filter((r) => r.status === 'pending_signoff');
  const needsActionCount = pendingQuotes.length + warrantyAlerts.length + signOffRepairs.length;
  const menuBadge = needsActionCount;

  const scopeScopes = [
    { key: 'all', label: 'All properties' },
    ...properties.map((p) => ({ key: p.id, label: p.name })),
  ];
  const activeScopeLabel =
    activeScope === 'all'
      ? 'All properties'
      : (properties.find((p) => p.id === activeScope)?.name ?? 'All properties');

  return (
    <View style={s.root}>
      <V3TopBar
        scopeLabel={activeScopeLabel}
        onScopePicker={() => setScopePickerOpen(true)}
        menuBadge={menuBadge}
        onMenuPress={() => setDrawerOpen(true)}
        onProfilePress={() => navigation.navigate('PersonalProfile')}
        onNotification={() => navigation.navigate('Activity')}
        notifCount={needsActionCount}
      />
      <ScopePicker
        visible={scopePickerOpen}
        scopes={scopeScopes}
        activeScope={activeScope}
        onSelect={setActiveScope}
        onClose={() => setScopePickerOpen(false)}
      />

      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        {/* Quick Find */}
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
                        <MaterialIcons name="chat" size={13} color="#065F46" />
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

        {/* Executive Spend Hero */}
        <View style={s.obsidian}>
          <View style={s.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={s.obsEyebrow}>APPROVED REPAIRS SPEND · NOV 2026</Text>
              <Text style={s.obsBig}>{fmtKES(approvedSpend)}</Text>
              <Text style={s.obsSub}>Monthly repair budget: {fmtKES(budget)}</Text>
            </View>
            <View style={s.pctPill}>
              <Text style={s.pctPillTxt}>{budgetPct}% used</Text>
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
          <View style={s.obsMetrics}>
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

        {/* 4 Quick Actions */}
        <View style={s.quickGrid}>
          {[
            {
              label: 'New Repair',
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
              label: 'All Bills',
              icon: 'receipt-long',
              tint: '#0F172A',
              onPress: () => navigation.navigate('Bills', { openRepo: true }),
            },
            {
              label: 'Add Property',
              icon: 'domain-add',
              tint: '#B45309',
              onPress: () => navigation.navigate('Portfolio', { openWizard: true }),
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

        {/* Monthly Bills -> Field Officer */}
        {properties.length > 0 && (
          <View style={{ gap: 8 }}>
            <View style={s.secHeader}>
              <Text style={s.secHeading}>MONTHLY BILLS → FIELD OFFICER</Text>
              <TouchableOpacity onPress={() => navigation.navigate('Bills')}>
                <Text style={s.linkTxt}>All Houses</Text>
              </TouchableOpacity>
            </View>
            {properties.map((prop) => {
              const pUnits = units.filter((u) => u.propertyId === prop.id);
              const total = pUnits.reduce(
                (sum, u) => sum + computeV3UnitBilling(u, prop, repairs).totalBillable,
                0
              );
              const exported = prop.cycleStatus === 'exported_to_agent';
              return (
                <View key={prop.id} style={[s.card, s.rowBetween, { alignItems: 'center' }]}>
                  <View style={{ flex: 1, marginRight: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <Text style={[s.cardTitle, { flex: 1 }]} numberOfLines={1}>
                        {prop.name}
                      </Text>
                      <StatusPill
                        label={exported ? 'Sent' : 'Ready'}
                        tone={exported ? 'success' : 'warning'}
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
          </View>
        )}

        {/* Tenant Vacate Notices & Move-Ins */}
        {occupancyEvents.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text style={s.secHeading}>
              TENANT VACATE NOTICES & MOVE-INS ({occupancyEvents.length})
            </Text>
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
              );
            })}
          </View>
        )}

        {/* Needs Your Action */}
        {needsActionCount > 0 && (
          <View style={{ gap: 8 }}>
            <Text style={s.secHeading}>NEEDS YOUR ACTION ({needsActionCount})</Text>

            {pendingQuotes.map((q) => (
              <TouchableOpacity
                key={q.id}
                style={s.card}
                onPress={() => navigation.navigate('QuotesTab', { quoteId: q.id })}
                activeOpacity={0.85}
              >
                <View style={[s.rowGap, { marginBottom: 7 }]}>
                  <StatusPill label="Approve Quote" tone="warning" dot />
                  <Text style={s.refNumTxt}>{q.refNumber}</Text>
                </View>
                <View style={s.rowBetween}>
                  <Text style={[s.cardTitle, { flex: 1, marginRight: 10 }]} numberOfLines={2}>
                    {q.title || q.jobDescription || 'Quote'}
                  </Text>
                  <View style={s.reviewBtn}>
                    <Text style={s.reviewBtnText}>Review</Text>
                  </View>
                </View>
                <Text style={[s.muted, { marginTop: 4 }]}>
                  {fmtKES(Number(q.grandTotal) || 0)} · {q.vendorName}
                </Text>
              </TouchableOpacity>
            ))}

            {warrantyAlerts.map((r) => (
              <TouchableOpacity
                key={r.id}
                style={s.card}
                onPress={() => navigation.navigate('Maintenance', { repairId: r.id })}
                activeOpacity={0.85}
              >
                <View style={[s.rowGap, { marginBottom: 7 }]}>
                  <StatusPill label="Warranty Alert" tone="warning" dot />
                </View>
                <View style={s.rowBetween}>
                  <Text style={[s.cardTitle, { flex: 1, marginRight: 10 }]} numberOfLines={2}>
                    {r.title || r.issueDescription || r.description || 'Warranty Issue'}
                  </Text>
                  <MaterialIcons name="chevron-right" size={20} color="#64748B" />
                </View>
                <Text style={[s.muted, { marginTop: 4 }]}>
                  {r.propertyName || ''} · Warranty claim raised
                </Text>
              </TouchableOpacity>
            ))}

            {signOffRepairs.map((r) => (
              <TouchableOpacity
                key={r.id}
                style={s.card}
                onPress={() => navigation.navigate('Maintenance', { repairId: r.id })}
                activeOpacity={0.85}
              >
                <View style={[s.rowGap, { marginBottom: 7 }]}>
                  <StatusPill label="After-Photo Ready" tone="info" dot />
                </View>
                <View style={s.rowBetween}>
                  <Text style={[s.cardTitle, { flex: 1, marginRight: 10 }]} numberOfLines={2}>
                    {r.title || r.issueDescription || r.description || 'Repair'}
                  </Text>
                  <MaterialIcons name="chevron-right" size={20} color="#64748B" />
                </View>
                <Text style={[s.muted, { marginTop: 4 }]}>
                  {r.propertyName || ''} · Check photos & close job
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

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

      <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
      <V3ExportsModal payload={exportsPayload} onClose={() => setExportsPayload(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, paddingBottom: 32, gap: 14 },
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
  obsidian: { backgroundColor: '#0B1526', borderRadius: 22, padding: 16, gap: 12 },
  obsEyebrow: { fontSize: 10.5, fontWeight: '800', color: '#34D399', letterSpacing: 0.8 },
  obsTitle: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  obsBig: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  obsSub: { fontSize: 11.5, color: '#CBD5E1' },
  pctPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  pctPillTxt: { fontSize: 11.5, fontWeight: '800', color: '#34D399' },
  progressTrack: {
    height: 9,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 99 },
  obsMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  mLabel: { fontSize: 10.5, color: '#94A3B8', fontWeight: '600' },
  mVal: { fontSize: 13, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] },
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
  quickLabel: { fontSize: 11, fontWeight: '800', color: '#0F172A' },
  secHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  secHeading: { fontSize: 11.5, fontWeight: '800', color: '#475569', letterSpacing: 0.6 },
  linkTxt: { fontSize: 12, fontWeight: '800', color: '#059669' },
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
  valBold: { fontWeight: '800', color: '#0F172A' },
  valGreen: { fontWeight: '800', color: '#059669' },
  houseChipTxt: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  refNumTxt: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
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
  reviewBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: '#0F172A' },
  reviewBtnText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
});
