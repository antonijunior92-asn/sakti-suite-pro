import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as XLSX from 'xlsx';

import {
  buildPreAuditDocxBlob,
  buildPreAuditXlsxWorkbook,
  buildMonitoringPbXlsxWorkbook,
  buildFaDetailXlsxWorkbook,
  buildAuditTrailXlsxWorkbook,
} from '../src/utils/exporters.js';
import { extractPdfTextOffline, parseDocumentTextToFields } from '../src/utils/pdf-extract.js';
import { detectDuplicateInvoice } from '../src/modules/preaudit.js';
import { cleanFaDetailRaw } from '../src/modules/fa-cleaner.js';
import { DEFAULT_SATKER_PROFILE } from '../src/utils/storage.js';

/**
 * Create a minimal valid PDF containing text lines (no external dependencies)
 * so we can test pdfjs-dist offline extraction end-to-end.
 */
function buildSamplePdfBytes(lines) {
  const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const streamLines = [
    'BT',
    '/F1 11 Tf',
    '50 750 Td',
    '16 TL',
    ...lines.map((l, idx) => `${idx === 0 ? '' : 'T* '}(${esc(l)}) Tj`),
    'ET',
  ].join('\n');

  const objs = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    `5 0 obj << /Length ${Buffer.byteLength(streamLines, 'utf8')} >>\nstream\n${streamLines}\nendstream\nendobj`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj + '\n';
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return new Uint8Array(Buffer.from(pdf, 'utf8'));
}

