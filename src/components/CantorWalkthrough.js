import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useV3Workspace } from '../context/V3WorkspaceContext';

const EMERALD = '#0D6E4F';
const GOLD = '#D4A017';
const MASK = 'rgba(15,23,42,0.74)';
const PAD = 6;

const LANDLORD_STEPS = [
  { keys: ['scope'], title: 'Property Scope Picker', body: 'Tap the pill at the top to switch between all properties or one building. Every screen follows your choice.' },
  { keys: ['queue', 'inbox'], title: 'Action Queue & Ask Threads', body: 'Approvals and sign-offs wait here. Use Ask on any quote or repair to start a follow-up conversation thread.' },
  { keys: ['vacancy'], title: 'Vacancy Register & Funds Tracker', body: 'Share the vacancy list with your Field Officer as a PDF. On approved quotes, track funds from Accountant to receipt.' },
  { keys: ['bills'], title: 'Monthly Bills & WhatsApp PDFs', body: 'Send each tenant a branded bill PDF or hand the full building sheet to your Field Officer on WhatsApp.' },
  { keys: ['tabbar'], title: 'Bottom Navigation & Side Drawer', body: 'Use the tabs to move around. Open the menu at top left for workers, contacts, exports and this guide.' },
];

const CARETAKER_STEPS = [
  { keys: ['ct-overview'], title: 'Property & Unit Overview', body: 'Your building and its houses live here. Tap any house for tenant details, move-in or vacate.' },
  { keys: ['ct-repair'], title: 'Logging Repairs with Proof', body: 'Report a repair with photos or a short video so the manager can approve it fast.' },
  { keys: ['ct-bills'], title: 'Water Readings & Lorry Deliveries', body: 'Enter each house meter reading and record any lorry or bowser delivery for the month.' },
  { keys: ['ct-share'], title: 'Sharing Bills & Vacancy Updates', body: 'Send tenant bills and building bills to the Field Officer, and update vacant houses from the house list.' },
];

const Ctx = createContext(null);
export const useWalkthrough = () => useContext(Ctx);
export const doneKey = (role) => `cantor_walkthrough_done_${role}`;

export function WalkTarget({ id, style, children }) {
  const wt = useContext(Ctx);
  const ref = useRef(null);
  useEffect(() => {
    if (!wt) return undefined;
    wt.register(id, ref);
    return () => wt.unregister(id, ref);
  }, [wt, id]);
  return (
    <View ref={ref} collapsable={false} style={style}>
      {children}
    </View>
  );
}

export function WalkthroughProvider({ children }) {
  const { user, userProfile } = useAuth();
  const ws = useV3Workspace();
  const role = ws?.role || userProfile?.role || 'landlord';
  const steps = role === 'caretaker' ? CARETAKER_STEPS : LANDLORD_STEPS;

  const targets = useRef(new Map());
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);
  const autoChecked = useRef(null);

  const register = useCallback((id, ref) => targets.current.set(id, ref), []);
  const unregister = useCallback((id, ref) => {
    if (targets.current.get(id) === ref) targets.current.delete(id);
  }, []);

  const getTarget = useCallback((k) => targets.current.get(k)?.current, []);

  const start = useCallback(() => {
    setIndex(0);
    setActive(true);
  }, []);

  const finish = useCallback(async () => {
    setActive(false);
    try { await AsyncStorage.setItem(doneKey(role), 'true'); } catch (_) {}
  }, [role]);

  const ready = !!ws?.ready && !!user && !!userProfile;
  useEffect(() => {
    if (!ready || autoChecked.current === role) return undefined;
    autoChecked.current = role;
    let timer;
    AsyncStorage.getItem(doneKey(role))
      .then((v) => {
        if (v !== 'true') timer = setTimeout(start, 1200);
      })
      .catch(() => {});
    return () => clearTimeout(timer);
  }, [ready, role, start]);

  const value = useMemo(() => ({ register, unregister, start }), [register, unregister, start]);

  return (
    <Ctx.Provider value={value}>
      {children}
      {active && (
        <WalkthroughOverlay
          steps={steps}
          index={index}
          getTarget={getTarget}
          onBack={() => setIndex((i) => Math.max(0, i - 1))}
          onNext={() => (index >= steps.length - 1 ? finish() : setIndex((i) => i + 1))}
          onSkip={finish}
        />
      )}
    </Ctx.Provider>
  );
}

