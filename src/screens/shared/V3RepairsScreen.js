import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Modal, TextInput, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import {
  collection, onSnapshot, addDoc, updateDoc, doc,
  serverTimestamp, query, orderBy,
} from 'firebase/firestore';
import { MaterialIcons } from '@expo/vector-icons';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { usePortfolio } from '../../context/PortfolioContext';
import { colors } from '../../theme';
import V3TopBar from '../../components/V3TopBar';
import V3SideDrawer from '../../components/V3SideDrawer';

const GREEN = '#22C55E';
const TRADES = ['All', 'Plumbing', 'Electrical', 'Masonry', 'Carpentry', 'Painting', 'Mechanical'];
const PRIORITIES = ['Routine', 'Urgent', 'Emergency'];
const COST_BEARERS = [
  { key: 'landlord_opex', label: 'Landlord OpEx' },
  { key: 'landlord_capex', label: 'Landlord Upgrade' },
  { key: 'tenant_recharge', label: 'Bill Tenant' },
];
const PRIORITY_COLOR = { Emergency: '#EF4444', Urgent: '#F59E0B', Routine: '#6B7280' };
const STATUS_STAGE = {
  reported: 1, quoted: 1, approved: 2, in_progress: 3, pending_signoff: 3, resolved: 4,
};
const STATUS_LABEL = {
  reported: 'Reported', quoted: 'Quoted', approved: 'Approved',
  in_progress: 'In Progress', pending_signoff: 'Pending Sign-off', resolved: 'Resolved',
};
const SEGMENTS = ['Needs Action', 'Ongoing', 'Completed'];
const SEG_STATUSES = [
  ['reported', 'quoted', 'pending_signoff'],
  ['approved', 'in_progress'],
  ['resolved'],
];

const fmtKES = (n) => n ? 'KES ' + Number(n).toLocaleString(undefined, { minimumFractionDigits: 0 }) : '';

