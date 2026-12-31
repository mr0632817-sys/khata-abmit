import { APP_CONFIG } from '@/config/app';
import { getWalletTypeLabel } from '@/config/i18n';
import { formatShortDateTime, getDhakaParts } from '@/lib/dates';
import { formatMoney, roundMoney, sumMoney } from '@/lib/money';
import type {
  Category,
  Due,
  DuePayment,
  Language,
  OfflineVaultState,
  Transaction,
  WalletWithBalance,
  WorkspaceProfile,
} from '@/types/database';

export interface ProfileExportBundle {
  userName: string;
  workspace: WorkspaceProfile;
  wallets: WalletWithBalance[];
  categories: Category[];
  transactions: Transaction[];
  dues: Due[];
  duePayments: DuePayment[];
  language?: Language;
}

function escapeCsvCell(val: unknown): string {
  const str = val === null || val === undefined ? '' : String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeXml(val: unknown): string {
  const str = val === null || val === undefined ? '' : String(val);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(val: unknown): string {
  return escapeXml(val);
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'profile'
  );
}

/* ============================================================================
   1. Minimal Zero-Dependency ZIP (STORE) Builder for Genuine Multi-Sheet .xlsx
   ============================================================================ */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipStore(files: Array<{ name: string; content: string }>): Uint8Array {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = enc.encode(file.name);
    const dataBytes = enc.encode(file.content);
    const checksum = crc32(dataBytes);

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    localParts.push(local, dataBytes);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    centralParts.push(central);
    offset += local.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out;
}

type CellValue = string | number | null | undefined;

function colLetter(colIdx: number): string {
  let n = colIdx + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function buildWorksheetXml(rows: CellValue[][], colWidths?: number[]): string {
  const colsXml = colWidths
    ? `<cols>${colWidths
        .map(
          (w, idx) =>
            `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
        )
        .join('')}</cols>`
    : '';

  const rowsXml = rows
    .map((row, rIdx) => {
      const rNum = rIdx + 1;
      const isHeader = rIdx === 0;
      const cellsXml = row
        .map((val, cIdx) => {
          const ref = `${colLetter(cIdx)}${rNum}`;
          if (typeof val === 'number' && Number.isFinite(val)) {
            const style = isHeader ? '1' : '2';
            return `<c r="${ref}" s="${style}"><v>${val}</v></c>`;
          }
          const str = val === null || val === undefined ? '' : String(val);
          const style = isHeader ? '1' : '0';
          return `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${escapeXml(str)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rNum}">${cellsXml}</row>`;
    })
    .join('');

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    colsXml +
    `<sheetData>${rowsXml}</sheetData>` +
    `</worksheet>`
  );
}

/**
 * Generates a real multi-sheet Microsoft Excel (.xlsx) workbook with full UTF-8 Bangla support
 * and ABM IT branding across 4 sheets: Summary, Wallets, Transactions, Dues.
 */
