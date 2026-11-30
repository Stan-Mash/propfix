import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, FlatList,
  Modal, StyleSheet, Alert, Image, ActivityIndicator, Dimensions,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { StatusPill } from '../../components/V3Chrome';
import { fmtKES } from '../../data/v3SeedData';
import { dialPhone, openWhatsApp } from '../../utils/v3Exports';
import V3TopBar from '../../components/V3TopBar';
import V3SideDrawer from '../../components/V3SideDrawer';

const { width: SW } = Dimensions.get('window');

const TRADES = [
  { key: 'plumbing', label: 'Plumbing', icon: 'opacity' },
  { key: 'electrical', label: 'Electrical', icon: 'bolt' },
  { key: 'carpentry', label: 'Carpentry', icon: 'handyman' },
  { key: 'painting', label: 'Painting', icon: 'format-paint' },
  { key: 'masonry', label: 'Masonry', icon: 'foundation' },
  { key: 'general', label: 'General', icon: 'build' },
];

const PRIORITIES = ['Routine', 'Urgent', 'Emergency'];
const BEARERS = [
  { key: 'landlord_opex', label: 'Landlord' },
  { key: 'upgrade', label: 'Upgrade' },
  { key: 'bill_tenant', label: 'Bill Tenant' },
];

function priorityColor(p) {
  if (!p) return '#94A3B8';
  const v = p.toLowerCase();
  if (v === 'emergency') return '#EF4444';
  if (v === 'urgent') return '#F59E0B';
  return '#10B981';
}

function statusColor(s) {
  if (!s) return '#94A3B8';
  const v = s.toLowerCase();
  if (v === 'closed' || v === 'approved') return '#10B981';
  if (v === 'reported') return '#3B82F6';
  if (v === 'quoted') return '#8B5CF6';
  if (v === 'in_progress') return '#F59E0B';
  if (v === 'pending_signoff') return '#F97316';
  return '#94A3B8';
}

function fmtDate(ts) {
  if (!ts) return '';
  try {
    const d = ts?.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return ''; }
}

// ─── Media Grid ─────────────────────────────────────────────────────────────
function MediaGrid({ items, onRemove, onPreview }) {
  if (!items || items.length === 0) return null;
  return (
    <View style={mg.grid}>
      {items.map((item, i) => (
        <TouchableOpacity key={i} style={mg.tile} onPress={() => onPreview && onPreview(item)} activeOpacity={0.8}>
          <Image source={{ uri: item.uri }} style={mg.img} resizeMode="cover" />
          {item.type === 'video' && (
            <View style={mg.playOverlay}>
              <MaterialIcons name="play-circle-filled" size={28} color="#FFFFFF" />
              {!!item.duration && (
                <View style={mg.durBadge}><Text style={mg.durTxt}>{item.duration}</Text></View>
              )}
            </View>
          )}
          <View style={mg.gradient} />
          {!!item.label && (
            <View style={mg.labelOverlay}><Text style={mg.labelTxt} numberOfLines={1}>{item.label}</Text></View>
          )}
          {onRemove && (
            <TouchableOpacity style={mg.removeBtn} onPress={() => onRemove(i)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
              <MaterialIcons name="close" size={12} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </TouchableOpacity>
      ))}
    </View>
  );
}
const TILE = (SW - 32 - 8) / 2;
const mg = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: TILE, height: TILE, borderRadius: 10, overflow: 'hidden', backgroundColor: '#E2E8F0' },
  img: { width: '100%', height: '100%' },
  playOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  durBadge: { position: 'absolute', bottom: 6, right: 6, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 },
  durTxt: { color: '#fff', fontSize: 10, fontWeight: '700' },
  gradient: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 36, backgroundColor: 'rgba(0,0,0,0.3)' },
  labelOverlay: { position: 'absolute', bottom: 6, left: 6, right: 24 },
  labelTxt: { color: '#fff', fontSize: 11, fontWeight: '600' },
  removeBtn: { position: 'absolute', top: 5, right: 5, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
});

