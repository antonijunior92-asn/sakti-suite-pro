import { exportFaDetailXlsx } from '../utils/exporters.js';
import { renderIcon } from '../utils/icons.js';

export function cleanFaDetailRaw(rawText) {
  const skipRx = /^(halaman|page\s+\d+|kementerian|dicetak pada|laporan|kode satker|total\s+keseluruhan|sub\s*total|tanggal\s+cetak)/i;
  const rawLines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const cleaned = [];
  let headerLine = null;
  let removedCount = 0;

  for (const line of rawLines) {
    if (skipRx.test(line)) {
      removedCount++;
      continue;
    }
    if (/^(kode|akun|uraian|tanggal|no\.?\s*sp2d)/i.test(line)) {
      if (!headerLine) {
        headerLine = line;
        cleaned.push(line.split('\t').map((c) => c.trim()));
      } else {
        removedCount++;
      }
      continue;
    }
    const cols = line.split('\t').map((c) => c.trim());
    if (cols.length >= 2) {
      cleaned.push(cols);
    } else {
      removedCount++;
    }
  }

  return { cleaned, removedCount, rawCount: rawLines.length };
}

export function initFaCleaner(rootEl, ctx) {
  rootEl.innerHTML = `
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('Sparkles', { size: 15 })}<span>Pembersih Laporan FA Detail / Tabel</span></div>
        <span class="sakti-badge sakti-badge-ok">.xlsx + SUM</span>
      </div>

      <p style="font-size:11.5px;color:var(--text-muted);margin:0 0 10px;line-height:1.5;">
        Tempel salinan baris dari Excel FA Detail SAKTI (tab-separated) atau klik <strong>Ambil Tabel Layar</strong> untuk otomatis membuang header/footer berulang, baris kosong, dan mengekspor ke <strong>.xlsx asli</strong> dengan tipe angka &amp; rumus <code>SUM</code>.
      </p>

      <textarea id="faRawInput" rows="8" class="sakti-textarea sakti-mono" style="font-size:11px;" placeholder="Paste isi tabel FA Detail (Ctrl+V) di sini..."></textarea>

      <div class="sakti-btn-row">
        <button type="button" id="faBtnGrab" class="sakti-btn sakti-btn-secondary">${renderIcon('Table', { size: 14 })}Ambil Tabel Layar</button>
        <button type="button" id="faBtnClean" class="sakti-btn sakti-btn-primary">${renderIcon('FileSpreadsheet', { size: 14 })}Bersihkan &amp; Unduh .xlsx</button>
      </div>

      <div id="faStatus" class="sakti-alert sakti-alert-info" style="margin-top:10px;">
        ${renderIcon('Info', { size: 15 })}<span>Siap membersihkan data FA Detail untuk rekonsiliasi OMSPAN / CaLK.</span>
      </div>
    </div>
  `;

  const $ = (id) => rootEl.querySelector(`#${id}`);

  const setStatus = (type, html) => {
    const iconName = type === 'ok' ? 'CheckCircle2' : type === 'warn' ? 'AlertTriangle' : 'Info';
    const el = $('faStatus');
    el.className = `sakti-alert sakti-alert-${type}`;
    el.innerHTML = `${renderIcon(iconName, { size: 15 })}<div>${html}</div>`;
  };

  $('faBtnGrab').addEventListener('click', async () => {
    const res = await ctx.pageBridge.run('GRAB_TABLE_LINES');
    if (!res?.ok || !res.lines?.length) {
      return ctx.showToast(res?.error || 'Tidak ada tabel terlihat di halaman SAKTI.', 'warn');
    }
    $('faRawInput').value = res.lines.join('\n');
    setStatus('info', `Diambil <strong>${res.lines.length} baris</strong> dari tabel layar SAKTI.`);
    ctx.showToast(`${res.lines.length} baris tabel berhasil diambil.`, 'ok');
  });

  $('faBtnClean').addEventListener('click', () => {
    const raw = ($('faRawInput').value || '').trim();
    if (!raw) {
      return ctx.showToast('Paste data FA Detail atau klik Ambil Tabel Layar terlebih dahulu.', 'warn');
    }
    const { cleaned, removedCount } = cleanFaDetailRaw(raw);
    if (!cleaned.length) {
      return ctx.showToast('Tidak ada baris valid tersisa setelah pembersihan.', 'warn');
    }

    const { filename } = exportFaDetailXlsx(cleaned);
    setStatus(
      'ok',
      `Selesai! <strong>${cleaned.length} baris bersih</strong> (${removedCount} baris header/footer berulang dibuang) diekspor ke <code>${filename}</code>.`
    );
    ctx.showToast(`FA Detail bersih (${cleaned.length} baris) diunduh sebagai .xlsx!`, 'ok');
  });
}
