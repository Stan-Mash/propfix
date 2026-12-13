import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, FlatList,
  Modal, StyleSheet, Alert, Image, ActivityIndicator, Dimensions, BackHandler,
} from 'react-native';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useV3Workspace } from '../../context/V3WorkspaceContext';
import { StatusPill } from '../../components/V3Chrome';
import { fmtKES } from '../../data/v3SeedData';
import { dialPhone, openWhatsApp } from '../../utils/v3Exports';
import V3TopBar from '../../components/V3TopBar';
import V3SideDrawer from '../../components/V3SideDrawer';
import { tabularNums } from '../../theme';

const { width: SW, height: SH } = Dimensions.get('window');

const TRADES = [
  { key: 'Plumbing',   label: 'Plumbing',   icon: 'opacity' },
  { key: 'Electrical', label: 'Electrical', icon: 'bolt' },
  { key: 'Masonry',    label: 'Masonry',    icon: 'foundation' },
  { key: 'Carpentry',  label: 'Carpentry',  icon: 'handyman' },
  { key: 'Painting',   label: 'Painting',   icon: 'format-paint' },
  { key: 'Mechanical', label: 'Mechanical', icon: 'settings' },
];

const TRADE_QUICK_PICKS = {
  Plumbing:    ['Leaking tap', 'Blocked drain', 'Burst pipe', 'No hot water', 'Toilet flush broken'],
  Electrical:  ['Power outage', 'Faulty socket', 'Broken switch', 'No lighting', 'Circuit trip'],
  Masonry:     ['Cracked wall', 'Broken tiles', 'Leaking roof', 'Door frame damage', 'Floor crack'],
  Carpentry:   ['Broken door', 'Damaged cabinet', 'Broken window frame', 'Missing lock', 'Broken shelf'],
  Painting:    ['Paint peeling', 'Wall staining', 'Damp patches', 'Mould on wall', 'Fading paint'],
  Mechanical:  ['Gate not working', 'Pump failure', 'Boiler fault', 'Generator issue', 'Lift fault'],
};

const COMMON_UNIT_AREAS = ['Roof', 'Common Area', 'Parking', 'Corridor', 'Staircase', 'Garden'];

