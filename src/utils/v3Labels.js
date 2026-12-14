export const propertyNameOf = (properties = [], id) =>
  (properties.find((p) => p.id === id) || {}).name || '';

export const repairRef = (r) => r?.workOrderNo || r?.refNumber || 'Repair';
export const quoteRef = (q) => q?.refNumber || 'Quote';

export const repairLocation = (r) =>
  r?.unitCode ? `House ${r.unitCode}` : r?.areaLabel || 'Common area';

export const contractorLabel = (x) => x?.vendorName || 'Contractor not assigned';

export const formatMessageTime = (iso) => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('en-KE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};

export const messagesFor = (messages = [], targetType, targetId) =>
  messages.filter((m) => m.targetType === targetType && m.targetId === targetId);

export const FUNDS_STAGES = [
  { key: 'approved', label: 'Approved' },
  { key: 'sent', label: 'Sent to Accountant' },
  { key: 'disbursed', label: 'Funds Disbursed (Ref Logged)' },
  { key: 'received', label: 'Manager Confirmed Receipt' },
  { key: 'completed', label: 'Completed' },
];

export const getFundsStage = (q) => {
  if (!q) return null;
  if (q.fundsCompletedAt) return 'completed';
  if (q.managerReceiptAt) return 'received';
  if (q.accountantStatus === 'disbursed' || q.fundsDisbursedRef) return 'disbursed';
  if (q.accountantStatus === 'sent_to_accountant') return 'sent';
  return q.status === 'approved' ? 'approved' : null;
};

export const todayLabel = () =>
  new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' });

export const unitLabel = (u) => `${/shop|retail|office/i.test(u?.tierName || '') ? 'Shop' : 'House'} ${u?.unitCode || ''}`.trim();

export const vacantSinceOf = (unit, events = []) => {
  if (unit?.vacantSince) return unit.vacantSince;
  const ev = events.find((e) => e.unitId === unit?.id && e.type === 'moved_out');
  return ev?.effectiveDate || ev?.recordedAt || 'Date not recorded';
};

export const VACANCY_STATUS = {
  not_shared: 'Not Yet Shared',
  shared: 'Shared with Field Officer',
  confirmed: 'Confirmed by Agency',
};
