import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  PageBreak,
  ShadingType,
  VerticalAlign,
} from 'docx';
import * as XLSX from 'xlsx';
import { downloadBlob, parseDigits, parseExcelNumber } from './dom.js';

// =========================================================================
// NATIVE .DOCX EXPORTER (Pre-Audit PPSPM Multi-SPM)
// =========================================================================
const BORDER_THIN = { style: BorderStyle.SINGLE, size: 4, color: '334155' };
const BORDERS_ALL = {
  top: BORDER_THIN,
  bottom: BORDER_THIN,
  left: BORDER_THIN,
  right: BORDER_THIN,
};
const BORDERS_NONE = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

function makeCell(text, opts = {}) {
  const {
    bold = false,
    color = '0F172A',
    size = 17, // half-points (17 = 8.5pt)
    font = 'Arial',
    align = AlignmentType.LEFT,
    shading = null,
    widthPct = null,
    colSpan = 1,
    borders = BORDERS_ALL,
    lines = null,
  } = opts;

  const paragraphs = Array.isArray(lines)
    ? lines.map(
        (line) =>
          new Paragraph({
            alignment: align,
            spacing: { before: 20, after: 20 },
            children: [
              new TextRun({
                text: String(line ?? ''),
                bold,
                color,
                size,
                font,
              }),
            ],
          })
      )
    : [
        new Paragraph({
          alignment: align,
          spacing: { before: 30, after: 30 },
          children: [
            new TextRun({
              text: String(text ?? '-'),
              bold,
              color,
              size,
              font,
            }),
          ],
        }),
      ];

  const cfg = {
    children: paragraphs,
    columnSpan: colSpan,
    verticalAlign: VerticalAlign.CENTER,
    borders,
    margins: { top: 55, bottom: 55, left: 90, right: 90 },
  };
  if (widthPct) {
    cfg.width = { size: widthPct, type: WidthType.PERCENTAGE };
  }
  if (shading) {
    cfg.shading = { fill: shading, type: ShadingType.CLEAR, color: 'auto' };
  }
  return new TableCell(cfg);
}

function buildKopSurat(satker) {
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 20 },
      children: [
        new TextRun({
          text: 'KEMENTERIAN KEHUTANAN REPUBLIK INDONESIA',
          bold: true,
          size: 20,
          font: 'Arial',
          color: '0F172A',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 20 },
      children: [
        new TextRun({
          text: satker.nama || 'SMK KEHUTANAN NEGERI PEKANBARU',
          bold: true,
          size: 23,
          font: 'Arial',
          color: '0F172A',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 140 },
      border: {
        bottom: { style: BorderStyle.DOUBLE, size: 12, color: '0F172A', space: 4 },
      },
      children: [
        new TextRun({
          text: `Kode Satker: ${satker.kode || '693705'}  •  Mitra Kerja KPPN Pekanbaru (008)`,
          size: 16,
          font: 'Arial',
          color: '334155',
        }),
      ],
    }),
  ];
}