export function buildExcelXlsxBytes(bundle: ProfileExportBundle): Uint8Array {
  const walletMap = new Map(bundle.wallets.map((w) => [w.id, w.name]));
  const catMap = new Map(bundle.categories.map((c) => [c.id, `${c.name_en} (${c.name_bn})`]));

  const activeWallets = bundle.wallets.filter((w) => !w.is_archived);
  const totalBalance = sumMoney(activeWallets.map((w) => w.current_balance));
  const totalIncome = sumMoney(
    bundle.transactions.filter((t) => t.type === 'income').map((t) => t.amount)
  );
  const totalExpense = sumMoney(
    bundle.transactions.map((t) => {
      if (t.type === 'expense' || t.type === 'fee') return t.amount;
      if (t.type === 'transfer' && t.fee_amount > 0) return t.fee_amount;
      return 0;
    })
  );
  const openPabo = sumMoney(
    bundle.dues
      .filter((d) => d.direction === 'pabo' && d.status === 'open')
      .map((d) => d.total_amount - d.paid_amount)
  );
  const openDibo = sumMoney(
    bundle.dues
      .filter((d) => d.direction === 'dibo' && d.status === 'open')
      .map((d) => d.total_amount - d.paid_amount)
  );

  const summaryRows: CellValue[][] = [
    ['Metric', 'বাংলা বিবরণ', 'Value / Amount (BDT)'],
    ['Account Holder', 'ব্যবহারকারী', bundle.userName || 'User'],
    ['Profile / Workspace', 'প্রোফাইল', bundle.workspace.name],
    ['Total Active Balance', 'মোট চালু ব্যালেন্স', totalBalance],
    ['Total Recorded Income', 'মোট আয়', totalIncome],
    ['Total Recorded Expense (incl. Fees)', 'মোট খরচ (ফি সহ)', totalExpense],
    ['Open Receivable (Pabo)', 'মোট পাবো (ধার দিয়েছি)', openPabo],
    ['Open Payable (Dibo)', 'মোট দিবো (ধার নিয়েছি)', openDibo],
    ['Active Wallets Count', 'চালু ওয়ালেট সংখ্যা', activeWallets.length],
    ['Total Transactions', 'মোট লেনদেন সংখ্যা', bundle.transactions.length],
    ['Generated By', 'সফটওয়্যার', `${APP_CONFIG.name} — ${APP_CONFIG.company.name} (${APP_CONFIG.company.phoneDisplay})`],
  ];

  const walletRows: CellValue[][] = [
    ['Wallet Name', 'Profile', 'Type', 'Status', 'Opening (BDT)', 'Month In', 'Month Out', 'Live Balance (BDT)'],
    ...bundle.wallets.map((w) => [
      w.name,
      bundle.workspace.name,
      getWalletTypeLabel(w.type, bundle.language || 'en'),
      w.is_archived ? 'Archived' : 'Active',
      w.opening_balance,
      w.month_in,
      w.month_out,
      w.current_balance,
    ]),
  ];

  const txRows: CellValue[][] = [
    ['Date (Asia/Dhaka)', 'Profile', 'Type', 'Wallet', 'To Wallet', 'Category', 'Amount (BDT)', 'Fee (BDT)', 'Note'],
    ...bundle.transactions.map((t) => {
      const dp = getDhakaParts(t.occurred_at);
      const dt = `${dp.dateKey} ${String(dp.hour).padStart(2, '0')}:${String(dp.minute).padStart(2, '0')}`;
      return [
        dt,
        bundle.workspace.name,
        t.type,
        walletMap.get(t.wallet_id) ?? t.wallet_id,
        t.counterparty_wallet_id ? walletMap.get(t.counterparty_wallet_id) ?? '' : '',
        t.category_id ? catMap.get(t.category_id) ?? '' : '',
        t.amount,
        t.fee_amount,
        t.note ?? '',
      ];
    }),
  ];

  const dueRows: CellValue[][] = [
    ['Date (Asia/Dhaka)', 'Direction', 'Person / Party', 'Total (BDT)', 'Paid (BDT)', 'Remaining (BDT)', 'Status', 'Note'],
    ...bundle.dues.map((d) => {
      const dp = getDhakaParts(d.occurred_at);
      return [
        dp.dateKey,
        d.direction === 'pabo' ? 'Pabo (পাবো)' : 'Dibo (দিবো)',
        d.person_name,
        d.total_amount,
        d.paid_amount,
        roundMoney(d.total_amount - d.paid_amount),
        d.status,
        d.note ?? '',
      ];
    }),
  ];

  const sheets = [
    { name: 'Summary', xml: buildWorksheetXml(summaryRows, [34, 28, 36]) },
    { name: 'Wallets', xml: buildWorksheetXml(walletRows, [22, 16, 10, 10, 15, 14, 14, 18]) },
    { name: 'Transactions', xml: buildWorksheetXml(txRows, [18, 16, 14, 18, 18, 26, 15, 12, 30]) },
    { name: 'Dues', xml: buildWorksheetXml(dueRows, [14, 16, 22, 14, 14, 16, 11, 28]) },
  ];

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    sheets
      .map(
        (_, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      )
      .join('') +
    `</Types>`;

  const rootRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets>` +
    sheets
      .map(
        (s, i) =>
          `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join('') +
    `</sheets></workbook>`;

  const workbookRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    sheets
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
      )
      .join('') +
    `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `</Relationships>`;

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<fonts count="2">` +
    `<font><sz val="11"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>` +
    `</fonts>` +
    `<fills count="3">` +
    `<fill><patternFill patternType="none"/></fill>` +
    `<fill><patternFill patternType="gray125"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FF111111"/><bgColor indexed="64"/></patternFill></fill>` +
    `</fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="3">` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
    `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
    `<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
    `</cellXfs></styleSheet>`;

  return buildZipStore([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: stylesXml },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, content: s.xml })),
  ]);
}

