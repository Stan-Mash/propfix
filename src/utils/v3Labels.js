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
