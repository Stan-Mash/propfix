// Native Expo Print (White A4 PDF), CSV File Export, Phone Call & WhatsApp Handoff Utilities
import { Alert, Linking, Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import Share from 'react-native-share';
import { computeV3UnitBilling, computeLorryChargesPerUnit, fmtKES } from '../data/v3SeedData';


export function dialPhone(phone, label = '') {
  if (!phone) {
    Alert.alert('No Phone Number', `No phone number saved for ${label || 'this contact'}.`);
    return;
  }
  const clean = phone.replace(/\s+/g, '');
  Linking.openURL(`tel:${clean}`).catch(() => {
    Alert.alert('Call', `Dial ${phone}`);
  });
}

export function openWhatsApp(phone, message) {
  const clean = (phone || '').replace(/[^0-9]/g, '');
  const encoded = encodeURIComponent(message || '');
  const url = clean
    ? `whatsapp://send?phone=${clean}&text=${encoded}`
    : `whatsapp://send?text=${encoded}`;
  Linking.openURL(url).catch(() => {
    const webUrl = clean ? `https://wa.me/${clean}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
    Linking.openURL(webUrl).catch(() => Alert.alert('WhatsApp Message Ready', message));
  });
}

// Opens WhatsApp with the PDF attached and caption pre-filled.
// Android: tries react-native-share shareSingle (WhatsApp contact picker + PDF + caption).
//   If that fails, falls back to expo-sharing system sheet (PDF attached, user picks contact).
// iOS: expo-sharing share sheet + openWhatsApp for caption text.
async function shareFileToWhatsApp(fileUri, phone, caption) {
  const cleanPhone = (phone || '').replace(/[^0-9]/g, '');
  if (Platform.OS === 'android') {
    try {
      const contentUri = await FileSystem.getContentUriAsync(fileUri);
      // Do NOT set whatsAppNumber here — when set, react-native-share uses the
      // whatsapp:// URL scheme which is text-only and silently drops the file.
      // Without it, ACTION_SEND intent is used, which attaches the PDF correctly.
      await Share.shareSingle({
        social: Share.Social.WHATSAPP,
        url: contentUri,
        message: caption,
        type: 'application/pdf',
        filename: fileUri.substring(fileUri.lastIndexOf('/') + 1),
      });
      return;
    } catch (e) {
      if (e && e.message === 'User did not share') return;
      // shareSingle unavailable — fall through to system share sheet with PDF
    }
    try {
      await Sharing.shareAsync(fileUri, { mimeType: 'application/pdf', dialogTitle: 'Share PDF', UTI: 'com.adobe.pdf' });
    } catch (e2) {
      if (e2 && e2.message && e2.message !== 'User did not share') {
        Alert.alert('Share Error', e2.message || 'Could not share PDF');
      }
    }
  } else {
    try {
      await Sharing.shareAsync(fileUri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
    } catch (e) {
      if (e && e.message && e.message !== 'User did not share') {
        Alert.alert('Share Error', e.message || 'Could not share PDF');
      }
    }
    if (cleanPhone) openWhatsApp(cleanPhone, caption);
  }
}


const BRAND_NAME = 'CHABRIN AGENCIES LIMITED';
const BRAND_PAYBILL = '759625';

const brandBanner = () =>
  `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;padding:8px 12px;background:#0D6E4F;color:#FFFFFF;border-radius:6px;font-family:-apple-system,Helvetica,Arial,sans-serif;">
    <div><div style="font-size:12px;font-weight:800;letter-spacing:1px;">${BRAND_NAME}</div><div style="font-size:9.5px;opacity:0.85;">M-Pesa Paybill ${BRAND_PAYBILL}</div></div>
    <div style="font-size:13px;font-weight:800;color:#D4A017;letter-spacing:1px;">Cantor</div>
  </div>`;

const fileSlug = (...parts) =>
  parts
    .filter((x) => x !== undefined && x !== null && String(x).trim() !== '')
    .map((x) => String(x).trim().replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, ''))
    .join('_');

const shortPeriod = (period = '') => {
  const [m = '', y = ''] = String(period).split(' ');
  return fileSlug(m.slice(0, 3), y);
};

async function renamePdf(tempUri, name) {
  const dir = tempUri.substring(0, tempUri.lastIndexOf('/') + 1);
  const dest = `${dir}${name}`;
  try { await FileSystem.deleteAsync(dest, { idempotent: true }); } catch (_) {}
  await FileSystem.moveAsync({ from: tempUri, to: dest });
  return dest;
}

export async function renderAndSharePdf({ html, fileName, phone, caption }) {
  const { uri } = await Print.printToFileAsync({ html: html.replace(/<body([^>]*)>/, `<body$1>${brandBanner()}`) });
  const dest = await renamePdf(uri, fileName);
  await shareFileToWhatsApp(dest, phone, caption);
  return dest;
}

export function openEmail(to, subject, body) {
  const url = `mailto:${encodeURIComponent(to || '')}?subject=${encodeURIComponent(
    subject || ''
  )}&body=${encodeURIComponent(body || '')}`;
  Linking.openURL(url).catch(() => Alert.alert('Email Ready', `To: ${to}\n\n${body}`));
}

export async function printAndShareHtml(html, dialogTitle, fileName) {
  try {
    const printed = await Print.printToFileAsync({ html });
    const uri = fileName ? await renamePdf(printed.uri, fileName) : printed.uri;
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle });
    } else {
      Alert.alert('PDF Generated', `Saved at ${uri}`);
    }
  } catch (e) {
    Alert.alert('PDF Error', e.message || 'Could not generate PDF');
  }
}

export async function exportCsvFile(filename, rows, dialogTitle = 'Share Excel (.CSV)') {
  try {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '\uFEFF' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
    const safe = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const dir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
    const uri = `${dir}${safe}`;
    await FileSystem.writeAsStringAsync(uri, csv, { encoding: FileSystem.EncodingType.UTF8 });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'text/csv', dialogTitle });
    } else {
      Alert.alert('Excel CSV Saved', uri);
    }
  } catch (e) {
    Alert.alert('CSV Export Error', e.message || 'Could not export CSV');
  }
}

// 1. Individual Tenant Monthly Bill PDF (White A4)
export async function shareTenantBillPdf({ property, unit, repairs, period = new Date().toLocaleDateString('en-KE', { month: 'long', year: 'numeric' }), contacts, useSystemShare = false }) {
  const b = computeV3UnitBilling(unit, property, repairs);
  const acct = `${property.codePrefix}-${unit.unitCode}`;
  const fixedRows = b.fixedBillables
    .map(
      (f) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #E2E8F0;">${f.label}</td><td style="padding:8px 0;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:700;">${fmtKES(
          f.amount
        )}</td></tr>`
    )
    .join('');

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/></head>
  <body style="font-family:-apple-system,Helvetica,Arial,sans-serif;background:#FFFFFF;color:#0F172A;padding:32px;">
    ${brandBanner()}
    <div style="border-bottom:3px solid #0F172A;padding-bottom:14px;display:flex;justify-content:space-between;">
      <div>
        <div style="font-size:11px;font-weight:800;color:#0D6E4F;letter-spacing:1px;">UTILITY HANDOFF SUMMARY</div>
        <h1 style="margin:4px 0;font-size:22px;">${property.name}</h1>
        <div style="font-size:12px;color:#475569;">Managed by ${property.managingAgentName}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:11px;color:#64748B;">AMOUNT DUE</div>
        <div style="font-size:22px;font-weight:800;">${fmtKES(b.totalBillable)}</div>
        <div style="font-size:12px;color:#475569;">${period}</div>
      </div>
    </div>
    <div style="margin:18px 0;padding:12px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;">
      <strong>House ${unit.unitCode} (${unit.tierName})</strong> · Tenant: <strong>${
    unit.tenantName || 'Tenant'
  }</strong><br/>
      Water Meter: Prev <strong>${unit.waterPrev}</strong> → Now <strong>${
    unit.waterCurr
  }</strong> = <strong>${b.waterUsed} units</strong> @ KES ${b.waterRate}/unit
      · <span style="font-size:10px;padding:2px 6px;border-radius:4px;background:${unit.meterPhotoVerified ? '#D1FAE5' : '#FEF3C7'};color:${unit.meterPhotoVerified ? '#065F46' : '#92400E'};font-weight:700;">${unit.meterPhotoVerified ? 'Meter Photo Checked' : 'Recorded on Site'}</span>
    </div>
    <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
      <tr><td style="padding:8px 0;border-bottom:1px solid #E2E8F0;overflow:hidden;word-break:break-word;">Water Used (${b.waterUsed} units x KES ${
    b.waterRate
  })</td><td style="padding:8px 0;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:700;">${fmtKES(
    b.waterCharge
  )}</td></tr>
      ${
        b.powerCharge > 0
          ? `<tr><td style="padding:8px 0;border-bottom:1px solid #E2E8F0;">Electricity (${b.powerUsed} kWh x KES ${b.powerRate})</td><td style="padding:8px 0;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:700;">${fmtKES(
              b.powerCharge
            )}</td></tr>`
          : ''
      }
      ${fixedRows}
      ${
        b.tenantRepairRecharge > 0
          ? `<tr><td style="padding:8px 0;border-bottom:1px solid #E2E8F0;color:#92400E;font-weight:700;">House Repair Charge</td><td style="padding:8px 0;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:700;color:#92400E;">${fmtKES(
              b.tenantRepairRecharge
            )}</td></tr>`
          : ''
      }
    </table>
    <div style="margin-top:18px;padding:14px;background:#0F172A;color:#FFFFFF;border-radius:8px;display:flex;justify-content:space-between;">
      <span>TOTAL DUE</span>
      <strong style="font-size:18px;">${fmtKES(b.totalBillable)}</strong>
    </div>
    <div style="margin-top:18px;padding:14px;background:#ECFDF5;border:1px solid #A7F3D0;border-radius:8px;">
      <div style="font-size:11px;font-weight:800;color:#065F46;">PAY DIRECTLY TO ${property.managingAgentName.toUpperCase()}</div>
      <div style="margin-top:6px;font-size:14px;">M-Pesa Paybill: <strong>${
        property.collectionPaybill || contacts?.defaultCollectionPaybill || '759625'
      }</strong> · Account No: <strong>${acct}</strong></div>
    </div>
  </body></html>`;

  try {
    const pdfName = `${fileSlug(property.name, 'House', unit.unitCode)}_${shortPeriod(period)}.pdf`;
    const { uri: pdfTemp } = await Print.printToFileAsync({ html });
    const pdfUri = await renamePdf(pdfTemp, pdfName);
    const tenantMsg =
      `Dear ${unit.tenantName || 'Tenant'},\n\nYour ${period} bill for House ${unit.unitCode} at ${property.name} is attached.\n\nAmount Due: ${fmtKES(b.totalBillable)}\nPay via M-Pesa Paybill ${property.collectionPaybill || contacts?.defaultCollectionPaybill || '759625'}, Account ${acct}\n\nThank you.\n${property.managingAgentName}`;
    const tenantPhone = (unit.tenantPhone || '').replace(/[^0-9]/g, '');

    await shareFileToWhatsApp(pdfUri, tenantPhone, tenantMsg);
  } catch (e) {
    if (e && e.message && e.message !== 'User did not share') {
      Alert.alert('Share Error', e.message || 'Could not generate bill PDF');
    }
  }
}

// 2. Saved Historical Tenant Bill PDF
export async function shareSavedUnitBillPdf(run, bill, tenantPhone) {
  const fixedRows = (bill.otherFixedCharges || [])
    .map(
      (f) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #E2E8F0;">${f.label}</td><td style="padding:8px 0;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:700;">${fmtKES(
          f.amount
        )}</td></tr>`
    )
    .join('');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/></head>
  <body style="font-family:-apple-system,Helvetica,Arial,sans-serif;background:#FFFFFF;color:#0F172A;padding:32px;">
    ${brandBanner()}
    <h1 style="margin:0;">${run.propertyName} · ${run.period}</h1>
    <p style="color:#475569;">House ${bill.unitCode} (${bill.tierName}) · Tenant: <strong>${bill.tenantName}</strong> · Account: <strong>${bill.accountCode}</strong></p>
    <p>Water: Prev ${bill.waterPrev} → Now ${bill.waterCurr} = <strong>${bill.waterUsed} units</strong> @ KES ${bill.waterRate}</p>
    <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;">
      <tr><td style="padding:8px 0;border-bottom:1px solid #E2E8F0;">Water Charge</td><td style="padding:8px 0;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:700;">${fmtKES(
        bill.waterCharge
      )}</td></tr>
      ${fixedRows}
      ${
        bill.tenantRepairCharge > 0
          ? `<tr><td style="padding:8px 0;border-bottom:1px solid #E2E8F0;">House Repair Charge</td><td style="padding:8px 0;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:700;">${fmtKES(
              bill.tenantRepairCharge
            )}</td></tr>`
          : ''
      }
    </table>
    <h2 style="margin-top:18px;">Total Billed: ${fmtKES(bill.totalBill)} (Paybill ${run.collectionPaybill}, Acc ${bill.accountCode})</h2>
  </body></html>`;
  try {
    const { uri: pdfTemp } = await Print.printToFileAsync({ html });
    const pdfName = `${fileSlug(run.propertyName, 'House', bill.unitCode)}_${shortPeriod(run.period)}.pdf`;
    const pdfUri = await renamePdf(pdfTemp, pdfName);
    const msg = `Dear ${bill.tenantName},\n\nYour archived ${run.period} bill for House ${bill.unitCode} at ${run.propertyName} is attached.\n\nTotal Billed: KES ${bill.totalBill.toLocaleString()}\nPay via M-Pesa Paybill ${run.collectionPaybill}, Account ${bill.accountCode}\n\nThank you.\n${run.fieldOfficerName || run.propertyName}`;
    await shareFileToWhatsApp(pdfUri, tenantPhone, msg);
  } catch (e) {
    if (e && e.message && e.message !== 'User did not share') {
      Alert.alert('Share Error', e.message || 'Could not generate bill PDF');
    }
  }
}

// 3a. Figma-exact Monthly Meter Readings & Tenant Billing Handoff Sheet PDF
export async function shareFieldOfficerHandoffPdf({ property, units, repairs, period = new Date().toLocaleDateString('en-KE', { month: 'long', year: 'numeric' }) }) {
  const lorryChargeMap = computeLorryChargesPerUnit(property, units);
  const rows = units.map((u) => ({ u, b: computeV3UnitBilling(u, property, repairs, lorryChargeMap.get(u.id) || 0) }));
  const totalWater = rows.reduce((s, r) => s + r.b.waterUsed, 0);
  const totalWaterKes = rows.reduce((s, r) => s + r.b.waterCharge, 0);
  const grandTotal = rows.reduce((s, r) => s + r.b.totalBillable, 0);
  const totalOther = rows.reduce((s, r) => s + r.b.fixedBillablesTotal + r.b.powerCharge + r.b.tenantRepairRecharge + r.b.lorryCharge, 0);
  const mainGateUnits = (property.masterWaterCurr || 0) - (property.masterWaterPrev || 0);
  const tankerUnits = property.tankerUnits || 0;
  const totalLorryCost = (property.lorryDeliveries || []).reduce((s, d) => s + (Number(d.costKES) || 0), 0);

  const trs = rows
    .map(
      ({ u, b }) => {
        const isVacant = u.occupancy === 'vacant';
        const other = b.fixedBillablesTotal + b.powerCharge + b.tenantRepairRecharge + b.lorryCharge;
        return `<tr style="${isVacant ? 'opacity:0.45;' : ''}">
          <td style="padding:7px 8px;border-bottom:1px solid #E2E8F0;font-weight:800;font-size:12px;">${u.unitCode}</td>
          <td style="padding:7px 8px;border-bottom:1px solid #E2E8F0;font-size:12px;">${isVacant ? 'Vacant' : u.tenantName}</td>
          <td style="padding:7px 8px;border-bottom:1px solid #E2E8F0;font-size:11px;text-align:center;">${u.waterPrev}-&gt;${u.waterCurr}</td>
          <td style="padding:7px 8px;border-bottom:1px solid #E2E8F0;text-align:right;font-size:12px;">${b.waterUsed}</td>
          <td style="padding:7px 8px;border-bottom:1px solid #E2E8F0;text-align:right;font-size:12px;">${b.waterCharge.toLocaleString()}</td>
          <td style="padding:7px 8px;border-bottom:1px solid #E2E8F0;text-align:right;font-size:12px;">${other.toLocaleString()}</td>
          <td style="padding:7px 8px;border-bottom:1px solid #E2E8F0;text-align:right;font-size:12px;font-weight:800;">${b.totalBillable.toLocaleString()}</td>
        </tr>`;
      }
    )
    .join('');

  const [periodMonth, periodYear] = period.split(' ');

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, Helvetica, Arial, sans-serif; background: #FFFFFF; color: #0F172A; padding: 28px 32px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 14px; border-bottom: 1.5px solid #E2E8F0; }
    .eyebrow { font-size: 9px; font-weight: 800; color: #0D6E4F; letter-spacing: 1px; text-transform: uppercase; line-height: 1.4; }
    .prop-name { font-size: 22px; font-weight: 800; margin: 6px 0 4px; }
    .attn { font-size: 11px; color: #475569; }
    .amount-col { text-align: right; }
    .kes-label { font-size: 10px; color: #475569; }
    .amount { font-size: 22px; font-weight: 800; }
    .paybill-label { font-size: 9px; color: #0D6E4F; font-weight: 700; margin-top: 4px; }
    .paybill-num { font-size: 13px; font-weight: 800; color: #0D6E4F; }
    .meta-row { display: flex; gap: 0; border-bottom: 1.5px solid #E2E8F0; padding: 12px 0; }
    .meta-cell { flex: 1; }
    .meta-label { font-size: 8px; color: #94A3B8; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
    .meta-val { font-size: 11px; font-weight: 800; color: #0F172A; margin-top: 3px; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-top: 10px; }
    thead tr { background: #0F172A; color: #FFFFFF; }
    thead th { padding: 7px 8px; font-size: 9px; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; overflow: hidden; word-break: break-word; }
    thead th:last-child, thead th:nth-child(4), thead th:nth-child(5), thead th:nth-child(6) { text-align: right; }
    thead th:nth-child(3) { text-align: center; }
    td { overflow: hidden; word-break: break-word; }
    .total-row td { background: #F0FDF4; color: #0D6E4F; font-weight: 800; font-size: 11px; padding: 8px 8px; }
    .footer-recon { display: flex; justify-content: space-between; padding-top: 10px; font-size: 10.5px; color: #475569; }
    .footer-recon strong { color: #0F172A; }
  </style>
  </head>
  <body>
    ${brandBanner()}
    <div class="header">
      <div>
        <div class="eyebrow">MONTHLY METER READINGS &amp; TENANT BILLING<br/>HANDOFF SHEET</div>
        <div class="prop-name">${property.name}</div>
        <div class="attn">Attention: ${property.fieldOfficerName} (${property.managingAgentName})</div>
      </div>
      <div class="amount-col">
        <div class="kes-label">${periodMonth.toUpperCase()} ${periodYear}</div>
        <div class="kes-label" style="margin-top:8px;">KES</div>
        <div class="amount">${grandTotal.toLocaleString()}</div>
        <div class="paybill-label">Paybill</div>
        <div class="paybill-num">${property.collectionPaybill}</div>
      </div>
    </div>

    <div class="meta-row">
      <div class="meta-cell">
        <div class="meta-label">Prepared By Site</div>
        <div class="meta-val">${property.caretakerName || 'Site Caretaker'}</div>
      </div>
      <div class="meta-cell">
        <div class="meta-label">Field Officer</div>
        <div class="meta-val">${property.fieldOfficerName}</div>
      </div>
      <div class="meta-cell" style="text-align:right;">
        <div class="meta-label">Total Water Used</div>
        <div class="meta-val">${totalWater} units</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="text-align:left;width:50px;">HOUSE</th>
          <th style="text-align:left;">TENANT</th>
          <th style="width:80px;">PREV/NOW</th>
          <th style="width:45px;">UNITS</th>
          <th style="width:65px;">WATER</th>
          <th style="width:65px;">OTHER</th>
          <th style="width:70px;">TOTAL KES</th>
        </tr>
      </thead>
      <tbody>
        ${trs}
        <tr class="total-row">
          <td colspan="3" style="font-size:10px;text-transform:uppercase;">Total to Invoice Tenants</td>
          <td style="text-align:right;">${totalWater}</td>
          <td style="text-align:right;">${totalWaterKes.toLocaleString()}</td>
          <td style="text-align:right;">${totalOther.toLocaleString()}</td>
          <td style="text-align:right;">${grandTotal.toLocaleString()}</td>
        </tr>
      </tbody>
    </table>

    <div style="height:1px;background:#E2E8F0;margin:12px 0;"></div>
    <div class="footer-recon">
      <span>Main Gate + Tanker: <strong>${mainGateUnits + tankerUnits} units</strong></span>
      <span>House Meters: <strong>${totalWater} units</strong></span>
      ${totalLorryCost > 0 ? `<span>Lorry/Bowser Deliveries: <strong>KES ${totalLorryCost.toLocaleString()}</strong></span>` : ''}
    </div>
  </body></html>`;

  await printAndShareHtml(html, `${property.name} - ${period} Handoff Sheet`, `${fileSlug(property.name, 'Handoff')}_${shortPeriod(period)}.pdf`);
}

// 3c. WhatsApp: share both PDF + CSV files sequentially via native share sheet
export async function shareFieldOfficerPackBothFiles({ property, units, repairs, period = new Date().toLocaleDateString('en-KE', { month: 'long', year: 'numeric' }) }) {
  try {
    // ---- Build PDF HTML (same as handoff) ----
    const lorryChargeMap = computeLorryChargesPerUnit(property, units);
    const rows = units.map((u) => ({ u, b: computeV3UnitBilling(u, property, repairs, lorryChargeMap.get(u.id) || 0) }));
    const totalWater = rows.reduce((s, r) => s + r.b.waterUsed, 0);
    const totalWaterKes = rows.reduce((s, r) => s + r.b.waterCharge, 0);
    const grandTotal = rows.reduce((s, r) => s + r.b.totalBillable, 0);
    const mainGateUnits = (property.masterWaterCurr || 0) - (property.masterWaterPrev || 0);
    const tankerUnits = property.tankerUnits || 0;
    const totalLorryCost = (property.lorryDeliveries || []).reduce((s, d) => s + (Number(d.costKES) || 0), 0);
    const [periodMonth, periodYear] = period.split(' ');

    const trs = rows.map(({ u, b }) => {
      const isVacant = u.occupancy === 'vacant';
      const other = b.fixedBillablesTotal + b.powerCharge + b.tenantRepairRecharge + b.lorryCharge;
      return `<tr style="${isVacant ? 'opacity:0.45;' : ''}">
        <td style="padding:7px 8px;border-bottom:1px solid #E2E8F0;font-weight:800;font-size:12px;">${u.unitCode}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #E2E8F0;font-size:12px;">${isVacant ? 'Vacant' : u.tenantName}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #E2E8F0;font-size:11px;text-align:center;">${u.waterPrev}-&gt;${u.waterCurr}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #E2E8F0;text-align:right;font-size:12px;">${b.waterUsed}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #E2E8F0;text-align:right;font-size:12px;">${b.waterCharge.toLocaleString()}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #E2E8F0;text-align:right;font-size:12px;">${other.toLocaleString()}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #E2E8F0;text-align:right;font-size:12px;font-weight:800;">${b.totalBillable.toLocaleString()}</td>
      </tr>`;
    }).join('');

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body { font-family: -apple-system, Helvetica, Arial, sans-serif; background: #FFFFFF; color: #0F172A; padding: 28px 32px; }
      .header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 14px; border-bottom: 1.5px solid #E2E8F0; }
      .eyebrow { font-size: 9px; font-weight: 800; color: #0D6E4F; letter-spacing: 1px; text-transform: uppercase; line-height: 1.4; }
      .prop-name { font-size: 22px; font-weight: 800; margin: 6px 0 4px; }
      .attn { font-size: 11px; color: #475569; }
      .amount-col { text-align: right; }
      .kes-label { font-size: 10px; color: #475569; }
      .amount { font-size: 22px; font-weight: 800; }
      .paybill-label { font-size: 9px; color: #0D6E4F; font-weight: 700; margin-top: 4px; }
      .paybill-num { font-size: 13px; font-weight: 800; color: #0D6E4F; }
      .meta-row { display: flex; gap: 0; border-bottom: 1.5px solid #E2E8F0; padding: 12px 0; }
      .meta-cell { flex: 1; }
      .meta-label { font-size: 8px; color: #94A3B8; font-weight: 700; text-transform: uppercase; }
      .meta-val { font-size: 11px; font-weight: 800; color: #0F172A; margin-top: 3px; }
      table { width: 100%; border-collapse: collapse; margin-top: 10px; }
      thead tr { background: #0F172A; color: #FFFFFF; }
      thead th { padding: 7px 8px; font-size: 9px; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; }
      thead th:last-child, thead th:nth-child(4), thead th:nth-child(5), thead th:nth-child(6) { text-align: right; }
      thead th:nth-child(3) { text-align: center; }
      .total-row td { background: #F0FDF4; color: #0D6E4F; font-weight: 800; font-size: 11px; padding: 8px 8px; }
      .footer-recon { display: flex; justify-content: space-between; padding-top: 10px; font-size: 10.5px; color: #475569; }
      .footer-recon strong { color: #0F172A; }
    </style>
    </head>
    <body>
    ${brandBanner()}
      <div class="header">
        <div>
          <div class="eyebrow">MONTHLY METER READINGS &amp; TENANT BILLING<br/>HANDOFF SHEET</div>
          <div class="prop-name">${property.name}</div>
          <div class="attn">Attention: ${property.fieldOfficerName} (${property.managingAgentName})</div>
        </div>
        <div class="amount-col">
          <div class="kes-label">${periodMonth.toUpperCase()} ${periodYear}</div>
          <div class="kes-label" style="margin-top:8px;">KES</div>
          <div class="amount">${grandTotal.toLocaleString()}</div>
          <div class="paybill-label">Paybill</div>
          <div class="paybill-num">${property.collectionPaybill}</div>
        </div>
      </div>
      <div class="meta-row">
        <div class="meta-cell"><div class="meta-label">Prepared By Site</div><div class="meta-val">${property.caretakerName || 'Site Caretaker'}</div></div>
        <div class="meta-cell"><div class="meta-label">Field Officer</div><div class="meta-val">${property.fieldOfficerName}</div></div>
        <div class="meta-cell" style="text-align:right;"><div class="meta-label">Total Water Used</div><div class="meta-val">${totalWater} units</div></div>
      </div>
      <table>
        <thead><tr>
          <th style="text-align:left;width:50px;">HOUSE</th>
          <th style="text-align:left;">TENANT</th>
          <th style="width:80px;">PREV/NOW</th>
          <th style="width:45px;">UNITS</th>
          <th style="width:65px;">WATER</th>
          <th style="width:65px;">OTHER</th>
          <th style="width:70px;">TOTAL KES</th>
        </tr></thead>
        <tbody>
          ${trs}
          <tr class="total-row">
            <td colspan="3" style="font-size:10px;text-transform:uppercase;">Total to Invoice Tenants</td>
            <td style="text-align:right;">${totalWater}</td>
            <td style="text-align:right;">${totalWaterKes.toLocaleString()}</td>
            <td style="text-align:right;">${rows.reduce((s, r) => s + r.b.fixedBillablesTotal + r.b.powerCharge + r.b.tenantRepairRecharge + r.b.lorryCharge, 0).toLocaleString()}</td>
            <td style="text-align:right;">${grandTotal.toLocaleString()}</td>
          </tr>
        </tbody>
      </table>
      <div style="height:1px;background:#E2E8F0;margin:12px 0;"></div>
      <div class="footer-recon">
        <span>Main Gate + Tanker: <strong>${mainGateUnits + tankerUnits} units</strong></span>
        <span>House Meters: <strong>${totalWater} units</strong></span>
        ${totalLorryCost > 0 ? `<span>Lorry/Bowser: <strong>KES ${totalLorryCost.toLocaleString()}</strong></span>` : ''}
      </div>
    </body></html>`;

    // ---- Generate PDF with named filename (move in-place to keep expo-sharing accessible) ----
    const safePropName = property.name.replace(/[^a-zA-Z0-9]/g, '_');
    const { uri: pdfTemp } = await Print.printToFileAsync({ html });
    const pdfDir = pdfTemp.substring(0, pdfTemp.lastIndexOf('/') + 1);
    const pdfName = `${safePropName}_${periodMonth}_${periodYear}.pdf`;
    const pdfUri = `${pdfDir}${pdfName}`;
    await FileSystem.moveAsync({ from: pdfTemp, to: pdfUri });

    // ---- Generate CSV with named filename ----
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csvHeader = ['HOUSE', 'TENANT', 'ACCOUNT', 'PREV', 'CURR', 'UNITS', 'WATER KES', 'SERVICE+LORRY KES', 'TENANT REPAIRS KES', 'TOTAL KES'];
    const csvDataRows = units.map((u) => {
      const b = computeV3UnitBilling(u, property, repairs, lorryChargeMap.get(u.id) || 0);
      return [u.unitCode, u.occupancy === 'vacant' ? 'Vacant' : (u.tenantName || ''), `${property.codePrefix}-${u.unitCode}`, u.waterPrev, u.waterCurr, b.waterUsed, b.waterCharge, b.fixedBillablesTotal + b.lorryCharge, b.tenantRepairRecharge, b.totalBillable];
    });
    const totalWaterKesSum = csvDataRows.reduce((s, r) => s + Number(r[6]), 0);
    const csvServiceLorrySum = csvDataRows.reduce((s, r) => s + Number(r[7]), 0);
    const csvRepairsSum = csvDataRows.reduce((s, r) => s + Number(r[8]), 0);
    const grandTotalSum = csvDataRows.reduce((s, r) => s + Number(r[9]), 0);
    const csvTotals = ['TOTALS', '', '', '', '', '', totalWaterKesSum, csvServiceLorrySum, csvRepairsSum, grandTotalSum];
    const csvContent = '﻿' + [csvHeader, ...csvDataRows, csvTotals].map((r) => r.map(esc).join(',')).join('\r\n');
    const csvFilename = `${safePropName}_${periodMonth}_${periodYear}.csv`;
    const csvUri = `${pdfDir}${csvFilename}`;
    await FileSystem.writeAsStringAsync(csvUri, csvContent, { encoding: FileSystem.EncodingType.UTF8 });

    // ---- Share PDF then CSV directly to officer's WhatsApp number ----
    // shareSingle routes to a specific number; multi-file ACTION_SEND_MULTIPLE cannot.
    // Two sends, but zero manual contact searching — opens the officer's chat directly.
    const officerPhone = (property.agentPhone || '').replace(/[^0-9]/g, '');
    const officerMsg =
      `Dear ${property.fieldOfficerName},\n\nPlease find attached the ${period} billing handoff for ${property.name}.\n\nTotal to Invoice: KES ${grandTotal.toLocaleString()} | Paybill: ${property.collectionPaybill}\n\nKindly process and confirm receipt.\n\n${property.managingAgentName}`;

    await shareFileToWhatsApp(pdfUri, officerPhone, officerMsg);
    await Sharing.shareAsync(csvUri, { mimeType: 'text/csv', dialogTitle: `${property.name} – ${period} Billing CSV` });
  } catch (e) {
    if (e && e.message && e.message !== 'User did not share') {
      Alert.alert('Share Error', e.message || 'Could not generate files');
    }
  }
}

// 3b. Figma-matching CSV for Field Officer Pack
export async function shareFieldOfficerHandoffCsv({ property, units, repairs, period = new Date().toLocaleDateString('en-KE', { month: 'long', year: 'numeric' }) }) {
  const lorryChargeMap = computeLorryChargesPerUnit(property, units);
  const header = ['HOUSE', 'TENANT', 'ACCOUNT', 'PREV', 'CURR', 'UNITS', 'WATER KES', 'SERVICE+LORRY KES', 'TENANT REPAIRS KES', 'TOTAL KES'];
  const dataRows = units.map((u) => {
    const b = computeV3UnitBilling(u, property, repairs, lorryChargeMap.get(u.id) || 0);
    return [
      u.unitCode,
      u.occupancy === 'vacant' ? 'Vacant' : (u.tenantName || ''),
      `${property.codePrefix}-${u.unitCode}`,
      u.waterPrev,
      u.waterCurr,
      b.waterUsed,
      b.waterCharge,
      b.fixedBillablesTotal + b.lorryCharge,
      b.tenantRepairRecharge,
      b.totalBillable,
    ];
  });
  const totalWaterKes = dataRows.reduce((s, r) => s + Number(r[6]), 0);
  const totalServiceLorry = dataRows.reduce((s, r) => s + Number(r[7]), 0);
  const totalRepairs = dataRows.reduce((s, r) => s + Number(r[8]), 0);
  const grandTotal = dataRows.reduce((s, r) => s + Number(r[9]), 0);
  const totalsRow = ['TOTALS', '', '', '', '', '', totalWaterKes, totalServiceLorry, totalRepairs, grandTotal];
  const filename = `${property.codePrefix}_Billing_${period.replace(/\s+/g, '_')}.csv`;
  await exportCsvFile(filename, [header, ...dataRows, totalsRow], `${property.name} - ${period} Excel`);
}

// 3. Field Officer Whole-Building Summary PDF + Excel CSV
export async function shareFieldOfficerSummaryPdf({ property, units, repairs, period = new Date().toLocaleDateString('en-KE', { month: 'long', year: 'numeric' }) }) {
  const lorryChargeMap = computeLorryChargesPerUnit(property, units);
  const rows = units.map((u) => ({ u, b: computeV3UnitBilling(u, property, repairs, lorryChargeMap.get(u.id) || 0) }));
  const totalUnits = rows.reduce((s, r) => s + r.b.waterUsed, 0);
  const grandTotal = rows.reduce((s, r) => s + r.b.totalBillable, 0);

  const trs = rows
    .map(
      ({ u, b }) =>
        `<tr>
          <td style="padding:6px;border-bottom:1px solid #E2E8F0;font-weight:700;">${u.unitCode}</td>
          <td style="padding:6px;border-bottom:1px solid #E2E8F0;">${u.tenantName || 'Vacant'}</td>
          <td style="padding:6px;border-bottom:1px solid #E2E8F0;text-align:right;">${u.waterPrev}→${u.waterCurr} (${b.waterUsed}u)</td>
          <td style="padding:6px;border-bottom:1px solid #E2E8F0;text-align:right;">${b.waterCharge.toLocaleString()}</td>
          <td style="padding:6px;border-bottom:1px solid #E2E8F0;text-align:right;">${(
            b.fixedBillablesTotal +
            b.powerCharge +
            b.tenantRepairRecharge +
            b.lorryCharge
          ).toLocaleString()}</td>
          <td style="padding:6px;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:800;">${b.totalBillable.toLocaleString()}</td>
        </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/></head>
  <body style="font-family:-apple-system,Helvetica,Arial,sans-serif;background:#FFFFFF;color:#0F172A;padding:28px;">
    ${brandBanner()}
    <div style="border-bottom:3px solid #0F172A;padding-bottom:12px;">
      <div style="font-size:11px;font-weight:800;color:#0D6E4F;">MONTHLY FIELD OFFICER BILLING HANDOFF SHEET</div>
      <h1 style="margin:4px 0;font-size:20px;">${property.name} · ${period}</h1>
      <div style="font-size:12px;color:#475569;">Attention Field Officer: <strong>${property.fieldOfficerName}</strong> (${property.managingAgentName}) · Paybill ${property.collectionPaybill}</div>
    </div>
    <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px;margin-top:14px;">
      <thead>
        <tr style="background:#0F172A;color:#FFFFFF;">
          <th style="padding:7px;text-align:left;">House</th>
          <th style="padding:7px;text-align:left;">Tenant</th>
          <th style="padding:7px;text-align:right;">Water Units</th>
          <th style="padding:7px;text-align:right;">Water KES</th>
          <th style="padding:7px;text-align:right;">Other KES</th>
          <th style="padding:7px;text-align:right;">Total KES</th>
        </tr>
      </thead>
      <tbody>${trs}</tbody>
    </table>
    <div style="margin-top:16px;padding:12px;background:#ECFDF5;border:1px solid #0D6E4F;border-radius:8px;display:flex;justify-content:space-between;font-weight:800;">
      <span>Total Water: ${totalUnits} units</span>
      <span>Total to Invoice Tenants: ${fmtKES(grandTotal)}</span>
    </div>
  </body></html>`;

  await printAndShareHtml(html, `${property.name} Field Officer PDF`, `${fileSlug(property.name, 'Field_Officer')}_${shortPeriod(period)}.pdf`);
}

// 6. Saved Building Run — WhatsApp Summary (re-share historical archived sheet)
export async function shareSavedBuildingRunWhatsApp(run) {
  const totalUnitsUsed = run.unitBills.reduce((s, b) => s + b.waterUsed, 0);
  const grandRunKes = run.unitBills.reduce((s, b) => s + b.totalBill, 0);
  const handoffStatus = run.acknowledgedByAgency
    ? 'Acknowledged by Agency'
    : run.sentToOfficer
    ? 'Sent to Field Officer'
    : run.sentToAllTenants
    ? 'Shared with Tenant'
    : 'Draft';
  const trs = run.unitBills.map((b) => {
    const other = (b.powerCharge || 0) + (b.garbageAndServiceCharge || 0) + (b.parkingCharge || 0) + (b.tenantRepairCharge || 0);
    return `<tr>
      <td style="padding:6px 8px;border-bottom:1px solid #E2E8F0;font-weight:700;">${b.unitCode}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #E2E8F0;">${b.tenantName}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #E2E8F0;text-align:right;">${b.waterUsed}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #E2E8F0;text-align:right;">${b.waterCharge.toLocaleString()}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #E2E8F0;text-align:right;">${other.toLocaleString()}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:800;">${b.totalBill.toLocaleString()}</td>
    </tr>`;
  }).join('');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/></head>
  <body style="font-family:-apple-system,Helvetica,Arial,sans-serif;background:#FFFFFF;color:#0F172A;padding:28px;">
    ${brandBanner()}
    <div style="border-bottom:3px solid #0F172A;padding-bottom:12px;">
      <div style="font-size:9px;font-weight:800;color:#0D6E4F;text-transform:uppercase;letter-spacing:1px;">ARCHIVED BUILDING BILLS SUMMARY (${(run.period || '').toUpperCase()})</div>
      <h1 style="margin:4px 0;font-size:20px;">${run.propertyName}</h1>
      <div style="font-size:11px;color:#475569;">Field Officer: <strong>${run.fieldOfficerName}</strong> · Saved ${run.savedAt || ''}</div>
      <div style="margin-top:6px;display:inline-block;font-size:9px;font-weight:800;padding:2px 8px;border-radius:4px;background:#ECFDF5;color:#0D6E4F;border:1px solid #A7F3D0;text-transform:uppercase;letter-spacing:0.5px;">Handoff Status: ${handoffStatus}</div>
    </div>
    <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px;margin-top:12px;">
      <thead><tr style="background:#0F172A;color:#FFF;">
        <th style="padding:7px 8px;text-align:left;">House</th>
        <th style="padding:7px 8px;text-align:left;">Tenant</th>
        <th style="padding:7px 8px;text-align:right;">Units</th>
        <th style="padding:7px 8px;text-align:right;">Water</th>
        <th style="padding:7px 8px;text-align:right;">Other</th>
        <th style="padding:7px 8px;text-align:right;">Total KES</th>
      </tr></thead>
      <tbody>${trs}</tbody>
      <tfoot><tr style="background:#ECFDF5;font-weight:800;color:#065F46;">
        <td colspan="2" style="padding:8px 8px;font-size:10px;text-transform:uppercase;">${run.period} Totals</td>
        <td style="padding:8px 8px;text-align:right;">${totalUnitsUsed}</td>
        <td colspan="2" style="padding:8px 8px;"></td>
        <td style="padding:8px 8px;text-align:right;">${grandRunKes.toLocaleString()}</td>
      </tr></tfoot>
    </table>
  </body></html>`;
  try {
    const officerPhone = (run.fieldOfficerPhone || '').replace(/[^0-9]/g, '');
    const { uri: pdfTemp } = await Print.printToFileAsync({ html });
    const safeProp = (run.propertyName || '').replace(/[^a-zA-Z0-9]/g, '_');
    const pdfName = `${safeProp}_${(run.period || '').replace(/\s+/g, '_')}_Archive.pdf`;
    const pdfDir = pdfTemp.substring(0, pdfTemp.lastIndexOf('/') + 1);
    const pdfUri = `${pdfDir}${pdfName}`;
    await FileSystem.moveAsync({ from: pdfTemp, to: pdfUri });
    const msg = `${run.propertyName} — Archived ${run.period} billing summary.\nTotal: KES ${grandRunKes.toLocaleString()} | ${totalUnitsUsed} units water used.\n\nField Officer: ${run.fieldOfficerName}`;
    await shareFileToWhatsApp(pdfUri, officerPhone, msg);
  } catch (e) {
    if (e && e.message && e.message !== 'User did not share') Alert.alert('Share Error', e.message || 'Could not share');
  }
}

// 7. Saved Building Run — Export Historical CSV
export async function exportSavedBuildingRunCsv(run) {
  const runHandoffStatus = run.acknowledgedByAgency
    ? 'Acknowledged by Agency'
    : run.sentToOfficer
    ? 'Sent to Field Officer'
    : run.sentToAllTenants
    ? 'Shared with Tenant'
    : 'Draft';
  const header = ['Property', 'Period', 'Handoff Status', 'Field Officer', 'Account Code', 'House', 'Tenant', 'Prev Water (units)', 'Curr Water (units)', 'Water Used (units)', 'Water KES', 'Electricity KES', 'Service & Garbage KES', 'Parking KES', 'Repair Charge KES', 'Total Bill KES'];
  const rows = (run.unitBills || []).map((b) => [
    run.propertyName, run.period, runHandoffStatus, run.fieldOfficerName, b.accountCode, b.unitCode, b.tenantName,
    String(b.waterPrev), String(b.waterCurr), String(b.waterUsed), String(b.waterCharge),
    String(b.powerCharge || 0), String(b.garbageAndServiceCharge || 0), String(b.parkingCharge || 0),
    String(b.tenantRepairCharge || 0), String(b.totalBill),
  ]);
  const filename = `${(run.propertyName || '').replace(/\s+/g, '_')}_${(run.period || '').replace(/\s+/g, '_')}_Archive.csv`;
  await exportCsvFile(filename, [header, ...rows], `${run.propertyName} ${run.period} Historical CSV`);
}

// 8. Accountant Voucher — Export CSV for QuickBooks / Xero
export async function exportAccountantVoucherCsv(quotation) {
  const rows = [
    ['PAYMENT REQUISITION & APPROVED QUOTATION VOUCHER'],
    ['Reference', quotation.refNumber, 'Work Order', quotation.workOrderNo || 'N/A'],
    ['Property', quotation.propertyName, 'Unit / Area', quotation.unitOrArea],
    ['Cost Class', (quotation.costBearer || '').toUpperCase(), 'Status', (quotation.status || '').toUpperCase()],
    ['Vendor Name', quotation.vendorName, 'Vendor KRA PIN', quotation.vendorKraPin || 'N/A'],
    ['eTIMS Compliant', quotation.etimsReady ? 'YES' : 'NO - WITHHOLDING / FOLLOW UP', 'Payout Channel', quotation.vendorPaymentDetails],
    ['Approved By', quotation.approvedBy || 'Pending', 'Approved Date', quotation.approvedAt || 'Pending'],
    [],
    ['Line Description', 'Qty', 'Unit', 'Unit Price (KES)', 'Total (KES)'],
    ...(quotation.items || []).map((i) => [i.description, String(i.qty), i.unit, String(i.unitPrice), String(i.total)]),
    ['GRAND TOTAL', '', '', '', String(quotation.grandTotal)],
  ];
  await exportCsvFile(`${quotation.refNumber}_Accountant_Voucher.csv`, rows, 'Accountant Voucher .CSV for QuickBooks / Xero');
}

export async function shareFieldOfficerExcelCsv({ property, units, repairs, period = new Date().toLocaleDateString('en-KE', { month: 'long', year: 'numeric' }) }) {
  const header = [
    'Property',
    'Period',
    'Field Officer',
    'Account Code',
    'House No',
    'House Type',
    'Tenant Name',
    'Tenant Phone',
    'Prev Water (units)',
    'Curr Water (units)',
    'Water Used (units)',
    'Water KES',
    'Electricity KES',
    'Service & Garbage KES',
    'Tenant Repair Charge KES',
    'Total Bill KES',
  ];
  const dataRows = units.map((u) => {
    const b = computeV3UnitBilling(u, property, repairs);
    return [
      property.name,
      period,
      property.fieldOfficerName,
      `${property.codePrefix}-${u.unitCode}`,
      u.unitCode,
      u.tierName,
      u.tenantName || 'VACANT',
      u.tenantPhone || '',
      u.waterPrev,
      u.waterCurr,
      b.waterUsed,
      b.waterCharge,
      b.powerCharge,
      b.fixedBillablesTotal,
      b.tenantRepairRecharge,
      b.totalBillable,
    ];
  });
  await exportCsvFile(`${property.codePrefix}_Field_Officer_${period}.csv`, [header, ...dataRows]);
}

// 4. Field Officer Occupancy & Meter Handover Notice (WhatsApp + PDF)
export function buildOccupancyHtml(ev) {
  const title =
    ev.type === 'move_in'
      ? 'NEW TENANT OCCUPANCY & OPENING METER HANDOVER'
      : ev.type === 'notice_given'
      ? 'TENANT NOTICE TO VACATE ADVISORY'
      : 'TENANT MOVE-OUT & CLOSING METER HANDOVER';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/></head>
  <body style="font-family:-apple-system,Helvetica,Arial,sans-serif;background:#FFFFFF;color:#0F172A;padding:32px;">
    ${brandBanner()}
    <div style="font-size:11px;font-weight:800;color:#0D6E4F;">${title}</div>
    <h1 style="margin:6px 0;">${ev.propertyName} · House ${ev.unitCode}</h1>
    <p>Attention Field Officer: <strong>${ev.fieldOfficerName}</strong></p>
    <div style="padding:14px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;line-height:1.7;">
      Account Code: <strong>${ev.codePrefix}-${ev.unitCode}</strong><br/>
      Tenant: <strong>${ev.tenantName}</strong> (${ev.tenantPhone || 'N/A'})<br/>
      Effective Date: <strong>${ev.effectiveDate}</strong><br/>
      Water Meter Reading: <strong>${ev.waterReadingUnits} units</strong><br/>
      Recorded By: <strong>${ev.recordedBy}</strong>
    </div>
    <p style="margin-top:14px;padding:12px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;">
      <strong>Notes:</strong> ${ev.notes}
    </p>
  </body></html>`;
}

export async function shareOccupancyNoticePdf(ev) {
  await printAndShareHtml(buildOccupancyHtml(ev), `Occupancy Notice House ${ev.unitCode}`, `${fileSlug(ev.propertyName, 'House', ev.unitCode, 'Occupancy_Notice')}.pdf`);
}

// 5. Accountant Approved Quotation & Payment Voucher PDF + CSV
export async function shareAccountantVoucherPdf(quotation, contacts) {
  const depositAmt = quotation.paymentSchedule === '50% Deposit / 50% on Sign-Off' ? Math.round(quotation.grandTotal * 0.5) : 0;
  const balanceAmt = quotation.grandTotal - depositAmt;
  const ledgerTag = quotation.costBearer === 'tenant_recharge' ? 'TENANT RECOVERABLE' : quotation.costBearer === 'landlord_capex' ? 'CAPEX IMPROVEMENT' : 'OPEX REPAIR';
  const ledgerBg = quotation.costBearer === 'tenant_recharge' ? '#FEF3C7' : quotation.costBearer === 'landlord_capex' ? '#EFF6FF' : '#F0FDF4';
  const ledgerColor = quotation.costBearer === 'tenant_recharge' ? '#92400E' : quotation.costBearer === 'landlord_capex' ? '#1D4ED8' : '#065F46';
  const ledgerBorder = quotation.costBearer === 'tenant_recharge' ? '#FDE68A' : quotation.costBearer === 'landlord_capex' ? '#BFDBFE' : '#A7F3D0';
  const itemRows = (quotation.items || [])
    .map(
      (i) =>
        `<tr><td style="padding:7px;border-bottom:1px solid #E2E8F0;">${i.description}</td><td style="padding:7px;border-bottom:1px solid #E2E8F0;text-align:center;">${i.qty} ${
          i.unit || ''
        }</td><td style="padding:7px;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:700;">${fmtKES(
          i.total
        )}</td></tr>`
    )
    .join('');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/></head>
  <body style="font-family:-apple-system,Helvetica,Arial,sans-serif;background:#FFFFFF;color:#0F172A;padding:30px;">
    ${brandBanner()}
    <div style="border-bottom:3px solid #0F172A;padding-bottom:12px;display:flex;justify-content:space-between;">
      <div>
        <div style="font-size:11px;font-weight:800;color:#1D4ED8;">APPROVED QUOTATION & PAYMENT VOUCHER</div>
        <h1 style="margin:4px 0;font-size:20px;">${quotation.refNumber} · ${quotation.propertyName}</h1>
        <div style="font-size:12px;color:#475569;">To Accountant: <strong>${
          contacts.accountantName || 'Accountant'
        }</strong> (${contacts.accountantFirm || ''})</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:20px;font-weight:800;">${fmtKES(quotation.grandTotal)}</div>
        <div style="font-size:11px;color:#0D6E4F;font-weight:700;">${quotation.status.toUpperCase()}</div>
      </div>
    </div>
    <div style="margin:12px 0;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
      <span style="font-size:10px;padding:3px 8px;border-radius:4px;background:${ledgerBg};color:${ledgerColor};border:1px solid ${ledgerBorder};font-weight:800;">${ledgerTag}</span>
      <span style="font-size:10px;padding:3px 8px;border-radius:4px;background:${quotation.etimsReady ? '#ECFDF5' : '#FFFBEB'};color:${quotation.etimsReady ? '#065F46' : '#92400E'};border:1px solid ${quotation.etimsReady ? '#A7F3D0' : '#FDE68A'};font-weight:800;">eTIMS: ${quotation.etimsReady ? 'COMPLIANT' : 'PENDING — WHT APPLY'}</span>
    </div>
    <p style="font-size:13px;"><strong>${quotation.title}</strong> (${quotation.unitOrArea})<br/>
    Vendor: <strong>${quotation.vendorName}</strong> · KRA PIN: <strong>${
    quotation.vendorKraPin || 'N/A'
  }</strong><br/>
    Pay To: <strong>${quotation.vendorPaymentDetails}</strong> (${quotation.paymentSchedule})</p>
    <table style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px;">
      <thead><tr style="background:#F1F5F9;"><th style="padding:7px;text-align:left;">Item</th><th style="padding:7px;">Qty</th><th style="padding:7px;text-align:right;">Total</th></tr></thead>
      <tbody>${itemRows}</tbody>
      ${depositAmt > 0 ? `
      <tr style="background:#F8FAFC;">
        <td style="padding:7px;font-size:11px;color:#475569;">Tranche 1 — Deposit on Commencement</td>
        <td style="padding:7px;"></td>
        <td style="padding:7px;text-align:right;font-weight:700;">${fmtKES(depositAmt)}</td>
      </tr>
      <tr style="background:#F8FAFC;">
        <td style="padding:7px;font-size:11px;color:#475569;">Tranche 2 — Retention on Sign-Off</td>
        <td style="padding:7px;"></td>
        <td style="padding:7px;text-align:right;font-weight:700;">${fmtKES(balanceAmt)}</td>
      </tr>` : ''}
      <tr style="background:#0F172A;color:#FFF;">
        <td style="padding:8px 7px;font-weight:800;">GRAND TOTAL</td>
        <td style="padding:8px 7px;"></td>
        <td style="padding:8px 7px;text-align:right;font-weight:800;font-size:14px;">${fmtKES(quotation.grandTotal)}</td>
      </tr>
    </table>
    ${quotation.approvedBy ? `
    <div style="margin-top:14px;padding:12px;background:#ECFDF5;border:1px solid #A7F3D0;border-radius:8px;">
      <div style="font-size:10px;font-weight:800;color:#065F46;text-transform:uppercase;letter-spacing:0.5px;">Landlord Authorization</div>
      <div style="font-size:13px;margin-top:4px;color:#0F172A;"><strong>${quotation.approvedBy}</strong>${quotation.approvedAt ? ` · ${quotation.approvedAt}` : ''}</div>
    </div>` : ''}
  </body></html>`;
  try {
    const pdfName = `CHABRIN_Voucher_${fileSlug(quotation.refNumber || quotation.id)}.pdf`;
    const { uri: pdfTemp } = await Print.printToFileAsync({ html });
    const pdfDest = await renamePdf(pdfTemp, pdfName);
    const accountantMsg =
      `Dear ${contacts?.accountantName || 'Accountant'},\n\nApproved payment voucher ${quotation.refNumber} (${quotation.propertyName}) is attached.\nAmount: ${fmtKES(quotation.grandTotal)} to ${quotation.vendorName}.\n\nKindly process payment. - ${BRAND_NAME} via Cantor`;
    const accountantPhone = (contacts?.accountantPhone || '').replace(/[^0-9]/g, '');

    await shareFileToWhatsApp(pdfDest, accountantPhone, accountantMsg);
    return true;
  } catch (e) {
    if (e && e.message && e.message !== 'User did not share') {
      Alert.alert('Share Error', e.message || 'Could not generate voucher PDF');
    }
    return false;
  }
}

// 6. Vacancy List PDF for the assigned Field Officer
export async function shareVacancyListPdf({ property, vacancies, period = new Date().toLocaleDateString('en-KE', { month: 'long', year: 'numeric' }) }) {
  const rows = vacancies
    .map(
      (v, i) =>
        `<tr><td style="padding:8px;border-bottom:1px solid #E2E8F0;">${i + 1}</td><td style="padding:8px;border-bottom:1px solid #E2E8F0;font-weight:700;">${v.label}</td><td style="padding:8px;border-bottom:1px solid #E2E8F0;">${v.tierName || ''}</td><td style="padding:8px;border-bottom:1px solid #E2E8F0;">${v.since}</td><td style="padding:8px;border-bottom:1px solid #E2E8F0;">${v.status}</td></tr>`
    )
    .join('');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/></head>
  <body style="font-family:-apple-system,Helvetica,Arial,sans-serif;background:#FFFFFF;color:#0F172A;padding:30px;">
    <div style="font-size:11px;font-weight:800;color:#0D6E4F;letter-spacing:1px;">VACANCY LIST</div>
    <h1 style="margin:4px 0;font-size:21px;">${property.name}</h1>
    <div style="font-size:12px;color:#475569;margin-bottom:14px;">Attention: ${property.fieldOfficerName || 'Field Officer'} · ${period} · ${vacancies.length} vacant unit${vacancies.length === 1 ? '' : 's'}</div>
    <table style="width:100%;border-collapse:collapse;font-size:12.5px;">
      <thead><tr style="background:#0F172A;color:#FFFFFF;"><th style="padding:8px;text-align:left;">#</th><th style="padding:8px;text-align:left;">Unit</th><th style="padding:8px;text-align:left;">Type</th><th style="padding:8px;text-align:left;">Vacant Since</th><th style="padding:8px;text-align:left;">Status</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p style="margin-top:18px;font-size:11px;color:#64748B;">Please confirm receipt of this list and advise on viewings or applicants.</p>
  </body></html>`;
  try {
    const fileName = `CHABRIN_Vacancy_List_${fileSlug(property.name)}_${fileSlug(period.split(' ')[0])}.pdf`;
    const caption = `Vacancy list for ${property.name} (${period}): ${vacancies.length} vacant unit${vacancies.length === 1 ? '' : 's'}. Please confirm receipt. - ${BRAND_NAME} via Cantor`;
    const phone = (property.agentPhone || '').replace(/[^0-9]/g, '');
    const { uri } = await Print.printToFileAsync({ html: html.replace(/<body([^>]*)>/, `<body$1>${brandBanner()}`) });
    const dest = await renamePdf(uri, fileName);
    await shareFileToWhatsApp(dest, phone, caption);
    return true;
  } catch (e) {
    if (e && e.message && e.message !== 'User did not share') {
      Alert.alert('Share Error', e.message || 'Could not generate vacancy list');
    }
    return false;
  }
}
