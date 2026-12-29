import { escapeHtml, parseSaktiDateDDMMYYYY, sleep } from '../utils/dom.js';
import { exportMonitoringPbCsv, exportMonitoringPbXlsx } from '../utils/exporters.js';
import { renderIcon } from '../utils/icons.js';

export function initBulkUnduh(rootEl, ctx) {
  rootEl.innerHTML = `
    <!-- Card 1: Bulk Unduh Arsip SPM & SPP -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('Download', { size: 15 })}<span>1. Bulk Unduh Arsip SPM &amp; SPP</span></div>
        <span id="buModeBadge" class="sakti-badge sakti-badge-info">SPM/SPP</span>
      </div>

      <label class="sakti-label">Filter Jenis SPM/SPP (opsional: 221, 111, LS, GUP)</label>
      <input type="text" id="buJenis" class="sakti-input" placeholder="Kosongkan untuk semua jenis..." style="margin-bottom:8px;">

      <div class="sakti-grid-2" style="margin-bottom:8px;">
        <div>
          <label class="sakti-label">Dari Tanggal</label>
          <input type="date" id="buTglFrom" class="sakti-input">
        </div>
        <div>
          <label class="sakti-label">Sampai Tanggal</label>
          <input type="date" id="buTglTo" class="sakti-input">
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;color:var(--text-secondary);">
        <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-weight:600;">
          <input type="checkbox" id="buAutoPage" checked style="accent-color:var(--accent-teal);"> Hal. otomatis
        </label>
        <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-weight:600;" title="Ganti nama file otomatis menjadi SPM/SPP_Nomor_Kode_Tgl.pdf">
          <input type="checkbox" id="buAutoRename" checked style="accent-color:var(--accent-teal);"> Auto-Rename PDF
        </label>
        <label style="display:inline-flex;align-items:center;gap:5px;font-weight:600;">
          Jeda (dtk):
          <input type="number" id="buDelay" value="3" min="1" max="30" class="sakti-input sakti-mono" style="width:52px;padding:3px 6px;font-size:11px;">
        </label>
      </div>

      <div id="buProgWrap" class="hidden" style="margin-top:9px;">
        <div style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--text-muted);margin-bottom:4px;">
          <span id="buProgLabel">Memproses...</span>
          <span id="buProgPct" class="sakti-mono">0%</span>
        </div>
        <div class="sakti-progress-track">
          <div id="buProgBar" class="sakti-progress-fill" style="width:0%"></div>
        </div>
      </div>

      <div class="sakti-btn-row">
        <button type="button" id="buBtnStart" class="sakti-btn sakti-btn-primary">${renderIcon('Play', { size: 13 })}Mulai Unduh SPM/SPP</button>
        <button type="button" id="buBtnStop" class="sakti-btn sakti-btn-danger" disabled>${renderIcon('Square', { size: 13 })}Stop</button>
      </div>

      <div id="buStatus" class="sakti-alert sakti-alert-info" style="margin-top:9px;">
        ${renderIcon('Info', { size: 15 })}<span>Buka menu Monitoring SPM / Pilih Resume Tagihan (SPP) di SAKTI.</span>
      </div>
    </div>

    <!-- Card 2: Ekspor Monitoring Perintah Bayar -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('FileSpreadsheet', { size: 15 })}<span>2. Ekspor Monitoring Perintah Bayar</span></div>
        <span class="sakti-badge sakti-badge-ok">Native .xlsx</span>
      </div>

      <div class="sakti-grid-2" style="margin-bottom:8px;">
        <div>
          <label class="sakti-label">Dari Tanggal PB</label>
          <input type="date" id="pbTglFrom" class="sakti-input">
        </div>
        <div>
          <label class="sakti-label">Sampai Tanggal PB</label>
          <input type="date" id="pbTglTo" class="sakti-input">
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;color:var(--text-secondary);">
        <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-weight:600;">
          <input type="checkbox" id="pbAutoPage" checked style="accent-color:var(--accent-teal);"> Semua halaman otomatis
        </label>
        <select id="pbFormat" class="sakti-select" style="width:auto;padding:4px 8px;font-size:11px;">
          <option value="xlsx">Excel Native (.xlsx + SUM)</option>
          <option value="csv">CSV (.csv)</option>
        </select>
      </div>

      <div id="pbProgWrap" class="hidden" style="margin-top:9px;">
        <div style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--text-muted);margin-bottom:4px;">
          <span id="pbProgLabel">Mengumpulkan halaman...</span>
          <span id="pbProgCnt" class="sakti-mono">0 baris</span>
        </div>
        <div class="sakti-progress-track">
          <div id="pbProgBar" class="sakti-progress-fill" style="width:20%"></div>
        </div>
      </div>

      <div class="sakti-btn-row">
        <button type="button" id="pbBtnStart" class="sakti-btn sakti-btn-teal">${renderIcon('FileSpreadsheet', { size: 14 })}Ekspor Monitoring PB</button>
        <button type="button" id="pbBtnStop" class="sakti-btn sakti-btn-danger" disabled>${renderIcon('Square', { size: 13 })}Stop</button>
      </div>

      <div id="pbStatus" class="sakti-alert sakti-alert-info" style="margin-top:9px;">
        ${renderIcon('Info', { size: 15 })}<span>Buka menu Monitoring Perintah Bayar di SAKTI lalu klik Ekspor.</span>
      </div>
    </div>
  `;

  const $ = (id) => rootEl.querySelector(`#${id}`);

  const setAlert = (el, type, html) => {
    const iconName = type === 'ok' ? 'CheckCircle2' : type === 'warn' ? 'AlertTriangle' : type === 'err' ? 'XCircle' : 'Info';
    el.className = `sakti-alert sakti-alert-${type}`;
    el.innerHTML = `${renderIcon(iconName, { size: 15 })}<div>${html}</div>`;
  };

  // --- Bagian A: Bulk Unduh Arsip SPM/SPP ---
  let buRunning = false;
  let buStop = false;
  const buBtnStart = $('buBtnStart');
  const buBtnStop = $('buBtnStop');
  const buStatus = $('buStatus');
  const buModeBadge = $('buModeBadge');
  const buProgWrap = $('buProgWrap');
  const buProgBar = $('buProgBar');
  const buProgLabel = $('buProgLabel');
  const buProgPct = $('buProgPct');

  buBtnStop.addEventListener('click', () => {
    buStop = true;
    setAlert(buStatus, 'warn', 'Menghentikan proses setelah baris aktif selesai...');
  });

  buBtnStart.addEventListener('click', async () => {
    if (buRunning) return;
    buRunning = true;
    buStop = false;
    buBtnStart.disabled = true;
    buBtnStop.disabled = false;
    buProgWrap.classList.remove('hidden');

    const filterJenis = ($('buJenis').value || '').trim().toLowerCase();
    const tFrom = $('buTglFrom').value;
    const tTo = $('buTglTo').value;
    const autoPage = $('buAutoPage').checked;
    const autoRename = $('buAutoRename').checked;
    const delayMs = Math.max(1000, (parseInt($('buDelay').value, 10) || 3) * 1000);

    let totalDownloaded = 0;
    let totalSkipped = 0;
    let pageNo = 0;

    try {
      while (!buStop) {
        pageNo++;
        const pageInfo = await ctx.pageBridge.run('BULK_GET_PAGE_ROWS');
        if (!pageInfo?.rows?.length) {
          setAlert(
            buStatus,
            'warn',
            pageInfo?.error || 'Tidak ada baris tabel (<code>tr.ui-selectable-row</code>) ditemukan di halaman ini.'
          );
          break;
        }

        buModeBadge.textContent = pageInfo.mode || 'SPM';
        const rows = pageInfo.rows;

        for (let i = 0; i < rows.length; i++) {
          if (buStop) break;
          const r = rows[i];
          const pct = Math.round(((i + 1) / rows.length) * 100);
          buProgBar.style.width = `${pct}%`;
          buProgPct.textContent = `${pct}%`;
          buProgLabel.textContent = `Hal. ${pageNo} • Baris ${i + 1}/${rows.length}`;

          if (filterJenis && !`${r.jKode} ${r.jDesc}`.toLowerCase().includes(filterJenis)) {
            totalSkipped++;
            continue;
          }
          if (tFrom && r.tglIso && r.tglIso < tFrom) {
            totalSkipped++;
            continue;
          }
          if (tTo && r.tglIso && r.tglIso > tTo) {
            totalSkipped++;
            continue;
          }

          setAlert(
            buStatus,
            'info',
            `[${escapeHtml(pageInfo.mode)}] Mengunduh <strong>${escapeHtml(r.nomor)}</strong> (${escapeHtml(r.jKode || r.jDesc || '-')})...`
          );

          const cleanNo = r.nomor.replace(/[^a-zA-Z0-9_-]/g, '');
          const cleanKd = (r.jKode || 'DOC').replace(/[^a-zA-Z0-9_-]/g, '');
          const filename = `${pageInfo.mode}_${cleanNo}_${cleanKd}_${r.tglIso || 'nodate'}.pdf`;

          const dlRes = await ctx.pageBridge.run('BULK_DOWNLOAD_ROW', {
            index: r.index,
            autoRename,
            filename,
          });

          if (dlRes?.ok) {
            totalDownloaded++;
            await sleep(delayMs);
          } else {
            totalSkipped++;
          }
        }

        if (buStop || !autoPage || !pageInfo.hasNext) {
          setAlert(
            buStatus,
            buStop ? 'warn' : 'ok',
            `${buStop ? 'Dihentikan' : 'Selesai'} [${escapeHtml(pageInfo.mode)}]! Diunduh: <strong>${totalDownloaded}</strong>, dilewati: <strong>${totalSkipped}</strong>.`
          );
          break;
        }

        setAlert(buStatus, 'info', `Pindah ke halaman ${pageNo + 1}... (diunduh: ${totalDownloaded})`);
        const nextRes = await ctx.pageBridge.run('CLICK_PAGINATOR_NEXT');
        if (!nextRes?.moved) {
          setAlert(
            buStatus,
            'ok',
            `Selesai [${escapeHtml(pageInfo.mode)}]! Diunduh: <strong>${totalDownloaded}</strong>, dilewati: <strong>${totalSkipped}</strong>.`
          );
          break;
        }
      }
      if (totalDownloaded > 0) {
        ctx.showToast(`Bulk Unduh selesai: ${totalDownloaded} berkas diproses.`, 'ok');
      }
    } finally {
      buRunning = false;
      buBtnStart.disabled = false;
      buBtnStop.disabled = true;
      setTimeout(() => buProgWrap.classList.add('hidden'), 1200);
    }
  });

  // --- Bagian B: Ekspor Monitoring Perintah Bayar ---
  let pbRunning = false;
  let pbStop = false;
  const pbBtnStart = $('pbBtnStart');
  const pbBtnStop = $('pbBtnStop');
  const pbStatus = $('pbStatus');
  const pbProgWrap = $('pbProgWrap');
  const pbProgBar = $('pbProgBar');
  const pbProgLabel = $('pbProgLabel');
  const pbProgCnt = $('pbProgCnt');

  pbBtnStop.addEventListener('click', () => {
    pbStop = true;
    setAlert(pbStatus, 'warn', 'Menghentikan pemindaian Monitoring PB...');
  });

  pbBtnStart.addEventListener('click', async () => {
    if (pbRunning) return;
    pbRunning = true;
    pbStop = false;
    pbBtnStart.disabled = true;
    pbBtnStop.disabled = false;
    pbProgWrap.classList.remove('hidden');

    const dFrom = $('pbTglFrom').value;
    const dTo = $('pbTglTo').value;
    const autoPage = $('pbAutoPage').checked;
    const fmt = $('pbFormat').value;

    const collected = [];
    let headers = [];
    let pageNum = 0;

    try {
      while (!pbStop) {
        pageNum++;
        const scrape = await ctx.pageBridge.run('PB_SCRAPE_PAGE');
        if (!scrape?.ok) {
          setAlert(pbStatus, 'warn', scrape?.error || 'Tabel Monitoring Perintah Bayar tidak ditemukan di halaman ini.');
          return;
        }
        if (!headers.length) headers = scrape.headers;
        const tglIdx = Math.max(
          0,
          headers.findIndex((h) => /tgl perintah bayar|tanggal/i.test(h))
        );

        scrape.rows.forEach((cells) => {
          const tglIso = parseSaktiDateDDMMYYYY(cells[tglIdx] || '');
          if (dFrom && tglIso && tglIso < dFrom) return;
          if (dTo && tglIso && tglIso > dTo) return;
          collected.push(cells);
        });

        pbProgLabel.textContent = `Memindai halaman ${pageNum}...`;
        pbProgCnt.textContent = `${collected.length} baris`;
        pbProgBar.style.width = `${Math.min(92, pageNum * 25)}%`;
        setAlert(pbStatus, 'info', `Halaman <strong>${pageNum}</strong>: terkumpul <strong>${collected.length} baris</strong>...`);

        if (!autoPage || pbStop || !scrape.hasNext) break;
        const nextRes = await ctx.pageBridge.run('CLICK_PAGINATOR_NEXT');
        if (!nextRes?.moved) break;
      }

      if (!collected.length) {
        setAlert(pbStatus, 'warn', 'Tidak ada data yang cocok dengan filter tanggal.');
        return;
      }

      pbProgBar.style.width = '100%';
      const filterInfo = `Filter Tanggal: ${dFrom || 'Awal'} s.d. ${dTo || 'Akhir'} | Total: ${collected.length} baris | Dicetak: ${new Date().toLocaleString('id-ID')}`;

      if (fmt === 'csv') {
        exportMonitoringPbCsv(headers, collected);
      } else {
        exportMonitoringPbXlsx(headers, collected, filterInfo, ctx.getSatkerProfile());
      }

      setAlert(
        pbStatus,
        'ok',
        `Selesai! <strong>${collected.length} baris</strong> dari <strong>${pageNum} halaman</strong> diekspor ke ${fmt === 'csv' ? '.csv' : 'Excel native (.xlsx + rumus SUM)'}.`
      );
      ctx.showToast(`Monitoring PB (${collected.length} baris) diunduh!`, 'ok');
    } finally {
      pbRunning = false;
      pbBtnStart.disabled = false;
      pbBtnStop.disabled = true;
      setTimeout(() => pbProgWrap.classList.add('hidden'), 1200);
    }
  });
}
