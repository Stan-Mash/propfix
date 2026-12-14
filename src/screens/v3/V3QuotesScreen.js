import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  StyleSheet,
  Dimensions,
  BackHandler,
} from 'react-native';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { fmtKES } from '../../data/v3SeedData';
import { openWhatsApp } from '../../utils/v3Exports';
import V3TopBar from '../../components/V3TopBar';
import V3SideDrawer from '../../components/V3SideDrawer';
import V3ExportsModal from '../../components/V3ExportsModal';
import { StatusPill } from '../../components/V3Chrome';
import { tabularNums } from '../../theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import V3ConversationThread from '../../components/V3ConversationThread';
import { approvalStamp, requestApproval, needsEscalation } from '../../utils/v3Budget';
import V3FundsTracker, { sendQuoteToAccountant } from '../../components/V3FundsTracker';
import { FUNDS_STAGES, getFundsStage } from '../../utils/v3Labels';

const { height: SH } = Dimensions.get('window');

const AVATAR_COLORS = ['#0D6E4F', '#B45309', '#1E40AF', '#7C3AED', '#BE185D', '#065F46', '#92400E'];
function InitialsAvatar({ name, size = 34 }) {
  const initials = (name || '?').split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const colorIdx = [...(name || '')].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_COLORS.length;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: AVATAR_COLORS[colorIdx], alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontSize: size * 0.38, fontWeight: '800' }}>{initials}</Text>
    </View>
  );
}

// --- Inline Toast -------------------------------------------------------------
function Toast({ msg }) {
  if (!msg) return null;
  return (
    <View style={s.toast}>
      <MaterialIcons name="check-circle" size={15} color="#ECFDF5" />
      <Text style={s.toastTxt}>{msg}</Text>
    </View>
  );
}