export function exportExcelXlsx(bundle: ProfileExportBundle) {
  const bytes = buildExcelXlsxBytes(bundle);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const today = getDhakaParts().dateKey;
  triggerBlobDownload(
    new Blob([copy], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `khata-${safeSlug(bundle.workspace.name)}-${today}.xlsx`
  );
}

/* ============================================================================
   2. Bangla-Safe Vector PDF Financial Statement (ABM IT Branded)
   ============================================================================ */
export function exportPdfStatement(bundle: ProfileExportBundle) {
  const lang: Language = bundle.language || 'bn';
  const isBn = lang === 'bn';
  const walletMap = new Map(bundle.wallets.map((w) => [w.id, w.name]));
  const catMap = new Map(bundle.categories.map((c) => [c.id, isBn ? c.name_bn : c.name_en]));

  const activeWallets = bundle.wallets.filter((w) => !w.is_archived);
  const totalBalance = sumMoney(activeWallets.map((w) => w.current_balance));
  const totalIncome = sumMoney(
    bundle.transactions.filter((t) => t.type === 'income').map((t) => t.amount)
  );
  const totalExpense = sumMoney(
    bundle.transactions.map((t) => {
      if (t.type === 'expense' || t.type === 'fee') return t.amount;
      if (t.type === 'transfer' && t.fee_amount > 0) return t.fee_amount;
      return 0;
    })
  );
  const openPabo = sumMoney(
    bundle.dues
      .filter((d) => d.direction === 'pabo' && d.status === 'open')
      .map((d) => d.total_amount - d.paid_amount)
  );
  const openDibo = sumMoney(
    bundle.dues
      .filter((d) => d.direction === 'dibo' && d.status === 'open')
      .map((d) => d.total_amount - d.paid_amount)
  );

  const nowP = getDhakaParts();
  const generatedLabel = `${nowP.dateKey} · ${String(nowP.hour).padStart(2, '0')}:${String(nowP.minute).padStart(2, '0')} (BDT)`;

  const walletRowsHtml = activeWallets
    .map(
      (w) => `
      <tr>
        <td><strong>${escapeHtml(w.name)}</strong></td>
        <td>${escapeHtml(getWalletTypeLabel(w.type, lang))}</td>
        <td class="num pos">+${escapeHtml(formatMoney(w.month_in))}</td>
        <td class="num neg">-${escapeHtml(formatMoney(w.month_out))}</td>
        <td class="num"><strong>${escapeHtml(formatMoney(w.current_balance))}</strong></td>
      </tr>`
    )
    .join('');

  const txRowsHtml = bundle.transactions
    .slice(0, 300)
    .map((tx) => {
      const wal = walletMap.get(tx.wallet_id) ?? '';
      const dst = tx.counterparty_wallet_id ? walletMap.get(tx.counterparty_wallet_id) ?? '' : '';
      const cat = tx.category_id ? catMap.get(tx.category_id) ?? '' : '';
      const isCredit = ['income', 'adjustment_in', 'due_take', 'due_settle_in'].includes(tx.type);
      const desc =
        tx.type === 'transfer'
          ? `${wal} → ${dst}${tx.note ? ` (${tx.note})` : ''}`
          : tx.note || cat || tx.type;
      return `
      <tr>
        <td class="muted">${escapeHtml(formatShortDateTime(tx.occurred_at, lang))}</td>
        <td>${escapeHtml(desc)}</td>
        <td>${escapeHtml(cat || tx.type)}</td>
        <td>${escapeHtml(wal)}</td>
        <td class="num ${tx.type === 'transfer' ? '' : isCredit ? 'pos' : 'neg'}">
          ${escapeHtml(
            tx.type === 'transfer'
              ? formatMoney(tx.amount)
              : formatMoney(isCredit ? tx.amount : -tx.amount, { showPlus: true })
          )}
          ${tx.fee_amount > 0 ? `<div class="fee-sub">Fee: ${escapeHtml(formatMoney(tx.fee_amount))}</div>` : ''}
        </td>
      </tr>`;
    })
    .join('');

  const openDues = bundle.dues.filter((d) => d.status === 'open');
  const dueRowsHtml = openDues
    .map(
      (d) => `
      <tr>
        <td><strong>${escapeHtml(d.person_name)}</strong></td>
        <td>${d.direction === 'pabo' ? (isBn ? 'পাবো (ধার দিয়েছি)' : 'Pabo (Receivable)') : isBn ? 'দিবো (ধার নিয়েছি)' : 'Dibo (Payable)'}</td>
        <td class="num">${escapeHtml(formatMoney(d.total_amount))}</td>
        <td class="num">${escapeHtml(formatMoney(d.paid_amount))}</td>
        <td class="num"><strong>${escapeHtml(formatMoney(roundMoney(d.total_amount - d.paid_amount)))}</strong></td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(isBn ? APP_CONFIG.nameBn : APP_CONFIG.name)} — ${escapeHtml(bundle.workspace.name)} | ${APP_CONFIG.company.name}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: ${isBn ? '"Hind Siliguri", "Plus Jakarta Sans"' : '"Plus Jakarta Sans", "Hind Siliguri"'}, system-ui, sans-serif;
      color: #111111;
      background: #FFFFFF;
      font-size: 12px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #111111;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .brand { display: flex; align-items: baseline; gap: 4px; font-size: 26px; font-weight: 800; letter-spacing: -0.03em; }
    .pixel-dot { display: inline-block; width: 9px; height: 9px; border-radius: 2.5px; background: #FF4D1C; margin-bottom: 3px; }
    .abm-pill { display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 99px; background: #111111; color: #FFFFFF; font-size: 10px; font-weight: 700; vertical-align: middle; }
    .meta { text-align: right; color: #6C6C68; font-size: 11px; }
    .kpis {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 10px;
      margin-bottom: 20px;
    }
    .kpi {
      border: 1px solid #E5E5DF;
      border-radius: 14px;
      padding: 10px 12px;
      background: #FAF9F6;
    }
    .kpi.dark { background: #111111; color: #FFFFFF; border-color: #111111; }
    .kpi-label { font-size: 10px; color: #7C7C78; font-weight: 600; }
    .kpi.dark .kpi-label { color: rgba(255,255,255,0.68); }
    .kpi-val { font-size: 15px; font-weight: 800; margin-top: 3px; font-variant-numeric: tabular-nums; }
    h2 {
      font-size: 14px;
      font-weight: 800;
      margin: 18px 0 8px;
      letter-spacing: -0.01em;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    h2::before {
      content: "";
      display: inline-block;
      width: 7px;
      height: 7px;
      border-radius: 2px;
      background: #FF4D1C;
    }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    th {
      text-align: left;
      font-size: 10.5px;
      font-weight: 700;
      padding: 7px 8px;
      background: #111111;
      color: #FFFFFF;
    }
    th:first-child { border-radius: 8px 0 0 8px; }
    th:last-child { border-radius: 0 8px 8px 0; }
    td {
      padding: 7px 8px;
      border-bottom: 1px solid #ECECE6;
      vertical-align: top;
    }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .pos { color: #059669; font-weight: 700; }
    .neg { color: #111111; font-weight: 700; }
    .muted { color: #6C6C68; white-space: nowrap; }
    .fee-sub { font-size: 10px; color: #FF4D1C; font-weight: 600; }
    .empty { color: #8E8E8A; padding: 10px 0; font-style: italic; }
    .footer {
      margin-top: 22px;
      padding-top: 10px;
      border-top: 1px solid #E5E5DF;
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: #6C6C68;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">
        ${escapeHtml(isBn ? APP_CONFIG.baseNameBn : APP_CONFIG.baseNameEn)}
        <span class="pixel-dot"></span>
        <span class="abm-pill">by ${escapeHtml(APP_CONFIG.company.name)}</span>
      </div>
      <div style="color:#4E4E4A;font-size:12px;margin-top:2px;">
        <strong>${escapeHtml(bundle.workspace.name)}</strong> · ${escapeHtml(bundle.userName || 'User')}
      </div>
    </div>
    <div class="meta">
      <div><strong>${escapeHtml(isBn ? 'তৈরির সময়' : 'Generated')}:</strong> ${escapeHtml(generatedLabel)}</div>
      <div>${escapeHtml(isBn ? 'মুদ্রা: বাংলাদেশী টাকা (৳)' : 'Currency: BDT (৳)')}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi dark">
      <div class="kpi-label">${escapeHtml(isBn ? 'মোট ব্যালেন্স' : 'Total Balance')}</div>
      <div class="kpi-val">${escapeHtml(formatMoney(totalBalance))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">${escapeHtml(isBn ? 'মোট আয়' : 'Total Income')}</div>
      <div class="kpi-val pos">${escapeHtml(formatMoney(totalIncome))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">${escapeHtml(isBn ? 'মোট খরচ (ফি সহ)' : 'Total Expense')}</div>
      <div class="kpi-val">${escapeHtml(formatMoney(totalExpense))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">${escapeHtml(isBn ? 'মোট পাবো' : 'Open Pabo')}</div>
      <div class="kpi-val">${escapeHtml(formatMoney(openPabo))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">${escapeHtml(isBn ? 'মোট দিবো' : 'Open Dibo')}</div>
      <div class="kpi-val" style="color:#FF4D1C;">${escapeHtml(formatMoney(openDibo))}</div>
    </div>
  </div>

  <h2>${escapeHtml(isBn ? 'ওয়ালেট ব্যালেন্স' : 'Wallet Balances')}</h2>
  ${
    activeWallets.length === 0
      ? `<p class="empty">${escapeHtml(isBn ? 'কোনো ওয়ালেট নেই।' : 'No wallets recorded.')}</p>`
      : `<table>
          <thead>
            <tr>
              <th>${escapeHtml(isBn ? 'ওয়ালেট' : 'Wallet')}</th>
              <th>${escapeHtml(isBn ? 'ধরন' : 'Type')}</th>
              <th class="num">${escapeHtml(isBn ? 'এই মাসে জমা' : 'Month In')}</th>
              <th class="num">${escapeHtml(isBn ? 'এই মাসে খরচ' : 'Month Out')}</th>
              <th class="num">${escapeHtml(isBn ? 'বর্তমান ব্যালেন্স' : 'Balance')}</th>
            </tr>
          </thead>
          <tbody>${walletRowsHtml}</tbody>
        </table>`
  }

  ${
    openDues.length > 0
      ? `<h2>${escapeHtml(isBn ? 'বাকি ধার-দেনা (পাবো / দিবো)' : 'Open Dues (Pabo / Dibo)')}</h2>
        <table>
          <thead>
            <tr>
              <th>${escapeHtml(isBn ? 'নাম' : 'Person / Party')}</th>
              <th>${escapeHtml(isBn ? 'ধরন' : 'Direction')}</th>
              <th class="num">${escapeHtml(isBn ? 'মোট' : 'Total')}</th>
              <th class="num">${escapeHtml(isBn ? 'পরিশোধিত' : 'Paid')}</th>
              <th class="num">${escapeHtml(isBn ? 'বাকি' : 'Remaining')}</th>
            </tr>
          </thead>
          <tbody>${dueRowsHtml}</tbody>
        </table>`
      : ''
  }

  <h2>${escapeHtml(isBn ? 'লেনদেনের তালিকা' : 'Transaction Ledger')} (${bundle.transactions.length})</h2>
  ${
    bundle.transactions.length === 0
      ? `<p class="empty">${escapeHtml(isBn ? 'কোনো লেনদেন নেই।' : 'No transactions recorded yet.')}</p>`
      : `<table>
          <thead>
            <tr>
              <th>${escapeHtml(isBn ? 'সময়' : 'Date')}</th>
              <th>${escapeHtml(isBn ? 'বিবরণ' : 'Description')}</th>
              <th>${escapeHtml(isBn ? 'খাত' : 'Category')}</th>
              <th>${escapeHtml(isBn ? 'ওয়ালেট' : 'Wallet')}</th>
              <th class="num">${escapeHtml(isBn ? 'টাকা' : 'Amount')}</th>
            </tr>
          </thead>
          <tbody>${txRowsHtml}</tbody>
        </table>`
  }

  <div class="footer">
    <span><strong>${escapeHtml(APP_CONFIG.company.name)}</strong> · ${escapeHtml(APP_CONFIG.company.phoneDisplay)} · ${escapeHtml(APP_CONFIG.company.email)}</span>
    <span>${escapeHtml(APP_CONFIG.name)} · ${escapeHtml(generatedLabel)}</span>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    const w = window.open('', '_blank');
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
      setTimeout(() => w.print(), 450);
    }
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1500);
    }
  };

  const fontsReady = doc.fonts?.ready;
  if (fontsReady) {
    Promise.race([fontsReady, new Promise((res) => setTimeout(res, 900))]).then(triggerPrint);
  } else {
    setTimeout(triggerPrint, 450);
  }
}

/* ============================================================================
   3. UTF-8 BOM CSV & Full Multi-Profile Offline JSON Backup
   ============================================================================ */
export function exportTransactionsCsv(bundle: ProfileExportBundle) {
  const walletMap = new Map(bundle.wallets.map((w) => [w.id, w.name]));
  const catMap = new Map(bundle.categories.map((c) => [c.id, `${c.name_en} (${c.name_bn})`]));

  const headers = [
    'Date (Asia/Dhaka)',
    'Profile',
    'Type',
    'Wallet',
    'To Wallet',
    'Category',
    'Amount (BDT)',
    'Fee (BDT)',
    'Note',
  ];

  const rows = bundle.transactions.map((t) => {
    const dp = getDhakaParts(t.occurred_at);
    const dateFormatted = `${dp.dateKey} ${String(dp.hour).padStart(2, '0')}:${String(dp.minute).padStart(2, '0')}`;
    return [
      dateFormatted,
      bundle.workspace.name,
      t.type,
      walletMap.get(t.wallet_id) ?? t.wallet_id,
      t.counterparty_wallet_id ? walletMap.get(t.counterparty_wallet_id) ?? '' : '',
      t.category_id ? catMap.get(t.category_id) ?? '' : '',
      t.amount.toFixed(2),
      t.fee_amount.toFixed(2),
      t.note ?? '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const today = getDhakaParts().dateKey;
  triggerBlobDownload(
    new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    `khata-${safeSlug(bundle.workspace.name)}-${today}.csv`
  );
}

export function exportFullJsonBackup(vault: OfflineVaultState) {
  // Never export PIN hashes into plaintext JSON backups (user sets PIN per device)
  const sanitizedSettings = {
    ...vault.settings,
    pin_hash: null,
    pin_salt: null,
  };
  const payload = {
    app: APP_CONFIG.name,
    publisher: APP_CONFIG.company.name,
    version: APP_CONFIG.version,
    mode: 'offline-multi-profile',
    exported_at: new Date().toISOString(),
    timezone: APP_CONFIG.timezone,
    currency: APP_CONFIG.currencyCode,
    data: {
      ...vault,
      settings: sanitizedSettings,
    },
  };
  const today = getDhakaParts().dateKey;
  triggerBlobDownload(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' }),
    `khata-abmit-backup-${today}.json`
  );
}
