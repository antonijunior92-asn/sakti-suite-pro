export const MONTHS_FULL = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const MONTH_MAP = {
  januari: '01', jan: '01',
  februari: '02', feb: '02',
  maret: '03', mar: '03',
  april: '04', apr: '04',
  mei: '05',
  juni: '06', jun: '06',
  juli: '07', jul: '07',
  agustus: '08', agu: '08', agt: '08',
  september: '09', sep: '09', sept: '09',
  oktober: '10', okt: '10',
  november: '11', nov: '11', nopember: '11',
  desember: '12', des: '12',
};

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function fmtNum(n) {
  return new Intl.NumberFormat('id-ID').format(Math.round(Number(n) || 0));
}

export function fmtCurrency(n) {
  return 'Rp ' + fmtNum(n);
}

export function parseDigits(s) {
  if (typeof s === 'number') return Math.round(s);
  const str = String(s || '').trim();
  if (!str) return 0;
  // Handle Indonesian decimal like 11.100.000,00 -> drop ,00
  const noDec = str.replace(/,\d{1,2}\s*$/, '');
  const digits = noDec.replace(/[^\d]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

export function parseExcelNumber(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const s = String(val ?? '').trim();
  if (!s) return null;
  // Must look like a pure currency/number cell (avoid dates, NIP, account codes with leading zero or hyphens)
  if (/^\d{4}-\d{2}-\d{2}/.test(s) || /^\d{2}[\/\-]\d{2}[\/\-]\d{4}/.test(s)) return null;
  if (/^0\d{2,}$/.test(s)) return null; // preserve leading-zero codes like 00045
  if (/^\d{6}$/.test(s)) return null; // 6-digit BAS account code like 521211
  const cleaned = s.replace(/^Rp\.?\s*/i, '').trim();
  // Indonesian format: 1.234.567 or 1.234.567,50 or -1.234.567
  if (/^-?\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(cleaned)) {
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    const num = Number(normalized);
    return Number.isFinite(num) ? num : null;
  }
  // Plain integer/decimal with optional currency prefix (only if Rp prefix or comma decimal)
  if (/^Rp\.?\s*/i.test(s) && /^-?\d+([.,]\d+)?$/.test(cleaned)) {
    const num = Number(cleaned.replace(',', '.'));
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

export function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function fmtDate(dateStr, mode = 'FULL') {
  if (!dateStr) return '';
  const p = dateStr.split('-');
  if (p.length !== 3) return dateStr;
  const d = parseInt(p[2], 10);
  const m = parseInt(p[1], 10) - 1;
  const y = p[0];
  if (mode === 'NUMERIC') return `${p[2]}-${p[1]}-${y}`;
  if (mode === 'SHORT') return `${d} ${MONTHS_SHORT[m] || p[1]} ${y}`;
  return `${d} ${MONTHS_FULL[m] || p[1]} ${y}`;
}

export function parseIndoDateToISO(str) {
  if (!str) return '';
  const c = String(str).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(c)) return c;
  const nm = c.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\b/);
  if (nm) return `${nm[3]}-${nm[2].padStart(2, '0')}-${nm[1].padStart(2, '0')}`;
  const tm = c.match(/\b(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\b/i);
  if (tm) {
    const mm = MONTH_MAP[tm[2].toLowerCase()];
    if (mm) return `${tm[3]}-${mm}-${tm[1].padStart(2, '0')}`;
  }
  return '';
}

export function parseSaktiDateDDMMYYYY(text) {
  const m = String(text || '').trim().match(/(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
  if (!m) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export function countBizDays(a, b) {
  const s = new Date(a);
  const e = new Date(b);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return null;
  if (e < s) return -1;
  let c = 0;
  const cur = new Date(s);
  cur.setDate(cur.getDate() + 1);
  while (cur <= e) {
    if (cur.getDay() !== 0 && cur.getDay() !== 6) c++;
    cur.setDate(cur.getDate() + 1);
  }
  return c;
}

export function evalNormaWaktu(a, b) {
  if (!a || !b) {
    return {
      status: 'info',
      days: null,
      text: 'Pilih tanggal dokumen dasar & tanggal SPM.',
    };
  }
  const hk = countBizDays(a, b);
  if (hk === -1) {
    return {
      status: 'err',
      days: -1,
      text: 'Tanggal SPM mendahului tanggal dasar dokumen!',
    };
  }
  if (hk > 17) {
    return {
      status: 'warn',
      days: hk,
      text: `${hk} Hari Kerja — Melebihi batas norma 17 HK (PMK 62/2023).`,
    };
  }
  return {
    status: 'ok',
    days: hk,
    text: `${hk} Hari Kerja — Memenuhi norma ≤ 17 HK (PMK 62/2023).`,
  };
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// =========================================================================
// SAKTI PAGE DOM OPERATIONS (executed on the SAKTI host page)
// =========================================================================
export function isOutsideHost(el, hostEl) {
  if (!el) return false;
  if (hostEl && hostEl.contains(el)) return false;
  return true;
}

export function isVisibleOnPage(el, hostEl) {
  if (!isOutsideHost(el, hostEl)) return false;
  if (el.offsetParent !== null) return true;
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
}

export function clearHighlights() {
  document
    .querySelectorAll('.ppspm-hl-ok,.ppspm-hl-warn,.ppspm-hl-err,.ppspm-hl-info')
    .forEach((e) => e.classList.remove('ppspm-hl-ok', 'ppspm-hl-warn', 'ppspm-hl-err', 'ppspm-hl-info'));
}

export function findReadOnlyField(rx, hostEl) {
  const els = Array.from(document.querySelectorAll('label,td,th,div,span,strong,b')).filter(
    (el) =>
      isVisibleOnPage(el, hostEl) &&
      el.children.length <= 2 &&
      rx.test((el.innerText || '').replace(/[:\s]+$/g, '').trim())
  );
  for (const l of els) {
    if (l.nextElementSibling && isOutsideHost(l.nextElementSibling, hostEl)) {
      const target = l.nextElementSibling;
      const inp = target.matches('input,textarea,select') ? target : target.querySelector('input,textarea,select');
      const v = inp ? (inp.value || '').trim() : (target.innerText || '').replace(/^[:\s]+/, '').trim();
      if (v) return { el: inp || target, val: v };
    }
    const td = l.closest('td,th');
    if (td?.nextElementSibling && isOutsideHost(td.nextElementSibling, hostEl)) {
      const target = td.nextElementSibling;
      const inp = target.querySelector('input,textarea,select');
      const v = inp ? (inp.value || '').trim() : (target.innerText || '').replace(/^[:\s]+/, '').trim();
      if (v) return { el: inp || target, val: v };
    }
  }
  return null;
}

export function fillUraianOnPage(text, hostEl) {
  const direct = Array.from(document.querySelectorAll('textarea')).find(
    (el) => isVisibleOnPage(el, hostEl) && !el.disabled && !el.readOnly
  );
  if (!direct) return { ok: false, message: 'Kolom textarea Uraian tidak ditemukan di halaman SAKTI.' };
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(direct), 'value')?.set;
  if (setter) setter.call(direct, text);
  else direct.value = text;
  direct.dispatchEvent(new Event('input', { bubbles: true }));
  direct.dispatchEvent(new Event('change', { bubbles: true }));
  direct.classList.add('ppspm-hl-ok');
  setTimeout(() => direct.classList.remove('ppspm-hl-ok'), 2200);
  return { ok: true, message: 'Uraian berhasil diisikan ke form SAKTI!' };
}

export function grabTaxNominalOnPage(hostEl) {
  const cands = Array.from(document.querySelectorAll('input[type="text"],input[type="number"]')).filter(
    (el) =>
      isVisibleOnPage(el, hostEl) &&
      /(nilai|jumlah|bruto|nominal|total)/i.test(`${el.name} ${el.id} ${el.placeholder}`) &&
      parseDigits(el.value) > 0
  );
  if (cands.length) {
    return { ok: true, value: parseDigits(cands[0].value) };
  }
  // Fallback: check table Total row
  const tables = Array.from(document.querySelectorAll('table')).filter((t) => isVisibleOnPage(t, hostEl));
  for (const tbl of tables) {
    const tr = Array.from(tbl.querySelectorAll('tr')).find((r) => /total/i.test(r.innerText || ''));
    if (tr) {
      const digits = parseDigits(tr.innerText);
      if (digits > 0) return { ok: true, value: digits };
    }
  }
  return { ok: false, value: 0 };
}

export function grabVisibleTableLinesOnPage(hostEl) {
  const tbl = Array.from(document.querySelectorAll('table')).find(
    (t) => isVisibleOnPage(t, hostEl) && t.querySelectorAll('tbody tr').length > 0
  );
  if (!tbl) return { ok: false, lines: [] };
  const lines = Array.from(tbl.querySelectorAll('tr')).map((tr) =>
    Array.from(tr.querySelectorAll('th,td'))
      .map((c) => (c.innerText || '').replace(/\s+/g, ' ').trim())
      .join('\t')
  );
  return { ok: true, lines };
}

export function extractDocumentRefs(uraian = '', doks = []) {
  const combined = `${uraian} ${(doks || []).join(' ')}`;
  const bastMatch = combined.match(/(?:BAST|BAPP)\s*(?:Nomor|No\.?)?\s*[:\-]?\s*([A-Za-z0-9\/\.\-_]{3,})/i);
  const kuitansiMatch = combined.match(/(?:Kuitansi|Kwitansi|Invoice|Faktur)\s*(?:Nomor|No\.?)?\s*[:\-]?\s*([A-Za-z0-9\/\.\-_]{3,})/i);
  return {
    noBast: bastMatch ? bastMatch[1].replace(/[.,;]+$/, '').trim() : '',
    noKuitansi: kuitansiMatch ? kuitansiMatch[1].replace(/[.,;]+$/, '').trim() : '',
  };
}

export function scanCurrentSaktiScreen(hostEl, defaultTglSpmIso = '') {
  clearHighlights();
  const rec = {
    key: 'SPM_' + Date.now(),
    jenisDokumen: '-',
    noSpp: '-',
    noSpm: '-',
    tglSpp: '-',
    tglSpm: '-',
    uraian: '-',
    supplier: '-',
    nrs: '-',
    totalNilai: '-',
    nominal: 0,
    noBast: '',
    noKuitansi: '',
    doks: [],
    tglBastIso: '',
    tglSpmIso: defaultTglSpmIso || new Date().toISOString().split('T')[0],
    hkText: '',
    hkDays: null,
    hkStatus: 'info',
    chk: null,
    scannedAt: new Date().toISOString(),
  };

  let found = false;
  let uraianEl = null;

  const roU = findReadOnlyField(/^uraian$/i, hostEl);
  const taU = Array.from(document.querySelectorAll('textarea')).find((e) => isVisibleOnPage(e, hostEl));
  if (roU || taU) {
    found = true;
    uraianEl = taU || roU.el;
    rec.uraian = (taU ? taU.value : roU.val).trim();
    uraianEl.classList.add(rec.uraian.length > 250 || !rec.uraian.length ? 'ppspm-hl-err' : 'ppspm-hl-ok');
    const dm = rec.uraian.match(
      /(?:tanggal|tgl\.?)\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/i
    );
    if (dm) {
      const iso = parseIndoDateToISO(dm[1]);
      if (iso) rec.tglBastIso = iso;
    }
  }

  const roJ = findReadOnlyField(/^jenis dokumen$/i, hostEl);
  const roSpp = findReadOnlyField(/^no\.?\s*spp$/i, hostEl);
  const roSpm = findReadOnlyField(/^no\.?\s*spm$/i, hostEl);
  const roTSpp = findReadOnlyField(/^tanggal spp$/i, hostEl);
  const roTSpm = findReadOnlyField(/^tanggal spm$/i, hostEl);
  const roSup = findReadOnlyField(/^nama supplier$/i, hostEl);
  const roNrs = findReadOnlyField(/^nrs$/i, hostEl);

  if (roSpp) {
    found = true;
    rec.noSpp = roSpp.val;
  }
  if (roSpm) {
    found = true;
    rec.noSpm = roSpm.val;
  }
  if (roTSpp) {
    rec.tglSpp = roTSpp.val;
    roTSpp.el.classList.add('ppspm-hl-info');
  }
  if (roTSpm) {
    found = true;
    rec.tglSpm = roTSpm.val;
    roTSpm.el.classList.add('ppspm-hl-info');
    const iso = parseIndoDateToISO(roTSpm.val);
    if (iso) rec.tglSpmIso = iso;
  }
  if (roSup) {
    rec.supplier = roSup.val;
    roSup.el.classList.add('ppspm-hl-ok');
  }
  if (roNrs) rec.nrs = roNrs.val;
  if (roJ) {
    found = true;
    rec.jenisDokumen = roJ.val;
    roJ.el.classList.add('ppspm-hl-info');
  }

  const tables = Array.from(document.querySelectorAll('table')).filter((t) => isVisibleOnPage(t, hostEl));
  tables.forEach((tbl) => {
    const h = (tbl.querySelector('thead')?.innerText || '').toLowerCase();
    if (/nama penerima|no\.?\s*rekening|nilai/i.test(h)) {
      tbl.classList.add('ppspm-hl-warn');
      const tr = Array.from(tbl.querySelectorAll('tr')).find((r) => /total/i.test(r.innerText || ''));
      if (tr) {
        rec.totalNilai = tr.innerText.replace(/\s+/g, ' ').trim();
        rec.nominal = parseDigits(rec.totalNilai);
      }
    }
    if (/jenis dokumen|dokumen pendukung/i.test(h) || /ssp|spp_ttt|spp_tte/i.test((tbl.innerText || '').toLowerCase())) {
      tbl.classList.add('ppspm-hl-ok');
      rec.doks = Array.from(tbl.querySelectorAll('tbody tr'))
        .map((r) => r.innerText.replace(/\s+/g, ' ').trim())
        .filter(Boolean);
    }
  });

  // Fallback nominal from input fields on Catat/Ubah SPP page
  if (!rec.nominal) {
    const nomInput = Array.from(document.querySelectorAll('input[type="text"],input[type="number"]')).find(
      (el) =>
        isVisibleOnPage(el, hostEl) &&
        /(nilai|jumlah|bruto|nominal|total)/i.test(`${el.name} ${el.id} ${el.placeholder}`) &&
        parseDigits(el.value) > 0
    );
    if (nomInput) {
      rec.nominal = parseDigits(nomInput.value);
      rec.totalNilai = fmtCurrency(rec.nominal);
      nomInput.classList.add('ppspm-hl-warn');
    }
  }

  const refs = extractDocumentRefs(rec.uraian, rec.doks);
  rec.noBast = refs.noBast;
  rec.noKuitansi = refs.noKuitansi;

  if (rec.noSpm !== '-' || rec.noSpp !== '-') {
    rec.key = `SPM_${rec.noSpm}_${rec.noSpp}`;
  }

  return found ? { found: true, rec } : { found: false, rec: null };
}

export function markDuplicateOnPage(hostEl) {
  const roSup = findReadOnlyField(/^nama supplier$/i, hostEl);
  if (roSup?.el) {
    roSup.el.classList.remove('ppspm-hl-ok');
    roSup.el.classList.add('ppspm-hl-err');
  }
  const roU = findReadOnlyField(/^uraian$/i, hostEl);
  const taU = Array.from(document.querySelectorAll('textarea')).find((e) => isVisibleOnPage(e, hostEl));
  const uEl = taU || roU?.el;
  if (uEl) {
    uEl.classList.remove('ppspm-hl-ok');
    uEl.classList.add('ppspm-hl-err');
  }
}

export async function clickSkipAndWaitOnPage(beforeNoSpm, hostEl) {
  const skip = Array.from(document.querySelectorAll('button,a')).find(
    (el) =>
      isVisibleOnPage(el, hostEl) &&
      !el.disabled &&
      /lewati/i.test((el.innerText || '').trim())
  );
  if (!skip) return { moved: false, reason: 'no_button' };
  skip.click();
  for (let t = 0; t < 24; t++) {
    await sleep(200);
    const cur = findReadOnlyField(/^no\.?\s*spm$/i, hostEl) || findReadOnlyField(/^no\.?\s*spp$/i, hostEl);
    if (cur && cur.val !== beforeNoSpm) {
      await sleep(180);
      return { moved: true, nextNo: cur.val };
    }
  }
  return { moved: false, reason: 'unchanged' };
}

export function detectBulkColsOnPage(hostEl) {
  const tables = Array.from(document.querySelectorAll('table')).filter((t) => isVisibleOnPage(t, hostEl));
  const targetTable =
    tables.find((t) => t.querySelector('tr.ui-selectable-row')) || tables[0];
  const ths = targetTable
    ? Array.from(targetTable.querySelectorAll('thead th')).map((th) => (th.innerText || '').trim().toLowerCase())
    : [];
  const findIdx = (kws, fb) => {
    const idx = ths.findIndex((t) => kws.some((k) => t.includes(k)));
    return idx !== -1 ? idx : fb;
  };
  const isSPP =
    ths.some((t) => t.includes('tagihan') || t.includes('ppk')) ||
    (document.body.innerText || '').includes('Pilih Resume Tagihan');
  return {
    mode: isSPP ? 'SPP' : 'SPM',
    nomor: findIdx(['nomor tagihan', 'nomor spp', 'nomor spm', 'no. spm', 'no. spp'], 0),
    tanggal: findIdx(['tanggal tagihan', 'tanggal spp', 'tanggal spm', 'tgl'], 1),
    kode: findIdx(['jenis spp kode', 'kode'], isSPP ? 5 : 6),
    desc: findIdx(['jenis spp desc', 'desc', 'jenis'], isSPP ? 6 : 5),
  };
}

export function getPbTableOnPage(hostEl) {
  const rows = Array.from(document.querySelectorAll('tr.ui-selectable-row')).filter((r) => isVisibleOnPage(r, hostEl));
  if (rows.length > 0) return rows[0].closest('table');
  return (
    Array.from(document.querySelectorAll('table')).find(
      (t) => isVisibleOnPage(t, hostEl) && /perintah bayar/i.test(t.innerText || '')
    ) || null
  );
}