export default function V3QuotesScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const ws = useV3Workspace();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tab, setTab] = useState('pending');
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [toast, setToast] = useState('');
  const [askQuote, setAskQuote] = useState(null);
  const [askNoteQ, setAskNoteQ] = useState('');

  // Export modal state
  const [exportPayload, setExportPayload] = useState(null);

  // New quote form state
  const [qPropId, setQPropId] = useState('');
  const [qUnit, setQUnit] = useState('');
  const [qTitle, setQTitle] = useState('');
  const [qVendor, setQVendor] = useState('');
  const [qKra, setQKra] = useState('');
  const [qPayout, setQPayout] = useState('M-Pesa Till ');
  const [qAmt, setQAmt] = useState('');
  const [qEtims, setQEtims] = useState(true);
  const [qBearer, setQBearer] = useState('landlord_opex');
  const [linkedWorkOrderNo, setLinkedWorkOrderNo] = useState('');

  // -- Toast helper ----------------------------------------------------------
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  // -- onMarkSentToAccountant ------------------------------------------------
  const markSentToAccountant = (qid) => {
    ws.updateQuote(qid, {
      accountantStatus: 'sent_to_accountant',
      accountantSentAt: `${new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' })}, ${new Date().toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })}`,
    });
  };

  // -- Open V3ExportsModal helper --------------------------------------------
  const openVoucher = (q) => {
    setExportPayload({
      kind: 'accountant_voucher',
      quotation: q,
      contacts: ws.contacts,
      onMarkedSentToAccountant: markSentToAccountant,
    });
  };

  // -- Route param handling --------------------------------------------------
  useEffect(() => {
    const params = route?.params || {};

    if (params.quoteId) {
      setSelectedId(params.quoteId);
      navigation.setParams({ quoteId: null });
    }

    if (params.openNew) {
      // Pre-fill form from repair deep-link
      setQPropId(params.propertyId || (ws.properties[0]?.id ?? ''));
      setQUnit(params.unitOrArea || 'House A1');
      setQTitle(params.title || '');
      setLinkedWorkOrderNo(params.workOrderNo || '');
      setNewOpen(true);
      navigation.setParams({ openNew: null, propertyId: null, unitOrArea: null, title: null, workOrderNo: null });
    }
  }, [route?.params?.quoteId, route?.params?.openNew]);

  // Initialise property picker default on mount
  useEffect(() => {
    if (!qPropId && ws.properties.length > 0) {
      setQPropId(ws.properties[0].id);
    }
  }, [ws.properties]);

  // Android back: close detail view before native back
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (askQuote) { setAskQuote(null); setAskNoteQ(''); return true; }
      if (selectedId) { setSelectedId(null); setRejectOpen(false); setRejectReason(''); return true; }
      if (newOpen) { setNewOpen(false); return true; }
      if (drawerOpen) { setDrawerOpen(false); return true; }
      return false;
    });
    return () => sub.remove();
  }, [askQuote, selectedId, newOpen, drawerOpen]);

  const canDecide = ws.role === 'landlord' || ws.role === 'manager';

  // -- Approve helper --------------------------------------------------------
  const approve = (id) => {
    const q = ws.quotations.find((x) => x.id === id);
    requestApproval(ws, q, () => {
      ws.updateQuote(id, { status: 'approved', approvedBy: ws.actorName, ...approvalStamp(ws.role) });
      showToast('Quotation approved. Send it to the Accountant to start funds tracking.');
    });
  };

  // -- Selected quote --------------------------------------------------------
  const selected = ws.quotations.find((q) => q.id === selectedId);

  // -- Counts ----------------------------------------------------------------
  const counts = {
    pending: ws.quotations.filter((q) => q.status === 'pending').length,
    approved: ws.quotations.filter((q) => q.status === 'approved').length,
    rejected: ws.quotations.filter((q) => q.status === 'rejected').length,
  };

  const pendingBadge = counts.pending;
  const pendingExposure = ws.quotations.filter(q => q.status === 'pending').reduce((sum, q) => sum + (q.grandTotal || 0), 0);

  const globalPropId = ws.globalPropId;
  const activeScopeLabel = globalPropId !== 'all'
    ? (ws.allProperties || ws.properties || []).find(p => p.id === globalPropId)?.name || 'Filtered'
    : null;

  // -- Visible list ----------------------------------------------------------
  const visible = ws.quotations
    .filter((q) => globalPropId === 'all' || q.propertyId === globalPropId)
    .filter((q) => q.status === tab)
    .filter((q) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        q.title?.toLowerCase().includes(s) ||
        q.vendorName?.toLowerCase().includes(s) ||
        q.refNumber?.toLowerCase().includes(s)
      );
    });

  // ============================================================================
  // DETAIL VIEW
  // ============================================================================
  if (selected) {
    const statusTone =
      selected.status === 'approved' ? 'success'
      : selected.status === 'rejected' ? 'danger'
      : 'warning';

    const accountantStatusLabel =
      selected.accountantStatus === 'sent_to_accountant' ? 'Sent to Accountant'
      : selected.accountantStatus === 'disbursed' ? 'Disbursed'
      : 'Not Sent';

    const accountantStatusTone =
      selected.accountantStatus === 'sent_to_accountant' ? 'info'
      : selected.accountantStatus === 'disbursed' ? 'success'
      : 'neutral';

    return (
      <View style={s.root}>
        {/* W10: TopBar with refNumber, subtitle, PDF right action */}
        <V3TopBar
          title={selected.refNumber}
          subtitle={`${selected.propertyName} · ${selected.unitOrArea}`}
          showBack
          onBackPress={() => {
            setSelectedId(null);
            setRejectOpen(false);
            setRejectReason('');
          }}
          rightAction={
            <TouchableOpacity
              style={s.btnDarkSmall}
              onPress={() => openVoucher(selected)}
            >
              <MaterialIcons name="picture-as-pdf" size={14} color="#FFFFFF" />
              <Text style={s.btnDarkSmallTxt}>PDF</Text>
            </TouchableOpacity>
          }
        />

        <Toast msg={toast} />

        <ScrollView contentContainerStyle={s.scroll}>
          {/* Header card: title, status pill, badges */}
          <View style={s.card}>
            <View style={s.rowBetween}>
              <Text style={[s.cardTitle, { fontSize: 15.5, flex: 1 }]}>{selected.title}</Text>
              <StatusPill
                label={selected.status.toUpperCase()}
                tone={statusTone}
                dot
              />
            </View>
            {/* KRA eTIMS + Payment Schedule + Accountant Status badges */}
            <View style={s.pillsRow}>
              <StatusPill
                label={selected.etimsReady ? `KRA eTIMS · ${selected.vendorKraPin}` : 'No eTIMS'}
                tone={selected.etimsReady ? 'success' : 'warning'}
              />
              {!!selected.paymentSchedule && (
                <StatusPill label={selected.paymentSchedule} tone="info" />
              )}
              <StatusPill
                label={accountantStatusLabel}
                tone={accountantStatusTone}
              />
            </View>
            <Text style={[s.muted, { marginTop: 6 }]}>
              Fundi / Vendor:{' '}
              <Text style={{ fontWeight: '800', color: '#0F172A' }}>{selected.vendorName}</Text>
              {' · '}{selected.vendorPaymentDetails}
            </Text>
          </View>

          {/* Comparative bids (pending + >1 bids) */}
          {(selected.comparativeBids || []).length > 1 && selected.status === 'pending' && (
            <View style={s.card}>
              <Text style={s.sectionEyebrow}>
                COMPARE {selected.comparativeBids.length} FUNDI QUOTES
              </Text>
              {selected.comparativeBids.map((bid) => (
                <View
                  key={bid.id}
                  style={[
                    s.bidCard,
                    bid.recommended && s.bidCardRecommended,
                  ]}
                >
                  <View style={s.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={s.bidVendor}>{bid.vendorName}</Text>
                        {bid.recommended && (
                          <StatusPill label="Recommended" tone="success" />
                        )}
                      </View>
                      <Text style={s.muted}>
                        {bid.warrantyDays}-day guarantee ·{' '}
                        {bid.etimsReady ? `eTIMS (${bid.kraPin})` : 'No eTIMS'}
                      </Text>
                    </View>
                    <Text style={s.amount}>{fmtKES(bid.total)}</Text>
                  </View>
                  {canDecide && (
                    <TouchableOpacity
                      style={[s.btnGreen, { marginTop: 8 }]}
                      onPress={() => {
                        requestApproval(ws, { ...selected, grandTotal: bid.total }, () => {
                          ws.updateQuote(selected.id, {
                            vendorName: bid.vendorName,
                            vendorPhone: bid.vendorPhone || selected.vendorPhone,
                            vendorKraPin: bid.kraPin,
                            etimsReady: bid.etimsReady,
                            grandTotal: bid.total,
                            selectedBidId: bid.id,
                            status: 'approved',
                            approvedBy: ws.actorName,
                            ...approvalStamp(ws.role),
                          });
                          showToast(`Approved ${bid.vendorName}. Ready to send to Accountant.`);
                        });
                      }}
                    >
                      <MaterialIcons name="check" size={15} color="#FFFFFF" />
                      <Text style={s.btnGreenTxt}>
                        Choose & Approve ({fmtKES(bid.total)})
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </View>
          )}

          {/* Itemized BoQ breakdown */}
          <View style={s.boqWrap}>
            <View style={s.boqHeader}>
              <Text style={s.boqHeaderTxt}>
                ITEMIZED BREAKDOWN · {selected.items.length} ITEMS
              </Text>
            </View>
            <View style={s.boqDivider} />
            {(selected.items || []).map((it, idx) => (
              <View key={idx} style={s.boqRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.boqItemName}>{it.description}</Text>
                  <Text style={s.boqItemSub}>
                    {it.qty} {it.unit} × {fmtKES(it.unitPrice)}
                  </Text>
                </View>
                <Text style={s.boqAmt}>{fmtKES(it.total)}</Text>
              </View>
            ))}
            <View style={s.boqTotalBar}>
              <Text style={s.boqTotalLabel}>TOTAL AMOUNT</Text>
              <Text style={s.boqTotalAmt}>{fmtKES(selected.grandTotal)}</Text>
            </View>
          </View>

          <View style={{ paddingHorizontal: 4, marginBottom: 12 }}>
            <V3ConversationThread
              ws={ws}
              targetType="quote"
              targetId={selected.id}
              propertyName={ws.properties.find((p) => p.id === selected.propertyId)?.name || ''}
              unitCode={selected.unitOrArea || ''}
            />
          </View>

          {/* Approve / Decline (pending + landlord) - in body, 2-col */}
          {selected.status === 'pending' && canDecide && (
            <View style={s.approveRow}>
              <TouchableOpacity
                style={[s.btnGreen, { flex: 1 }]}
                onPress={() => approve(selected.id)}
              >
                <MaterialIcons name="check" size={16} color="#FFFFFF" />
                <Text style={s.btnGreenTxt}>{needsEscalation(ws, selected) ? 'Send to Landlord' : 'Approve Quote'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.btnDecline, { flex: 1 }]}
                onPress={() => setRejectOpen(true)}
              >
                <Text style={s.btnDeclineTxt}>Decline</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Reject reason inline panel */}
          {rejectOpen && (
            <View style={[s.card, { gap: 8 }]}>
              <TextInput
                style={s.input}
                value={rejectReason}
                onChangeText={setRejectReason}
                placeholder="Reason for declining..."
                placeholderTextColor="#94A3B8"
              />
              <TouchableOpacity
                style={[s.btnGreen, { backgroundColor: '#B91C1C' }]}
                onPress={() => {
                  ws.updateQuote(selected.id, {
                    status: 'rejected',
                    rejectionReason: rejectReason.trim() || 'Request lower quote',
                  });
                  setRejectOpen(false);
                  setRejectReason('');
                  showToast('Quote declined.');
                }}
              >
                <Text style={s.btnGreenTxt}>Confirm Decline</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* W14: "Send Approved PDF / CSV to Accountant" full-width (approved) */}
          {selected.status === 'approved' && (
            <>
              <V3FundsTracker ws={ws} quote={selected} />
              <TouchableOpacity
                style={[s.graySmall, s.btnFull, { justifyContent: 'center', height: 44 }]}
                onPress={() => openVoucher(selected)}
              >
                <MaterialIcons name="description" size={16} color="#475569" />
                <Text style={s.graySmallTxt}>Preview Voucher PDF / CSV</Text>
              </TouchableOpacity>
            </>
          )}

          <View style={{ height: 24 }} />
        </ScrollView>

        {/* V3ExportsModal for voucher */}
        <V3ExportsModal
          payload={exportPayload}
          onClose={() => setExportPayload(null)}
        />
      </View>
    );
  }

  // ============================================================================
  // LIST VIEW
  // ============================================================================
  return (
    <View style={s.root}>
      <V3TopBar
        title="Quotes"
        subtitle="Fundi BoQs & Accountant Vouchers"
        onMenuPress={() => setDrawerOpen(true)}
        menuBadge={pendingBadge}
        rightAction={
          <TouchableOpacity
            style={s.btnGreenSmall}
            onPress={() => {
              setQPropId(ws.properties[0]?.id ?? '');
              setQUnit('House A1');
              setQTitle('');
              setQVendor('');
              setQKra('');
              setQPayout('M-Pesa Till ');
              setQAmt('');
              setQEtims(true);
              setQBearer('landlord_opex');
              setLinkedWorkOrderNo('');
              setNewOpen(true);
            }}
          >
            <MaterialIcons name="add" size={16} color="#FFFFFF" />
            <Text style={s.btnGreenSmallTxt}>New</Text>
          </TouchableOpacity>
        }
      />

      <Toast msg={toast} />

      {activeScopeLabel && (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 6, backgroundColor: '#F0FDF4', borderBottomWidth: 1, borderBottomColor: '#BBF7D0', gap: 6 }}>
          <MaterialIcons name="filter-list" size={14} color="#059669" />
          <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: '#059669' }}>{activeScopeLabel}</Text>
          <TouchableOpacity onPress={() => ws.setGlobalPropId('all')}>
            <MaterialIcons name="close" size={16} color="#059669" />
          </TouchableOpacity>
        </View>
      )}

      {pendingExposure > 0 && (
        <View style={s.exposureBar}>
          <Text style={s.exposureLabel}>PENDING QUOTE EXPOSURE</Text>
          <Text style={[s.exposureAmt, tabularNums]}>{fmtKES(pendingExposure)}</Text>
        </View>
      )}

      <ScrollView contentContainerStyle={s.scroll}>
        {/* Segment tabs */}
        <View style={s.segBar}>
          {[
            { k: 'pending', l: 'Pending', c: counts.pending },
            { k: 'approved', l: 'Approved', c: counts.approved },
            { k: 'rejected', l: 'Declined', c: counts.rejected },
          ].map((t) => (
            <TouchableOpacity
              key={t.k}
              style={[s.segBtn, tab === t.k && s.segBtnActive]}
              onPress={() => setTab(t.k)}
            >
              <Text style={[s.segTxt, tab === t.k && s.segTxtActive]}>
                {t.l} ({t.c})
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Search */}
        <View style={s.searchBar}>
          <MaterialIcons name="search" size={16} color="#94A3B8" />
          <TextInput
            style={s.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search quote or fundi..."
            placeholderTextColor="#94A3B8"
          />
        </View>

        {/* Empty state */}
        {visible.length === 0 ? (
          <View style={[s.card, s.emptyCard]}>
            <Text style={s.emptyTitle}>No {tab} quotes</Text>
          </View>
        ) : (
          visible.map((q) => {
            const statusLabel =
              q.status === 'pending'  ? 'Pending Approval' :
              q.status === 'approved' ? 'Approved' :
              'Revision Requested';
            const statusTone =
              q.status === 'approved' ? 'success' :
              q.status === 'rejected' ? 'warning' : 'warning';
            return (
              <TouchableOpacity
                key={q.id}
                style={s.card}
                onPress={() => setSelectedId(q.id)}
                activeOpacity={0.85}
              >
                {/* Vendor avatar + ref + amount */}
                <View style={s.rowBetween}>
                  <View style={s.cardVendorRow}>
                    <InitialsAvatar name={q.vendorName} size={34} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.muted} numberOfLines={1}>{q.refNumber} · {q.unitOrArea}</Text>
                      <Text style={s.vendorName} numberOfLines={1}>{q.vendorName}</Text>
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={[s.amount, tabularNums]}>{fmtKES(q.grandTotal)}</Text>
                    <StatusPill label={statusLabel} tone={statusTone} />
                  </View>
                </View>
                {/* Title */}
                <Text style={s.cardTitle} numberOfLines={2}>{q.title}</Text>
                {/* Property */}
                <Text style={s.muted}>{q.propertyName}</Text>

                {/* Action row */}
                <View style={s.cardActionRow}>
                  <TouchableOpacity
                    style={s.graySmall}
                    onPress={(e) => { e.stopPropagation?.(); openVoucher(q); }}
                  >
                    <MaterialIcons name="description" size={14} color="#475569" />
                    <Text style={s.graySmallTxt}>Quote PDF</Text>
                  </TouchableOpacity>

                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {q.status === 'pending' && canDecide && (
                      <TouchableOpacity
                        style={s.btnGreenSmall}
                        onPress={(e) => { e.stopPropagation?.(); approve(q.id); }}
                      >
                        <MaterialIcons name="check" size={14} color="#FFFFFF" />
                        <Text style={s.btnGreenSmallTxt}>{needsEscalation(ws, q) ? 'Escalate' : 'Approve'}</Text>
                      </TouchableOpacity>
                    )}
                    {q.status === 'pending' && canDecide && (
                      <TouchableOpacity
                        style={s.btnWarnSmall}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          ws.updateQuote(q.id, { status: 'rejected', rejectionReason: 'Please revise and resubmit.' });
                          showToast('Revision requested.');
                        }}
                      >
                        <Text style={s.btnWarnSmallTxt}>Review</Text>
                      </TouchableOpacity>
                    )}
                    {q.status === 'pending' && (
                      <TouchableOpacity
                        style={s.graySmall}
                        onPress={(e) => { e.stopPropagation?.(); setAskQuote(q); setAskNoteQ(''); }}
                      >
                        <MaterialIcons name="chat-bubble-outline" size={13} color="#475569" />
                        <Text style={s.graySmallTxt}>Ask</Text>
                      </TouchableOpacity>
                    )}
                    {q.status === 'approved' && getFundsStage(q) === 'approved' && ws.role !== 'caretaker' && (
                      <TouchableOpacity
                        style={s.btnGreenSmall}
                        onPress={async (e) => {
                          e.stopPropagation?.();
                          if (await sendQuoteToAccountant(ws, q)) showToast('Voucher sent. Status: Sent to Accountant.');
                        }}
                      >
                        <MaterialIcons name="send" size={14} color="#FFFFFF" />
                        <Text style={s.btnGreenSmallTxt}>Send to Accountant</Text>
                      </TouchableOpacity>
                    )}
                    {q.status === 'approved' && getFundsStage(q) !== 'approved' && (
                      <TouchableOpacity
                        style={s.graySmall}
                        onPress={(e) => { e.stopPropagation?.(); setSelectedId(q.id); }}
                      >
                        <Text style={s.graySmallTxt}>
                          {(FUNDS_STAGES.find((x) => x.key === getFundsStage(q)) || {}).label}
                        </Text>
                      </TouchableOpacity>
                    )}
                    {q.status === 'rejected' && (
                      <TouchableOpacity
                        onPress={() => setSelectedId(q.id)}
                        style={s.detailsLink}
                      >
                        <Text style={s.detailsLinkTxt}>Details</Text>
                        <MaterialIcons name="chevron-right" size={14} color="#64748B" />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* New Quote Full-Screen Modal */}
      <Modal
        visible={newOpen}
        animationType="slide"
        onRequestClose={() => setNewOpen(false)}
      >
        <View
          style={s.sheetContainer}
        >
            {/* Sheet header */}
            <View style={[s.sheetHeader, { paddingTop: insets.top + 14 }]}>
              <View>
                <Text style={s.sheetEyebrow}>New Work Order</Text>
                <Text style={s.sheetTitle}>New Fundi Quotation</Text>
              </View>
              <TouchableOpacity
                style={s.sheetClose}
                onPress={() => setNewOpen(false)}
              >
                <MaterialIcons name="close" size={18} color="#475569" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={s.sheetScroll}
              keyboardShouldPersistTaps="handled"
            >
              {/* Property selector */}
              <Text style={s.fieldLabel}>Property</Text>
              <View style={s.pickerWrap}>
                {ws.properties.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={[
                      s.pickerChip,
                      qPropId === p.id && s.pickerChipActive,
                    ]}
                    onPress={() => setQPropId(p.id)}
                  >
                    <Text
                      style={[
                        s.pickerChipTxt,
                        qPropId === p.id && s.pickerChipTxtActive,
                      ]}
                      numberOfLines={1}
                    >
                      {p.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* House / Area */}
              <Text style={s.fieldLabel}>House / Area</Text>
              <TextInput
                style={s.input}
                value={qUnit}
                onChangeText={setQUnit}
                placeholder="e.g. House A2"
                placeholderTextColor="#94A3B8"
              />

              {/* Work description */}
              <Text style={s.fieldLabel}>Work Description</Text>
              <TextInput
                style={s.input}
                value={qTitle}
                onChangeText={setQTitle}
                placeholder="e.g. Replace water heater"
                placeholderTextColor="#94A3B8"
              />

              {/* Fundi + KES row */}
              <View style={s.inputRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.fieldLabel}>Fundi / Company Name</Text>
                  <TextInput
                    style={s.input}
                    value={qVendor}
                    onChangeText={setQVendor}
                    placeholder="Fundi / Vendor Name"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.fieldLabel}>Total KES</Text>
                  <TextInput
                    style={[s.input, { fontWeight: '800' }]}
                    value={qAmt}
                    onChangeText={setQAmt}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>

              {/* KRA PIN + Payout row */}
              <View style={s.inputRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.fieldLabel}>KRA PIN (optional)</Text>
                  <TextInput
                    style={s.input}
                    value={qKra}
                    onChangeText={(v) => setQKra(v.toUpperCase())}
                    placeholder="A000000000X"
                    placeholderTextColor="#94A3B8"
                    autoCapitalize="characters"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.fieldLabel}>M-Pesa Till / Paybill</Text>
                  <TextInput
                    style={s.input}
                    value={qPayout}
                    onChangeText={setQPayout}
                    placeholder="M-Pesa Till / Paybill"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>

              {/* Who Bears Cost */}
              <Text style={s.fieldLabel}>Who Bears This Cost?</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                {[
                  { k: 'landlord_opex', l: 'Landlord OpEx' },
                  { k: 'tenant_recharge', l: 'Charge Tenant' },
                ].map((opt) => (
                  <TouchableOpacity
                    key={opt.k}
                    onPress={() => setQBearer(opt.k)}
                    style={{ flex: 1, height: 40, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: qBearer === opt.k ? '#0F172A' : '#FFFFFF', borderColor: qBearer === opt.k ? '#0F172A' : '#CBD5E1' }}
                    activeOpacity={0.8}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: qBearer === opt.k ? '#FFFFFF' : '#334155' }}>{opt.l}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* eTIMS toggle */}
              <TouchableOpacity
                style={s.etimsToggle}
                onPress={() => setQEtims((v) => !v)}
                activeOpacity={0.8}
              >
                <Text style={s.etimsToggleTxt}>Fundi provides KRA eTIMS receipt</Text>
                <View style={[s.checkbox, qEtims && s.checkboxActive]}>
                  {qEtims && <MaterialIcons name="check" size={13} color="#FFFFFF" />}
                </View>
              </TouchableOpacity>

              {/* Submit */}
              <TouchableOpacity
                style={[s.btnGreen, s.btnFull, { marginTop: 4 }, (!qTitle.trim() || !parseFloat(qAmt)) && { opacity: 0.45 }]}
                disabled={!qTitle.trim() || !parseFloat(qAmt)}
                onPress={() => {
                  const amt = parseFloat(qAmt) || 0;
                  if (!qTitle.trim() || amt <= 0) return;
                  const prop = ws.properties.find((p) => p.id === qPropId) || ws.properties[0];
                  ws.createQuote({
                    propertyId: prop?.id || '',
                    propertyName: prop?.name || 'Portfolio',
                    unitOrArea: qUnit.trim() || 'Site',
                    title: qTitle.trim(),
                    costBearer: qBearer,
                    vendorName: qVendor.trim() || 'Site Fundi',
                    vendorPhone: '+254722100450',
                    vendorKraPin: qKra.trim(),
                    etimsReady: qEtims,
                    vendorPaymentDetails: qPayout.trim(),
                    paymentSchedule: '50% Deposit / 50% on Sign-Off',
                    preparedBy: ws.actorName,
                    preparedRole: ws.role,
                    workOrderNo: linkedWorkOrderNo || undefined,
                    items: [
                      {
                        description: qTitle.trim(),
                        qty: 1,
                        unit: 'job',
                        unitPrice: amt,
                        total: amt,
                      },
                    ],
                    grandTotal: amt,
                  });

                  // If linked to a repair still in 'reported', update it to 'quoted'
                  if (linkedWorkOrderNo) {
                    const linked = ws.repairs.find((r) => r.workOrderNo === linkedWorkOrderNo && r.status === 'reported');
                    if (linked) {
                      ws.updateRepair(linked.id, { status: 'quoted' });
                    }
                  }

                  setNewOpen(false);
                  showToast('Quotation submitted for Landlord approval.');
                }}
              >
                <Text style={s.btnGreenTxt}>Submit Quotation</Text>
              </TouchableOpacity>

              <View style={{ height: 20 }} />
            </ScrollView>
        </View>
      </Modal>

      {/* Ask Modal */}
      {askQuote && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)', zIndex: 999, justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <MaterialIcons name="help-outline" size={22} color="#0D6E4F" />
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '800', color: '#0F172A' }}>Ask About Quote</Text>
              <TouchableOpacity onPress={() => { setAskQuote(null); setAskNoteQ(''); }}>
                <MaterialIcons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>
            <View style={{ backgroundColor: '#F8FAFC', borderRadius: 10, padding: 12, gap: 4 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#475569', letterSpacing: 0.5 }}>
                {askQuote.refNumber || askQuote.id?.slice(-6)} · {ws.properties.find(p => p.id === askQuote.propertyId)?.name || 'Property'}
              </Text>
              <Text style={{ fontSize: 13, color: '#0F172A', fontWeight: '600' }} numberOfLines={2}>
                {askQuote.title || askQuote.jobDescription || '—'}
              </Text>
              {askQuote.grandTotal > 0 && (
                <Text style={{ fontSize: 12, color: '#0D6E4F', fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                  KES {Number(askQuote.grandTotal).toLocaleString()}
                </Text>
              )}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {['Clarify scope', 'Request photos', 'Check warranty', 'Confirm vendor', 'Query amount', 'Request timeline'].map(chip => (
                <TouchableOpacity
                  key={chip}
                  style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0' }}
                  onPress={() => setAskNoteQ(n => n ? n + '. ' + chip : chip)}
                >
                  <Text style={{ fontSize: 12, color: '#065F46', fontWeight: '600' }}>{chip}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={{ borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, padding: 12, minHeight: 72, fontSize: 13.5, color: '#0F172A', textAlignVertical: 'top' }}
              value={askNoteQ}
              onChangeText={setAskNoteQ}
              placeholder="Add a note or question..."
              placeholderTextColor="#94A3B8"
              multiline
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={{ flex: 1, height: 44, borderRadius: 10, backgroundColor: '#0D6E4F', alignItems: 'center', justifyContent: 'center' }}
                onPress={() => {
                  if (!askNoteQ.trim()) return;
                  ws.addMessage({
                    targetType: 'quote',
                    targetId: askQuote.id,
                    propertyName: ws.properties.find((p) => p.id === askQuote.propertyId)?.name || '',
                    unitCode: askQuote.unitOrArea || '',
                    text: askNoteQ,
                  });
                  setAskQuote(null);
                  setAskNoteQ('');
                  showToast('Query added to quote conversation thread.');
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#FFFFFF' }}>Send Query</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, height: 44, borderRadius: 10, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}
                onPress={() => {
                  const noteText = `Ask — Quote ${askQuote.refNumber || ''}: ${askNoteQ.trim()}`;
                  const phone = askQuote.vendorPhone || ws.contacts?.agentPhone;
                  if (phone) openWhatsApp(phone, noteText);
                }}
              >
                <FontAwesome5 name="whatsapp" size={16} color="#25D366" />
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#065F46' }}>WhatsApp</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* V3ExportsModal */}
      <V3ExportsModal
        payload={exportPayload}
        onClose={() => setExportPayload(null)}
      />

      <V3SideDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        navigation={navigation}
      />
    </View>
  );
}

// --- Styles -------------------------------------------------------------------
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F5F9' },
  scroll: { padding: 14, paddingBottom: 32, gap: 12 },

  // Toast
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#064E3B',
    borderWidth: 1,
    borderColor: '#059669',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginHorizontal: 14,
    marginTop: 8,
  },
  toastTxt: { fontSize: 12, fontWeight: '600', color: '#ECFDF5', flex: 1 },

  // List
  segBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  segBtn: { flex: 1, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segBtnActive: { backgroundColor: '#0D6E4F' },
  segTxt: { fontSize: 11.5, fontWeight: '800', color: '#64748B' },
  segTxtActive: { color: '#FFFFFF' },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A' },

  // Cards
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  emptyCard: { alignItems: 'center', paddingVertical: 24 },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },

  amount: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', lineHeight: 20 },
  muted: { fontSize: 11.5, color: '#64748B' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  sectionEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 6,
  },

  cardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },

  // Comparative bid cards
  bidCard: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    marginTop: 8,
    gap: 4,
  },
  bidCardRecommended: {
    borderColor: '#6EE7B7',
    backgroundColor: '#F0FDF4',
  },
  bidVendor: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },

  // BoQ table
  boqWrap: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  boqHeader: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  boqHeaderTxt: { fontSize: 10, fontWeight: '800', color: '#64748B', letterSpacing: 0.5 },
  boqDivider: { height: 1, backgroundColor: '#E2E8F0' },
  boqRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 8,
  },
  boqItemName: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  boqItemSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  boqAmt: { fontSize: 13, fontWeight: '800', color: '#0F172A', textAlign: 'right' },
  boqTotalBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#0F172A',
  },
  boqTotalLabel: { fontSize: 11, fontWeight: '700', color: '#CBD5E1', textTransform: 'uppercase' },
  boqTotalAmt: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },

  // Approve / Decline row
  approveRow: { flexDirection: 'row', gap: 10 },

  // Buttons
  btnGreen: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#0D6E4F',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
  },
  btnGreenTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  btnFull: { width: '100%' },
  btnDecline: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDeclineTxt: { color: '#B91C1C', fontSize: 13, fontWeight: '800' },
  btnGreenSmall: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#0D6E4F',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  btnGreenSmallTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  btnDarkSmall: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  btnDarkSmallTxt: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  graySmall: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  graySmallTxt: { color: '#475569', fontSize: 11.5, fontWeight: '800' },
  detailsLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  detailsLinkTxt: { fontSize: 11.5, fontWeight: '800', color: '#64748B' },

  input: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#0F172A',
  },

  sheetHeader: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexShrink: 0,
  },
  sheetEyebrow: { fontSize: 10.5, fontWeight: '800', color: '#0D6E4F', textTransform: 'uppercase' },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginTop: 1 },
  sheetClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetScroll: { padding: 16, gap: 10 },

  // Form fields
  fieldLabel: { fontSize: 11, fontWeight: '700', color: '#475569', marginBottom: 4 },
  inputRow: { flexDirection: 'row', gap: 10 },
  pickerWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 2 },
  pickerChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  pickerChipActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  pickerChipTxt: { fontSize: 12, fontWeight: '700', color: '#475569' },
  pickerChipTxtActive: { color: '#FFFFFF' },
  etimsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  etimsToggleTxt: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: { backgroundColor: '#0D6E4F', borderColor: '#0D6E4F' },

  // Full-screen modal
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10,17,30,0.65)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    height: SH,
    width: '100%',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },

  // Pending exposure bar
  exposureBar:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FEF3C7', borderBottomWidth: 1, borderBottomColor: '#FCD34D', paddingHorizontal: 16, paddingVertical: 8 },
  exposureLabel: { fontSize: 10, fontWeight: '800', color: '#B45309', letterSpacing: 0.6, textTransform: 'uppercase', flex: 1 },
  exposureAmt:   { fontSize: 15, fontWeight: '800', color: '#B45309' },

  // Card vendor row
  cardVendorRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, marginRight: 8 },
  vendorName:    { fontSize: 13, fontWeight: '700', color: '#0F172A' },

  // Review / Revision Requested button
  btnWarnSmall: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnWarnSmallTxt: { color: '#B45309', fontSize: 11.5, fontWeight: '800' },
});