function WalkthroughOverlay({ steps, index, getTarget, onBack, onNext, onSkip }) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = Dimensions.get('window');
  const step = steps[index];
  const [measured, setMeasured] = useState({ index: -1, rect: null });
  const rect = measured.index === index ? measured.rect : null;
  const [fade] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let cancelled = false;
    fade.setValue(0);
    const finishMeasure = (r) => {
      if (cancelled) return;
      setMeasured({ index, rect: r });
      Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    };
    if (step.keys.includes('tabbar')) {
      const h = 64 + insets.bottom;
      finishMeasure({ x: 0, y: H - h, w: W, h });
      return () => { cancelled = true; };
    }
    const key = step.keys.find((k) => getTarget(k));
    const node = key ? getTarget(key) : null;
    if (!node) {
      finishMeasure(null);
      return () => { cancelled = true; };
    }
    node.measureInWindow((x, y, w, h) => {
      const visible = w > 0 && h > 0 && y >= 0 && y + h <= H;
      finishMeasure(visible ? { x, y, w, h } : null);
    });
    return () => { cancelled = true; };
  }, [index, step, getTarget, fade, insets.bottom, H, W]);

  const hole = rect
    ? {
        x: Math.max(0, rect.x - PAD),
        y: Math.max(0, rect.y - PAD),
        w: Math.min(W, rect.w + PAD * 2),
        h: rect.h + PAD * 2,
      }
    : null;

  const CARD_H = 210;
  let cardTop;
  if (!hole) cardTop = Math.max(insets.top + 24, (H - CARD_H) / 2);
  else if (hole.y + hole.h + 16 + CARD_H <= H - insets.bottom) cardTop = hole.y + hole.h + 12;
  else cardTop = Math.max(insets.top + 8, hole.y - CARD_H - 12);

  const last = index === steps.length - 1;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onSkip}>
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {hole ? (
          <>
            <View style={[st.mask, { top: 0, left: 0, right: 0, height: hole.y }]} />
            <View style={[st.mask, { top: hole.y + hole.h, left: 0, right: 0, bottom: 0 }]} />
            <View style={[st.mask, { top: hole.y, left: 0, width: hole.x, height: hole.h }]} />
            <View style={[st.mask, { top: hole.y, left: hole.x + hole.w, right: 0, height: hole.h }]} />
            <View pointerEvents="none" style={[st.ring, { top: hole.y, left: hole.x, width: hole.w, height: hole.h }]} />
          </>
        ) : (
          <View style={[st.mask, StyleSheet.absoluteFillObject]} />
        )}

        <Animated.View style={[st.card, { top: cardTop, opacity: fade }]}>
          <View style={st.cardHead}>
            <Text style={st.count}>{index + 1} of {steps.length}</Text>
            <TouchableOpacity onPress={onSkip} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Text style={st.skip}>Skip</Text>
            </TouchableOpacity>
          </View>
          <Text style={st.title}>{step.title}</Text>
          <Text style={st.body}>{step.body}</Text>
          <View style={st.actions}>
            {index > 0 ? (
              <TouchableOpacity style={st.backBtn} onPress={onBack} activeOpacity={0.8}>
                <Text style={st.backTxt}>Back</Text>
              </TouchableOpacity>
            ) : (
              <View style={{ flex: 1 }} />
            )}
            <TouchableOpacity style={st.nextBtn} onPress={onNext} activeOpacity={0.85}>
              <Text style={st.nextTxt}>{last ? 'Start Using Cantor' : 'Next'}</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  mask: { position: 'absolute', backgroundColor: MASK },
  ring: { position: 'absolute', borderWidth: 2.5, borderColor: GOLD, borderRadius: 14, shadowColor: EMERALD, shadowOpacity: 0.9, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  card: { position: 'absolute', left: 16, right: 16, backgroundColor: '#F8FAFC', borderRadius: 18, padding: 16, gap: 8, borderTopWidth: 4, borderTopColor: EMERALD },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  count: { fontSize: 11.5, fontWeight: '800', color: GOLD, letterSpacing: 0.6, fontVariant: ['tabular-nums'] },
  skip: { fontSize: 13, fontWeight: '700', color: '#64748B' },
  title: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  body: { fontSize: 13.5, lineHeight: 19, color: '#334155' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  backBtn: { flex: 1, height: 44, borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  backTxt: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  nextBtn: { flex: 2, height: 44, borderRadius: 10, backgroundColor: EMERALD, alignItems: 'center', justifyContent: 'center' },
  nextTxt: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});
