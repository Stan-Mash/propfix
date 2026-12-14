import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from './AuthContext';
import {
  V3_CONTACTS_POPULATED,
  V3_INITIAL_BILLING_RUNS,
  V3_INITIAL_OCCUPANCY_EVENTS,
  V3_INITIAL_PREVENTIVE,
  V3_INITIAL_PROPERTIES,
  V3_INITIAL_QUOTATIONS,
  V3_INITIAL_REPAIRS,
  V3_INITIAL_UNITS,
  V3_INITIAL_VENDORS,
  V3_INITIAL_WORKERS,
  computeV3UnitBilling,
  computeLorryChargesPerUnit,
} from '../data/v3SeedData';

const SCHEMA_VERSION = 6;
const LEGACY_REPLACEMENTS = [
  [/HassPrime Property Management/g, 'CHABRIN AGENCIES LIMITED'],
  [/@hassprime\.co\.ke/g, '@chabrin.co.ke'],
  [/\b522533\b/g, '759625'],
  [/landlord@propfix\.test/g, 'landlord@cantor.app'],
];

const migrateLegacyStrings = (value) => {
  if (typeof value === 'string') {
    return LEGACY_REPLACEMENTS.reduce((acc, [re, to]) => acc.replace(re, to), value);
  }
  if (Array.isArray(value)) return value.map(migrateLegacyStrings);
  if (value && typeof value === 'object') {
    const out = {};
    Object.keys(value).forEach((k) => {
      out[k] = migrateLegacyStrings(value[k]);
    });
    return out;
  }
  return value;
};

const V3WorkspaceContext = createContext(null);
export const useV3Workspace = () => useContext(V3WorkspaceContext);