// ─── Lightbox ────────────────────────────────────────────────────────────────
function Lightbox({ item, onClose }) {
  if (!item) return null;
  return (
    <Modal visible animationType="fade" transparent onRequestClose={onClose}>
      <View style={lb.backdrop}>
        <TouchableOpacity style={lb.close} onPress={onClose}>
          <MaterialIcons name="close" size={24} color="#fff" />
        </TouchableOpacity>
        {item.type === 'video' ? (
          <View style={lb.videoCard}>
            <Image source={{ uri: item.uri }} style={lb.poster} resizeMode="cover" />
            <View style={lb.videoOverlay}>
              <MaterialIcons name="play-circle-filled" size={56} color="#FFFFFF" />
              {!!item.duration && (
                <View style={lb.durBig}><Text style={lb.durBigTxt}>{item.duration}</Text></View>
              )}
              <Text style={lb.videoNote}>Video preview · tap × to close</Text>
            </View>
          </View>
        ) : (
          <Image source={{ uri: item.uri }} style={lb.fullImg} resizeMode="contain" />
        )}
      </View>
    </Modal>
  );
}
const lb = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', top: 52, right: 20, zIndex: 10, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  fullImg: { width: SW, height: SW * 1.2 },
  videoCard: { width: SW - 32, aspectRatio: 16 / 9, borderRadius: 12, overflow: 'hidden' },
  poster: { ...StyleSheet.absoluteFillObject },
  videoOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  durBig: { position: 'absolute', bottom: 12, right: 12, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 4, paddingHorizontal: 7, paddingVertical: 3 },
  durBigTxt: { color: '#fff', fontSize: 13, fontWeight: '700' },
  videoNote: { position: 'absolute', bottom: 14, left: 14, color: 'rgba(255,255,255,0.7)', fontSize: 11 },
});