async function main() {
  console.log('=== SAKTI Suite Pro v3.1 Automated Verification ===\n');

  // 1. Test Native .docx Export
  const sampleRecs = [
    {
      key: 'SPM_00041_00041',
      noSpm: '00041',
      noSpp: '00041',
      tglSpm: '29-12-2026',
      tglSpp: '28-12-2026',
      jenisDokumen: 'LS Kontraktual (111)',
      supplier: 'CV RIMBA MANDIRI',
      nrs: '120984',
      totalNilai: 'Total: Rp 45.500.000',
      nominal: 45500000,
      noBast: 'BAST.08/SMKKN-2/2026',
      noKuitansi: '',
      uraian: 'Pembayaran Belanja Modal Sekaligus berupa Pengadaan Alat Praktik Kehutanan sesuai BAST Nomor BAST.08/SMKKN-2/2026 Tanggal 10 Desember 2026',
      doks: ['BAST.08/SMKKN-2/2026', 'SSP PPN & PPh 22'],
      hkDays: 13,
      hkText: '13 Hari Kerja — Memenuhi norma ≤ 17 HK (PMK 62/2023).',
      duplicateAlert: '',
      chk: {
        skemaName: 'LS Kontraktual (111)',
        checked: 7,
        total: 7,
        items: [{ text: 'Ketersediaan pagu DIPA & akun BAS 6-digit.', checked: true }],
      },
    },
    {
      key: 'SPM_00043_00043',
      noSpm: '00043',
      noSpp: '00043',
      tglSpm: '29-12-2026',
      tglSpp: '29-12-2026',
      jenisDokumen: 'LS Kontraktual (111)',
      supplier: 'CV RIMBA MANDIRI',
      nrs: '120984',
      totalNilai: 'Total: Rp 45.500.000',
      nominal: 45500000,
      noBast: 'BAST.08/SMKKN-2/2026',
      noKuitansi: '',
      uraian: 'Pembayaran Belanja Modal Sekaligus berupa Pengadaan Alat Praktik Kehutanan sesuai BAST Nomor BAST.08/SMKKN-2/2026 Tanggal 10 Desember 2026',
      doks: ['BAST.08/SMKKN-2/2026'],
      hkDays: 13,
      hkText: '13 Hari Kerja — Memenuhi norma ≤ 17 HK (PMK 62/2023).',
      duplicateAlert: 'No. BAST "BAST.08/SMKKN-2/2026" sudah tercatat pada SPM #00041',
      chk: {
        skemaName: 'LS Kontraktual (111)',
        checked: 5,
        total: 7,
        items: [{ text: 'Ketersediaan pagu DIPA & akun BAS 6-digit.', checked: true }],
      },
    },
  ];

  const docxBlob = await buildPreAuditDocxBlob(sampleRecs, DEFAULT_SATKER_PROFILE);
  const docxBuf = Buffer.from(await docxBlob.arrayBuffer());
  assert.equal(docxBuf[0], 0x50, 'DOCX must start with ZIP signature P');
  assert.equal(docxBuf[1], 0x4b, 'DOCX must start with ZIP signature K');
  const tmpDocx = path.resolve('test', '_tmp_verify.docx');
  fs.writeFileSync(tmpDocx, docxBuf);
  const docXml = execFileSync('unzip', ['-p', tmpDocx, 'word/document.xml'], { encoding: 'utf8' });
  fs.unlinkSync(tmpDocx);
  assert.match(docXml, /SMK KEHUTANAN NEGERI PEKANBARU/, 'DOCX must contain Satker Kop Surat');
  assert.match(docXml, /693705/, 'DOCX must contain Kode Satker 693705');
  assert.match(docXml, /Antoni Junior, SE/, 'DOCX must contain PPSPM signature');
  assert.match(docXml, /w:type="page"/, 'Multi-SPM DOCX must contain official PageBreak');
  assert.match(docXml, /Status Duplikasi/, 'DOCX must include duplicate alert status');
  console.log(`[PASS] Native .docx valid OOXML (${docxBuf.length} bytes, Kop Surat + PageBreak + TTD verified)`);

  // 2. Test Native .xlsx Exporters (Pre-Audit, Monitoring PB, FA Detail, Audit Trail)
  const auditLogs = [
    {
      timestamp: '2026-12-29T08:00:00.000Z',
      localTime: '29/12/2026, 15.00.00',
      action: 'SCAN_SPM',
      noSpm: '00041',
      noSpp: '00041',
      nominal: 45500000,
      detail: 'CV RIMBA MANDIRI',
    },
    {
      timestamp: '2026-12-29T08:05:00.000Z',
      localTime: '29/12/2026, 15.05.00',
      action: 'DUPLICATE_ALERT',
      noSpm: '00043',
      noSpp: '00043',
      nominal: 45500000,
      detail: 'Duplikasi No. BAST BAST.08/SMKKN-2/2026',
    },
  ];

  const wbPre = buildPreAuditXlsxWorkbook(sampleRecs, auditLogs, DEFAULT_SATKER_PROFILE);
  const preBuf = XLSX.write(wbPre, { bookType: 'xlsx', type: 'buffer' });
  const preParsed = XLSX.read(preBuf, { type: 'buffer' });
  assert.deepEqual(preParsed.SheetNames, ['Rekap Pre-Audit', 'Audit Trail']);
  const wsPre = preParsed.Sheets['Rekap Pre-Audit'];
  assert.equal(wsPre['G5'].t, 'n', 'Pre-Audit nominal cell must be numeric');
  assert.equal(wsPre['G5'].v, 45500000);
  assert.equal(wsPre['G7'].f, 'SUM(G5:G6)', 'Pre-Audit must have Excel SUM formula');
  console.log('[PASS] Native .xlsx Pre-Audit verified (2 sheets, numeric cells, SUM(G5:G6) formula)');

  const wbPb = buildMonitoringPbXlsxWorkbook(
    ['No. PB', 'Tgl Perintah Bayar', 'Supplier', 'Nilai Bruto'],
    [
      ['PB-001', '12-12-2026', 'CV Rimba Mandiri', 'Rp 45.500.000'],
      ['PB-002', '18-12-2026', 'PT Karya Riau', 'Rp 125.000.000'],
    ],
    'Filter: Semua',
    DEFAULT_SATKER_PROFILE
  );
  const wsPb = XLSX.read(XLSX.write(wbPb, { bookType: 'xlsx', type: 'buffer' }), { type: 'buffer' }).Sheets['Monitoring PB'];
  assert.equal(wsPb['D5'].t, 'n');
  assert.equal(wsPb['D5'].v, 45500000);
  assert.equal(wsPb['D7'].f, 'SUM(D5:D6)');
  console.log('[PASS] Native .xlsx Monitoring PB verified (numeric cells + SUM(D5:D6) formula)');

  const faRaw = [
    'KEMENTERIAN KEHUTANAN REPUBLIK INDONESIA',
    'LAPORAN FA DETAIL SATKER 693705',
    'Halaman 1',
    'Kode Akun\tUraian\tPagu\tRealisasi',
    '521211\tBelanja Bahan Praktik\t50.000.000\t35.250.000',
    'Halaman 2',
    'Kode Akun\tUraian\tPagu\tRealisasi',
    '532111\tBelanja Modal Peralatan\t120.000.000\t110.000.000',
    'Dicetak pada 29-12-2026',
  ].join('\n');
  const { cleaned, removedCount } = cleanFaDetailRaw(faRaw);
  assert.equal(cleaned.length, 3, 'Should keep 1 header + 2 data rows');
  assert.equal(removedCount, 6, 'Should strip 6 header/footer lines');
  const wbFa = buildFaDetailXlsxWorkbook(cleaned);
  const wsFa = XLSX.read(XLSX.write(wbFa, { bookType: 'xlsx', type: 'buffer' }), { type: 'buffer' }).Sheets['FA Detail Bersih'];
  assert.equal(wsFa['A2'].v, '521211', '6-digit BAS account code must stay string');
  assert.equal(wsFa['C2'].t, 'n');
  assert.equal(wsFa['C2'].v, 50000000);
  assert.equal(wsFa['C4'].f, 'SUM(C2:C3)');
  assert.equal(wsFa['D4'].f, 'SUM(D2:D3)');
  console.log('[PASS] FA Detail Cleaner + native .xlsx verified (stripped 6 noise lines, numeric cells + SUM formulas)');

  const wbLog = buildAuditTrailXlsxWorkbook(auditLogs, DEFAULT_SATKER_PROFILE);
  assert.equal(wbLog.SheetNames[0], 'Audit Trail');
  console.log('[PASS] Native .xlsx Audit Trail workbook verified');

  // 3. Test Local Offline PDF Extraction (pdfjs-dist)
  const samplePdfBytes = buildSamplePdfBytes([
    'BERITA ACARA SERAH TERIMA (BAST)',
    'Nomor: BAST.19/SMKKN-2/2026',
    'Tanggal: 15 Desember 2026',
    'Paket Pekerjaan: Pengadaan Alat Ukur Kehutanan dan Drone Pemetaan.',
    'BERITA ACARA PEMBAYARAN (BAP)',
    'Nomor: BAP.19/SMKKN-2/2026',
    'Tanggal: 16 Desember 2026',
  ]);
  // Save sample PDF into test/ so browser mock testing can also upload it!
  fs.writeFileSync(path.resolve('test', 'sample-bast.pdf'), samplePdfBytes);

  const { text, pageCount } = await extractPdfTextOffline(samplePdfBytes);
  assert.equal(pageCount, 1);
  const parsedPdf = parseDocumentTextToFields(text);
  assert.equal(parsedPdf.jenisBA, 'BAST');
  assert.equal(parsedPdf.nomorBA, 'BAST.19/SMKKN-2/2026');
  assert.equal(parsedPdf.tglBA, '2026-12-15');
  assert.equal(parsedPdf.nomorBAP, 'BAP.19/SMKKN-2/2026');
  assert.equal(parsedPdf.tglBAP, '2026-12-16');
  assert.match(parsedPdf.uraianKontrak, /Pengadaan Alat Ukur Kehutanan/);
  console.log('[PASS] Offline PDF Extraction (pdfjs-dist) verified — 6 fields extracted with ZERO API Key');

  // 4. Test Duplicate Invoice Detection
  const dupMsg = detectDuplicateInvoice(sampleRecs[1], [sampleRecs[0]]);
  assert.match(dupMsg, /BAST\.08\/SMKKN-2\/2026/, 'Must flag duplicate No. BAST');
  assert.match(dupMsg, /CV RIMBA MANDIRI/, 'Must flag duplicate Supplier + Nominal');
  const noDupMsg = detectDuplicateInvoice(sampleRecs[0], [sampleRecs[0]]);
  assert.equal(noDupMsg, '', 'Same SPM key must not self-flag as duplicate');
  console.log('[PASS] Duplicate Invoice Detection verified (No. BAST & Supplier+Nominal collision caught)');

  console.log('\nALL AUTOMATED CHECKS PASSED!');
}

main().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