function buildSignatureBlock(satker, todayStr) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: BORDERS_NONE,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 52, type: WidthType.PERCENTAGE },
            borders: BORDERS_NONE,
            children: [new Paragraph({ text: '' })],
          }),
          new TableCell({
            width: { size: 48, type: WidthType.PERCENTAGE },
            borders: BORDERS_NONE,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 180, after: 20 },
                children: [new TextRun({ text: `Pekanbaru, ${todayStr}`, size: 17, font: 'Arial' })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 540 },
                children: [new TextRun({ text: 'Pejabat Penanda Tangan SPM (PPSPM),', size: 17, font: 'Arial' })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 20 },
                children: [
                  new TextRun({
                    text: satker.ppspm || 'Antoni Junior, SE',
                    bold: true,
                    underline: {},
                    size: 17,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [new TextRun({ text: `NIP. ${satker.nip || '-'}`, size: 17, font: 'Arial' })],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

export async function buildPreAuditDocxBlob(recs, satker) {
  const todayStr = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const children = [];

  // Summary Page when Multi-SPM (> 1)
  if (recs.length > 1) {
    children.push(...buildKopSurat(satker));
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 80, after: 140 },
        children: [
          new TextRun({
            text: 'REKAPITULASI PRE-AUDIT MULTI-SPM (PPSPM)',
            bold: true,
            underline: {},
            size: 21,
            font: 'Arial',
            color: '0F172A',
          }),
        ],
      })
    );

    const summaryRows = [
      new TableRow({
        tableHeader: true,
        children: [
          makeCell('No.', { bold: true, align: AlignmentType.CENTER, shading: 'E2E8F0', widthPct: 6 }),
          makeCell('No. SPM / SPP', { bold: true, shading: 'E2E8F0', widthPct: 18 }),
          makeCell('Jenis Dokumen', { bold: true, shading: 'E2E8F0', widthPct: 22 }),
          makeCell('Supplier', { bold: true, shading: 'E2E8F0', widthPct: 24 }),
          makeCell('Nilai Tagihan', { bold: true, align: AlignmentType.RIGHT, shading: 'E2E8F0', widthPct: 18 }),
          makeCell('Uji / Status', { bold: true, align: AlignmentType.CENTER, shading: 'E2E8F0', widthPct: 12 }),
        ],
      }),
      ...recs.map((r, i) => {
        const score = r.chk ? `${r.chk.checked}/${r.chk.total}` : '-';
        const dupTag = r.duplicateAlert ? ' [DUPLIKAT]' : '';
        return new TableRow({
          children: [
            makeCell(String(i + 1), { align: AlignmentType.CENTER, widthPct: 6 }),
            makeCell('', {
              widthPct: 18,
              lines: [`SPM: ${r.noSpm || '-'}`, `SPP: ${r.noSpp || '-'}`],
            }),
            makeCell(r.jenisDokumen || '-', { widthPct: 22 }),
            makeCell(r.supplier || '-', { widthPct: 24 }),
            makeCell(r.totalNilai || '-', { align: AlignmentType.RIGHT, font: 'Consolas', widthPct: 18 }),
            makeCell(`${score}${dupTag}`, {
              bold: true,
              align: AlignmentType.CENTER,
              color: r.duplicateAlert ? 'BE123C' : '065F46',
              widthPct: 12,
            }),
          ],
        });
      }),
    ];

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: summaryRows,
      })
    );
    children.push(buildSignatureBlock(satker, todayStr));
  }

  // Individual SPM Worksheet Pages
  recs.forEach((r, idx) => {
    if (idx > 0 || recs.length > 1) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }

    children.push(...buildKopSurat(satker));
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 80, after: 140 },
        children: [
          new TextRun({
            text: `LEMBAR KERJA PRE-AUDIT PPSPM${recs.length > 1 ? ` — DOKUMEN KE-${idx + 1}` : ''}`,
            bold: true,
            underline: {},
            size: 20,
            font: 'Arial',
            color: '0F172A',
          }),
        ],
      })
    );

    const lampiranLines = r.doks && r.doks.length ? r.doks.map((d) => `• ${d}`) : ['-'];

    // Metadata Table
    const metaTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            makeCell('No. SPP / SPM', { bold: true, shading: 'F1F5F9', widthPct: 22 }),
            makeCell(`${r.noSpp || '-'} / ${r.noSpm || '-'}`, { widthPct: 28, font: 'Consolas' }),
            makeCell('Tgl SPP / SPM', { bold: true, shading: 'F1F5F9', widthPct: 22 }),
            makeCell(`${r.tglSpp || '-'} / ${r.tglSpm || '-'}`, { widthPct: 28 }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Jenis Dokumen', { bold: true, shading: 'F1F5F9', widthPct: 22 }),
            makeCell(r.jenisDokumen || '-', { colSpan: 3, widthPct: 78 }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Supplier / NRS', { bold: true, shading: 'F1F5F9', widthPct: 22 }),
            makeCell(`${r.supplier || '-'} (NRS: ${r.nrs || '-'})`, { colSpan: 3, widthPct: 78 }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Ringkasan Nilai', { bold: true, shading: 'F1F5F9', widthPct: 22 }),
            makeCell(r.totalNilai || '-', { colSpan: 3, widthPct: 78, bold: true, font: 'Consolas' }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Uraian SPM', { bold: true, shading: 'F1F5F9', widthPct: 22 }),
            makeCell(r.uraian || '-', { colSpan: 3, widthPct: 78, font: 'Consolas', size: 16 }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Lampiran Pendukung', { bold: true, shading: 'F1F5F9', widthPct: 22 }),
            makeCell('', { colSpan: 3, widthPct: 78, lines: lampiranLines, size: 16 }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Norma Waktu (17 HK)', { bold: true, shading: 'F1F5F9', widthPct: 22 }),
            makeCell(r.hkText || '-', { colSpan: 3, widthPct: 78, bold: true }),
          ],
        }),
        ...(r.duplicateAlert
          ? [
              new TableRow({
                children: [
                  makeCell('Status Duplikasi', { bold: true, shading: 'FFF1F2', color: 'BE123C', widthPct: 22 }),
                  makeCell(r.duplicateAlert, {
                    colSpan: 3,
                    widthPct: 78,
                    bold: true,
                    color: 'BE123C',
                    shading: 'FFF1F2',
                  }),
                ],
              }),
            ]
          : []),
      ],
    });

    children.push(metaTable);
    children.push(new Paragraph({ spacing: { before: 120, after: 40 }, text: '' }));

    // Checklist Table
    const chkItems = r.chk?.items || [];
    const chkRows = [
      new TableRow({
        tableHeader: true,
        children: [
          makeCell('No.', { bold: true, align: AlignmentType.CENTER, shading: 'E2E8F0', widthPct: 7 }),
          makeCell('Kriteria Pengujian Substantif & Formal PPSPM', {
            bold: true,
            shading: 'E2E8F0',
            widthPct: 73,
          }),
          makeCell('Hasil Uji', { bold: true, align: AlignmentType.CENTER, shading: 'E2E8F0', widthPct: 20 }),
        ],
      }),
      ...chkItems.map(
        (it, i) =>
          new TableRow({
            children: [
              makeCell(String(i + 1), { align: AlignmentType.CENTER, widthPct: 7 }),
              makeCell(it.text, { widthPct: 73 }),
              makeCell(it.checked ? '✓ TERPENUHI' : '☐ BELUM', {
                bold: true,
                align: AlignmentType.CENTER,
                color: it.checked ? '065F46' : 'BE123C',
                shading: it.checked ? 'ECFDF5' : 'FFF1F2',
                widthPct: 20,
              }),
            ],
          })
      ),
    ];

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: chkRows,
      })
    );
    children.push(buildSignatureBlock(satker, todayStr));
  });

  const doc = new Document({
    creator: 'SAKTI Suite Pro v3.1',
    title: 'Lembar Kerja Pre-Audit PPSPM',
    description: `Satker ${satker.kode} - ${satker.nama}`,
    sections: [
      {
        properties: {
          page: {
            margin: { top: 680, bottom: 680, left: 740, right: 740 },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}

export async function exportPreAuditDocx(recs, satker) {
  const blob = await buildPreAuditDocxBlob(recs, satker);
  const tag = recs.length > 1 ? `MultiSPM_${recs.length}` : (recs[0]?.noSpm || 'SPM').replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `PreAudit_PPSPM_${tag}_${new Date().toISOString().slice(0, 10)}.docx`;
  downloadBlob(blob, filename);
  return { filename, size: blob.size };
}

// =========================================================================
// NATIVE .XLSX EXPORTERS (SheetJS with real numbers & SUM formulas)
// =========================================================================
function setAutoColumnWidths(ws, rows, minWidth = 10, maxWidth = 48) {
  const colCount = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const widths = [];
  for (let c = 0; c < colCount; c++) {
    let maxLen = minWidth;
    for (const r of rows) {
      const val = r[c];
      const text = val && typeof val === 'object' ? String(val.v ?? '') : String(val ?? '');
      if (text.length + 2 > maxLen) maxLen = text.length + 2;
    }
    widths.push({ wch: Math.min(maxWidth, maxLen) });
  }
  ws['!cols'] = widths;
}

function writeWorkbookToBlob(wb) {
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

/**
 * Build native .xlsx for Pre-Audit Register + Audit Trail sheets with SUM formula
 */
export function buildPreAuditXlsxWorkbook(recs, auditLogs = [], satker = {}) {
  const wb = XLSX.utils.book_new();

  const headerRowIdx = 3; // 0-indexed -> Row 4 in Excel
  const headers = [
    'No',
    'No. SPM',
    'No. SPP',
    'Tgl SPM',
    'Jenis Dokumen',
    'Supplier',
    'Nilai Tagihan (Rp)',
    'Norma Waktu (HK)',
    'Skor Uji',
    'Status Duplikasi',
    'Uraian SPM',
  ];

  const aoa = [
    [`REKAPITULASI PRE-AUDIT PPSPM — ${satker.nama || 'SMK KEHUTANAN NEGERI PEKANBARU'} (${satker.kode || '693705'})`],
    [`Dicetak: ${new Date().toLocaleString('id-ID')} | Total SPM: ${recs.length}`],
    [],
    headers,
  ];

  recs.forEach((r, idx) => {
    const nominal = r.nominal || parseDigits(r.totalNilai);
    aoa.push([
      idx + 1,
      r.noSpm || '-',
      r.noSpp || '-',
      r.tglSpm || '-',
      r.jenisDokumen || '-',
      r.supplier || '-',
      nominal,
      r.hkDays ?? '-',
      r.chk ? `${r.chk.checked}/${r.chk.total}` : '-',
      r.duplicateAlert ? 'DUPLIKAT' : 'AMAN',
      r.uraian || '-',
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Format numeric column G (col index 6) and append TOTAL row with Excel SUM formula
  const firstDataRowExcel = headerRowIdx + 2; // Row 5
  const lastDataRowExcel = headerRowIdx + 1 + recs.length;
  for (let r = firstDataRowExcel; r <= lastDataRowExcel; r++) {
    const ref = `G${r}`;
    if (ws[ref] && typeof ws[ref].v === 'number') {
      ws[ref].t = 'n';
      ws[ref].z = '#,##0';
    }
  }

  const totalRowExcel = lastDataRowExcel + 1;
  const totalNominal = recs.reduce((acc, r) => acc + (r.nominal || parseDigits(r.totalNilai) || 0), 0);
  XLSX.utils.sheet_add_aoa(
    ws,
    [[null, 'TOTAL', null, null, null, `${recs.length} SPM`, null, null, null, null, null]],
    { origin: `A${totalRowExcel}` }
  );
  ws[`G${totalRowExcel}`] = {
    t: 'n',
    v: totalNominal,
    f: recs.length > 0 ? `SUM(G${firstDataRowExcel}:G${lastDataRowExcel})` : '0',
    z: '#,##0',
  };

  // Update sheet range
  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: totalRowExcel - 1, c: headers.length - 1 },
  });
  setAutoColumnWidths(ws, aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Pre-Audit');

  // Second sheet: Audit Trail
  const logHeaders = ['No', 'Waktu (ISO)', 'Waktu Lokal', 'Aksi', 'No. SPM', 'No. SPP', 'Nominal (Rp)', 'Detail'];
  const logRows = [
    [`LOG AUDIT LOKAL (AUDIT TRAIL) — ${satker.nama || 'SMK KEHUTANAN NEGERI PEKANBARU'}`],
    [],
    logHeaders,
    ...auditLogs.map((l, i) => [
      i + 1,
      l.timestamp || '',
      l.localTime || '',
      l.action || '',
      l.noSpm || '-',
      l.noSpp || '-',
      Number(l.nominal) || 0,
      l.detail || '',
    ]),
  ];
  const wsLog = XLSX.utils.aoa_to_sheet(logRows);
  for (let r = 4; r < 4 + auditLogs.length; r++) {
    const ref = `G${r}`;
    if (wsLog[ref] && typeof wsLog[ref].v === 'number') {
      wsLog[ref].t = 'n';
      wsLog[ref].z = '#,##0';
    }
  }
  setAutoColumnWidths(wsLog, logRows);
  XLSX.utils.book_append_sheet(wb, wsLog, 'Audit Trail');

  return wb;
}

export function exportPreAuditXlsx(recs, auditLogs, satker) {
  const wb = buildPreAuditXlsxWorkbook(recs, auditLogs, satker);
  const blob = writeWorkbookToBlob(wb);
  const filename = `Rekap_PreAudit_PPSPM_${new Date().toISOString().slice(0, 10)}.xlsx`;
  downloadBlob(blob, filename);
  return { filename, size: blob.size };
}

export function buildAuditTrailXlsxWorkbook(auditLogs, satker = {}) {
  const wb = XLSX.utils.book_new();
  const headers = ['No', 'Waktu (ISO)', 'Waktu Lokal', 'Kategori Aksi', 'No. SPM', 'No. SPP', 'Nominal (Rp)', 'Detail Perubahan'];
  const aoa = [
    [`AUDIT TRAIL PPSPM — ${satker.nama || 'SMK KEHUTANAN NEGERI PEKANBARU'} (${satker.kode || '693705'})`],
    [`Total Entri Log: ${auditLogs.length} | Diekspor: ${new Date().toLocaleString('id-ID')}`],
    [],
    headers,
    ...auditLogs.map((l, i) => [
      i + 1,
      l.timestamp || '',
      l.localTime || '',
      l.action || '',
      l.noSpm || '-',
      l.noSpp || '-',
      Number(l.nominal) || 0,
      l.detail || '',
    ]),
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const firstRow = 5;
  const lastRow = 4 + auditLogs.length;
  for (let r = firstRow; r <= lastRow; r++) {
    const ref = `G${r}`;
    if (ws[ref] && typeof ws[ref].v === 'number') {
      ws[ref].t = 'n';
      ws[ref].z = '#,##0';
    }
  }
  setAutoColumnWidths(ws, aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Audit Trail');
  return wb;
}

export function exportAuditTrailXlsx(auditLogs, satker) {
  const wb = buildAuditTrailXlsxWorkbook(auditLogs, satker);
  const blob = writeWorkbookToBlob(wb);
  const filename = `Audit_Trail_PPSPM_${new Date().toISOString().slice(0, 10)}.xlsx`;
  downloadBlob(blob, filename);
  return { filename, size: blob.size };
}

/**
 * Build native .xlsx for Monitoring Perintah Bayar with real numbers & SUM formulas
 */
export function buildMonitoringPbXlsxWorkbook(headers, dataRows, filterInfo, satker = {}) {
  const wb = XLSX.utils.book_new();
  const titleRows = [
    [`MONITORING PERINTAH BAYAR — ${satker.nama || 'SMK KEHUTANAN NEGERI PEKANBARU'} (${satker.kode || '693705'})`],
    [filterInfo || ''],
    [],
    headers,
  ];

  // Detect numeric columns by header name or cell values
  const numericColIndices = new Set();
  headers.forEach((h, idx) => {
    if (/nilai|jumlah|nominal|bruto|netto|pajak|pagu|realisasi|potongan/i.test(h)) {
      numericColIndices.add(idx);
    }
  });

  const convertedRows = dataRows.map((row) =>
    row.map((cell, cIdx) => {
      if (numericColIndices.has(cIdx)) {
        const num = parseExcelNumber(cell);
        if (num !== null) return num;
        const d = parseDigits(cell);
        return d;
      }
      const parsed = parseExcelNumber(cell);
      if (parsed !== null) {
        numericColIndices.add(cIdx);
        return parsed;
      }
      return cell;
    })
  );

  const aoa = [...titleRows, ...convertedRows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);

  const firstDataRowExcel = 5;
  const lastDataRowExcel = 4 + convertedRows.length;
  const totalRowExcel = lastDataRowExcel + 1;

  for (const cIdx of numericColIndices) {
    const colLetter = XLSX.utils.encode_col(cIdx);
    for (let r = firstDataRowExcel; r <= lastDataRowExcel; r++) {
      const ref = `${colLetter}${r}`;
      if (ws[ref] && typeof ws[ref].v === 'number') {
        ws[ref].t = 'n';
        ws[ref].z = '#,##0';
      }
    }
  }

  // Append TOTAL row with SUM formula on numeric columns
  const totalRow = headers.map((_, idx) => (idx === 0 ? 'TOTAL' : null));
  XLSX.utils.sheet_add_aoa(ws, [totalRow], { origin: `A${totalRowExcel}` });
  for (const cIdx of numericColIndices) {
    const colLetter = XLSX.utils.encode_col(cIdx);
    const colSum = convertedRows.reduce((acc, row) => acc + (typeof row[cIdx] === 'number' ? row[cIdx] : 0), 0);
    ws[`${colLetter}${totalRowExcel}`] = {
      t: 'n',
      v: colSum,
      f: convertedRows.length > 0 ? `SUM(${colLetter}${firstDataRowExcel}:${colLetter}${lastDataRowExcel})` : '0',
      z: '#,##0',
    };
  }

  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: totalRowExcel - 1, c: Math.max(headers.length - 1, 0) },
  });
  setAutoColumnWidths(ws, aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'Monitoring PB');
  return wb;
}

export function exportMonitoringPbXlsx(headers, dataRows, filterInfo, satker) {
  const wb = buildMonitoringPbXlsxWorkbook(headers, dataRows, filterInfo, satker);
  const blob = writeWorkbookToBlob(wb);
  const filename = `Monitoring_Perintah_Bayar_${new Date().toISOString().slice(0, 10)}.xlsx`;
  downloadBlob(blob, filename);
  return { filename, size: blob.size };
}

export function exportMonitoringPbCsv(headers, dataRows) {
  const escCsv = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escCsv).join(','), ...dataRows.map((r) => r.map(escCsv).join(','))].join('\r\n');
  const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8;' });
  const filename = `Monitoring_Perintah_Bayar_${new Date().toISOString().slice(0, 10)}.csv`;
  downloadBlob(blob, filename);
  return { filename, size: blob.size };
}

/**
 * Build native .xlsx for cleaned FA Detail report with real numeric cells & SUM row
 */
export function buildFaDetailXlsxWorkbook(cleanedRows) {
  const wb = XLSX.utils.book_new();
  if (!cleanedRows.length) return wb;

  const headers = cleanedRows[0];
  const body = cleanedRows.slice(1);
  const numericColIndices = new Set();

  headers.forEach((h, idx) => {
    if (/pagu|realisasi|sisa|nilai|jumlah|debet|kredit|saldo|belanja|pengembalian/i.test(String(h))) {
      numericColIndices.add(idx);
    }
  });

  const convertedBody = body.map((row) =>
    row.map((cell, cIdx) => {
      const parsed = parseExcelNumber(cell);
      if (parsed !== null) {
        numericColIndices.add(cIdx);
        return parsed;
      }
      if (numericColIndices.has(cIdx) && /\d/.test(String(cell))) {
        return parseDigits(cell);
      }
      return cell;
    })
  );

  const aoa = [headers, ...convertedBody];
  const ws = XLSX.utils.aoa_to_sheet(aoa);

  const firstDataRowExcel = 2;
  const lastDataRowExcel = 1 + convertedBody.length;
  const totalRowExcel = lastDataRowExcel + 1;

  for (const cIdx of numericColIndices) {
    const colLetter = XLSX.utils.encode_col(cIdx);
    for (let r = firstDataRowExcel; r <= lastDataRowExcel; r++) {
      const ref = `${colLetter}${r}`;
      if (ws[ref] && typeof ws[ref].v === 'number') {
        ws[ref].t = 'n';
        ws[ref].z = '#,##0';
      }
    }
  }

  if (convertedBody.length > 0 && numericColIndices.size > 0) {
    const totalRow = headers.map((_, idx) => (idx === 0 ? 'TOTAL' : null));
    XLSX.utils.sheet_add_aoa(ws, [totalRow], { origin: `A${totalRowExcel}` });
    for (const cIdx of numericColIndices) {
      const colLetter = XLSX.utils.encode_col(cIdx);
      const colSum = convertedBody.reduce((acc, row) => acc + (typeof row[cIdx] === 'number' ? row[cIdx] : 0), 0);
      ws[`${colLetter}${totalRowExcel}`] = {
        t: 'n',
        v: colSum,
        f: `SUM(${colLetter}${firstDataRowExcel}:${colLetter}${lastDataRowExcel})`,
        z: '#,##0',
      };
    }
    ws['!ref'] = XLSX.utils.encode_range({
      s: { r: 0, c: 0 },
      e: { r: totalRowExcel - 1, c: Math.max(headers.length - 1, 0) },
    });
  }

  setAutoColumnWidths(ws, aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'FA Detail Bersih');
  return wb;
}

export function exportFaDetailXlsx(cleanedRows) {
  const wb = buildFaDetailXlsxWorkbook(cleanedRows);
  const blob = writeWorkbookToBlob(wb);
  const filename = `FA_Detail_Bersih_${new Date().toISOString().slice(0, 10)}.xlsx`;
  downloadBlob(blob, filename);
  return { filename, size: blob.size };
}
