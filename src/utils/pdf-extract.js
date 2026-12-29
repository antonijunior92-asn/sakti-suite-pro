import * as pdfjsLib from 'pdfjs-dist';
import * as pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs';
import { parseIndoDateToISO } from './dom.js';

// Bind bundled worker module in-memory so PDF.js works 100% offline inside
// MV3 Content Scripts & Side Panel without CDN or cross-origin Worker errors.
if (typeof globalThis !== 'undefined' && !globalThis.pdfjsWorker) {
  globalThis.pdfjsWorker = pdfjsWorker;
}

/**
 * Extract plain text from a local PDF File / ArrayBuffer completely offline.
 * @param {File|ArrayBuffer|Uint8Array} source
 * @param {(progress: {page: number, total: number}) => void} [onProgress]
 * @returns {Promise<{ text: string, pageCount: number }>}
 */
export async function extractPdfTextOffline(source, onProgress) {
  const data =
    source instanceof Uint8Array
      ? source
      : source instanceof ArrayBuffer
        ? new Uint8Array(source)
        : new Uint8Array(await source.arrayBuffer());

  const loadingTask = pdfjsLib.getDocument({
    data,
    useWorkerFetch: false,
    isEvalSupported: false,
    useSystemFonts: true,
    disableFontFace: true,
  });

  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;
  const pages = [];

  for (let i = 1; i <= pageCount; i++) {
    if (onProgress) onProgress({ page: i, total: pageCount });
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => (typeof item.str === 'string' ? item.str : ''))
      .filter(Boolean);
    pages.push(strings.join(' '));
  }

  await pdf.destroy();
  return {
    text: pages.join('\n').replace(/[ \t]+/g, ' ').trim(),
    pageCount,
  };
}

/**
 * Parse raw Indonesian APBN procurement text (BAST/BAPP/BAP/Kontrak/JUM/Jampel/Kuitansi/ST)
 * into structured Uraian SPM form fields.
 * @param {string} rawText
 */