export function V3WorkspaceProvider({ children }) {
  const { user, userProfile, workspaceId } = useAuth();
  const effectiveWsId = workspaceId || user?.uid || 'demo_workspace';

  const [contacts, setContacts] = useState(V3_CONTACTS_POPULATED);
  const [properties, setProperties] = useState(V3_INITIAL_PROPERTIES);
  const [units, setUnits] = useState(V3_INITIAL_UNITS);
  const [repairs, setRepairs] = useState(V3_INITIAL_REPAIRS);
  const [quotations, setQuotations] = useState(V3_INITIAL_QUOTATIONS);
  const [occupancyEvents, setOccupancyEvents] = useState(V3_INITIAL_OCCUPANCY_EVENTS);
  const [billingRuns, setBillingRuns] = useState(V3_INITIAL_BILLING_RUNS);
  const [workers, setWorkers] = useState(V3_INITIAL_WORKERS);
  const [vendors, setVendors] = useState(V3_INITIAL_VENDORS);
  const [preventive, setPreventive] = useState(V3_INITIAL_PREVENTIVE);
  const [messages, setMessages] = useState([]);
  const [globalPropId, setGlobalPropId] = useState('all');
  const [ready, setReady] = useState(false);

  const saveTimer = useRef(null);
  const latestRef = useRef({});

  useEffect(() => {
    latestRef.current = {
      contacts,
      properties,
      units,
      repairs,
      quotations,
      occupancyEvents,
      billingRuns,
      workers,
      vendors,
      preventive,
      messages,
    };
  }, [
    contacts,
    properties,
    units,
    repairs,
    quotations,
    occupancyEvents,
    billingRuns,
    workers,
    vendors,
    preventive,
    messages,
  ]);

  const persistNow = (overrideState) => {
    if (!user?.uid) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const payload = overrideState || latestRef.current;
      setDoc(doc(db, 'workspaces', effectiveWsId, 'state', 'v3'), payload, { merge: true }).catch(
        () => {}
      );
    }, 350);
  };

  // Live real-time sync across Landlord, Managers & Caretakers + Auto-Seed of V3 Test Data!
  useEffect(() => {
    if (!user?.uid) {
      setReady(true);
      return;
    }
    const ref = doc(db, 'workspaces', effectiveWsId, 'state', 'v3');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          let d = snap.data();
          if ((d.schemaVersion || 0) < SCHEMA_VERSION) {
            d = { ...migrateLegacyStrings(d), schemaVersion: SCHEMA_VERSION };
            setDoc(ref, d, { merge: true }).catch(() => {});
          }
          if (d.contacts) setContacts(d.contacts);
          if (Array.isArray(d.properties) && d.properties.length > 0) setProperties(d.properties);
          if (Array.isArray(d.units) && d.units.length > 0) setUnits(d.units);
          if (Array.isArray(d.repairs)) setRepairs(d.repairs);
          if (Array.isArray(d.quotations)) {
            const savedIds = new Set(d.quotations.map((q) => q.id));
            const newSeed = V3_INITIAL_QUOTATIONS.filter((q) => !savedIds.has(q.id));
            setQuotations(newSeed.length > 0 ? [...newSeed, ...d.quotations] : d.quotations);
          }
          if (Array.isArray(d.occupancyEvents)) setOccupancyEvents(d.occupancyEvents);
          if (Array.isArray(d.billingRuns)) setBillingRuns(d.billingRuns);
          if (Array.isArray(d.workers)) setWorkers(d.workers);
          if (Array.isArray(d.vendors)) setVendors(d.vendors);
          if (Array.isArray(d.preventive)) setPreventive(d.preventive);
          if (Array.isArray(d.messages)) setMessages(d.messages);
        } else {
          // First time opening V3: seed exact V3 test data automatically so the app is ready immediately!
          const initialPayload = {
            contacts: V3_CONTACTS_POPULATED,
            properties: V3_INITIAL_PROPERTIES,
            units: V3_INITIAL_UNITS,
            repairs: V3_INITIAL_REPAIRS,
            quotations: V3_INITIAL_QUOTATIONS,
            occupancyEvents: V3_INITIAL_OCCUPANCY_EVENTS,
            billingRuns: V3_INITIAL_BILLING_RUNS,
            workers: V3_INITIAL_WORKERS,
            vendors: V3_INITIAL_VENDORS,
            preventive: V3_INITIAL_PREVENTIVE,
            schemaVersion: SCHEMA_VERSION,
          };
          setDoc(ref, initialPayload).catch(() => {});
        }
        setReady(true);
      },
      () => setReady(true)
    );
    return unsub;
  }, [user?.uid, effectiveWsId]);

  const role = userProfile?.role || 'landlord';
  const actorName =
    userProfile?.name ||
    (role === 'landlord'
      ? 'Stanely Mwangi'
      : role === 'manager'
      ? 'Janet Waweru'
      : 'Moses Kipchirchir');

  const scopedProperties = useMemo(() => {
    if (role !== 'caretaker') return properties;
    const assigned = userProfile?.assignedPropertyIds;
    if (Array.isArray(assigned) && assigned.length > 0) {
      const matches = properties.filter((p) => assigned.includes(p.id));
      if (matches.length > 0) return matches;
    }
    return properties.slice(0, 1);
  }, [role, properties, userProfile?.assignedPropertyIds]);

  const scopedIds = useMemo(() => new Set(scopedProperties.map((p) => p.id)), [scopedProperties]);
  const scopedUnits = useMemo(
    () => units.filter((u) => scopedIds.has(u.propertyId)),
    [units, scopedIds]
  );
  const scopedRepairs = useMemo(
    () => repairs.filter((r) => scopedIds.has(r.propertyId)),
    [repairs, scopedIds]
  );
  const scopedQuotations = useMemo(
    () => quotations.filter((q) => scopedIds.has(q.propertyId)),
    [quotations, scopedIds]
  );
  const scopedOccupancyEvents = useMemo(
    () => occupancyEvents.filter((e) => scopedIds.has(e.propertyId)),
    [occupancyEvents, scopedIds]
  );
  const scopedBillingRuns = useMemo(
    () => billingRuns.filter((r) => scopedIds.has(r.propertyId)),
    [billingRuns, scopedIds]
  );

  // Mutations
  const updateContacts = (next) => {
    setContacts(next);
    persistNow({ ...latestRef.current, contacts: next });
  };

  const createProperty = (prop, generatedUnits) => {
    const nextProps = [...properties, prop];
    const nextUnits = [...units, ...generatedUnits];
    setProperties(nextProps);
    setUnits(nextUnits);
    persistNow({ ...latestRef.current, properties: nextProps, units: nextUnits });
  };

  const updateProperty = (propId, patch) => {
    const nextProps = properties.map((p) => (p.id === propId ? { ...p, ...patch } : p));
    setProperties(nextProps);
    persistNow({ ...latestRef.current, properties: nextProps });
  };

  const addLorryDelivery = (propId, delivery) => {
    const id = `lorry_${Date.now()}`;
    const nextProps = properties.map((p) =>
      p.id === propId
        ? { ...p, lorryDeliveries: [...(p.lorryDeliveries || []), { ...delivery, id }] }
        : p
    );
    setProperties(nextProps);
    persistNow({ ...latestRef.current, properties: nextProps });
  };

  const removeLorryDelivery = (propId, deliveryId) => {
    const nextProps = properties.map((p) =>
      p.id === propId
        ? { ...p, lorryDeliveries: (p.lorryDeliveries || []).filter((d) => d.id !== deliveryId) }
        : p
    );
    setProperties(nextProps);
    persistNow({ ...latestRef.current, properties: nextProps });
  };

  const deleteProperty = (propId) => {
    const nextProps = properties.filter((p) => p.id !== propId);
    const nextUnits = units.filter((u) => u.propertyId !== propId);
    setProperties(nextProps);
    setUnits(nextUnits);
    persistNow({ ...latestRef.current, properties: nextProps, units: nextUnits });
  };

  const updateUnit = (unitId, patch) => {
    const nextUnits = units.map((u) => (u.id === unitId ? { ...u, ...patch } : u));
    setUnits(nextUnits);
    persistNow({ ...latestRef.current, units: nextUnits });
  };

  const addSingleUnit = (propId, code, tier, waterRate) => {
    const created = {
      id: `u_${Date.now()}`,
      propertyId: propId,
      unitCode: code,
      tierName: tier,
      occupancy: 'vacant',
      tenantName: '',
      tenantPhone: '',
      tenantEmail: '',
      moveInDate: '',
      floorLabel: 'Standard Floor',
      waterMeterSerial: `WM-${code}`,
      parkingSlot: 'None',
      openingWaterUnits: 0,
      officerNotifiedOfOccupancy: true,
      baseRentRef: 45000,
      billables: [
        { id: 'b_water', label: 'Water', kind: 'metered_water', amount: waterRate || 65, unitLabel: 'units', enabled: true },
        { id: 'b_garb', label: 'Garbage Collection', kind: 'fixed', amount: 400, enabled: true },
      ],
      waterPrev: 0,
      waterCurr: 0,
      avg3MoWater: 6,
      powerPrev: 0,
      powerCurr: 0,
      meterPhotoVerified: true,
      tenantSlipShared: false,
    };
    const nextUnits = [...units, created];
    setUnits(nextUnits);
    persistNow({ ...latestRef.current, units: nextUnits });
  };

  const createRepair = (data) => {
    const nextNum = 210 + repairs.length;
    const created = {
      beforeMedia:  [],
      beforePhoto:  false,
      afterMedia:   [],
      afterPhoto:   false,
      notes:        [],
      ...data,
      id:           `rep_${Date.now()}`,
      workOrderNo:  `WO-26${nextNum}`,
      createdAt:    'Just now',
      status:       'reported',
    };
    const nextRepairs = [created, ...repairs];
    setRepairs(nextRepairs);
    persistNow({ ...latestRef.current, repairs: nextRepairs });
    return created;
  };

  const updateRepair = (repairId, patch) => {
    const nextRepairs = repairs.map((r) => (r.id === repairId ? { ...r, ...patch } : r));
    setRepairs(nextRepairs);
    persistNow({ ...latestRef.current, repairs: nextRepairs });
  };

  const createQuote = (data) => {
    const created = {
      ...data,
      id: `qt_${Date.now()}`,
      refNumber: `QT-2026-0${48 + quotations.length}`,
      createdAt: 'Just now',
      status: 'pending',
      accountantStatus: 'not_sent',
    };
    const nextQuotes = [created, ...quotations];
    setQuotations(nextQuotes);
    persistNow({ ...latestRef.current, quotations: nextQuotes });
    return created;
  };

  const updateQuote = (quoteId, patch) => {
    const nextQuotes = quotations.map((q) => (q.id === quoteId ? { ...q, ...patch } : q));
    setQuotations(nextQuotes);
    persistNow({ ...latestRef.current, quotations: nextQuotes });
  };

  const addMessage = ({ targetType, targetId, propertyName = '', unitCode = '', text, status = 'sent' }) => {
    const created = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      targetType,
      targetId,
      propertyName,
      unitCode,
      sender: actorName,
      senderRole: role,
      text: String(text || '').trim(),
      timestamp: new Date().toISOString(),
      status,
    };
    if (!created.text) return null;
    setMessages((prev) => {
      const next = [...prev, created];
      persistNow({ ...latestRef.current, messages: next });
      return next;
    });
    return created;
  };

  const recordOccupancyEvent = (eventInput, unitPatch) => {
    const createdEvent = {
      ...eventInput,
      id: `occ_${Date.now()}`,
      recordedAt: 'Just now',
      sentToOfficer: true,
    };
    const nextUnits = units.map((u) => (u.id === eventInput.unitId ? { ...u, ...unitPatch } : u));
    const nextEvents = [createdEvent, ...occupancyEvents];
    setUnits(nextUnits);
    setOccupancyEvents(nextEvents);
    persistNow({ ...latestRef.current, units: nextUnits, occupancyEvents: nextEvents });
    return createdEvent;
  };

  const markOccupancySent = (eventId) => {
    const nextEvents = occupancyEvents.map((e) =>
      e.id === eventId ? { ...e, sentToOfficer: true } : e
    );
    setOccupancyEvents(nextEvents);
    persistNow({ ...latestRef.current, occupancyEvents: nextEvents });
  };

  const saveMonthlyBillingRun = (property, period, sendWhatsappTenants, sendToOfficer) => {
    const pUnits = units.filter((u) => u.propertyId === property.id && u.occupancy !== 'vacant');
    const lorryChargeMap = computeLorryChargesPerUnit(property, units);
    const unitBills = pUnits.map((u) => {
      const perUnitLorry = lorryChargeMap.get(u.id) || 0;
      const b = computeV3UnitBilling(u, property, repairs, perUnitLorry);
      const parking = b.fixedBillables
        .filter((f) => f.label.toLowerCase().includes('parking'))
        .reduce((s, f) => s + f.amount, 0);
      const service = b.fixedBillablesTotal - parking;
      return {
        id: `ub_${Date.now()}_${u.id}`,
        unitId: u.id,
        unitCode: u.unitCode,
        tierName: u.tierName,
        accountCode: `${property.codePrefix}-${u.unitCode}`,
        tenantName: u.tenantName,
        tenantPhone: u.tenantPhone,
        tenantEmail: u.tenantEmail,
        waterPrev: u.waterPrev,
        waterCurr: u.waterCurr,
        waterUsed: b.waterUsed,
        waterRate: b.waterRate,
        waterCharge: b.waterCharge,
        powerUsed: b.powerUsed,
        powerRate: b.powerRate,
        powerCharge: b.powerCharge,
        lorryCharge: b.lorryCharge,
        garbageAndServiceCharge: service,
        parkingCharge: parking,
        otherFixedCharges: b.fixedBillables,
        tenantRepairCharge: b.tenantRepairRecharge,
        baseRentIncluded: b.baseRentIncluded,
        totalBill: b.totalBillable,
        sentViaWhatsapp: sendWhatsappTenants || u.tenantSlipShared,
      };
    });

    const newRun = {
      id: `run_${property.id}_${period.replace(/\s+/g, '_')}`,
      period,
      sortOrder: 202611,
      propertyId: property.id,
      propertyName: property.name,
      codePrefix: property.codePrefix,
      managingAgentName: property.managingAgentName,
      fieldOfficerName: property.fieldOfficerName,
      fieldOfficerPhone: property.agentPhone,
      fieldOfficerEmail: property.agentBillingEmail,
      collectionPaybill: property.collectionPaybill,
      masterWaterUnits: Math.max(0, (property.masterWaterCurr || 0) - (property.masterWaterPrev || 0)),
      tankerUnits: property.tankerUnits || 0,
      savedBy: `${actorName} (${role})`,
      savedAt: 'Just now',
      sentToOfficer: sendToOfficer || property.cycleStatus === 'exported_to_agent',
      sentToAllTenants: sendWhatsappTenants,
      unitBills,
    };

    const nextRuns = [
      newRun,
      ...billingRuns.filter((r) => !(r.propertyId === property.id && r.period === period)),
    ];
    const nextUnits = sendWhatsappTenants
      ? units.map((u) =>
          u.propertyId === property.id && u.occupancy !== 'vacant'
            ? { ...u, tenantSlipShared: true }
            : u
        )
      : units;
    const nextProps = sendToOfficer
      ? properties.map((p) =>
          p.id === property.id
            ? { ...p, cycleStatus: 'exported_to_agent', lastExportedAt: 'Just now' }
            : p
        )
      : properties;

    setBillingRuns(nextRuns);
    setUnits(nextUnits);
    setProperties(nextProps);
    persistNow({
      ...latestRef.current,
      billingRuns: nextRuns,
      units: nextUnits,
      properties: nextProps,
    });
    return newRun;
  };

  const resetToDemoData = () => {
    const demo = {
      contacts: V3_CONTACTS_POPULATED,
      properties: V3_INITIAL_PROPERTIES,
      units: V3_INITIAL_UNITS,
      repairs: V3_INITIAL_REPAIRS,
      quotations: V3_INITIAL_QUOTATIONS,
      occupancyEvents: V3_INITIAL_OCCUPANCY_EVENTS,
      billingRuns: V3_INITIAL_BILLING_RUNS,
      workers: V3_INITIAL_WORKERS,
      vendors: V3_INITIAL_VENDORS,
      preventive: V3_INITIAL_PREVENTIVE,
    };
    setContacts(demo.contacts);
    setProperties(demo.properties);
    setUnits(demo.units);
    setRepairs(demo.repairs);
    setQuotations(demo.quotations);
    setOccupancyEvents(demo.occupancyEvents);
    setBillingRuns(demo.billingRuns);
    setWorkers(demo.workers);
    setVendors(demo.vendors);
    setPreventive(demo.preventive);
    setMessages([]);
    persistNow({ ...demo, messages: [] });
  };

  return (
    <V3WorkspaceContext.Provider
      value={{
        ready,
        role,
        actorName,
        contacts,
        properties: scopedProperties,
        allProperties: properties,
        units: scopedUnits,
        allUnits: units,
        repairs: scopedRepairs,
        quotations: scopedQuotations,
        occupancyEvents: scopedOccupancyEvents,
        billingRuns: scopedBillingRuns,
        workers,
        vendors,
        preventive,
        messages,
        addMessage,
        updateContacts,
        createProperty,
        updateProperty,
        deleteProperty,
        addLorryDelivery,
        removeLorryDelivery,
        updateUnit,
        addSingleUnit,
        createRepair,
        updateRepair,
        createQuote,
        updateQuote,
        recordOccupancyEvent,
        markOccupancySent,
        saveMonthlyBillingRun,
        setWorkers: (fn) => {
          setWorkers((prev) => {
            const next = typeof fn === 'function' ? fn(prev) : fn;
            persistNow({ ...latestRef.current, workers: next });
            return next;
          });
        },
        setVendors: (fn) => {
          setVendors((prev) => {
            const next = typeof fn === 'function' ? fn(prev) : fn;
            persistNow({ ...latestRef.current, vendors: next });
            return next;
          });
        },
        setPreventive: (fn) => {
          setPreventive((prev) => {
            const next = typeof fn === 'function' ? fn(prev) : fn;
            persistNow({ ...latestRef.current, preventive: next });
            return next;
          });
        },
        globalPropId,
        setGlobalPropId,
        resetToDemoData,
      }}
    >
      {children}
    </V3WorkspaceContext.Provider>
  );
}
