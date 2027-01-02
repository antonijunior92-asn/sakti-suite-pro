import * as XLSX from 'xlsx';
import { cleanFaDetailRaw } from '@src/modules/fa-cleaner.js';
import { escapeHtml } from '@src/utils/dom.js';
import { exportFaDetailXlsx } from '@src/utils/exporters.js';
import { renderIcon } from '@src/utils/icons.js';

export function mountFaCleanerPage(rootEl, ctx) {
  rootEl.innerHTML = `
    <div class="web-grid-2">
      <div class="web-col-stack">
        <div class="sakti-card">
          <div class="sakti-card-header">
            <div class="sakti-card-title">${renderIcon('Sparkles', { size: 16 })}<span>1. Input Laporan FA Detail SAKTI</span></div>
            <span class="sakti-badge sakti-badge-ok">.xlsx + SUM</span>
          </div>

          <div id="faDropzone" class="sakti-dropzone" style="padding:16px;margin-bottom:12px;">
            <div style="display:flex;flex-direction:column;align-items:center;gap:6px;">
              <div style="color:var(--accent-teal);">${renderIcon('FileSpreadsheet', { size: 24 })}</div>
              <div style="font-size:12px;font-weight:600;color:var(--text-primary);">Unggah File FA Detail (.xlsx / .xls / .csv)</div>
              <div style="font-size:11px;color:var(--text-muted);">Atau tempel (Ctrl+V) baris tab-separated di kotak bawah</div>
              <label for="faFileInput" class="sakti-btn sakti-btn-teal sakti-btn-xs" style="margin-top:4px;cursor:pointer;">
                ${renderIcon('Upload', { size: 13 })}Pilih File Excel / CSV
              </label>
              <input type="file" id="faFileInput" accept=".xlsx,.xls,.csv,.tsv,.txt" class="hidden">
            </div>
          </div>

          <label class="sakti-label">Atau Paste Teks Tabel FA Detail (Tab-Separated)</label>
          <textarea id="faRawInput" rows="9" class="sakti-textarea sakti-mono" style="font-size:11px;" placeholder="Paste salinan baris dari Excel FA Detail SAKTI di sini..."></textarea>

          <div class="sakti-btn-row">
            <button type="button" id="faBtnSample" class="sakti-btn sakti-btn-secondary">${renderIcon('Table', { size: 14 })}Isi Contoh</button>
            <button type="button" id="faBtnPreview" class="sakti-btn sakti-btn-teal">${renderIcon('ScanSearch', { size: 14 })}Pratinjau Bersih</button>
            <button type="button" id="faBtnDownload" class="sakti-btn sakti-btn-primary">${renderIcon('FileDown', { size: 14 })}Unduh .xlsx</button>
          </div>
        </div>
      </div>

      <div class="web-col-stack">
        <div class="sakti-card">
          <div class="sakti-card-header">
            <div class="sakti-card-title">${renderIcon('Table', { size: 16 })}<span>2. Pratinjau Hasil Pembersihan</span></div>
            <span id="faStatBadge" class="sakti-badge sakti-badge-info">0 baris</span>
          </div>
          <div id="faStatus" class="sakti-alert sakti-alert-info" style="margin-bottom:12px;">
            ${renderIcon('Info', { size: 15 })}<span>Unggah file Excel/CSV atau tempel data FA Detail untuk membuang header/footer berulang &amp; baris kosong.</span>
          </div>
          <div id="faPreviewWrap">
            <div class="sakti-empty">${renderIcon('FileSpreadsheet', { size: 22 })}<span>Belum ada pratinjau. Klik "Pratinjau Bersih" atau unggah file FA Detail.</span></div>
          </div>
        </div>
      </div>
    </div>
  `;

  const $ = (id) => rootEl.querySelector(`#${id}`);
  let latestCleaned = [];

  function setStatus(type, html) {
    const iconName = type === 'ok' ? 'CheckCircle2' : type === 'warn' ? 'AlertTriangle' : 'Info';
    const el = $('faStatus');
    el.className = `sakti-alert sakti-alert-${type}`;
    el.innerHTML = `${renderIcon(iconName, { size: 15 })}<div>${html}</div>`;
  }

  function runPreview() {
    const raw = ($('faRawInput').value || '').trim();
    if (!raw) {
      ctx.showToast('Masukkan atau unggah data FA Detail terlebih dahulu.', 'warn');
      return [];
    }
    const { cleaned, removedCount } = cleanFaDetailRaw(raw);
    latestCleaned = cleaned;
    $('faStatBadge').textContent = `${cleaned.length} baris bersih`;

    if (!cleaned.length) {
      setStatus('warn', 'Tidak ada baris valid tersisa setelah pembersihan.');
      $('faPreviewWrap').innerHTML = `<div class="sakti-empty">${renderIcon('AlertTriangle', { size: 20 })}<span>Tidak ada baris valid terdeteksi.</span></div>`;
      return [];
    }

    setStatus('ok', `Berhasil membersihkan! <strong>${cleaned.length} baris bersih</strong> dipertahankan (<strong>${removedCount} baris</strong> header/footer berulang dibuang).`);

    const header = cleaned[0];
    const body = cleaned.slice(1, 31);
    $('faPreviewWrap').innerHTML = `
      <div class="web-data-table-wrap">
        <table class="web-data-table">
          <thead><tr>${header.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
          <tbody>
            ${body.map((r) => `<tr>${header.map((_, ci) => `<td class="${/\d{3}/.test(r[ci] || '') ? 'sakti-mono' : ''}">${escapeHtml(r[ci] ?? '')}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
      ${cleaned.length > 31 ? `<div style="font-size:11px;color:var(--text-muted);margin-top:6px;">Menampilkan 30 baris pertama dari ${cleaned.length - 1} baris data.</div>` : ''}
    `;
    return cleaned;
  }

  async function handleFile(file) {
    if (!file) return;
    try {
      if (/\.(csv|tsv|txt)$/i.test(file.name)) {
        const txt = await file.text();
        $('faRawInput').value = txt.includes('\t') ? txt : txt.replace(/,/g, '\t');
      } else {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false });
        $('faRawInput').value = rows.map((r) => r.map((c) => String(c ?? '').trim()).join('\t')).join('\n');
      }
      runPreview();
      ctx.showToast(`File "${file.name}" berhasil dimuat & dibersihkan!`, 'ok');
    } catch (err) {
      ctx.showToast(`Gagal membaca file: ${err.message}`, 'err');
    }
  }

  $('faFileInput').addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
    e.target.value = '';
  });

  $('faBtnSample').addEventListener('click', () => {
    $('faRawInput').value = [
      'KEMENTERIAN KEHUTANAN REPUBLIK INDONESIA',
      'LAPORAN FA DETAIL SATKER 693705',
      'Halaman 1',
      'Kode Akun\tUraian Akun\tPagu\tRealisasi\tSisa',
      '521211\tBelanja Bahan Praktik Siswa\t50.000.000\t35.250.000\t14.750.000',
      'Halaman 2',
      'Kode Akun\tUraian Akun\tPagu\tRealisasi\tSisa',
      '532111\tBelanja Modal Peralatan Kehutanan\t120.000.000\t110.000.000\t10.000.000',
      'Dicetak pada 02-01-2027',
    ].join('\n');
    runPreview();
  });

  $('faBtnPreview').addEventListener('click', runPreview);
  $('faBtnDownload').addEventListener('click', () => {
    const rows = latestCleaned.length ? latestCleaned : runPreview();
    if (!rows.length) return;
    const { filename } = exportFaDetailXlsx(rows);
    ctx.showToast(`FA Detail bersih diunduh sebagai ${filename}!`, 'ok');
  });
}