export default function V3RepairsScreen({ navigation }) {
  const { user, userProfile, workspaceId } = useAuth();
  const { properties, units } = usePortfolio();
  const [repairs, setRepairs] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seg, setSeg] = useState(0);
  const [trade, setTrade] = useState('All');
  const [detail, setDetail] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [postingNote, setPostingNote] = useState(false);

  const role = userProfile?.role || 'caretaker';
  const canManage = role === 'landlord' || role === 'manager';

  // New repair form state
  const [form, setForm] = useState({
    propertyId: '', unitId: '', trade: 'Plumbing', priority: 'Routine',
    title: '', description: '', costBearer: 'landlord_opex', estimatedKes: '',
  });

  useEffect(() => {
    if (!workspaceId) return;
    const q = query(collection(db, 'workspaces', workspaceId, 'repairs'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, snap => {
      setRepairs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    const unsub = onSnapshot(collection(db, 'workspaces', workspaceId, 'vendors'), snap => {
      setVendors(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return unsub;
  }, [workspaceId]);

  // Keep detail in sync with Firestore updates
  useEffect(() => {
    if (detail) {
      const updated = repairs.find(r => r.id === detail.id);
      if (updated) setDetail(updated);
    }
  }, [repairs]);

  const filtered = repairs.filter(r => {
    const inSeg = SEG_STATUSES[seg].includes(r.status);
    const inTrade = trade === 'All' || r.trade === trade;
    return inSeg && inTrade;
  });

  const needsActionCount = repairs.filter(r => SEG_STATUSES[0].includes(r.status)).length;

  const allUnits = Object.values(units).flat();
  const propUnits = form.propertyId ? (units[form.propertyId] || []) : [];

  const submitRepair = async () => {
    if (!form.title.trim()) { Alert.alert('Title is required'); return; }
    if (!form.propertyId) { Alert.alert('Select a property'); return; }
    const workOrderNo = 'WO-' + Date.now().toString().slice(-6);
    const propName = properties.find(p => p.id === form.propertyId)?.name || '';
    const unitCode = propUnits.find(u => u.id === form.unitId)?.code || '';
    try {
      await addDoc(collection(db, 'workspaces', workspaceId, 'repairs'), {
        workOrderNo,
        propertyId: form.propertyId,
        propertyName: propName,
        unitId: form.unitId,
        unitCode,
        trade: form.trade,
        priority: form.priority,
        title: form.title.trim(),
        description: form.description.trim(),
        status: 'reported',
        costBearer: form.costBearer,
        estimatedKes: parseFloat(form.estimatedKes) || 0,
        warrantyClaimAlert: false,
        beforeMedia: [],
        afterMedia: [],
        notes: [],
        createdAt: serverTimestamp(),
        createdBy: user.uid,
        createdByName: userProfile?.name || '',
      });
      setShowNew(false);
      setForm({ propertyId: '', unitId: '', trade: 'Plumbing', priority: 'Routine', title: '', description: '', costBearer: 'landlord_opex', estimatedKes: '' });
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  const updateStatus = async (repairId, newStatus) => {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'repairs', repairId), { status: newStatus });
  };

  const assignVendor = async (repairId, vendorId, vendorName) => {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'repairs', repairId), {
      assignedVendorId: vendorId,
      assignedVendorName: vendorName,
      status: 'approved',
    });
  };

  const setCostBearer = async (repairId, cb) => {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'repairs', repairId), { costBearer: cb });
  };

  const postNote = async () => {
    if (!noteText.trim() || !detail) return;
    setPostingNote(true);
    try {
      const note = {
        id: Date.now().toString(),
        author: userProfile?.name || 'User',
        text: noteText.trim(),
        time: new Date().toISOString(),
      };
      const updated = [...(detail.notes || []), note];
      await updateDoc(doc(db, 'workspaces', workspaceId, 'repairs', detail.id), { notes: updated });
      setNoteText('');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setPostingNote(false);
    }
  };

  const closeRepair = async () => {
    if (!detail) return;
    if ((detail.afterMedia || []).length === 0) {
      Alert.alert('After photos required', 'Add at least one after-repair photo before closing.');
      return;
    }
    Alert.alert('Approve & Close', 'Mark this repair as resolved?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Resolve', onPress: () => updateStatus(detail.id, 'resolved') },
    ]);
  };

  if (loading) {
    return (
      <View style={s.root}>
        <V3TopBar title="Repairs" onMenuPress={() => setDrawerOpen(true)} onSettingsPress={() => navigation.navigate('SettingsHub')} onProfilePress={() => navigation.navigate('PersonalProfile')} />
        <ActivityIndicator style={{ flex: 1 }} color={GREEN} />
        <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
      </View>
    );
  }

  if (detail) {
    return <RepairDetail
      repair={detail}
      workspaceId={workspaceId}
      vendors={vendors}
      role={role}
      noteText={noteText}
      setNoteText={setNoteText}
      postingNote={postingNote}
      onPostNote={postNote}
      onUpdateStatus={updateStatus}
      onAssignVendor={assignVendor}
      onSetCostBearer={setCostBearer}
      onClose={() => setDetail(null)}
      onCloseRepair={closeRepair}
      navigation={navigation}
    />;
  }

  return (
    <View style={s.root}>
      <V3TopBar
        title="Repairs"
        subtitle={workspaceId ? undefined : 'No workspace'}
        onMenuPress={() => setDrawerOpen(true)}
        onSettingsPress={() => navigation.navigate('SettingsHub')}
        onProfilePress={() => navigation.navigate('PersonalProfile')}
      />

      {/* Segment tabs */}
      <View style={s.segRow}>
        {SEGMENTS.map((seg_name, i) => (
          <TouchableOpacity key={i} style={[s.segBtn, seg === i && s.segActive]} onPress={() => setSeg(i)}>
            <Text style={[s.segTxt, seg === i && s.segActiveTxt]}>{seg_name}</Text>
            {i === 0 && needsActionCount > 0 && (
              <View style={s.badge}><Text style={s.badgeTxt}>{needsActionCount}</Text></View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {/* Trade filter pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.pillRow}>
        {TRADES.map(t => (
          <TouchableOpacity key={t} style={[s.pill, trade === t && s.pillActive]} onPress={() => setTrade(t)}>
            <Text style={[s.pillTxt, trade === t && s.pillActiveTxt]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FlatList
        data={filtered}
        keyExtractor={r => r.id}
        contentContainerStyle={{ padding: 12, gap: 10 }}
        ListEmptyComponent={<Text style={s.empty}>No repairs in this segment.</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity style={s.card} onPress={() => setDetail(item)} activeOpacity={0.8}>
            {item.warrantyClaimAlert && (
              <View style={s.warrantyBanner}>
                <MaterialIcons name="verified-user" size={14} color="#F59E0B" />
                <Text style={s.warrantyTxt}>Warranty Claim</Text>
              </View>
            )}
            <View style={s.cardHeader}>
              <Text style={s.woNo}>{item.workOrderNo || 'WO'}</Text>
              <View style={[s.priorityBadge, { backgroundColor: PRIORITY_COLOR[item.priority] + '20' }]}>
                <Text style={[s.priorityTxt, { color: PRIORITY_COLOR[item.priority] }]}>{item.priority}</Text>
              </View>
            </View>
            <Text style={s.cardTitle}>{item.title}</Text>
            <Text style={s.cardSub}>{[item.propertyName, item.unitCode].filter(Boolean).join(' · ')}</Text>
            <View style={s.cardFooter}>
              <View style={s.tradePill}>
                <Text style={s.tradeTxt}>{item.trade}</Text>
              </View>
              <Text style={s.statusTxt}>{STATUS_LABEL[item.status] || item.status}</Text>
              {item.estimatedKes > 0 && (
                <Text style={s.kesTxt}>{fmtKES(item.estimatedKes)}</Text>
              )}
            </View>
          </TouchableOpacity>
        )}
      />

      {/* FAB */}
      {canManage && (
        <TouchableOpacity style={s.fab} onPress={() => setShowNew(true)} activeOpacity={0.85}>
          <MaterialIcons name="add" size={28} color="#fff" />
        </TouchableOpacity>
      )}

      {/* New Repair Modal */}
      <Modal visible={showNew} animationType="slide" onRequestClose={() => setShowNew(false)}>
        <View style={s.modalRoot}>
          <View style={s.modalHeader}>
            <Text style={s.modalTitle}>New Repair</Text>
            <TouchableOpacity onPress={() => setShowNew(false)}>
              <MaterialIcons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
            <FieldLabel>Property</FieldLabel>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.pillRow}>
              {properties.map(p => (
                <TouchableOpacity key={p.id} style={[s.pill, form.propertyId === p.id && s.pillActive]}
                  onPress={() => setForm(f => ({ ...f, propertyId: p.id, unitId: '' }))}>
                  <Text style={[s.pillTxt, form.propertyId === p.id && s.pillActiveTxt]}>{p.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {propUnits.length > 0 && (
              <>
                <FieldLabel>Unit (optional)</FieldLabel>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.pillRow}>
                  {propUnits.map(u => (
                    <TouchableOpacity key={u.id} style={[s.pill, form.unitId === u.id && s.pillActive]}
                      onPress={() => setForm(f => ({ ...f, unitId: u.id }))}>
                      <Text style={[s.pillTxt, form.unitId === u.id && s.pillActiveTxt]}>{u.code || u.id}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

            <FieldLabel>Trade</FieldLabel>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.pillRow}>
              {TRADES.slice(1).map(t => (
                <TouchableOpacity key={t} style={[s.pill, form.trade === t && s.pillActive]}
                  onPress={() => setForm(f => ({ ...f, trade: t }))}>
                  <Text style={[s.pillTxt, form.trade === t && s.pillActiveTxt]}>{t}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <FieldLabel>Priority</FieldLabel>
            <View style={s.pillRow}>
              {PRIORITIES.map(p => (
                <TouchableOpacity key={p} style={[s.pill, form.priority === p && { backgroundColor: PRIORITY_COLOR[p] + '25', borderColor: PRIORITY_COLOR[p] }]}
                  onPress={() => setForm(f => ({ ...f, priority: p }))}>
                  <Text style={[s.pillTxt, form.priority === p && { color: PRIORITY_COLOR[p] }]}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <FieldLabel>Title</FieldLabel>
            <TextInput style={s.input} value={form.title} onChangeText={v => setForm(f => ({ ...f, title: v }))}
              placeholder="e.g. Broken kitchen tap" placeholderTextColor={colors.textMuted} />

            <FieldLabel>Description</FieldLabel>
            <TextInput style={[s.input, { minHeight: 70, textAlignVertical: 'top' }]}
              value={form.description} onChangeText={v => setForm(f => ({ ...f, description: v }))}
              placeholder="Details..." placeholderTextColor={colors.textMuted} multiline />

            <FieldLabel>Cost Bearer</FieldLabel>
            <View style={s.pillRow}>
              {COST_BEARERS.map(cb => (
                <TouchableOpacity key={cb.key} style={[s.pill, form.costBearer === cb.key && s.pillActive]}
                  onPress={() => setForm(f => ({ ...f, costBearer: cb.key }))}>
                  <Text style={[s.pillTxt, form.costBearer === cb.key && s.pillActiveTxt]}>{cb.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <FieldLabel>Estimated KES</FieldLabel>
            <TextInput style={s.input} value={form.estimatedKes} onChangeText={v => setForm(f => ({ ...f, estimatedKes: v }))}
              placeholder="0" placeholderTextColor={colors.textMuted} keyboardType="numeric"
              style={[s.input, { fontVariant: ['tabular-nums'] }]} />

            <TouchableOpacity style={s.saveBtn} onPress={submitRepair}>
              <Text style={s.saveTxt}>Log Repair</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
}

function RepairDetail({ repair, workspaceId, vendors, role, noteText, setNoteText, postingNote, onPostNote, onUpdateStatus, onAssignVendor, onSetCostBearer, onClose, onCloseRepair, navigation }) {
  const canManage = role === 'landlord' || role === 'manager';
  const stage = STATUS_STAGE[repair.status] || 1;
  const STAGES = ['Reported', 'Fundi', 'Fixing', 'Done'];

  return (
    <View style={s.root}>
      <View style={s.detailTopBar}>
        <TouchableOpacity style={s.iconBtn} onPress={onClose}>
          <MaterialIcons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1, paddingHorizontal: 8 }}>
          <Text style={s.detailTitle} numberOfLines={1}>{repair.title}</Text>
          <Text style={s.detailSub}>{repair.workOrderNo}</Text>
        </View>
        {repair.warrantyClaimAlert && (
          <View style={s.warrantyIcon}>
            <MaterialIcons name="verified-user" size={18} color="#F59E0B" />
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {/* 4-stage pipeline */}
        <View style={s.pipeline}>
          {STAGES.map((st, i) => {
            const idx = i + 1;
            const done = stage > idx;
            const active = stage === idx;
            return (
              <React.Fragment key={st}>
                <View style={s.stageItem}>
                  <View style={[s.stageCircle, done && s.stageDone, active && s.stageActive]}>
                    {done
                      ? <MaterialIcons name="check" size={14} color="#fff" />
                      : <Text style={[s.stageNum, active && { color: '#fff' }]}>{idx}</Text>}
                  </View>
                  <Text style={[s.stageLbl, active && s.stageLblActive]}>{st}</Text>
                </View>
                {i < 3 && <View style={[s.stageLine, done && s.stageLineDone]} />}
              </React.Fragment>
            );
          })}
        </View>

        {/* Warranty alert */}
        {repair.warrantyClaimAlert && (
          <View style={s.warrantyBannerDetail}>
            <MaterialIcons name="verified-user" size={16} color="#F59E0B" />
            <Text style={s.warrantyDetailTxt}>Warranty Claim: prior work may cover this repair.</Text>
          </View>
        )}

        <View style={s.detailPad}>
          {/* Info row */}
          <View style={s.infoRow}>
            <InfoChip label="Trade" value={repair.trade} />
            <InfoChip label="Priority" value={repair.priority} color={PRIORITY_COLOR[repair.priority]} />
            <InfoChip label="Status" value={STATUS_LABEL[repair.status] || repair.status} />
          </View>

          {repair.description ? <Text style={s.descTxt}>{repair.description}</Text> : null}

          {/* Cost bearer */}
          {canManage && (
            <>
              <Text style={s.fieldLabel}>Cost Bearer</Text>
              <View style={s.pillRow}>
                {COST_BEARERS.map(cb => (
                  <TouchableOpacity key={cb.key}
                    style={[s.pill, repair.costBearer === cb.key && s.pillActive]}
                    onPress={() => onSetCostBearer(repair.id, cb.key)}>
                    <Text style={[s.pillTxt, repair.costBearer === cb.key && s.pillActiveTxt]}>{cb.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {/* Assign Vendor */}
          {canManage && repair.status !== 'resolved' && (
            <>
              <Text style={s.fieldLabel}>Assigned Vendor</Text>
              {repair.assignedVendorName ? (
                <View style={s.assignedRow}>
                  <MaterialIcons name="engineering" size={18} color={GREEN} />
                  <Text style={s.assignedName}>{repair.assignedVendorName}</Text>
                </View>
              ) : (
                <>
                  <Text style={s.assignHint}>Tap a vendor to assign:</Text>
                  {vendors.length === 0
                    ? <Text style={s.emptySmall}>No vendors yet. Add via Vendors in the menu.</Text>
                    : vendors.filter(v => !repair.trade || v.trade === repair.trade || v.trade === 'All').slice(0, 5).map(v => (
                      <TouchableOpacity key={v.id} style={s.vendorRow} onPress={() => onAssignVendor(repair.id, v.id, v.name)}>
                        <MaterialIcons name="engineering" size={16} color={colors.textMuted} />
                        <View style={{ flex: 1, marginLeft: 8 }}>
                          <Text style={s.vendorName}>{v.name}</Text>
                          <Text style={s.vendorTrade}>{v.trade}</Text>
                        </View>
                        <MaterialIcons name="add-circle-outline" size={20} color={GREEN} />
                      </TouchableOpacity>
                    ))
                  }
                </>
              )}
            </>
          )}

          {/* Before photos placeholder */}
          <Text style={s.fieldLabel}>Before Photos</Text>
          {(repair.beforeMedia || []).length === 0
            ? <Text style={s.emptySmall}>No before photos yet.</Text>
            : <Text style={s.emptySmall}>{repair.beforeMedia.length} photo(s) attached.</Text>
          }

          {/* After photos */}
          {repair.status !== 'resolved' && canManage && (
            <>
              <Text style={s.fieldLabel}>After Photos</Text>
              {(repair.afterMedia || []).length === 0
                ? <Text style={s.emptySmall}>No after photos yet. Required before closing.</Text>
                : <Text style={s.emptySmall}>{repair.afterMedia.length} photo(s) attached.</Text>
              }
            </>
          )}

          {/* Status actions */}
          {canManage && repair.status === 'reported' && (
            <TouchableOpacity style={s.actionBtn} onPress={() => onUpdateStatus(repair.id, 'in_progress')}>
              <Text style={s.actionBtnTxt}>Mark In Progress</Text>
            </TouchableOpacity>
          )}
          {canManage && repair.status === 'in_progress' && (
            <TouchableOpacity style={s.actionBtn} onPress={() => onUpdateStatus(repair.id, 'pending_signoff')}>
              <Text style={s.actionBtnTxt}>Submit for Sign-off</Text>
            </TouchableOpacity>
          )}
          {canManage && repair.status === 'pending_signoff' && (
            <TouchableOpacity style={[s.actionBtn, s.actionGreen]} onPress={onCloseRepair}>
              <MaterialIcons name="check-circle" size={18} color="#fff" />
              <Text style={[s.actionBtnTxt, { color: '#fff', marginLeft: 6 }]}>Approve & Close Repair</Text>
            </TouchableOpacity>
          )}

          {/* Notes thread */}
          <Text style={[s.fieldLabel, { marginTop: 20 }]}>Site Updates</Text>
          {(repair.notes || []).length === 0
            ? <Text style={s.emptySmall}>No updates yet.</Text>
            : (repair.notes).map(n => (
              <View key={n.id} style={s.noteRow}>
                <Text style={s.noteAuthor}>{n.author}</Text>
                <Text style={s.noteTxt}>{n.text}</Text>
                <Text style={s.noteTime}>{n.time ? new Date(n.time).toLocaleString() : ''}</Text>
              </View>
            ))
          }
          <View style={s.noteInput}>
            <TextInput
              style={s.noteField}
              value={noteText}
              onChangeText={setNoteText}
              placeholder="Add a site update..."
              placeholderTextColor={colors.textMuted}
              multiline
            />
            <TouchableOpacity style={s.notePost} onPress={onPostNote} disabled={postingNote}>
              <MaterialIcons name="send" size={20} color={postingNote ? colors.textMuted : GREEN} />
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function FieldLabel({ children }) {
  return <Text style={s.fieldLabel}>{children}</Text>;
}
function InfoChip({ label, value, color }) {
  return (
    <View style={s.infoChip}>
      <Text style={s.infoChipLabel}>{label}</Text>
      <Text style={[s.infoChipVal, color && { color }]}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  segRow: { flexDirection: 'row', backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  segBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 4 },
  segActive: { borderBottomWidth: 2, borderBottomColor: GREEN },
  segTxt: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  segActiveTxt: { color: GREEN },
  badge: { backgroundColor: '#EF4444', borderRadius: 8, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeTxt: { fontSize: 10, fontWeight: '700', color: '#fff' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  pillActive: { borderColor: GREEN, backgroundColor: GREEN + '18' },
  pillTxt: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  pillActiveTxt: { color: GREEN },
  card: { backgroundColor: colors.surface, borderRadius: 10, padding: 14, borderWidth: 1, borderColor: colors.border },
  warrantyBanner: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#F59E0B15', borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 8, alignSelf: 'flex-start' },
  warrantyTxt: { fontSize: 11, fontWeight: '600', color: '#F59E0B' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  woNo: { fontSize: 11, fontWeight: '700', color: colors.textMuted, fontVariant: ['tabular-nums'] },
  priorityBadge: { borderRadius: 4, paddingHorizontal: 7, paddingVertical: 2 },
  priorityTxt: { fontSize: 11, fontWeight: '700' },
  cardTitle: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 3 },
  cardSub: { fontSize: 12, color: colors.textMuted, marginBottom: 8 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tradePill: { backgroundColor: colors.border, borderRadius: 4, paddingHorizontal: 7, paddingVertical: 2 },
  tradeTxt: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  statusTxt: { fontSize: 11, color: colors.textMuted, flex: 1 },
  kesTxt: { fontSize: 12, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  empty: { textAlign: 'center', color: colors.textMuted, padding: 40 },
  fab: { position: 'absolute', bottom: 24, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  modalRoot: { flex: 1, backgroundColor: colors.background },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  modalTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  modalBody: { padding: 16, paddingBottom: 40 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, marginBottom: 10 },
  saveBtn: { backgroundColor: GREEN, borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  saveTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
  // Detail view
  detailTopBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0B1320', height: 56, paddingHorizontal: 4 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  detailTitle: { fontSize: 15, fontWeight: '700', color: '#fff' },
  detailSub: { fontSize: 11, color: 'rgba(255,255,255,0.5)', fontVariant: ['tabular-nums'] },
  warrantyIcon: { paddingRight: 12 },
  pipeline: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 16, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  stageItem: { alignItems: 'center', flex: 0 },
  stageCircle: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  stageDone: { backgroundColor: GREEN, borderColor: GREEN },
  stageActive: { backgroundColor: '#22C55E', borderColor: '#22C55E' },
  stageNum: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  stageLbl: { fontSize: 9, fontWeight: '600', color: colors.textMuted, marginTop: 3, textAlign: 'center' },
  stageLblActive: { color: GREEN },
  stageLine: { flex: 1, height: 2, backgroundColor: colors.border, marginBottom: 14 },
  stageLineDone: { backgroundColor: GREEN },
  warrantyBannerDetail: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F59E0B15', paddingHorizontal: 16, paddingVertical: 10 },
  warrantyDetailTxt: { fontSize: 13, color: '#F59E0B', flex: 1 },
  detailPad: { padding: 16 },
  infoRow: { flexDirection: 'row', gap: 8, marginBottom: 12, flexWrap: 'wrap' },
  infoChip: { backgroundColor: colors.surface, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderColor: colors.border },
  infoChipLabel: { fontSize: 10, color: colors.textMuted, fontWeight: '600', textTransform: 'uppercase' },
  infoChipVal: { fontSize: 13, color: colors.text, fontWeight: '700', marginTop: 1 },
  descTxt: { fontSize: 14, color: colors.text, lineHeight: 20, marginBottom: 16 },
  fieldLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, marginTop: 16 },
  assignedRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: GREEN + '15', borderRadius: 8, padding: 12 },
  assignedName: { fontSize: 14, fontWeight: '600', color: GREEN },
  assignHint: { fontSize: 12, color: colors.textMuted, marginBottom: 6 },
  vendorRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  vendorName: { fontSize: 13, fontWeight: '600', color: colors.text },
  vendorTrade: { fontSize: 11, color: colors.textMuted },
  emptySmall: { fontSize: 13, color: colors.textMuted, marginBottom: 8 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingVertical: 12, marginTop: 12 },
  actionGreen: { backgroundColor: GREEN, borderColor: GREEN },
  actionBtnTxt: { fontSize: 14, fontWeight: '700', color: colors.text },
  noteRow: { backgroundColor: colors.surface, borderRadius: 8, padding: 10, marginBottom: 6 },
  noteAuthor: { fontSize: 11, fontWeight: '700', color: GREEN, marginBottom: 2 },
  noteTxt: { fontSize: 13, color: colors.text, lineHeight: 18 },
  noteTime: { fontSize: 10, color: colors.textMuted, marginTop: 3 },
  noteInput: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 10 },
  noteField: { flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, color: colors.text, minHeight: 40 },
  notePost: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
