import { Alert } from 'react-native';
import { fmtKES } from '../data/v3SeedData';
import { getFundsStage } from './v3Labels';

export const quoteDate = (q) => {
  const raw = q.approvedAtIso || q.approvedAt || q.createdAt;
  const d = raw ? new Date(raw) : null;
  return d && !isNaN(d.getTime()) ? d : new Date();
};

const sameMonth = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();

export const isCharged = (q) => q.status === 'approved' && q.costBearer !== 'tenant_recharge';

export const committedFor = (quotations, propertyId, month = new Date()) =>
  quotations
    .filter((q) => isCharged(q) && (!propertyId || q.propertyId === propertyId) && sameMonth(quoteDate(q), month))
    .reduce((sum, q) => sum + (Number(q.grandTotal) || 0), 0);

export const budgetFor = (properties, propertyId) =>
  properties
    .filter((p) => !propertyId || p.id === propertyId)
    .reduce((sum, p) => sum + (Number(p.repairBudget) || 0), 0);

export const spendSummary = (ws, propertyId, month = new Date()) => {
  const quotes = ws.quotations.filter((q) => !propertyId || q.propertyId === propertyId);
  const lines = quotes
    .filter((q) => q.status === 'approved' && sameMonth(quoteDate(q), month))
    .sort((a, b) => quoteDate(b) - quoteDate(a));
  const charged = lines.filter(isCharged);
  const committed = charged.reduce((s, q) => s + (Number(q.grandTotal) || 0), 0);
  const paidStages = ['disbursed', 'received', 'completed'];
  const disbursed = charged
    .filter((q) => paidStages.includes(getFundsStage(q)))
    .reduce((s, q) => s + (Number(q.grandTotal) || 0), 0);
  const recoverable = lines
    .filter((q) => q.costBearer === 'tenant_recharge')
    .reduce((s, q) => s + (Number(q.grandTotal) || 0), 0);
  const pending = quotes
    .filter((q) => q.status === 'pending')
    .reduce((s, q) => s + (Number(q.grandTotal) || 0), 0);
  return { lines, committed, disbursed, recoverable, pending };
};

export const approvalStamp = () => ({
  approvedAt: new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' }),
  approvedAtIso: new Date().toISOString(),
});

export function approveWithBudgetCheck(ws, quote, onApprove) {
  const prop = ws.allProperties?.find((p) => p.id === quote.propertyId) || ws.properties.find((p) => p.id === quote.propertyId);
  const budget = Number(prop?.repairBudget) || 0;
  const amount = Number(quote.grandTotal) || 0;
  if (!budget || quote.costBearer === 'tenant_recharge') return onApprove();
  const committed = committedFor(ws.quotations, quote.propertyId);
  if (committed + amount <= budget) return onApprove();
  const over = committed + amount - budget;
  Alert.alert(
    'Over monthly repair budget',
    `Approving ${quote.refNumber || 'this quote'} (${fmtKES(amount)}) takes ${prop.name} ${fmtKES(over)} over its ${fmtKES(budget)} monthly repair budget.`,
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Approve anyway', style: 'destructive', onPress: onApprove },
    ]
  );
}