// ─── Report Repair Sheet ─────────────────────────────────────────────────────
function ReportRepairSheet({ visible, onClose, navigation, ws, prefillPropertyId, prefillUnitCode }) {
  const [propId, setPropId] = useState(prefillPropertyId || '');
  const [unitCode, setUnitCode] = useState(prefillUnitCode || '');
  const [trade, setTrade] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('Routine');
  const [bearer, setBearer] = useState('landlord_opex');
  const [media, setMedia] = useState([]);
  const [lightboxItem, setLightboxItem] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setPropId(prefillPropertyId || '');
      setUnitCode(prefillUnitCode || '');
      setTrade('');
      setTitle('');
      setDescription('');
      setPriority('Routine');
      setBearer('landlord_opex');
      setMedia([]);
    }
  }, [visible, prefillPropertyId, prefillUnitCode]);

  const pickMedia = useCallback(async (mode) => {
    const perms = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perms.granted) { Alert.alert('Permission needed', 'Allow media access to attach files.'); return; }
    let result;
    if (mode === 'camera') {
      const cp = await ImagePicker.requestCameraPermissionsAsync();
      if (!cp.granted) { Alert.alert('Permission needed', 'Allow camera access.'); return; }
      result = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
    } else if (mode === 'video') {
      result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Videos, quality: 0.8 });
    } else {
      result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8, allowsMultipleSelection: true });
    }
    if (!result.canceled && result.assets) {
      const newItems = result.assets.map(a => ({ uri: a.uri, type: a.type === 'video' ? 'video' : 'image', duration: a.duration ? `${Math.round(a.duration)}s` : undefined }));
      setMedia(prev => [...prev, ...newItems]);
    }
  }, []);

  const removeMedia = useCallback((idx) => setMedia(prev => prev.filter((_, i) => i !== idx)), []);

  const handleSubmit = useCallback(async () => {
    if (!title.trim()) { Alert.alert('Required', 'Please enter a repair title.'); return; }
    if (!trade) { Alert.alert('Required', 'Please select a trade.'); return; }
    setSubmitting(true);
    try {
      const prop = ws.properties?.find(p => p.id === propId);
      await ws.createRepair({
        title: title.trim(),
        description: description.trim(),
        trade,
        priority,
        costBearer: bearer,
        propertyId: propId,
        propertyName: prop?.name || '',
        unitCode: unitCode.trim(),
        mediaUrls: media.map(m => m.uri),
        status: 'reported',
        reportedBy: ws.actorName || 'Manager',
        reportedAt: new Date(),
      });
      Alert.alert('Repair Reported', 'Work order created successfully.');
      onClose();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to create repair.');
    } finally {
      setSubmitting(false);
    }
  }, [title, trade, description, priority, bearer, propId, unitCode, media, ws, onClose]);

  const properties = ws.properties || [];
  const isCaretaker = ws.role === 'caretaker';

  return (
    <>
      <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
        <TouchableOpacity style={rr.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={rr.sheet}>
          {/* Header */}
          <View style={rr.header}>
            <View style={rr.newPill}><Text style={rr.newPillTxt}>New Work Order</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={rr.sheetTitle}>Report Repair (Photos & Video)</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={rr.closeBtn}>
              <MaterialIcons name="close" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={rr.body} keyboardShouldPersistTaps="handled">
            {/* Property selector */}
            <Text style={rr.label}>Property</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {properties.map(p => (
                <TouchableOpacity key={p.id} style={[rr.propPill, propId === p.id && rr.propPillActive]} onPress={() => setPropId(p.id)}>
                  <Text style={[rr.propPillTxt, propId === p.id && rr.propPillTxtActive]}>{p.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Unit code */}
            <Text style={rr.label}>Unit / Area</Text>
            <TextInput style={rr.input} value={unitCode} onChangeText={setUnitCode} placeholder="e.g. A1, Roof, Common Area" placeholderTextColor="#94A3B8" />

            {/* Title */}
            <Text style={rr.label}>Issue Title *</Text>
            <TextInput style={rr.input} value={title} onChangeText={setTitle} placeholder="e.g. Leaking pipe in kitchen" placeholderTextColor="#94A3B8" />

            {/* Description */}
            <Text style={rr.label}>Description</Text>
            <TextInput style={[rr.input, { height: 72, textAlignVertical: 'top' }]} value={description} onChangeText={setDescription} placeholder="Describe the issue..." placeholderTextColor="#94A3B8" multiline />

            {/* Trade grid */}
            <Text style={rr.label}>Trade *</Text>
            <View style={rr.tradeGrid}>
              {TRADES.map(t => (
                <TouchableOpacity key={t.key} style={[rr.tradeTile, trade === t.key && rr.tradeTileActive]} onPress={() => setTrade(t.key)}>
                  <MaterialIcons name={t.icon} size={22} color={trade === t.key ? '#FFFFFF' : '#475569'} />
                  <Text style={[rr.tradeTileLabel, trade === t.key && { color: '#FFFFFF' }]}>{t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Priority */}
            <Text style={rr.label}>Priority</Text>
            <View style={rr.pillRow}>
              {PRIORITIES.map(p => (
                <TouchableOpacity key={p} style={[rr.optPill, priority === p && { backgroundColor: priorityColor(p) }]} onPress={() => setPriority(p)}>
                  <Text style={[rr.optPillTxt, priority === p && { color: '#fff' }]}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Cost bearer (hidden for caretaker) */}
            {!isCaretaker && (
              <>
                <Text style={rr.label}>Cost Bearer</Text>
                <View style={rr.pillRow}>
                  {BEARERS.map(b => (
                    <TouchableOpacity key={b.key} style={[rr.optPill, bearer === b.key && rr.optPillActive]} onPress={() => setBearer(b.key)}>
                      <Text style={[rr.optPillTxt, bearer === b.key && { color: '#fff' }]}>{b.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            {/* Media grid */}
            {media.length > 0 && (
              <View style={{ marginBottom: 12 }}>
                <MediaGrid items={media} onRemove={removeMedia} onPreview={setLightboxItem} />
              </View>
            )}

            {/* Media buttons */}
            <View style={rr.mediaBtns}>
              <TouchableOpacity style={rr.mediaBtn} onPress={() => pickMedia('camera')}>
                <MaterialIcons name="camera-alt" size={18} color="#0F172A" />
                <Text style={rr.mediaBtnTxt}>Camera</Text>
              </TouchableOpacity>
              <TouchableOpacity style={rr.mediaBtn} onPress={() => pickMedia('photo')}>
                <MaterialIcons name="photo-library" size={18} color="#0F172A" />
                <Text style={rr.mediaBtnTxt}>Photos</Text>
              </TouchableOpacity>
              <TouchableOpacity style={rr.mediaBtn} onPress={() => pickMedia('video')}>
                <MaterialIcons name="videocam" size={18} color="#0F172A" />
                <Text style={rr.mediaBtnTxt}>Video</Text>
              </TouchableOpacity>
            </View>

            {/* Submit */}
            <TouchableOpacity style={rr.submitBtn} onPress={handleSubmit} disabled={submitting}>
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={rr.submitTxt}>Submit Work Order</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
      <Lightbox item={lightboxItem} onClose={() => setLightboxItem(null)} />
    </>
  );
}

const rr = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { position: 'absolute', bottom: 0, left: 0, right: 0, maxHeight: '92%', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: 10 },
  newPill: { backgroundColor: '#D1FAE5', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  newPillTxt: { fontSize: 11, fontWeight: '700', color: '#059669' },
  sheetTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  body: { padding: 16, paddingBottom: 32 },
  label: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0F172A', marginBottom: 14 },
  propPill: { borderRadius: 20, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 14, paddingVertical: 7, marginRight: 8, backgroundColor: '#F8FAFC' },
  propPillActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  propPillTxt: { fontSize: 13, fontWeight: '600', color: '#475569' },
  propPillTxtActive: { color: '#fff' },
  tradeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  tradeTile: { width: (SW - 32 - 20) / 3, alignItems: 'center', paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC', gap: 4 },
  tradeTileActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  tradeTileLabel: { fontSize: 11, fontWeight: '700', color: '#475569' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  optPill: { borderRadius: 20, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 14, paddingVertical: 7, backgroundColor: '#F8FAFC' },
  optPillActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  optPillTxt: { fontSize: 13, fontWeight: '600', color: '#475569' },
  mediaBtns: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  mediaBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC' },
  mediaBtnTxt: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  submitBtn: { backgroundColor: '#0F172A', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  submitTxt: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
});

// ─── Work Order Detail ────────────────────────────────────────────────────────
function WorkOrderDetail({ repair, onClose, navigation, ws }) {
  const [afterMedia, setAfterMedia] = useState([]);
  const [lightboxItem, setLightboxItem] = useState(null);
  const [approving, setApproving] = useState(false);

  const isCaretaker = ws.role === 'caretaker';
  const trade = TRADES.find(t => t.key === repair.trade) || TRADES[5];
  const linkedQuotation = ws.quotations?.find(q => q.workOrderNo === repair.workOrderNo || q.repairId === repair.id);

  const beforeMedia = (repair.mediaUrls || []).map(uri => ({ uri, type: uri.match(/\.(mp4|mov|avi)$/i) ? 'video' : 'image' }));

  const pickAfterMedia = useCallback(async (mode) => {
    const perms = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perms.granted) { Alert.alert('Permission needed', 'Allow media access.'); return; }
    let result;
    if (mode === 'camera') {
      const cp = await ImagePicker.requestCameraPermissionsAsync();
      if (!cp.granted) return;
      result = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
    } else if (mode === 'video') {
      result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Videos, quality: 0.8 });
    } else {
      result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8, allowsMultipleSelection: true });
    }
    if (!result.canceled && result.assets) {
      setAfterMedia(prev => [...prev, ...result.assets.map(a => ({ uri: a.uri, type: a.type === 'video' ? 'video' : 'image' }))]);
    }
  }, []);

  const handleTenantRecharge = useCallback(() => {
    Alert.alert('Tenant Recharge', `Repair cost will be billed to tenant at ${repair.propertyName || ''} ${repair.unitCode || ''}.`);
  }, [repair]);

  const handleApprove = useCallback(async () => {
    if (afterMedia.length === 0) {
      Alert.alert('Required', 'Upload at least one completion photo or video before approving.');
      return;
    }
    setApproving(true);
    try {
      await ws.updateRepair(repair.id, { status: 'closed', closedAt: new Date(), afterMediaUrls: afterMedia.map(m => m.uri) });
      Alert.alert('Repair Closed', 'Work order has been approved and closed.');
      onClose();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to approve repair.');
    } finally {
      setApproving(false);
    }
  }, [afterMedia, repair, ws, onClose]);

  const vendor = ws.vendors?.find(v => v.id === repair.vendorId || v.trade === repair.trade);
  const vendorPhone = vendor?.phone || repair.vendorPhone;

  return (
    <>
      <Modal visible animationType="slide" onRequestClose={onClose}>
        <View style={wd.root}>
          <V3TopBar
            title={repair.workOrderNo || 'Work Order'}
            subtitle={repair.propertyName ? `${repair.propertyName}${repair.unitCode ? ' · ' + repair.unitCode : ''}` : undefined}
            showBack
            onBackPress={onClose}
            onSettingsPress={() => navigation.navigate('SettingsHub')}
          />
          <ScrollView contentContainerStyle={wd.body}>
            {/* Status card */}
            <View style={wd.card}>
              <View style={wd.cardRow}>
                <Text style={wd.cardSectionLabel}>Work Order Stage</Text>
                <StatusPill label={repair.status?.replace(/_/g, ' ') || 'Reported'} color={statusColor(repair.status)} />
              </View>
              <View style={wd.cardRow}>
                <Text style={wd.cardTitle}>{repair.title}</Text>
                <StatusPill label={repair.priority || 'Routine'} color={priorityColor(repair.priority)} />
              </View>
              {!!repair.description && <Text style={wd.cardDesc}>{repair.description}</Text>}
              <Text style={wd.cardFooter}>
                Reported by {repair.reportedBy || 'Unknown'} · {fmtDate(repair.reportedAt)}
              </Text>
            </View>

            {/* Step 1 — Before Photos */}
            <View style={wd.card}>
              <Text style={wd.stepLabel}>Step 1 — Before Photos & Video</Text>
              {beforeMedia.length > 0 ? (
                <MediaGrid items={beforeMedia} onPreview={setLightboxItem} />
              ) : (
                <View style={wd.emptyStep}><Text style={wd.emptyStepTxt}>No before photos attached</Text></View>
              )}
            </View>

            {/* Step 2 — Assign Fundi */}
            <View style={wd.card}>
              <View style={wd.cardRow}>
                <Text style={wd.stepLabel}>Step 2 — Assign Fundi</Text>
                <StatusPill label={trade.label} color="#8B5CF6" />
              </View>
              {vendor ? (
                <View style={wd.vendorRow}>
                  <View style={wd.vendorInfo}>
                    <Text style={wd.vendorName}>{vendor.name} ({trade.label})</Text>
                    {!!vendorPhone && <Text style={wd.vendorPhone}>{vendorPhone}</Text>}
                  </View>
                  <View style={wd.vendorActions}>
                    {!!vendorPhone && (
                      <>
                        <TouchableOpacity style={wd.iconBtn} onPress={() => dialPhone(vendorPhone, vendor.name)}>
                          <MaterialIcons name="phone" size={18} color="#0F172A" />
                        </TouchableOpacity>
                        <TouchableOpacity style={wd.iconBtn} onPress={() => openWhatsApp(vendorPhone, `Hi ${vendor.name}, regarding WO ${repair.workOrderNo || ''}`)}>
                          <MaterialIcons name="chat" size={18} color="#25D366" />
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                </View>
              ) : (
                <View style={wd.emptyStep}><Text style={wd.emptyStepTxt}>No fundi assigned yet</Text></View>
              )}
            </View>

            {/* Step 3 — Quote / Cost */}
            <View style={wd.card}>
              <Text style={wd.stepLabel}>Step 3 — Quotation & Cost</Text>
              {repair.costBearer === 'bill_tenant' && !isCaretaker && (
                <TouchableOpacity style={wd.rechargeBtn} onPress={handleTenantRecharge}>
                  <MaterialIcons name="receipt-long" size={16} color="#F59E0B" />
                  <Text style={wd.rechargeBtnTxt}>Charge to Tenant</Text>
                </TouchableOpacity>
              )}
              {linkedQuotation ? (
                <TouchableOpacity style={wd.linkedQuoteRow} onPress={() => { onClose(); navigation.navigate('QuotesTab', { quoteId: linkedQuotation.id }); }}>
                  <View style={wd.linkedQuoteInfo}>
                    <Text style={wd.linkedQuoteNo}>{linkedQuotation.quoteNo || 'Quote'}</Text>
                    <Text style={wd.linkedQuoteAmt}>{fmtKES(linkedQuotation.amount)}</Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={20} color="#94A3B8" />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={wd.attachQuoteBtn} onPress={() => { onClose(); navigation.navigate('QuotesTab', { openNew: true, workOrderNo: repair.workOrderNo, propertyId: repair.propertyId, unitOrArea: repair.unitCode, title: repair.title }); }}>
                  <MaterialIcons name="add" size={16} color="#0F172A" />
                  <Text style={wd.attachQuoteTxt}>+ Attach Fundi Quotation (BoQ)</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Step 4 — Completion */}
            <View style={wd.card}>
              <Text style={wd.stepLabel}>Step 4 — Completion Sign-off</Text>
              {afterMedia.length === 0 ? (
                <View style={wd.dashedEmpty}>
                  <MaterialIcons name="add-photo-alternate" size={28} color="#CBD5E1" />
                  <Text style={wd.dashedEmptyTxt}>Upload completion photos/video</Text>
                </View>
              ) : (
                <View style={{ marginBottom: 12 }}>
                  <MediaGrid items={afterMedia} onRemove={(i) => setAfterMedia(prev => prev.filter((_, idx) => idx !== i))} onPreview={setLightboxItem} />
                </View>
              )}
              <View style={wd.afterMediaBtns}>
                <TouchableOpacity style={wd.afterMediaBtn} onPress={() => pickAfterMedia('camera')}>
                  <MaterialIcons name="camera-alt" size={16} color="#0F172A" />
                  <Text style={wd.afterMediaBtnTxt}>Camera</Text>
                </TouchableOpacity>
                <TouchableOpacity style={wd.afterMediaBtn} onPress={() => pickAfterMedia('photo')}>
                  <MaterialIcons name="photo-library" size={16} color="#0F172A" />
                  <Text style={wd.afterMediaBtnTxt}>Photos</Text>
                </TouchableOpacity>
                <TouchableOpacity style={wd.afterMediaBtn} onPress={() => pickAfterMedia('video')}>
                  <MaterialIcons name="videocam" size={16} color="#0F172A" />
                  <Text style={wd.afterMediaBtnTxt}>Video</Text>
                </TouchableOpacity>
              </View>
              {!isCaretaker && (
                <TouchableOpacity
                  style={[wd.approveBtn, afterMedia.length === 0 && wd.approveBtnDisabled]}
                  onPress={handleApprove}
                  disabled={approving}
                >
                  {approving
                    ? <ActivityIndicator color="#fff" />
                    : <Text style={wd.approveBtnTxt}>{afterMedia.length === 0 ? 'Upload Completion Photo First' : 'Approve & Close Repair'}</Text>}
                </TouchableOpacity>
              )}
            </View>
          </ScrollView>
        </View>
      </Modal>
      <Lightbox item={lightboxItem} onClose={() => setLightboxItem(null)} />
    </>
  );
}

const wd = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },
  body: { padding: 16, paddingBottom: 40 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  cardSectionLabel: { fontSize: 11, fontWeight: '700', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.5 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', flex: 1, marginRight: 8 },
  cardDesc: { fontSize: 13, color: '#475569', marginBottom: 10, lineHeight: 19 },
  cardFooter: { fontSize: 11.5, color: '#94A3B8', fontWeight: '500' },
  stepLabel: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginBottom: 12 },
  emptyStep: { paddingVertical: 16, alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 10 },
  emptyStepTxt: { fontSize: 13, color: '#94A3B8' },
  vendorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  vendorInfo: { flex: 1 },
  vendorName: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  vendorPhone: { fontSize: 12, color: '#64748B', marginTop: 2 },
  vendorActions: { flexDirection: 'row', gap: 8 },
  iconBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  rechargeBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, backgroundColor: '#FEF3C7', borderRadius: 10, marginBottom: 10 },
  rechargeBtnTxt: { fontSize: 13, fontWeight: '700', color: '#92400E' },
  linkedQuoteRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12, backgroundColor: '#F0FDF4', borderRadius: 10 },
  linkedQuoteInfo: { flex: 1 },
  linkedQuoteNo: { fontSize: 13, fontWeight: '700', color: '#065F46' },
  linkedQuoteAmt: { fontSize: 12, color: '#059669', marginTop: 2 },
  attachQuoteBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 10, borderWidth: 1.5, borderColor: '#E2E8F0', borderStyle: 'dashed' },
  attachQuoteTxt: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  dashedEmpty: { alignItems: 'center', paddingVertical: 24, borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, marginBottom: 12, borderStyle: 'dashed', gap: 8 },
  dashedEmptyTxt: { fontSize: 13, color: '#94A3B8' },
  afterMediaBtns: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  afterMediaBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC' },
  afterMediaBtnTxt: { fontSize: 12, fontWeight: '600', color: '#0F172A' },
  approveBtn: { backgroundColor: '#059669', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  approveBtnDisabled: { backgroundColor: '#94A3B8' },
  approveBtnTxt: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function V3RepairsScreen({ navigation, route }) {
  const ws = useV3Workspace();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [segment, setSegment] = useState('active'); // action | active | resolved
  const [tradePill, setTradePill] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [reportSheetOpen, setReportSheetOpen] = useState(false);
  const [prefillPropertyId, setPrefillPropertyId] = useState('');
  const [prefillUnitCode, setPrefillUnitCode] = useState('');

  // Consume route params
  useEffect(() => {
    const params = route?.params || {};
    if (params.repairId) {
      setSelectedId(params.repairId);
      navigation.setParams({ repairId: undefined });
    }
    if (params.openNew) {
      setPrefillPropertyId(params.propertyId || '');
      setPrefillUnitCode(params.unitCode || '');
      setReportSheetOpen(true);
      navigation.setParams({ openNew: undefined, propertyId: undefined, unitCode: undefined });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route?.params?.repairId, route?.params?.openNew]);

  const repairs = ws.repairs || [];

  // Filter by segment
  const ACTION_STATUSES = ['reported', 'quoted', 'pending_signoff'];
  const RESOLVED_STATUSES = ['closed', 'approved'];

  const bySegment = repairs.filter(r => {
    if (segment === 'action') return ACTION_STATUSES.includes(r.status);
    if (segment === 'active') return !ACTION_STATUSES.includes(r.status) && !RESOLVED_STATUSES.includes(r.status);
    return RESOLVED_STATUSES.includes(r.status);
  });

  // Filter by trade
  const byTrade = tradePill === 'all' ? bySegment : bySegment.filter(r => r.trade === tradePill);

  // Filter by search
  const q = search.trim().toLowerCase();
  const filtered = q === '' ? byTrade : byTrade.filter(r =>
    (r.title || '').toLowerCase().includes(q) ||
    (r.propertyName || '').toLowerCase().includes(q) ||
    (r.unitCode || '').toLowerCase().includes(q) ||
    (r.workOrderNo || '').toLowerCase().includes(q)
  );

  const selectedRepair = selectedId ? repairs.find(r => r.id === selectedId) : null;

  // Badge counts
  const actionCount = repairs.filter(r => ACTION_STATUSES.includes(r.status)).length;

  const renderItem = ({ item }) => {
    const photoCount = (item.mediaUrls || []).filter(u => !u.match(/\.(mp4|mov|avi)$/i)).length;
    const videoCount = (item.mediaUrls || []).filter(u => u.match(/\.(mp4|mov|avi)$/i)).length;
    const needsQuote = item.status === 'reported' && !ws.quotations?.find(q => q.repairId === item.id || q.workOrderNo === item.workOrderNo);
    const trade = TRADES.find(t => t.key === item.trade) || TRADES[5];
    const fundi = ws.vendors?.find(v => v.id === item.vendorId);

    return (
      <TouchableOpacity style={li.card} onPress={() => setSelectedId(item.id)} activeOpacity={0.8}>
        <View style={li.cardTop}>
          <View style={{ flex: 1 }}>
            <Text style={li.woNo}>{item.workOrderNo || 'WO#---'}</Text>
            <Text style={li.title} numberOfLines={2}>{item.title}</Text>
            <Text style={li.meta}>{item.propertyName}{item.unitCode ? ' · ' + item.unitCode : ''}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 6 }}>
            <StatusPill label={item.status?.replace(/_/g, ' ') || 'Reported'} color={statusColor(item.status)} />
            {!!item.priority && <StatusPill label={item.priority} color={priorityColor(item.priority)} />}
          </View>
        </View>

        <View style={li.cardBottom}>
          <View style={li.tradeTag}>
            <MaterialIcons name={trade.icon} size={13} color="#64748B" />
            <Text style={li.tradeTagTxt}>{trade.label}</Text>
          </View>
          {(photoCount > 0 || videoCount > 0) && (
            <View style={li.mediaMeta}>
              {photoCount > 0 && (<><MaterialIcons name="photo" size={13} color="#94A3B8" /><Text style={li.mediaMetaTxt}>{photoCount}</Text></>)}
              {videoCount > 0 && (<><MaterialIcons name="videocam" size={13} color="#94A3B8" /><Text style={li.mediaMetaTxt}>{videoCount}</Text></>)}
            </View>
          )}
          {needsQuote && <View style={li.needsQuoteBadge}><Text style={li.needsQuoteTxt}>Needs Quote</Text></View>}
          <View style={{ flex: 1 }} />
          {fundi?.phone ? (
            <TouchableOpacity style={li.callBtn} onPress={(e) => { e.stopPropagation(); dialPhone(fundi.phone, fundi.name); }}>
              <MaterialIcons name="phone" size={13} color="#0F172A" />
              <Text style={li.callBtnTxt}>Call Fundi</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={s.root}>
      <V3TopBar
        title="Repairs"
        subtitle={`${repairs.length} work order${repairs.length !== 1 ? 's' : ''}`}
        onMenuPress={() => setDrawerOpen(true)}
        menuBadge={actionCount}
        rightAction={
          <TouchableOpacity style={s.addBtn} onPress={() => setReportSheetOpen(true)}>
            <MaterialIcons name="add" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />

      {/* Segment control */}
      <View style={s.segmentWrap}>
        {['action', 'active', 'resolved'].map(seg => (
          <TouchableOpacity key={seg} style={[s.segBtn, segment === seg && s.segBtnActive]} onPress={() => setSegment(seg)}>
            <Text style={[s.segTxt, segment === seg && s.segTxtActive]}>
              {seg === 'action' ? `Action (${actionCount})` : seg.charAt(0).toUpperCase() + seg.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Search bar */}
      <View style={s.searchWrap}>
        <MaterialIcons name="search" size={18} color="#94A3B8" style={{ marginLeft: 12 }} />
        <TextInput
          style={s.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search house, issue or WO number..."
          placeholderTextColor="#94A3B8"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')} style={{ paddingHorizontal: 10 }}>
            <MaterialIcons name="close" size={16} color="#94A3B8" />
          </TouchableOpacity>
        )}
      </View>

      {/* Trade pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.tradePillScroll} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        <TouchableOpacity style={[s.tradePill, tradePill === 'all' && s.tradePillActive]} onPress={() => setTradePill('all')}>
          <Text style={[s.tradePillTxt, tradePill === 'all' && s.tradePillTxtActive]}>All</Text>
        </TouchableOpacity>
        {TRADES.map(t => (
          <TouchableOpacity key={t.key} style={[s.tradePill, tradePill === t.key && s.tradePillActive]} onPress={() => setTradePill(t.key)}>
            <MaterialIcons name={t.icon} size={13} color={tradePill === t.key ? '#fff' : '#64748B'} />
            <Text style={[s.tradePillTxt, tradePill === t.key && s.tradePillTxtActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* List */}
      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16, paddingBottom: 100, flexGrow: 1 }}
        ListEmptyComponent={
          <View style={s.emptyState}>
            <MaterialIcons name="build" size={40} color="#CBD5E1" />
            <Text style={s.emptyTitle}>No repairs found</Text>
            <Text style={s.emptySubtitle}>All clear! No repairs match the current filters.</Text>
            <TouchableOpacity style={s.emptyBtn} onPress={() => setReportSheetOpen(true)}>
              <Text style={s.emptyBtnTxt}>+ Report a Repair</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {selectedRepair && (
        <WorkOrderDetail
          repair={selectedRepair}
          onClose={() => setSelectedId(null)}
          navigation={navigation}
          ws={ws}
        />
      )}

      <ReportRepairSheet
        visible={reportSheetOpen}
        onClose={() => setReportSheetOpen(false)}
        navigation={navigation}
        ws={ws}
        prefillPropertyId={prefillPropertyId}
        prefillUnitCode={prefillUnitCode}
      />

      <V3SideDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} navigation={navigation} />
    </View>
  );
}

const li = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 10, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  cardTop: { flexDirection: 'row', marginBottom: 10 },
  woNo: { fontSize: 10.5, fontWeight: '700', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  title: { fontSize: 14.5, fontWeight: '800', color: '#0F172A', marginBottom: 3 },
  meta: { fontSize: 12, color: '#64748B' },
  cardBottom: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tradeTag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#F1F5F9', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4 },
  tradeTagTxt: { fontSize: 11, fontWeight: '600', color: '#475569' },
  mediaMeta: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  mediaMetaTxt: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
  needsQuoteBadge: { backgroundColor: '#FEF3C7', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  needsQuoteTxt: { fontSize: 10.5, fontWeight: '700', color: '#92400E' },
  callBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#F1F5F9', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 },
  callBtnTxt: { fontSize: 11.5, fontWeight: '700', color: '#0F172A' },
});

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },
  addBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' },
  segmentWrap: { flexDirection: 'row', backgroundColor: '#F1F5F9', margin: 16, marginBottom: 0, borderRadius: 12, padding: 3 },
  segBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  segBtnActive: { backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  segTxt: { fontSize: 12.5, fontWeight: '700', color: '#94A3B8' },
  segTxtActive: { color: '#0F172A' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, margin: 16, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  searchInput: { flex: 1, paddingVertical: 10, paddingHorizontal: 8, fontSize: 14, color: '#0F172A' },
  tradePillScroll: { marginBottom: 10 },
  tradePill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#F8FAFC' },
  tradePillActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  tradePillTxt: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  tradePillTxtActive: { color: '#fff' },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60, gap: 10 },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  emptySubtitle: { fontSize: 13.5, color: '#64748B', textAlign: 'center', paddingHorizontal: 24 },
  emptyBtn: { marginTop: 8, backgroundColor: '#0F172A', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 },
  emptyBtnTxt: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});