export function parseDocumentTextToFields(rawText) {
  const raw = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!raw) return {};

  const out = {};

  // Jenis BA
  if (/\bBAPP\b|Berita\s+Acara\s+Penyelesaian\s+Pekerjaan/i.test(raw)) {
    out.jenisBA = 'BAPP';
  } else if (/\bBAST\b|Berita\s+Acara\s+Serah\s+Terima/i.test(raw)) {
    out.jenisBA = 'BAST';
  }

  // Nomor & Tanggal BAST/BAPP
  const baNoMatch = raw.match(
    /(?:BAST|BAPP|Berita\s+Acara\s+(?:Serah\s+Terima|Penyelesaian\s+Pekerjaan))[^A-Za-z0-9]{0,25}(?:Nomor|No\.?)\s*[:\-]?\s*([A-Za-z0-9\/\.\-_]+)/i
  );
  if (baNoMatch) out.nomorBA = baNoMatch[1].replace(/[.,;]+$/, '');

  const baDateMatch = raw.match(
    /(?:BAST|BAPP|Berita\s+Acara\s+(?:Serah\s+Terima|Penyelesaian\s+Pekerjaan))[\s\S]{0,120}?(?:Tanggal|Tgl\.?)\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i
  );
  if (baDateMatch) out.tglBA = parseIndoDateToISO(baDateMatch[1]) || baDateMatch[1];

  // Nomor & Tanggal BAP (Berita Acara Pembayaran)
  const bapNoMatch = raw.match(
    /(?:\bBAP\b|Berita\s+Acara\s+Pembayaran)[^A-Za-z0-9]{0,25}(?:Nomor|No\.?)\s*[:\-]?\s*([A-Za-z0-9\/\.\-_]+)/i
  );
  if (bapNoMatch) out.nomorBAP = bapNoMatch[1].replace(/[.,;]+$/, '');

  const bapDateMatch = raw.match(
    /(?:\bBAP\b|Berita\s+Acara\s+Pembayaran)[\s\S]{0,120}?(?:Tanggal|Tgl\.?)\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i
  );
  if (bapDateMatch) out.tglBAP = parseIndoDateToISO(bapDateMatch[1]) || bapDateMatch[1];

  // Jaminan Uang Muka (JUM)
  const jumNoMatch = raw.match(
    /(?:Jaminan\s+Uang\s+Muka|\bJUM\b)[^A-Za-z0-9]{0,20}(?:Nomor|No\.?)\s*[:\-]?\s*([A-Za-z0-9\/\.\-_]+)/i
  );
  if (jumNoMatch) out.nomorJUM = jumNoMatch[1].replace(/[.,;]+$/, '');

  const jumDateMatch = raw.match(
    /(?:Jaminan\s+Uang\s+Muka|\bJUM\b)[\s\S]{0,100}?(?:Tanggal|Tgl\.?)\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i
  );
  if (jumDateMatch) out.tglJUM = parseIndoDateToISO(jumDateMatch[1]) || jumDateMatch[1];

  // Jaminan Pemeliharaan (Jampel)
  const jpNoMatch = raw.match(
    /(?:Jaminan\s+Pemeliharaan|Jampel)[^A-Za-z0-9]{0,20}(?:Nomor|No\.?)\s*[:\-]?\s*([A-Za-z0-9\/\.\-_]+)/i
  );
  if (jpNoMatch) out.nomorJP = jpNoMatch[1].replace(/[.,;]+$/, '');

  const jpDateMatch = raw.match(
    /(?:Jaminan\s+Pemeliharaan|Jampel)[\s\S]{0,100}?(?:Tanggal|Tgl\.?)\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i
  );
  if (jpDateMatch) out.tglJP = parseIndoDateToISO(jpDateMatch[1]) || jpDateMatch[1];

  // Kuitansi / Invoice (for SPM 231)
  const kuitNoMatch = raw.match(
    /(?:Kuitansi|Kwitansi|Invoice)[^A-Za-z0-9]{0,20}(?:Nomor|No\.?)\s*[:\-]?\s*([A-Za-z0-9\/\.\-_]+)/i
  );
  if (kuitNoMatch) out.nomorBukti = kuitNoMatch[1].replace(/[.,;]+$/, '');

  const kuitDateMatch = raw.match(
    /(?:Kuitansi|Kwitansi|Invoice)[\s\S]{0,100}?(?:Tanggal|Tgl\.?)\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i
  );
  if (kuitDateMatch) out.tglBukti = parseIndoDateToISO(kuitDateMatch[1]) || kuitDateMatch[1];

  // Surat Tugas / SPKL (for SPM 221/229/237)
  const stNoMatch = raw.match(
    /(?:SPKL|Surat\s+Tugas|\bST\b)[^A-Za-z0-9]{0,20}(?:Nomor|No\.?)\s*[:\-]?\s*([A-Za-z0-9\/\.\-_]+)/i
  );
  if (stNoMatch) out.nomorDasar = stNoMatch[1].replace(/[.,;]+$/, '');

  const stDateMatch = raw.match(
    /(?:SPKL|Surat\s+Tugas|\bST\b)[\s\S]{0,100}?(?:Tanggal|Tgl\.?)\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i
  );
  if (stDateMatch) out.tglDasar = parseIndoDateToISO(stDateMatch[1]) || stDateMatch[1];

  // Uraian Kontrak / Pekerjaan
  const pkMatch = raw.match(
    /(?:Nama\s+Pekerjaan|Paket\s+Pekerjaan|Uraian\s+Pekerjaan|Pekerjaan|Pengadaan)\s*[:\-]?\s*([^.;\n]{6,140})/i
  );
  if (pkMatch) {
    const cleaned = (/^Pengadaan/i.test(pkMatch[0]) ? pkMatch[0] : pkMatch[1])
      .replace(/\s+(?:Nomor|No\.|Tanggal|Tgl\.|Nilai|Tahun).*$/i, '')
      .trim();
    if (cleaned.length >= 6) {
      out.uraianKontrak = cleaned;
      out.uraian = cleaned;
    }
  }

  return out;
}