const PRIORITIES = ['Routine', 'Urgent', 'Emergency'];
const BEARERS = [
  { key: 'landlord_opex',  label: 'Landlord' },
  { key: 'landlord_capex', label: 'Upgrade' },
  { key: 'tenant_recharge', label: 'Bill Tenant' },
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
  if (v === 'closed' || v === 'approved' || v === 'resolved') return '#10B981';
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

// â"€â"€â"€ Media Grid â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
function MediaGrid({ items, onRemove, onPreview }) {
  if (!items || items.length === 0) return null;
  return (
    <View style={mg.grid}>
      {items.map((item, i) => (
        <TouchableOpacity key={i} style={mg.tile} onPress={() => onPreview && onPreview(item)} activeOpacity={0.8}>
          {(item.url || item.uri) ? (
            <Image source={{ uri: item.url || item.uri }} style={mg.img} resizeMode="cover" />
          ) : (
            <View style={[mg.img, mg.videoPlaceholder]} />
          )}
          {(item.kind === 'video' || item.type === 'video') && (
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
  grid:         { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile:         { width: TILE, height: TILE, borderRadius: 10, overflow: 'hidden', backgroundColor: '#E2E8F0' },
  img:              { width: '100%', height: '100%' },
  videoPlaceholder: { backgroundColor: '#1E293B' },
  playOverlay:  { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  durBadge:     { position: 'absolute', bottom: 6, right: 6, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 },
  durTxt:       { color: '#fff', fontSize: 10, fontWeight: '700' },
  gradient:     { position: 'absolute', bottom: 0, left: 0, right: 0, height: 36, backgroundColor: 'rgba(0,0,0,0.3)' },
  labelOverlay: { position: 'absolute', bottom: 6, left: 6, right: 24 },
  labelTxt:     { color: '#fff', fontSize: 11, fontWeight: '600' },
  removeBtn:    { position: 'absolute', top: 5, right: 5, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
});

// â"€â"€â"€ Lightbox â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
const VIDEO_EXTS = /\.(mp4|mov|m4v|webm|mkv|avi|3gp)(\?|$)/i;
function VideoLightbox({ uri, onClose }) {
  const isPlayable = VIDEO_EXTS.test(uri || '');
  const player = useVideoPlayer(isPlayable ? uri : null, (p) => { if (isPlayable) p.play(); });
  return (
    <Modal visible animationType="fade" transparent onRequestClose={onClose}>
      <View style={lb.backdrop}>
        <TouchableOpacity style={lb.close} onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <MaterialIcons name="close" size={24} color="#fff" />
        </TouchableOpacity>
        {isPlayable ? (
          <VideoView
            player={player}
            style={lb.videoPlayer}
            contentFit="contain"
            allowsFullscreen
            allowsPictureInPicture={false}
            nativeControls
          />
        ) : (
          <View style={[lb.videoPlayer, { alignItems: 'center', justifyContent: 'center', gap: 10 }]}>
            <MaterialIcons name="videocam-off" size={40} color="#94A3B8" />
            <Text style={{ color: '#94A3B8', fontSize: 13, textAlign: 'center', paddingHorizontal: 24 }}>
              Video preview unavailable — file not in a supported format
            </Text>
          </View>
        )}
      </View>
    </Modal>
  );
}

function Lightbox({ item, onClose }) {
  if (!item) return null;
  if (item.kind === 'video' || item.type === 'video') {
    return <VideoLightbox uri={item.url || item.uri} onClose={onClose} />;
  }
  return (
    <Modal visible animationType="fade" transparent onRequestClose={onClose}>
      <View style={lb.backdrop}>
        <TouchableOpacity style={lb.close} onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <MaterialIcons name="close" size={24} color="#fff" />
        </TouchableOpacity>
        <Image source={{ uri: item.url || item.uri }} style={lb.fullImg} resizeMode="contain" />
      </View>
    </Modal>
  );
}
const lb = StyleSheet.create({
  backdrop:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
  close:        { position: 'absolute', top: 52, right: 20, zIndex: 10, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  fullImg:      { width: SW, height: SW * 1.2 },
  videoPlayer:  { width: SW, height: SW * (9 / 16) },
});

// â"€â"€â"€ Media Normaliser â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
function normalizeMedia(richArr, uriArr) {
  if (Array.isArray(richArr) && richArr.length > 0) {
    return richArr.map(m => ({
      id:       m.id   || m.url || m.uri,
      kind:     m.kind || (m.type === 'video' ? 'video' : 'photo'),
      url:      m.url  || m.uri,
      posterUrl: m.posterUrl,
      label:    m.label || '',
      duration: m.duration,
    }));
  }
  if (Array.isArray(uriArr) && uriArr.length > 0) {
    return uriArr.map(uri => ({
      id:   uri,
      kind: uri.match(/\.(mp4|mov|avi)$/i) ? 'video' : 'photo',
      url:  uri,
      label: '',
    }));
  }
  return [];
}

// â"€â"€â"€ Report Repair Sheet â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
function ReportRepairSheet({ visible, onClose, navigation, ws, prefillPropertyId, prefillUnitCode }) {
  const [propId,       setPropId]       = useState(prefillPropertyId || '');
  const [unitCode,     setUnitCode]     = useState(prefillUnitCode || '');
  const [trade,        setTrade]        = useState('Plumbing');
  const [title,        setTitle]        = useState('');
  const [description,  setDescription]  = useState('');
  const [priority,     setPriority]     = useState('Routine');
  const [bearer,       setBearer]       = useState('landlord_opex');
  const [estCost,      setEstCost]      = useState('');
  const [media,        setMedia]        = useState([]);
  const [lightboxItem, setLightboxItem] = useState(null);
  const [submitting,   setSubmitting]   = useState(false);

  useEffect(() => {
    if (visible) {
      setPropId(prefillPropertyId || '');
      setUnitCode(prefillUnitCode || '');
      setTrade('Plumbing');
      setTitle('');
      setDescription('');
      setPriority('Routine');
      setBearer('landlord_opex');
      setEstCost('');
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
    } else if (mode === 'video-camera') {
      const cp = await ImagePicker.requestCameraPermissionsAsync();
      if (!cp.granted) { Alert.alert('Permission needed', 'Allow camera access to record video.'); return; }
      result = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Videos, quality: 0.8, videoMaxDuration: 120 });
    } else if (mode === 'video') {
      result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Videos, quality: 0.8 });
    } else {
      result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8, allowsMultipleSelection: true });
    }
    if (!result.canceled && result.assets) {
      const newItems = result.assets.map(a => ({
        uri: a.uri,
        type: a.type === 'video' ? 'video' : 'image',
        duration: a.duration ? `${Math.round(a.duration)}s` : undefined,
      }));
      setMedia(prev => [...prev, ...newItems]);
    }
  }, []);

  const removeMedia = useCallback((idx) => setMedia(prev => prev.filter((_, i) => i !== idx)), []);

  const handleSubmit = useCallback(async () => {
    if (!title.trim()) { Alert.alert('Required', 'Please enter a repair title.'); return; }
    setSubmitting(true);
    try {
      const prop = ws.properties?.find(p => p.id === propId);
      const richMedia = media.map((m, i) => ({
        id:       `bm_${Date.now()}_${i}`,
        kind:     m.type === 'video' ? 'video' : 'photo',
        url:      m.uri,
        label:    m.type === 'video' ? 'Problem video clip' : 'Site before photo',
        duration: m.duration,
      }));
      await ws.createRepair({
        title:                   title.trim(),
        description:             description.trim(),
        trade,
        priority,
        costBearer:              bearer,
        propertyId:              propId,
        propertyName:            prop?.name || '',
        unitCode:                unitCode.trim(),
        estimatedOrApprovedCost: parseFloat(estCost) || 0,
        mediaUrls:               media.map(m => m.uri),
        beforeMedia:             richMedia,
        beforePhoto:             richMedia.length > 0,
        afterMedia:              [],
        afterPhoto:              false,
        notes:                   [],
        status:                  'reported',
        reportedBy:              ws.actorName || 'Manager',
        reportedAt:              new Date(),
      });
      Alert.alert('Repair Reported', 'Work order created successfully.');
      onClose();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to create repair.');
    } finally {
      setSubmitting(false);
    }
  }, [title, trade, description, priority, bearer, estCost, propId, unitCode, media, ws, onClose]);

  const properties  = ws.properties || [];
  const isCaretaker = ws.role === 'caretaker';

  return (
    <>
      <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
        <View style={rr.sheet}>
          {/* Header */}
          <View style={rr.header}>
            <View style={{ flex: 1 }}>
              <Text style={rr.newLabel}>New Work Order</Text>
              <Text style={rr.sheetTitle}>Report Repair (Photos & Video)</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={rr.closeBtn}>
              <MaterialIcons name="close" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={rr.body} keyboardShouldPersistTaps="handled">

            {/* â"€â"€ 1. PHOTOS & VIDEOS â€" at top as in Figma â"€â"€ */}
            <View style={rr.mediaSection}>
              <View style={rr.mediaSectionHeader}>
                <Text style={rr.mediaSectionTitle}>Photos & Videos ({media.length})</Text>
                <Text style={rr.mediaSectionHint}>Tap to preview</Text>
              </View>
              {media.length > 0 && (
                <View style={{ marginBottom: 10 }}>
                  <MediaGrid items={media} onRemove={removeMedia} onPreview={setLightboxItem} />
                </View>
              )}
              <View style={rr.mediaBtns}>
                <TouchableOpacity style={rr.mediaBtn} onPress={() => pickMedia('camera')}>
                  <MaterialIcons name="camera-alt" size={18} color="#0D6E4F" />
                  <Text style={rr.mediaBtnTxt}>Take Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity style={rr.mediaBtn} onPress={() => pickMedia('video-camera')}>
                  <MaterialIcons name="videocam" size={18} color="#0D6E4F" />
                  <Text style={rr.mediaBtnTxt}>Record Video</Text>
                </TouchableOpacity>
                <TouchableOpacity style={rr.mediaBtn} onPress={() => pickMedia('photo')}>
                  <MaterialIcons name="photo-library" size={18} color="#64748B" />
                  <Text style={rr.mediaBtnTxt}>+ Gallery</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* â"€â"€ 2. Property selector â"€â"€ */}
            <Text style={rr.label}>Property</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              {properties.map(p => (
                <TouchableOpacity key={p.id} style={[rr.propPill, propId === p.id && rr.propPillActive]} onPress={() => setPropId(p.id)}>
                  <Text style={[rr.propPillTxt, propId === p.id && rr.propPillTxtActive]}>{p.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* â"€â"€ 3. Unit / Area â"€â"€ */}
            <Text style={rr.label}>Unit / Area</Text>
            <TextInput style={rr.input} value={unitCode} onChangeText={setUnitCode} placeholder="e.g. A1, Roof, Common Area" placeholderTextColor="#94A3B8" />
            {(() => {
              const propUnits = propId
                ? (ws.units || []).filter(u => u.propertyId === propId).map(u => u.unitCode).filter(Boolean)
                : [];
              const chips = [...new Set([...propUnits, ...COMMON_UNIT_AREAS])];
              if (!chips.length) return null;
              return (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={rr.quickChipsScroll} contentContainerStyle={rr.quickChipsRow}>
                  {chips.map(c => (
                    <TouchableOpacity key={c} style={[rr.quickChip, unitCode === c && rr.quickChipActive]} onPress={() => setUnitCode(c)} activeOpacity={0.7}>
                      <Text style={[rr.quickChipTxt, unitCode === c && rr.quickChipTxtActive]}>{c}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              );
            })()}

            {/* â"€â"€ 4. Trade grid â"€â"€ */}
            <Text style={rr.label}>Trade</Text>
            <View style={rr.tradeGrid}>
              {TRADES.map(t => (
                <TouchableOpacity key={t.key} style={[rr.tradeTile, trade === t.key && rr.tradeTileActive]} onPress={() => setTrade(t.key)}>
                  <MaterialIcons name={t.icon} size={16} color={trade === t.key ? '#FFFFFF' : '#475569'} />
                  <Text style={[rr.tradeTileLabel, trade === t.key && { color: '#FFFFFF' }]}>{t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* â"€â"€ 5. Priority â"€â"€ */}
            <Text style={rr.label}>Priority</Text>
            <View style={rr.pillRow}>
              {PRIORITIES.map(p => (
                <TouchableOpacity key={p} style={[rr.optPill, priority === p && { backgroundColor: priorityColor(p) }]} onPress={() => setPriority(p)}>
                  <Text style={[rr.optPillTxt, priority === p && { color: '#fff' }]}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* â"€â"€ 6. Issue title â"€â"€ */}
            <Text style={rr.label}>Issue Title *</Text>
            {(() => {
              const picks = trade ? (TRADE_QUICK_PICKS[trade] || []) : [];
              if (!picks.length) return null;
              return (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={rr.quickChipsScroll} contentContainerStyle={rr.quickChipsRow}>
                  {picks.map(p => (
                    <TouchableOpacity key={p} style={[rr.quickChip, title === p && rr.quickChipActive]} onPress={() => setTitle(p)} activeOpacity={0.7}>
                      <Text style={[rr.quickChipTxt, title === p && rr.quickChipTxtActive]}>{p}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              );
            })()}
            <TextInput style={rr.input} value={title} onChangeText={setTitle} placeholder="What is broken? (e.g. Leaking sink tap)" placeholderTextColor="#94A3B8" />

            {/* â"€â"€ 7. Description â"€â"€ */}
            <Text style={rr.label}>Description</Text>
            <TextInput style={[rr.input, { height: 72, textAlignVertical: 'top' }]} value={description} onChangeText={setDescription} placeholder="Short note on the issue..." placeholderTextColor="#94A3B8" multiline />

            {/* â"€â"€ 8. Cost bearer (hidden for caretaker) â"€â"€ */}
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

            {/* â"€â"€ 9. Estimated cost â"€â"€ */}
            <Text style={rr.label}>Estimated Cost (KES)</Text>
            <TextInput
              style={rr.input}
              value={estCost}
              onChangeText={setEstCost}
              placeholder="Est. KES (optional)"
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
            />

            {/* â"€â"€ 10. Submit â"€â"€ */}
            <TouchableOpacity
              style={[rr.submitBtn, !title.trim() && rr.submitBtnDisabled]}
              onPress={handleSubmit}
              disabled={submitting || !title.trim()}
            >
              {submitting
                ? <ActivityIndicator color="#fff" />
                : <Text style={rr.submitTxt}>Submit Repair Request</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
      <Lightbox item={lightboxItem} onClose={() => setLightboxItem(null)} />
    </>
  );
}

const rr = StyleSheet.create({
  backdrop:          { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet:             { height: SH, backgroundColor: '#fff' },
  header:            { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: 10 },
  newLabel:          { fontSize: 10.5, fontWeight: '700', color: '#0D6E4F', textTransform: 'uppercase', marginBottom: 2 },
  sheetTitle:        { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  closeBtn:          { width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  body:              { padding: 16, paddingBottom: 32 },
  label:             { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  input:             { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0F172A', marginBottom: 14 },
  // Media section at top
  mediaSection:       { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, padding: 12, marginBottom: 18 },
  mediaSectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  mediaSectionTitle:  { fontSize: 12, fontWeight: '800', color: '#0F172A' },
  mediaSectionHint:   { fontSize: 11, color: '#64748B' },
  // Property pills
  propPill:        { borderRadius: 20, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 14, paddingVertical: 7, marginRight: 8, backgroundColor: '#F8FAFC' },
  propPillActive:  { backgroundColor: '#0D6E4F', borderColor: '#0D6E4F' },
  propPillTxt:     { fontSize: 13, fontWeight: '600', color: '#475569' },
  propPillTxtActive: { color: '#fff' },
  // Trade grid â€" compact h-9 buttons (3-col, 36px height) matching Figma
  tradeGrid:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  tradeTile:       { width: (SW - 32 - 16) / 3, height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC', gap: 5 },
  tradeTileActive: { backgroundColor: '#0D6E4F', borderColor: '#0D6E4F' },
  tradeTileLabel:  { fontSize: 11, fontWeight: '700', color: '#475569' },
  // Pills
  pillRow:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  optPill:      { borderRadius: 20, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 14, paddingVertical: 7, backgroundColor: '#F8FAFC' },
  optPillActive: { backgroundColor: '#0D6E4F', borderColor: '#0D6E4F' },
  optPillTxt:   { fontSize: 13, fontWeight: '600', color: '#475569' },
  // Media buttons
  mediaBtns:        { flexDirection: 'row', gap: 8 },
  mediaBtn:         { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#fff' },
  mediaBtnTxt:      { fontSize: 12, fontWeight: '600', color: '#0F172A' },
  mediaBtnDemo:     { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#EFF6FF' },
  mediaBtnDemoTxt:  { fontSize: 12, fontWeight: '600', color: '#1D4ED8' },
  // Submit
  submitBtn:         { backgroundColor: '#0D6E4F', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  submitBtnDisabled: { backgroundColor: '#94A3B8' },
  submitTxt:         { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  // Quick-pick chips (unit picker + issue title)
  quickChipsScroll:  { marginBottom: 10, marginTop: -6 },
  quickChipsRow:     { flexDirection: 'row', gap: 6, paddingHorizontal: 0 },
  quickChip:         { borderRadius: 16, borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#F8FAFC' },
  quickChipActive:   { backgroundColor: '#0D6E4F', borderColor: '#0D6E4F' },
  quickChipTxt:      { fontSize: 12, fontWeight: '600', color: '#475569' },
  quickChipTxtActive: { color: '#FFFFFF' },
});

// â"€â"€â"€ Work Order Detail â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
function WorkOrderDetail({ repair, onClose, navigation, ws }) {
  const [afterMedia,   setAfterMedia]   = useState(() => normalizeMedia(repair.afterMedia, repair.afterMediaUrls));
  const [lightboxItem, setLightboxItem] = useState(null);
  const [approving,    setApproving]    = useState(false);
  const [noteText,     setNoteText]     = useState('');
  const [mentionQuery, setMentionQuery] = useState(null);

  const isCaretaker = ws.role === 'caretaker';
  const trade       = TRADES.find(t => t.key === repair.trade) || TRADES[0];
  const beforeMedia = useMemo(() => normalizeMedia(repair.beforeMedia, repair.mediaUrls), [repair.beforeMedia, repair.mediaUrls]);
  const linkedQuotation = ws.quotations?.find(q =>
    (repair.linkedQuoteId && q.id === repair.linkedQuoteId) ||
    q.workOrderNo === repair.workOrderNo ||
    q.repairId === repair.id
  );

  // Vendor â€" prefer fields saved directly on repair, fall back to vendors directory
  const vendor      = ws.vendors?.find(v => v.id === repair.vendorId);
  const vendorName  = repair.assignedVendor  || repair.vendorName  || vendor?.name;
  const vendorPhone = repair.assignedVendorPhone || repair.vendorPhone || vendor?.phone;

  // persist afterMedia immediately so photos/videos survive a close-reopen
  const persistAfterMedia = useCallback((items) => {
    setAfterMedia(items);
    ws.updateRepair(repair.id, {
      afterMedia:     items,
      afterMediaUrls: items.map(m => m.url),
      afterPhoto:     items.length > 0,
    });
  }, [repair.id, ws]);

  // 4-stage pipeline index
  const stageIdx =
    (repair.status === 'resolved' || repair.status === 'closed')           ? 3 :
    (repair.status === 'in_progress' || repair.status === 'pending_signoff') ? 2 :
    (repair.status === 'quoted'     || repair.status === 'approved')         ? 1 : 0;

  const pickBeforeMedia = useCallback(async (mode) => {
    const perms = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perms.granted) { Alert.alert('Permission needed', 'Allow media access.'); return; }
    let result;
    if (mode === 'video') {
      result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Videos, quality: 0.8 });
    } else {
      result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8, allowsMultipleSelection: true });
    }
    if (!result.canceled && result.assets) {
      const newItems = result.assets.map((a, i) => ({
        id:       `bm_${Date.now()}_${i}`,
        kind:     a.type === 'video' ? 'video' : 'photo',
        url:      a.uri,
        label:    a.type === 'video' ? 'Problem video clip' : 'Site before photo',
        duration: a.duration ? `${Math.round(a.duration)}s` : undefined,
      }));
      const updated = [...beforeMedia, ...newItems];
      ws.updateRepair(repair.id, {
        beforeMedia: updated,
        beforePhoto: true,
        mediaUrls:   updated.map(m => m.url),
      });
    }
  }, [repair, beforeMedia, ws]);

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
      const newItems = result.assets.map((a, i) => ({
        id:       `am_${Date.now()}_${i}`,
        kind:     a.type === 'video' ? 'video' : 'photo',
        url:      a.uri,
        label:    a.type === 'video' ? 'Completed repair video' : 'Completed repair photo',
        duration: a.duration ? `${Math.round(a.duration)}s` : undefined,
      }));
      persistAfterMedia([...afterMedia, ...newItems]);
    }
  }, [afterMedia, persistAfterMedia]);

  const handleApprove = useCallback(async () => {
    if (afterMedia.length === 0) {
      Alert.alert('Required', 'Upload at least one completion photo or video before approving.');
      return;
    }
    setApproving(true);
    try {
      // Save 'resolved' (not 'closed') so RESOLVED_STATUSES filter picks it up
      await ws.updateRepair(repair.id, {
        status:         'resolved',
        closedAt:       new Date(),
        afterMedia:     afterMedia,
        afterMediaUrls: afterMedia.map(m => m.url),
        afterPhoto:     true,
      });
      Alert.alert('Repair Closed', 'Work order has been approved and closed.');
      onClose();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to approve repair.');
    } finally {
      setApproving(false);
    }
  }, [afterMedia, repair, ws, onClose]);

  return (
    <>
      <Modal visible animationType="slide" onRequestClose={onClose}>
        <View style={wd.root}>
          <V3TopBar
            title={repair.workOrderNo || 'Work Order'}
            subtitle={repair.propertyName ? `${repair.propertyName} · ${repair.unitCode ? 'House ' + repair.unitCode : (repair.areaLabel || 'Common Area')}` : undefined}
            showBack
            onBackPress={onClose}
          />
          <ScrollView contentContainerStyle={wd.body}>

            {/* â"€â"€ Status card with 4-stage visual pipeline â"€â"€ */}
            <View style={wd.card}>
              <View style={wd.stageHeaderRow}>
                <Text style={wd.cardSectionLabel}>Work Order Stage</Text>
                <StatusPill label={repair.priority || 'Routine'} color={priorityColor(repair.priority)} />
              </View>
              <View style={wd.pipelineRow}>
                {['1. Reported', '2. Fundi', '3. Fixing', '4. Done'].map((lbl, idx) => (
                  <View key={lbl} style={[wd.pipelineStep, idx <= stageIdx && wd.pipelineStepActive]}>
                    <Text
                      style={[wd.pipelineStepTxt, idx <= stageIdx && wd.pipelineStepTxtActive]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {lbl}
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={wd.cardTitle}>{repair.title}</Text>
              {!!repair.description && <Text style={wd.cardDesc}>{repair.description}</Text>}
              <View style={wd.cardFooterRow}>
                <Text style={wd.cardFooter}>Reported by {repair.reportedBy || 'Unknown'}</Text>
                <Text style={wd.cardFooter}>{repair.createdAt || fmtDate(repair.reportedAt)}</Text>
              </View>
            </View>

            {/* â"€â"€ Warranty / Guarantee alert banner â"€â"€ */}
            {!!repair.warrantyClaimAlert && (
              <View style={wd.warrantyAlert}>
                <MaterialIcons name="warning" size={16} color="#DC2626" style={{ marginTop: 1 }} />
                <View style={{ flex: 1 }}>
                  <Text style={wd.warrantyTitle}>Free Guarantee / Warranty Active</Text>
                  <Text style={wd.warrantyBody}>{repair.warrantyClaimAlert}</Text>
                </View>
              </View>
            )}

            {/* â"€â"€ Step 1 â€" Problem Photos & Videos â"€â"€ */}
            <View style={wd.card}>
              <View style={wd.stepLabelRow}>
                <View>
                  <Text style={wd.stepLabel}>1. Problem Photos & Videos ({beforeMedia.length})</Text>
                  <Text style={wd.stepSubtitle}>Tap any photo or video to view full screen</Text>
                </View>
              </View>
              {beforeMedia.length > 0 ? (
                <MediaGrid items={beforeMedia} onPreview={setLightboxItem} />
              ) : (
                <View style={wd.emptyStep}><Text style={wd.emptyStepTxt}>No before photos attached</Text></View>
              )}
              <View style={wd.afterMediaBtns}>
                <TouchableOpacity style={wd.afterMediaBtn} onPress={() => pickBeforeMedia('photo')}>
                  <MaterialIcons name="photo-library" size={16} color="#059669" />
                  <Text style={wd.afterMediaBtnTxt}>+ Add Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity style={wd.afterMediaBtn} onPress={() => pickBeforeMedia('video')}>
                  <MaterialIcons name="videocam" size={16} color="#1D4ED8" />
                  <Text style={wd.afterMediaBtnTxt}>+ Add Video</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* â"€â"€ Step 2 â€" Assign Fundi â"€â"€ */}
            <View style={wd.card}>
              <Text style={wd.stepLabel}>2. Assigned Fundi / Technician</Text>

              {vendorName ? (
                <View>
                  <View style={wd.vendorRow}>
                    <View style={wd.vendorInfo}>
                      <Text style={wd.vendorName}>{vendorName}</Text>
                      {!!vendorPhone && <Text style={wd.vendorPhone}>{vendorPhone}</Text>}
                    </View>
                    <StatusPill label={trade.label} color="#8B5CF6" />
                  </View>
                  {!!vendorPhone && (
                    <View style={wd.vendorBtns}>
                      <TouchableOpacity style={wd.callBtn} onPress={() => dialPhone(vendorPhone, vendorName)}>
                        <MaterialIcons name="phone" size={16} color="#1D4ED8" />
                        <Text style={wd.callBtnTxt}>Call Fundi</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={wd.waBtn}
                        onPress={() => openWhatsApp(vendorPhone, `Hi ${vendorName}, regarding WO ${repair.workOrderNo || ''}`)}
                      >
                        <FontAwesome5 name="whatsapp" size={16} color="#25D366" />
                        <Text style={wd.waBtnTxt}>WhatsApp Fundi</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ) : (
                <View>
                  <Text style={wd.assignHint}>Tap a saved fundi to assign in 1 click:</Text>
                  <View style={wd.vendorChips}>
                    {(ws.vendors || []).map(v => (
                      <TouchableOpacity
                        key={v.id}
                        style={wd.vendorChip}
                        onPress={() => ws.updateRepair(repair.id, {
                          vendorId:            v.id,
                          vendorName:          v.name,
                          vendorPhone:         v.phone,
                          assignedVendor:      v.name,
                          assignedVendorPhone: v.phone,
                          status: repair.status === 'reported' ? 'in_progress' : repair.status,
                        })}
                      >
                        <Text style={wd.vendorChipTxt}>+ {v.name} ({v.trade})</Text>
                      </TouchableOpacity>
                    ))}
                    {(ws.vendors || []).length === 0 && (
                      <View style={wd.emptyStep}><Text style={wd.emptyStepTxt}>No saved fundis yet</Text></View>
                    )}
                  </View>
                </View>
              )}
            </View>

            {/* â"€â"€ Step 3 â€" Quotation & Cost â"€â"€ */}
            <View style={wd.card}>
              <View style={wd.cardRow}>
                <Text style={wd.stepLabel}>3. Cost & Who Pays</Text>
                <Text style={wd.costDisplay}>{fmtKES(repair.estimatedOrApprovedCost || 0)}</Text>
              </View>

              {/* 3-button cost bearer selector â€" hidden for caretaker */}
              {!isCaretaker && (
                <View style={wd.bearerRow}>
                  {BEARERS.map(opt => {
                    const isActive = repair.costBearer === opt.key ||
                      (opt.key === 'tenant_recharge' && repair.costBearer === 'bill_tenant');
                    return (
                      <TouchableOpacity
                        key={opt.key}
                        style={[wd.bearerBtn, isActive && wd.bearerBtnActive]}
                        onPress={() => {
                          ws.updateRepair(repair.id, { costBearer: opt.key });
                          if (opt.key === 'tenant_recharge') {
                            Alert.alert(
                              'Tenant Recharge',
                              `Added ${fmtKES(repair.estimatedOrApprovedCost || 0)} to House ${repair.unitCode || ''} monthly bill.`
                            );
                          }
                        }}
                      >
                        <Text style={[wd.bearerBtnTxt, isActive && wd.bearerBtnTxtActive]}>{opt.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {linkedQuotation ? (
                <TouchableOpacity
                  style={wd.linkedQuoteRow}
                  onPress={() => { onClose(); navigation.navigate('QuotesTab', { quoteId: linkedQuotation.id }); }}
                >
                  <View style={wd.linkedQuoteInfo}>
                    <Text style={wd.linkedQuoteNo}>
                      Quotation {linkedQuotation.refNumber || linkedQuotation.quoteNo || 'Quote'} ({linkedQuotation.status || 'pending'})
                    </Text>
                    <Text style={wd.linkedQuoteAmt}>
                      {linkedQuotation.vendorName}{linkedQuotation.vendorName ? ' · ' : ''}{fmtKES(linkedQuotation.grandTotal || linkedQuotation.amount || 0)}
                    </Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={20} color="#94A3B8" />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={wd.attachQuoteBtn}
                  onPress={() => {
                    onClose();
                    navigation.navigate('QuotesTab', {
                      openNew:     true,
                      workOrderNo: repair.workOrderNo,
                      propertyId:  repair.propertyId,
                      unitOrArea:  repair.unitCode,
                      title:       repair.title,
                    });
                  }}
                >
                  <MaterialIcons name="receipt" size={16} color="#1D4ED8" />
                  <Text style={wd.attachQuoteTxt}>+ Attach Fundi Quotation (BoQ)</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* â"€â"€ Step 4 â€" Completion Photos & Video â"€â"€ */}
            <View style={wd.card}>
              <View>
                <Text style={wd.stepLabel}>4. Completion Photos & Video ({afterMedia.length})</Text>
                <Text style={wd.stepSubtitle}>Take photo or video after fundi finishes the repair</Text>
              </View>
              {afterMedia.length === 0 ? (
                <View style={wd.dashedEmpty}>
                  <MaterialIcons name="add-photo-alternate" size={28} color="#CBD5E1" />
                  <Text style={wd.dashedEmptyTxt}>Upload completion photos/video</Text>
                </View>
              ) : (
                <View style={{ marginBottom: 12 }}>
                  <MediaGrid
                    items={afterMedia}
                    onRemove={(i) => persistAfterMedia(afterMedia.filter((_, idx) => idx !== i))}
                    onPreview={setLightboxItem}
                  />
                </View>
              )}
              <View style={wd.afterMediaBtns}>
                <TouchableOpacity style={wd.afterMediaBtn} onPress={() => pickAfterMedia('photo')}>
                  <MaterialIcons name="photo-library" size={16} color="#059669" />
                  <Text style={wd.afterMediaBtnTxt}>+ Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity style={wd.afterMediaBtn} onPress={() => pickAfterMedia('video')}>
                  <MaterialIcons name="videocam" size={16} color="#1D4ED8" />
                  <Text style={wd.afterMediaBtnTxt}>+ Video</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={wd.snapDemoBtn}
                  onPress={() => persistAfterMedia([...afterMedia, {
                    id:    `demo_after_${Date.now()}`,
                    kind:  'photo',
                    url:   'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=700&q=80',
                    label: 'Completed repair — after (Demo)',
                  }])}
                >
                  <MaterialIcons name="check-circle" size={16} color="#065F46" />
                  <Text style={wd.snapDemoBtnTxt}>Snap Demo</Text>
                </TouchableOpacity>
              </View>
              {!isCaretaker && repair.status !== 'resolved' && (
                <TouchableOpacity
                  style={[wd.approveBtn, afterMedia.length === 0 && wd.approveBtnDisabled]}
                  onPress={afterMedia.length === 0 ? () => pickAfterMedia('photo') : handleApprove}
                  disabled={approving}
                >
                  {approving
                    ? <ActivityIndicator color="#fff" />
                    : <Text style={wd.approveBtnTxt}>
                        {afterMedia.length === 0 ? '+ Add Completion Photo' : 'Approve & Close Repair'}
                      </Text>}
                </TouchableOpacity>
              )}
            </View>

            {/* â"€â"€ Step 5 â€" Site Updates / Progress Thread â"€â"€ */}
            <View style={wd.card}>
              <Text style={wd.stepLabel}>Site Updates ({(repair.notes || []).length})</Text>
              {(repair.notes || []).map(n => (
                <View key={n.id} style={wd.noteItem}>
                  <View style={wd.noteHeader}>
                    <Text style={wd.noteAuthor}>{n.author}</Text>
                    <Text style={wd.noteTime}>{n.time}</Text>
                  </View>
                  <Text style={wd.noteBody}>{n.text}</Text>
                  {!!n.mediaUri && (
                    <Image source={{ uri: n.mediaUri }} style={wd.noteThumb} resizeMode="cover" />
                  )}
                </View>
              ))}

              {/* @mention suggestion panel */}
              {mentionQuery !== null && (
                <View style={wd.mentionPanel}>
                  {(ws.workers || [])
                    .filter(w => !mentionQuery || w.name.toLowerCase().startsWith(mentionQuery.toLowerCase()))
                    .slice(0, 4)
                    .map(w => (
                      <TouchableOpacity
                        key={w.id}
                        style={wd.mentionItem}
                        onPress={() => {
                          setNoteText(t => t.replace(/@\w*$/, `@${w.name} `));
                          setMentionQuery(null);
                        }}
                      >
                        <Text style={wd.mentionItemTxt}>{w.name}</Text>
                        <Text style={wd.mentionItemRole}>{w.role || 'Caretaker'}</Text>
                      </TouchableOpacity>
                    ))}
                  {(ws.workers || []).length === 0 && (
                    <View style={wd.mentionItem}>
                      <Text style={wd.mentionItemRole}>No caretakers on record</Text>
                    </View>
                  )}
                </View>
              )}

              {/* Thread media capture */}
              <View style={wd.threadMediaRow}>
                <TouchableOpacity
                  style={wd.threadMediaBtn}
                  onPress={async () => {
                    const cp = await ImagePicker.requestCameraPermissionsAsync();
                    if (!cp.granted) { Alert.alert('Permission needed', 'Allow camera access.'); return; }
                    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
                    if (!r.canceled && r.assets?.[0]) {
                      const uri = r.assets[0].uri;
                      ws.updateRepair(repair.id, {
                        notes: [...(repair.notes || []), { id: `nt_${Date.now()}`, author: ws.actorName || 'Manager', text: 'Photo update', time: 'Just now', mediaUri: uri }],
                      });
                    }
                  }}
                >
                  <MaterialIcons name="camera-alt" size={15} color="#0D6E4F" />
                  <Text style={wd.threadMediaBtnTxt}>Take Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={wd.threadMediaBtn}
                  onPress={async () => {
                    const cp = await ImagePicker.requestCameraPermissionsAsync();
                    if (!cp.granted) { Alert.alert('Permission needed', 'Allow camera access.'); return; }
                    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Videos, quality: 0.8, videoMaxDuration: 60 });
                    if (!r.canceled && r.assets?.[0]) {
                      const uri = r.assets[0].uri;
                      ws.updateRepair(repair.id, {
                        notes: [...(repair.notes || []), { id: `nt_${Date.now()}`, author: ws.actorName || 'Manager', text: 'Video update', time: 'Just now', mediaUri: uri }],
                      });
                    }
                  }}
                >
                  <MaterialIcons name="videocam" size={15} color="#0D6E4F" />
                  <Text style={wd.threadMediaBtnTxt}>Record Video</Text>
                </TouchableOpacity>
              </View>

              <View style={wd.noteInputRow}>
                <TextInput
                  style={wd.noteInput}
                  value={noteText}
                  onChangeText={(text) => {
                    setNoteText(text);
                    const match = text.match(/@(\w*)$/);
                    setMentionQuery(match ? match[1] : null);
                  }}
                  placeholder="Update or @mention caretaker / field officer..."
                  placeholderTextColor="#94A3B8"
                />
                <TouchableOpacity
                  style={wd.atBtn}
                  onPress={() => { setNoteText(t => t + '@'); setMentionQuery(''); }}
                >
                  <Text style={wd.atBtnTxt}>@</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[wd.postBtn, !noteText.trim() && wd.postBtnDisabled]}
                  disabled={!noteText.trim()}
                  onPress={() => {
                    ws.updateRepair(repair.id, {
                      notes: [
                        ...(repair.notes || []),
                        {
                          id:     `nt_${Date.now()}`,
                          author: ws.actorName || 'Manager',
                          text:   noteText.trim(),
                          time:   'Just now',
                        },
                      ],
                    });
                    setNoteText('');
                    setMentionQuery(null);
                  }}
                >
                  <Text style={wd.postBtnTxt}>Post</Text>
                </TouchableOpacity>
              </View>
            </View>

          </ScrollView>
        </View>
      </Modal>
      <Lightbox item={lightboxItem} onClose={() => setLightboxItem(null)} />
    </>
  );
}

const wd = StyleSheet.create({
  root:    { flex: 1, backgroundColor: '#F8FAFC' },
  body:    { padding: 16, paddingBottom: 40 },
  card:    { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  // Header card
  cardSectionLabel: { fontSize: 11, fontWeight: '700', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.5 },
  cardTitle:        { fontSize: 15.5, fontWeight: '800', color: '#0F172A', marginTop: 4, marginBottom: 4, lineHeight: 22 },
  stageHeaderRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  cardFooterRow:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9', marginTop: 8 },
  cardDesc:         { fontSize: 13, color: '#475569', marginBottom: 10, lineHeight: 19 },
  cardFooter:       { fontSize: 11.5, color: '#94A3B8', fontWeight: '500', marginTop: 8 },
  stepLabel:        { fontSize: 13, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  stepLabelRow:     { marginBottom: 10 },
  stepSubtitle:     { fontSize: 11, color: '#64748B', marginBottom: 8 },
  emptyStep:        { paddingVertical: 16, alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 10 },
  emptyStepTxt:     { fontSize: 13, color: '#94A3B8' },
  // 4-stage pipeline
  pipelineRow:         { flexDirection: 'row', gap: 6, marginBottom: 14 },
  pipelineStep:        { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  pipelineStepActive:  { backgroundColor: '#0D6E4F' },
  pipelineStepTxt:     { fontSize: 10, fontWeight: '800', color: '#94A3B8', textAlign: 'center' },
  pipelineStepTxtActive: { color: '#FFFFFF' },
  // Warranty alert
  warrantyAlert: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: 14, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', marginBottom: 12, alignItems: 'flex-start' },
  warrantyTitle: { fontSize: 12.5, fontWeight: '800', color: '#991B1B', marginBottom: 3 },
  warrantyBody:  { fontSize: 12, color: '#991B1B', lineHeight: 17 },
  // Vendor
  vendorRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  vendorInfo:  { flex: 1 },
  vendorName:  { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  vendorPhone: { fontSize: 12, color: '#64748B', marginTop: 2 },
  // Labeled call / whatsapp buttons
  vendorBtns: { flexDirection: 'row', gap: 8 },
  callBtn:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, borderRadius: 10, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' },
  callBtnTxt: { fontSize: 12, fontWeight: '700', color: '#1D4ED8' },
  waBtn:      { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, borderRadius: 10, backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0' },
  waBtnTxt:   { fontSize: 12, fontWeight: '700', color: '#065F46' },
  // 1-click vendor chips
  assignHint:  { fontSize: 11.5, color: '#64748B', marginBottom: 10 },
  vendorChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  vendorChip:  { borderRadius: 20, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#F8FAFC' },
  vendorChipTxt: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  // Cost section
  costDisplay:      { fontSize: 15, fontWeight: '800', color: '#0D6E4F' },
  bearerRow:        { flexDirection: 'row', gap: 8, marginBottom: 12 },
  bearerBtn:        { flex: 1, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC', alignItems: 'center' },
  bearerBtnActive:  { backgroundColor: '#0D6E4F', borderColor: '#0D6E4F' },
  bearerBtnTxt:     { fontSize: 12, fontWeight: '700', color: '#475569' },
  bearerBtnTxtActive: { color: '#FFFFFF' },
  // Linked quote
  linkedQuoteRow:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12, backgroundColor: '#F8FAFC', borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1' },
  linkedQuoteInfo: { flex: 1 },
  linkedQuoteNo:   { fontSize: 11, fontWeight: '700', color: '#1D4ED8' },
  linkedQuoteAmt:  { fontSize: 12.5, fontWeight: '700', color: '#0F172A', marginTop: 2 },
  attachQuoteBtn:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#EFF6FF' },
  attachQuoteTxt:  { fontSize: 13, fontWeight: '700', color: '#1D4ED8' },
  // Completion
  dashedEmpty:     { alignItems: 'center', paddingVertical: 24, borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 12, marginBottom: 12, borderStyle: 'dashed', gap: 8 },
  dashedEmptyTxt:  { fontSize: 13, color: '#94A3B8' },
  afterMediaBtns:  { flexDirection: 'row', gap: 8, marginBottom: 14, marginTop: 12 },
  afterMediaBtn:   { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC' },
  afterMediaBtnTxt: { fontSize: 12, fontWeight: '600', color: '#0F172A' },
  snapDemoBtn:     { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: '#A7F3D0', backgroundColor: '#ECFDF5' },
  snapDemoBtnTxt:  { fontSize: 11, fontWeight: '700', color: '#065F46' },
  approveBtn:        { backgroundColor: '#0D6E4F', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  approveBtnDisabled: { backgroundColor: '#94A3B8' },
  approveBtnTxt:     { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  // Notes
  noteItem:     { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  noteHeader:   { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  noteAuthor:   { fontSize: 11, fontWeight: '700', color: '#475569' },
  noteTime:     { fontSize: 11, color: '#94A3B8' },
  noteBody:     { fontSize: 12.5, color: '#0F172A', lineHeight: 18 },
  noteInputRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  noteInput:    { flex: 1, height: 40, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, fontSize: 13, color: '#0F172A' },
  noteThumb:    { width: '100%', height: 120, borderRadius: 8, marginTop: 6 },
  postBtn:         { height: 40, paddingHorizontal: 16, borderRadius: 10, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center' },
  postBtnDisabled: { backgroundColor: '#CBD5E1' },
  postBtnTxt:      { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  // Thread media row
  threadMediaRow:    { flexDirection: 'row', gap: 8, marginBottom: 8, marginTop: 4 },
  threadMediaBtn:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 36, borderRadius: 10, borderWidth: 1, borderColor: '#A7F3D0', backgroundColor: '#ECFDF5' },
  threadMediaBtnTxt: { fontSize: 11.5, fontWeight: '700', color: '#0D6E4F' },
  // @mention
  atBtn:          { width: 40, height: 40, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center' },
  atBtnTxt:       { fontSize: 14, fontWeight: '800', color: '#475569' },
  mentionPanel:   { backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 6, overflow: 'hidden' },
  mentionItem:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  mentionItemTxt: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  mentionItemRole:{ fontSize: 11, color: '#64748B' },
});

// â"€â"€â"€ Main Screen â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
export default function V3RepairsScreen({ navigation, route }) {
  const ws = useV3Workspace();
  const [drawerOpen,         setDrawerOpen]         = useState(false);
  const [segment,            setSegment]            = useState('action');
  const [tradePill,          setTradePill]          = useState('all');
  const [search,             setSearch]             = useState('');
  const [selectedId,         setSelectedId]         = useState(null);
  const [reportSheetOpen,    setReportSheetOpen]    = useState(false);
  const [prefillPropertyId,  setPrefillPropertyId]  = useState('');
  const [prefillUnitCode,    setPrefillUnitCode]    = useState('');

  useEffect(() => {
    const params = route?.params || {};
    if (params.repairId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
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

  // Android back: close WorkOrderDetail before native back
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (selectedId) { setSelectedId(null); return true; }
      if (reportSheetOpen) { setReportSheetOpen(false); return true; }
      return false;
    });
    return () => sub.remove();
  }, [selectedId, reportSheetOpen]);

  const allRepairs = ws.repairs || [];
  const globalPropId = ws.globalPropId;
  const repairs = globalPropId === 'all' ? allRepairs : allRepairs.filter(r => r.propertyId === globalPropId);

  const activeScopeLabel = globalPropId !== 'all'
    ? (ws.allProperties || ws.properties || []).find(p => p.id === globalPropId)?.name || 'Filtered'
    : null;

  const landlordOpexKES = repairs.filter(r => r.costBearer === 'landlord_opex').reduce((sum, r) => sum + (r.estimatedOrApprovedCost || 0), 0);
  const tenantRechargeKES = repairs.filter(r => r.costBearer === 'tenant_recharge' || r.costBearer === 'bill_tenant').reduce((sum, r) => sum + (r.estimatedOrApprovedCost || 0), 0);

  // 'closed' treated as legacy alias for 'resolved'
  const ACTION_STATUSES   = ['reported', 'quoted', 'pending_signoff'];
  const ONGOING_STATUSES  = ['approved', 'in_progress'];
  const RESOLVED_STATUSES = ['resolved', 'closed'];

  const bySegment = repairs.filter(r => {
    if (segment === 'action')  return ACTION_STATUSES.includes(r.status);
    if (segment === 'active')  return ONGOING_STATUSES.includes(r.status);
    return RESOLVED_STATUSES.includes(r.status);
  });

  const byTrade  = tradePill === 'all' ? bySegment : bySegment.filter(r => r.trade === tradePill);
  const q        = search.trim().toLowerCase();
  const filtered = q === '' ? byTrade : byTrade.filter(r =>
    (r.title        || '').toLowerCase().includes(q) ||
    (r.propertyName || '').toLowerCase().includes(q) ||
    (r.unitCode     || '').toLowerCase().includes(q) ||
    (r.workOrderNo  || '').toLowerCase().includes(q)
  );

  const selectedRepair = selectedId ? repairs.find(r => r.id === selectedId) : null;

  const actionCount   = repairs.filter(r => ACTION_STATUSES.includes(r.status)).length;
  const ongoingCount  = repairs.filter(r => ONGOING_STATUSES.includes(r.status)).length;
  const resolvedCount = repairs.filter(r => RESOLVED_STATUSES.includes(r.status)).length;

  const renderItem = ({ item }) => {
    const bMedia = normalizeMedia(item.beforeMedia, item.mediaUrls);
    const aMedia = normalizeMedia(item.afterMedia,  item.afterMediaUrls);
    const thumb  = aMedia[0] || bMedia[0] || null;
    const thumbUri   = thumb ? (thumb.posterUrl || thumb.url) : null;
    const isVideo    = thumb?.kind === 'video';
    const photoCount = [...bMedia, ...aMedia].filter(m => m.kind === 'photo').length;
    const videoCount = [...bMedia, ...aMedia].filter(m => m.kind === 'video').length;
    const linkedQuote = ws.quotations?.find(q =>
      (item.linkedQuoteId && q.id === item.linkedQuoteId) ||
      q.repairId === item.id ||
      q.workOrderNo === item.workOrderNo
    );
    const vendor      = ws.vendors?.find(v => v.id === item.vendorId);
    const vendorPhone = item.assignedVendorPhone || item.vendorPhone || vendor?.phone;
    const vendorName  = item.assignedVendor      || item.vendorName  || vendor?.name || 'Fundi';

    const mediaParts = [];
    if (photoCount > 0) mediaParts.push(`${photoCount} photo${photoCount > 1 ? 's' : ''}`);
    if (videoCount > 0) mediaParts.push(`${videoCount} video${videoCount > 1 ? 's' : ''}`);

    const priceVal   = item.estimatedOrApprovedCost || 0;
    const priceLabel = priceVal ? fmtKES(priceVal) : 'Needs Quote';
    const priceIsKES = !!priceVal;

    return (
      <TouchableOpacity style={li.card} onPress={() => setSelectedId(item.id)} activeOpacity={0.8}>
        <View style={li.cardRow}>
          {thumbUri ? (
            <View style={li.thumb}>
              <Image source={{ uri: thumbUri }} style={li.thumbImg} resizeMode="cover" />
              {videoCount > 0 && (
                <View style={li.videoBadge}>
                  <MaterialIcons name="play-arrow" size={10} color="#FFFFFF" />
                </View>
              )}
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            <View style={li.topRow}>
              <Text style={li.woNo} numberOfLines={1}>
                {item.workOrderNo || 'WO#---'} Â· {item.unitCode ? 'House ' + item.unitCode : (item.areaLabel || 'Site')}
              </Text>
              {!!item.priority && (
                <StatusPill label={item.priority} color={priorityColor(item.priority)} />
              )}
            </View>
            <Text style={li.title} numberOfLines={2}>{item.title}</Text>
            <Text style={li.meta} numberOfLines={1}>
              {item.propertyName || 'â€"'} Â· {photoCount} photo{photoCount !== 1 ? 's' : ''}{videoCount > 0 ? `, ${videoCount} video` : ''}
            </Text>
          </View>
        </View>
        <View style={li.cardBottom}>
          <Text style={li.price}>{priceLabel}</Text>
          <View style={{ flex: 1 }} />
          {!!vendorPhone && (
            <TouchableOpacity
              style={li.fundiBtn}
              onPress={() => dialPhone(vendorPhone, vendorName)}
            >
              <MaterialIcons name="phone" size={13} color="#1D4ED8" />
              <Text style={li.fundiBtnTxt}>Fundi</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={li.openJobBtn} onPress={() => setSelectedId(item.id)}>
            <Text style={li.openJobTxt}>Open Job</Text>
            <MaterialIcons name="chevron-right" size={16} color="#0F172A" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={s.root}>
      <V3TopBar
        title="Repairs"
        subtitle={`${filtered.length} work order${filtered.length !== 1 ? 's' : ''}`}
        onMenuPress={() => setDrawerOpen(true)}
        menuBadge={actionCount}
        rightAction={
          <TouchableOpacity style={s.addBtn} onPress={() => setReportSheetOpen(true)}>
            <MaterialIcons name="add" size={15} color="#FFFFFF" />
            <Text style={s.addBtnTxt}>New</Text>
          </TouchableOpacity>
        }
      />

      {activeScopeLabel && (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 6, backgroundColor: '#F0FDF4', borderBottomWidth: 1, borderBottomColor: '#BBF7D0', gap: 6 }}>
          <MaterialIcons name="filter-list" size={14} color="#059669" />
          <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: '#059669' }}>{activeScopeLabel}</Text>
          <TouchableOpacity onPress={() => ws.setGlobalPropId('all')}>
            <MaterialIcons name="close" size={16} color="#059669" />
          </TouchableOpacity>
        </View>
      )}

      {(landlordOpexKES > 0 || tenantRechargeKES > 0) && (
        <View style={s.costBearerBar}>
          <Text style={s.costBearerTxt}>
            <Text style={s.costBearerLabel}>Landlord OpEx </Text>
            <Text style={[s.costBearerAmt, tabularNums]}>{fmtKES(landlordOpexKES)}</Text>
            <Text style={s.costBearerSep}>{'  ·  '}</Text>
            <Text style={s.costBearerLabel}>Tenant Recharge </Text>
            <Text style={[s.costBearerAmt, tabularNums]}>{fmtKES(tenantRechargeKES)}</Text>
          </Text>
        </View>
      )}

      <View style={s.segmentWrap}>
        {[
          { key: 'action',   label: `Needs Action (${actionCount})` },
          { key: 'active',   label: `Ongoing (${ongoingCount})` },
          { key: 'resolved', label: `Completed (${resolvedCount})` },
        ].map(({ key, label }) => (
          <TouchableOpacity key={key} style={[s.segBtn, segment === key && s.segBtnActive]} onPress={() => setSegment(key)}>
            <Text style={[s.segTxt, segment === key && s.segTxtActive]} numberOfLines={1} adjustsFontSizeToFit>
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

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

      <View style={s.tradePillWrap}>
        <TouchableOpacity style={[s.tradePill, tradePill === 'all' && s.tradePillActive]} onPress={() => setTradePill('all')}>
          <Text style={[s.tradePillTxt, tradePill === 'all' && s.tradePillTxtActive]}>All</Text>
        </TouchableOpacity>
        {TRADES.map(t => (
          <TouchableOpacity key={t.key} style={[s.tradePill, tradePill === t.key && s.tradePillActive]} onPress={() => setTradePill(t.key)}>
            <MaterialIcons name={t.icon} size={13} color={tradePill === t.key ? '#fff' : '#64748B'} />
            <Text style={[s.tradePillTxt, tradePill === t.key && s.tradePillTxtActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16, paddingBottom: 100, flexGrow: 1 }}
        ListEmptyComponent={
          <View style={s.emptyState}>
            <Text style={s.emptyTitle}>No repairs in this view</Text>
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
  card:         { backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 10, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  cardRow:      { flexDirection: 'row', gap: 12, marginBottom: 12 },
  thumb:        { width: 64, height: 64, borderRadius: 10, overflow: 'hidden', backgroundColor: '#F1F5F9' },
  thumbImg:     { width: '100%', height: '100%' },
  videoBadge:   { position: 'absolute', bottom: 4, right: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: '#0D6E4F', alignItems: 'center', justifyContent: 'center' },
  thumbEmpty:   { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  topRow:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 },
  woNo:         { fontSize: 10.5, fontWeight: '700', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.4, flex: 1, marginRight: 6 },
  priorityPill: { borderRadius: 20, borderWidth: 1, paddingHorizontal: 7, paddingVertical: 2 },
  priorityPillTxt: { fontSize: 10.5, fontWeight: '700' },
  title:        { fontSize: 14, fontWeight: '800', color: '#0F172A', marginBottom: 3, lineHeight: 19 },
  meta:         { fontSize: 11.5, color: '#64748B' },
  cardBottom:   { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 10 },
  price:        { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  priceNeeds:   { color: '#F59E0B', fontSize: 11.5 },
  fundiBtn:     { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#EFF6FF', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: '#BFDBFE' },
  fundiBtnTxt:  { fontSize: 11.5, fontWeight: '700', color: '#1D4ED8' },
  openJobBtn:   { flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#F1F5F9' },
  openJobTxt:   { fontSize: 11.5, fontWeight: '700', color: '#0F172A' },
});

const s = StyleSheet.create({
  root:          { flex: 1, backgroundColor: '#F8FAFC' },
  addBtn:        { height: 40, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#0D6E4F', flexDirection: 'row', alignItems: 'center', gap: 4 },
  addBtnTxt:     { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  segmentWrap:   { flexDirection: 'row', backgroundColor: '#F1F5F9', margin: 16, marginBottom: 0, borderRadius: 12, padding: 3 },
  segBtn:        { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  segBtnActive:  { backgroundColor: '#0D6E4F' },
  segTxt:        { fontSize: 12.5, fontWeight: '700', color: '#64748B' },
  segTxtActive:  { color: '#fff' },
  searchWrap:    { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, margin: 16, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  searchInput:   { flex: 1, paddingVertical: 10, paddingHorizontal: 8, fontSize: 14, color: '#0F172A' },
  tradePillWrap:   { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, gap: 6, marginBottom: 10 },
  tradePill:       { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 20, borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 12, paddingVertical: 5, backgroundColor: '#fff', height: 32 },
  tradePillActive: { backgroundColor: '#0D6E4F', borderColor: '#0D6E4F' },
  tradePillTxt:    { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  tradePillTxtActive: { color: '#fff' },
  emptyState:    { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60, gap: 10 },
  emptyTitle:    { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  emptySubtitle: { fontSize: 13.5, color: '#64748B', textAlign: 'center', paddingHorizontal: 24 },
  emptyBtn:      { marginTop: 8, backgroundColor: '#0D6E4F', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 },
  emptyBtnTxt:   { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  // Cost Bearer summary bar
  costBearerBar:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#ECFDF5', borderBottomWidth: 1, borderBottomColor: '#A7F3D0', paddingVertical: 7, paddingHorizontal: 16 },
  costBearerTxt:  { fontSize: 12, color: '#065F46' },
  costBearerLabel:{ fontWeight: '600', color: '#065F46' },
  costBearerAmt:  { fontWeight: '800', color: '#0D6E4F' },
  costBearerSep:  { color: '#A7F3D0' },
});
