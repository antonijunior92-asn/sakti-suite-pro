import { CHK_MAP, detectDuplicateInvoice } from '@src/modules/preaudit.js';
import {
  downloadBlob,
  escapeHtml,
  evalNormaWaktu,
  extractDocumentRefs,
  fmtCurrency,
  fmtNum,
  parseDigits,
} from '@src/utils/dom.js';
import {
  exportAuditTrailXlsx,
  exportPreAuditDocx,
  exportPreAuditXlsx,
} from '@src/utils/exporters.js';
import { renderIcon } from '@src/utils/icons.js';
import { storageGet, storageSet } from '@src/utils/storage.js';

export async function mountPreAuditPage(rootEl, ctx) {
  rootEl.innerHTML = `
    <!-- 4-Column KPI Strip -->
    <div class="web-kpi-grid-4">
      <div class="sakti-kpi-card">
        <span class="sakti-kpi-label">Total SPM Register</span>
        <span class="sakti-kpi-value" id="paKpiCount">0 SPM</span>
        <span class="sakti-kpi-sub" id="paKpiCloud">Penyimpanan lokal</span>
      </div>
      <div class="sakti-kpi-card accent">
        <span class="sakti-kpi-label">Akumulasi Nilai</span>
        <span class="sakti-kpi-value" id="paKpiTotal">Rp 0</span>
        <span class="sakti-kpi-sub">Total bruto register</span>
      </div>
      <div class="sakti-kpi-card">
        <span class="sakti-kpi-label">Deteksi Duplikasi</span>
        <span class="sakti-kpi-value" id="paKpiDup">0 Temuan</span>
        <span class="sakti-kpi-sub" id="paKpiDupSub">Bebas duplikasi</span>
      </div>
      <div class="sakti-kpi-card">
        <span class="sakti-kpi-label">Norma Waktu Aktif</span>
        <span class="sakti-kpi-value" id="paKpiHk">— HK</span>
        <span class="sakti-kpi-sub" id="paKpiHkSub">Batas ≤ 17 HK</span>
      </div>
    </div>

    <div class="web-grid-2">
      <!-- Left Column: Import JSON / Input SPM + Checklist -->
      <div class="web-col-stack">
        <!-- Hybrid Import Card -->
        <div class="sakti-card">
          <div class="sakti-card-header">
            <div class="sakti-card-title">${renderIcon('Upload', { size: 16 })}<span>Impor JSON dari Ekstensi Chrome (Mode Hybrid)</span></div>
            <label for="paImportJson" class="sakti-btn sakti-btn-teal sakti-btn-xs" style="cursor:pointer;">
              ${renderIcon('FileCode2', { size: 12 })}Impor Register JSON
            </label>
            <input type="file" id="paImportJson" accept="application/json,.json" class="hidden">
          </div>
          <p style="margin:0;font-size:11.5px;color:var(--text-muted);line-height:1.5;">
            Unggah file <code>Register_PPSPM_*.json</code> hasil pemindaian otomatis di Ekstensi Chrome SAKTI Suite Pro, atau tambahkan SPM baru secara manual di bawah ini.
          </p>
        </div>

        <!-- Manual Input / Edit SPM -->
        <div class="sakti-card">
          <div class="sakti-card-header">
            <div class="sakti-card-title">${renderIcon('FileText', { size: 16 })}<span>1. Input / Uji Data SPM</span></div>
            <button type="button" id="paBtnNewForm" class="sakti-btn sakti-btn-ghost sakti-btn-xs">${renderIcon('RotateCcw', { size: 12 })}Form Baru</button>
          </div>
          <div class="sakti-grid-2">
            <div>
              <label class="sakti-label">No. SPM</label>
              <input type="text" id="paNoSpm" class="sakti-input sakti-mono" placeholder="00041">
            </div>
            <div>
              <label class="sakti-label">No. SPP</label>
              <input type="text" id="paNoSpp" class="sakti-input sakti-mono" placeholder="00041">
            </div>
            <div>
              <label class="sakti-label">Tgl BAST / Kuitansi</label>
              <input type="date" id="paTglBast" class="sakti-input">
            </div>
            <div>
              <label class="sakti-label">Tgl SPM</label>
              <input type="date" id="paTglSpm" class="sakti-input">
            </div>
            <div>
              <label class="sakti-label">Jenis Dokumen</label>
              <select id="paJenis" class="sakti-select">
                <option value="LS Kontraktual (111)">LS Kontraktual (111)</option>
                <option value="LS Non-Kontraktual (231)">LS Non-Kontraktual (231)</option>
                <option value="LS Banyak Penerima (237)">LS Banyak Penerima (237)</option>
                <option value="GUP / PTUP (312/322)">GUP / PTUP (312/322)</option>
                <option value="Belanja Pegawai (211/221/229/271)">Belanja Pegawai (211/221/229/271)</option>
              </select>
            </div>
            <div>
              <label class="sakti-label">Nilai Bruto Tagihan (Rp)</label>
              <input type="text" id="paNominal" class="sakti-input sakti-mono" placeholder="45.500.000">
            </div>
            <div>
              <label class="sakti-label">Nama Supplier</label>
              <input type="text" id="paSupplier" class="sakti-input" placeholder="CV RIMBA MANDIRI">
            </div>
            <div>
              <label class="sakti-label">No. BAST / Kuitansi</label>
              <input type="text" id="paNoBast" class="sakti-input sakti-mono" placeholder="BAST.08/SMKKN-2/2026">
            </div>
            <div class="sakti-span-2">
              <label class="sakti-label">Uraian SPM</label>
              <textarea id="paUraian" rows="2" class="sakti-textarea sakti-mono" style="font-size:11.5px;" placeholder="Tempel atau kirim dari tab Uraian SPM..."></textarea>
            </div>
            <div class="sakti-span-2" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <label style="display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;color:var(--text-secondary);cursor:pointer;">
                <input type="checkbox" id="paHasSsp" checked style="accent-color:var(--accent-teal);"> Lampiran SSP (Pajak) terlampir
              </label>
              <button type="button" id="paBtnSaveSpm" class="sakti-btn sakti-btn-primary">${renderIcon('ShieldCheck', { size: 14 })}Uji &amp; Simpan ke Register</button>
            </div>
          </div>

          <div id="paHkBanner" class="sakti-alert sakti-alert-info" style="margin-top:10px;">
            ${renderIcon('Clock', { size: 15 })}<span>Pilih tanggal BAST &amp; tanggal SPM untuk uji norma 17 HK.</span>
          </div>
          <div id="paFindings" style="display:flex;flex-direction:column;gap:6px;margin-top:8px;"></div>
        </div>

        <!-- Checklist PPSPM -->
        <div class="sakti-card">
          <div class="sakti-card-header">
            <div class="sakti-card-title">${renderIcon('CheckCircle2', { size: 16 })}<span>2. Checklist Pengujian PPSPM</span></div>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" id="paBtnChkAll" class="sakti-btn sakti-btn-secondary sakti-btn-xs">${renderIcon('CheckCheck', { size: 12 })}Semua</button>
              <span id="paBadgeScore" class="sakti-badge sakti-badge-warn">0/7</span>
            </div>
          </div>
          <select id="paSkema" class="sakti-select" style="margin-bottom:8px;">
            <option value="KONTRAKTUAL">LS Kontraktual (111)</option>
            <option value="NON_KONTRAKTUAL">LS Non-Kontraktual / Perjadin / Honor (231/237)</option>
            <option value="GUP_TUP">GUP / PTUP / UP (311/312/322)</option>
            <option value="PEGAWAI">Belanja Pegawai / Gaji / Lembur (211/221/229/271)</option>
          </select>
          <div id="paChkList" style="display:flex;flex-direction:column;gap:5px;"></div>
        </div>
      </div>

      <!-- Right Column: Register Queue + Export + Audit Trail -->
      <div class="web-col-stack">
        <div class="sakti-card">
          <div class="sakti-card-header">
            <div class="sakti-card-title">${renderIcon('Layers', { size: 16 })}<span>Register Pre-Audit (<span id="paQCount">0</span> SPM)</span></div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <button type="button" id="paBtnSyncCloud" class="sakti-btn sakti-btn-secondary sakti-btn-xs hidden">${renderIcon('Upload', { size: 12 })}Sync KV</button>
              <button type="button" id="paBtnExpJson" class="sakti-btn sakti-btn-secondary sakti-btn-xs">${renderIcon('FileCode2', { size: 12 })}JSON</button>
              <button type="button" id="paBtnExpXlsx" class="sakti-btn sakti-btn-secondary sakti-btn-xs">${renderIcon('FileSpreadsheet', { size: 12 })}.xlsx</button>
              <button type="button" id="paBtnClearQ" class="sakti-btn sakti-btn-danger sakti-btn-xs">${renderIcon('Trash2', { size: 12 })}</button>
            </div>
          </div>

          <div id="paQList" class="sakti-list" style="max-height:320px;"></div>

          <div class="sakti-btn-row" style="margin-top:12px;">
            <button type="button" id="paBtnCopyNote" class="sakti-btn sakti-btn-secondary">${renderIcon('Copy', { size: 14 })}Salin Rekap</button>
            <button type="button" id="paBtnWord" class="sakti-btn sakti-btn-primary">${renderIcon('FileDown', { size: 14 })}Unduh Word Asli (.docx)</button>
          </div>
        </div>

        <div class="sakti-card">
          <div class="sakti-card-header">
            <div class="sakti-card-title">${renderIcon('History', { size: 16 })}<span>Log Audit Lokal (<span id="paLogCount">0</span>)</span></div>
            <div style="display:flex;gap:5px;">
              <button type="button" id="paBtnExpLog" class="sakti-btn sakti-btn-secondary sakti-btn-xs">${renderIcon('FileSpreadsheet', { size: 12 })}Ekspor .xlsx</button>
              <button type="button" id="paBtnClearLog" class="sakti-btn sakti-btn-danger sakti-btn-xs">${renderIcon('Trash2', { size: 12 })}</button>
            </div>
          </div>
          <div id="paLogList" class="sakti-list" style="max-height:240px;"></div>
        </div>
      </div>
    </div>
  `;

  const $ = (id) => rootEl.querySelector(`#${id}`);

  let scannedQueue = [];
  let historyRegistry = [];
  let auditTrailLogs = [];
  let activeKey = '';

  $('paTglSpm').value = new Date().toISOString().split('T')[0];

  async function persistAll(syncRemote = true) {
    await storageSet({
      persistedAuditQueue: scannedQueue,
      auditHistoryRegistry: historyRegistry.slice(-500),
      auditTrailLogs: auditTrailLogs.slice(-500),
    });
    if (syncRemote && ctx.getHealth().hasCloudSync) {
      try {
        const satker = ctx.getSatkerProfile().kode || '693705';
        await fetch(`/api/register?satker=${encodeURIComponent(satker)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ queue: scannedQueue, historyRegistry, auditTrailLogs }),
        });
      } catch {
        // ignore transient network failure; local storage already saved
      }
    }
  }

  async function appendAuditLog(action, { noSpm = '-', noSpp = '-', nominal = 0, detail = '' } = {}) {
    const now = new Date();
    auditTrailLogs.unshift({
      id: `LOG_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now.toISOString(),
      localTime: now.toLocaleString('id-ID'),
      action,
      noSpm,
      noSpp,
      nominal,
      detail,
    });
    if (auditTrailLogs.length > 500) auditTrailLogs = auditTrailLogs.slice(0, 500);
    renderAuditLogs();
    await persistAll();
  }

  function upsertHistory(rec) {
    const entry = {
      key: rec.key,
      noSpm: rec.noSpm,
      noSpp: rec.noSpp,
      noBast: rec.noBast || '',
      noKuitansi: rec.noKuitansi || '',
      supplier: rec.supplier || '-',
      nominal: rec.nominal || parseDigits(rec.totalNilai),
      scannedAt: rec.scannedAt || new Date().toISOString(),
    };
    const idx = historyRegistry.findIndex((h) => h.key === entry.key);
    if (idx !== -1) historyRegistry[idx] = entry;
    else historyRegistry.push(entry);
  }

  function getChkSnap() {
    const boxes = $('paChkList').querySelectorAll('input[type="checkbox"]');
    const items = Array.from(boxes).map((b) => ({
      text: b.parentElement.querySelector('span')?.textContent || '',
      checked: b.checked,
    }));
    const sel = $('paSkema');
    return {
      skemaValue: sel.value,
      skemaName: sel.options[sel.selectedIndex]?.text || sel.value,
      items,
      checked: items.filter((x) => x.checked).length,
      total: items.length,
    };
  }

  function updateScore(logChange = false) {
    const snap = getChkSnap();
    const bd = $('paBadgeScore');
    bd.textContent = `${snap.checked}/${snap.total}`;
    bd.className = `sakti-badge ${snap.checked === snap.total && snap.total > 0 ? 'sakti-badge-ok' : 'sakti-badge-warn'}`;
    $('paChkList')
      .querySelectorAll('.sakti-check-item')
      .forEach((lbl) => lbl.classList.toggle('checked', lbl.querySelector('input').checked));
    if (activeKey) {
      const idx = scannedQueue.findIndex((x) => x.key === activeKey);
      if (idx !== -1) {
        scannedQueue[idx].chk = snap;
        renderQueue();
        persistAll();
        if (logChange) {
          appendAuditLog('CHECKLIST_UPDATE', {
            noSpm: scannedQueue[idx].noSpm,
            noSpp: scannedQueue[idx].noSpp,
            nominal: scannedQueue[idx].nominal,
            detail: `Checklist diperbarui: ${snap.checked}/${snap.total}`,
          });
        }
      }
    }
  }

  function renderChk(savedItems = null) {
    const list = CHK_MAP[$('paSkema').value] || [];
    const box = $('paChkList');
    box.innerHTML = '';
    list.forEach((t, i) => {
      const checked = savedItems?.[i]?.checked || false;
      const l = document.createElement('label');
      l.className = `sakti-check-item ${checked ? 'checked' : ''}`;
      l.innerHTML = `<input type="checkbox" ${checked ? 'checked' : ''}><span>${escapeHtml(t)}</span>`;
      l.querySelector('input').addEventListener('change', () => updateScore(true));
      box.appendChild(l);
    });
    updateScore(false);
  }

  function updateHkBanner() {
    const hk = evalNormaWaktu($('paTglBast').value, $('paTglSpm').value);
    const el = $('paHkBanner');
    el.className = `sakti-alert sakti-alert-${hk.status}`;
    const iconName = hk.status === 'ok' ? 'CheckCircle2' : hk.status === 'warn' ? 'AlertTriangle' : hk.status === 'err' ? 'XCircle' : 'Clock';
    el.innerHTML = `${renderIcon(iconName, { size: 15 })}<span>${escapeHtml(hk.text)}</span>`;
    $('paKpiHk').textContent = hk.days === null ? '— HK' : `${hk.days} HK`;
    $('paKpiHk').style.color =
      hk.status === 'ok'
        ? 'var(--emerald-dot)'
        : hk.status === 'warn'
          ? 'var(--amber-dot)'
          : hk.status === 'err'
            ? 'var(--rose-dot)'
            : 'var(--text-primary)';
    $('paKpiHkSub').textContent = hk.status === 'ok' ? 'Sesuai PMK 62/2023' : hk.status === 'warn' ? 'Melebihi 17 HK' : 'Batas ≤ 17 HK';
    return hk;
  }

  function updateKpis() {
    const totalNom = scannedQueue.reduce((s, r) => s + (r.nominal || parseDigits(r.totalNilai)), 0);
    const dupCnt = scannedQueue.filter((r) => r.duplicateAlert).length;
    $('paKpiCount').textContent = `${scannedQueue.length} SPM`;
    $('paKpiCloud').textContent = ctx.getHealth().hasCloudSync ? 'Sinkron Cloudflare KV' : 'Penyimpanan lokal';
    $('paKpiTotal').textContent = fmtCurrency(totalNom);
    $('paKpiDup').textContent = `${dupCnt} Temuan`;
    $('paKpiDup').style.color = dupCnt > 0 ? 'var(--rose-dot)' : 'var(--emerald-dot)';
    $('paKpiDupSub').textContent = dupCnt > 0 ? 'Perlu verifikasi ulang!' : 'Bebas duplikasi';
  }

  function renderQueue() {
    $('paQCount').textContent = scannedQueue.length;
    const box = $('paQList');
    if (!scannedQueue.length) {
      box.innerHTML = `<div class="sakti-empty">${renderIcon('Layers', { size: 22 })}<span>Belum ada SPM di register. Impor JSON dari Ekstensi Chrome atau tambahkan SPM manual.</span></div>`;
      updateKpis();
      return;
    }
    box.innerHTML = '';
    scannedQueue.forEach((it, idx) => {
      const d = document.createElement('div');
      d.className = `sakti-list-item ${it.duplicateAlert ? 'duplicate' : it.key === activeKey ? 'active' : ''}`;
      d.style.cursor = 'pointer';
      d.innerHTML = `
        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="sakti-mono" style="font-weight:700;">${idx + 1}. SPM #${escapeHtml(it.noSpm || it.noSpp)}</span>
            <span class="sakti-badge sakti-badge-info" style="font-size:9.5px;">${escapeHtml(it.chk ? `${it.chk.checked}/${it.chk.total}` : '0/7')}</span>
            ${it.duplicateAlert ? '<span class="sakti-badge sakti-badge-err" style="font-size:9.5px;">DUPLIKAT</span>' : ''}
          </div>
          <div style="font-size:11px;color:var(--text-muted);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            ${escapeHtml(it.supplier)} • <strong class="sakti-mono">${escapeHtml(it.totalNilai)}</strong>
          </div>
        </div>
        <button type="button" class="sakti-btn sakti-btn-ghost sakti-btn-xs" style="color:var(--rose-dot);" data-rm="${idx}">${renderIcon('X', { size: 12 })}</button>
      `;
      d.addEventListener('click', (ev) => {
        if (ev.target.closest('[data-rm]')) return;
        loadRecordToForm(it);
      });
      d.querySelector('[data-rm]').addEventListener('click', async () => {
        const rem = scannedQueue.splice(idx, 1)[0];
        if (activeKey === rem?.key) activeKey = scannedQueue[0]?.key || '';
        renderQueue();
        await appendAuditLog('DELETE_SPM', { noSpm: rem?.noSpm, noSpp: rem?.noSpp, nominal: rem?.nominal, detail: 'Dihapus dari register web' });
      });
      box.appendChild(d);
    });
    updateKpis();
  }

  function renderAuditLogs() {
    $('paLogCount').textContent = auditTrailLogs.length;
    const box = $('paLogList');
    if (!auditTrailLogs.length) {
      box.innerHTML = `<div class="sakti-empty">${renderIcon('History', { size: 18 })}<span>Belum ada aktivitas audit tercatat.</span></div>`;
      return;
    }
    box.innerHTML = auditTrailLogs
      .slice(0, 30)
      .map((l) => {
        const isAlert = l.action === 'DUPLICATE_ALERT';
        const cls = isAlert ? 'sakti-badge-err' : l.action.startsWith('EXPORT') ? 'sakti-badge-info' : 'sakti-badge-ok';
        return `
          <div class="sakti-list-item ${isAlert ? 'duplicate' : ''}" style="flex-direction:column;align-items:stretch;gap:3px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span class="sakti-badge ${cls}" style="font-size:9.5px;">${escapeHtml(l.action)}</span>
              <span class="sakti-mono" style="font-size:10px;color:var(--text-muted);">${escapeHtml(l.localTime)}</span>
            </div>
            <div style="font-size:11px;font-weight:600;color:var(--text-primary);">SPM #${escapeHtml(l.noSpm)} • ${escapeHtml(l.detail)}</div>
          </div>
        `;
      })
      .join('');
  }

  function showFindingsFor(rec) {
    const box = $('paFindings');
    box.innerHTML = '';
    const add = (type, html) => {
      const iconName = type === 'ok' ? 'CheckCircle2' : type === 'warn' ? 'AlertTriangle' : type === 'err' ? 'ShieldAlert' : 'Info';
      const d = document.createElement('div');
      d.className = `sakti-alert sakti-alert-${type}`;
      d.innerHTML = `${renderIcon(iconName, { size: 15 })}<div>${html}</div>`;
      box.appendChild(d);
    };

    if (rec.uraian && rec.uraian !== '-') {
      add(rec.uraian.length > 250 ? 'err' : 'ok', `<strong>Uraian SPM (${rec.uraian.length}/250 kar.)</strong>`);
    }
    const hasSsp = (rec.doks || []).some((t) => /\bssp\b|pajak/i.test(t));
    if (rec.nominal > 2000000 && !hasSsp) {
      add('warn', '<strong>Validasi Silang:</strong> Nilai &gt; Rp 2.000.000 namun belum terdeteksi lampiran <strong>SSP</strong>.');
    }
    if (/konstruksi|rehabilitasi|pembangunan|renovasi/i.test(rec.uraian || '')) {
      add('info', '<strong>Validasi Silang:</strong> Pekerjaan konstruksi/rehab — pastikan potongan <strong>PPh Final Konstruksi (411128-409)</strong>.');
    }
    if (rec.duplicateAlert) {
      add('err', `<strong>PERINGATAN DUPLIKASI TAGIHAN:</strong> ${escapeHtml(rec.duplicateAlert)}.`);
    }
  }

  function loadRecordToForm(rec) {
    activeKey = rec.key;
    $('paNoSpm').value = rec.noSpm === '-' ? '' : rec.noSpm;
    $('paNoSpp').value = rec.noSpp === '-' ? '' : rec.noSpp;
    $('paTglBast').value = rec.tglBastIso || '';
    $('paTglSpm').value = rec.tglSpmIso || new Date().toISOString().split('T')[0];
    $('paNominal').value = rec.nominal ? fmtNum(rec.nominal) : '';
    $('paSupplier').value = rec.supplier === '-' ? '' : rec.supplier;
    $('paNoBast').value = rec.noBast || rec.noKuitansi || '';
    $('paUraian').value = rec.uraian === '-' ? '' : rec.uraian;
    $('paHasSsp').checked = (rec.doks || []).some((d) => /\bssp\b|pajak/i.test(d));
    if (rec.chk?.skemaValue) {
      $('paSkema').value = rec.chk.skemaValue;
      renderChk(rec.chk.items);
    }
    updateHkBanner();
    showFindingsFor(rec);
    renderQueue();
  }

  $('paNominal').addEventListener('input', (e) => {
    const n = parseDigits(e.target.value);
    e.target.value = n ? fmtNum(n) : '';
  });
  $('paTglBast').addEventListener('change', updateHkBanner);
  $('paTglSpm').addEventListener('change', updateHkBanner);
  $('paSkema').addEventListener('change', () => renderChk());
  $('paBtnChkAll').addEventListener('click', () => {
    const boxes = $('paChkList').querySelectorAll('input[type="checkbox"]');
    const all = Array.from(boxes).every((b) => b.checked);
    boxes.forEach((b) => {
      b.checked = !all;
    });
    updateScore(true);
  });

  $('paBtnNewForm').addEventListener('click', () => {
    activeKey = '';
    ['paNoSpm', 'paNoSpp', 'paTglBast', 'paNominal', 'paSupplier', 'paNoBast', 'paUraian'].forEach((id) => {
      $(id).value = '';
    });
    $('paTglSpm').value = new Date().toISOString().split('T')[0];
    $('paHasSsp').checked = true;
    $('paFindings').innerHTML = '';
    renderChk();
    updateHkBanner();
    renderQueue();
  });

  $('paBtnSaveSpm').addEventListener('click', async () => {
    const noSpm = ($('paNoSpm').value || '').trim() || '-';
    const noSpp = ($('paNoSpp').value || '').trim() || noSpm;
    const nominal = parseDigits($('paNominal').value);
    const supplier = ($('paSupplier').value || '').trim() || '-';
    const uraian = ($('paUraian').value || '').trim() || '-';
    const manualBast = ($('paNoBast').value || '').trim();
    const refs = extractDocumentRefs(uraian, []);
    const noBast = manualBast || refs.noBast;
    const noKuitansi = refs.noKuitansi;
    const hk = updateHkBanner();

    const doks = [];
    if (noBast) doks.push(`BAST/Bukti ${noBast}`);
    if ($('paHasSsp').checked) doks.push('SSP Pajak (PPN/PPh)');

    const key = noSpm !== '-' || noSpp !== '-' ? `SPM_${noSpm}_${noSpp}` : `SPM_${Date.now()}`;
    const rec = {
      key,
      noSpm,
      noSpp,
      tglSpp: $('paTglSpm').value || '-',
      tglSpm: $('paTglSpm').value || '-',
      jenisDokumen: $('paJenis').value,
      supplier,
      nrs: '-',
      totalNilai: nominal > 0 ? fmtCurrency(nominal) : '-',
      nominal,
      noBast,
      noKuitansi,
      uraian,
      doks,
      tglBastIso: $('paTglBast').value || '',
      tglSpmIso: $('paTglSpm').value || '',
      hkText: hk.text,
      hkDays: hk.days,
      hkStatus: hk.status,
      chk: getChkSnap(),
      scannedAt: new Date().toISOString(),
    };

    rec.duplicateAlert = detectDuplicateInvoice(rec, [...historyRegistry, ...scannedQueue]);
    const idx = scannedQueue.findIndex((x) => x.key === rec.key);
    if (idx !== -1) scannedQueue[idx] = rec;
    else scannedQueue.push(rec);

    upsertHistory(rec);
    activeKey = rec.key;
    showFindingsFor(rec);
    renderQueue();

    await appendAuditLog('SCAN_SPM', {
      noSpm: rec.noSpm,
      noSpp: rec.noSpp,
      nominal: rec.nominal,
      detail: `${rec.supplier} (${rec.totalNilai}) • ${hk.days !== null ? `${hk.days} HK` : 'HK -'}`,
    });

    if (rec.duplicateAlert) {
      await appendAuditLog('DUPLICATE_ALERT', {
        noSpm: rec.noSpm,
        noSpp: rec.noSpp,
        nominal: rec.nominal,
        detail: rec.duplicateAlert,
      });
      ctx.showToast(`PERINGATAN DUPLIKASI pada SPM #${rec.noSpm}!`, 'err', 4000);
    } else {
      ctx.showToast(`SPM #${rec.noSpm} diuji & disimpan ke Register!`, 'ok');
    }
  });

  // Import JSON from Chrome Extension
  $('paImportJson').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const incomingQueue = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.queue) ? parsed.queue : [];
      const incomingLogs = Array.isArray(parsed?.auditTrail) ? parsed.auditTrail : [];
      if (!incomingQueue.length) {
        return ctx.showToast('File JSON tidak berisi data antrean SPM.', 'warn');
      }
      let added = 0;
      for (const item of incomingQueue) {
        if (!item?.key) item.key = `SPM_${item.noSpm || Date.now()}_${item.noSpp || added}`;
        if (!item.nominal) item.nominal = parseDigits(item.totalNilai);
        item.duplicateAlert = item.duplicateAlert || detectDuplicateInvoice(item, [...historyRegistry, ...scannedQueue]);
        const idx = scannedQueue.findIndex((x) => x.key === item.key);
        if (idx !== -1) scannedQueue[idx] = item;
        else scannedQueue.push(item);
        upsertHistory(item);
        added++;
      }
      if (incomingLogs.length) {
        const existingIds = new Set(auditTrailLogs.map((l) => l.id));
        for (const l of incomingLogs) {
          if (!existingIds.has(l.id)) auditTrailLogs.push(l);
        }
      }
      renderQueue();
      renderAuditLogs();
      await appendAuditLog('IMPORT_JSON', { detail: `Impor ${added} SPM dari "${file.name}"` });
      ctx.showToast(`Berhasil mengimpor ${added} SPM dari Ekstensi Chrome!`, 'ok');
    } catch (err) {
      ctx.showToast(`Gagal membaca JSON: ${err.message}`, 'err');
    }
  });

  // Exports
  $('paBtnExpJson').addEventListener('click', () => {
    if (!scannedQueue.length) return ctx.showToast('Register SPM masih kosong.', 'warn');
    const blob = new Blob(
      [JSON.stringify({ satker: ctx.getSatkerProfile(), queue: scannedQueue, auditTrail: auditTrailLogs }, null, 2)],
      { type: 'application/json' }
    );
    downloadBlob(blob, `Register_PPSPM_${new Date().toISOString().slice(0, 10)}.json`);
    ctx.showToast('JSON Register diunduh!', 'ok');
  });

  $('paBtnExpXlsx').addEventListener('click', async () => {
    if (!scannedQueue.length) return ctx.showToast('Register SPM masih kosong.', 'warn');
    const { filename } = exportPreAuditXlsx(scannedQueue, auditTrailLogs, ctx.getSatkerProfile());
    await appendAuditLog('EXPORT_XLSX', { detail: `Ekspor ${scannedQueue.length} SPM ke ${filename}` });
    ctx.showToast('Excel native (.xlsx + rumus SUM) diunduh!', 'ok');
  });

  $('paBtnWord').addEventListener('click', async () => {
    if (!scannedQueue.length) return ctx.showToast('Tambahkan atau impor minimal 1 SPM dulu.', 'warn');
    const btn = $('paBtnWord');
    btn.disabled = true;
    try {
      const { filename } = await exportPreAuditDocx(scannedQueue, ctx.getSatkerProfile());
      await appendAuditLog('EXPORT_DOCX', { detail: `Ekspor ${scannedQueue.length} SPM ke ${filename}` });
      ctx.showToast(`Dokumen Word asli (.docx) ${scannedQueue.length} SPM diunduh!`, 'ok');
    } catch (err) {
      ctx.showToast(`Gagal membuat .docx: ${err.message}`, 'err');
    } finally {
      btn.disabled = false;
    }
  });

  $('paBtnCopyNote').addEventListener('click', async () => {
    if (!scannedQueue.length) return ctx.showToast('Belum ada SPM di register.', 'warn');
    const today = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
    const lines = scannedQueue.map(
      (r, i) =>
        `${i + 1}. SPM #${r.noSpm} | ${r.supplier} | ${r.totalNilai} | Uji ${r.chk?.checked ?? 0}/${r.chk?.total ?? 7}${r.duplicateAlert ? ' [DUPLIKAT]' : ''}`
    );
    await navigator.clipboard.writeText(`[REKAP PRE-AUDIT PPSPM - ${today}]\n` + lines.join('\n'));
    ctx.showToast('Rekap Pre-Audit disalin!', 'ok');
  });

  $('paBtnClearQ').addEventListener('click', async () => {
    if (!scannedQueue.length) return;
    scannedQueue = [];
    activeKey = '';
    renderQueue();
    await appendAuditLog('CLEAR_QUEUE', { detail: 'Register dikosongkan' });
    ctx.showToast('Register Pre-Audit dikosongkan.', 'info');
  });

  $('paBtnExpLog').addEventListener('click', () => {
    if (!auditTrailLogs.length) return ctx.showToast('Log audit masih kosong.', 'warn');
    exportAuditTrailXlsx(auditTrailLogs, ctx.getSatkerProfile());
    ctx.showToast('Audit Trail diekspor ke .xlsx!', 'ok');
  });

  $('paBtnClearLog').addEventListener('click', async () => {
    auditTrailLogs = [];
    renderAuditLogs();
    await persistAll();
    ctx.showToast('Log Audit dibersihkan.', 'info');
  });

  // Load persisted data (local first, then optional Cloudflare KV)
  const saved = await storageGet(['persistedAuditQueue', 'auditHistoryRegistry', 'auditTrailLogs']);
  if (Array.isArray(saved.persistedAuditQueue)) scannedQueue = saved.persistedAuditQueue;
  if (Array.isArray(saved.auditHistoryRegistry)) historyRegistry = saved.auditHistoryRegistry;
  if (Array.isArray(saved.auditTrailLogs)) auditTrailLogs = saved.auditTrailLogs;

  async function syncFromCloud() {
    if (!ctx.getHealth().hasCloudSync) return;
    $('paBtnSyncCloud').classList.remove('hidden');
    try {
      const satker = ctx.getSatkerProfile().kode || '693705';
      const resp = await fetch(`/api/register?satker=${encodeURIComponent(satker)}`);
      const json = await resp.json();
      if (json?.ok && json.data?.queue?.length && !scannedQueue.length) {
        scannedQueue = json.data.queue;
        historyRegistry = json.data.historyRegistry || [];
        auditTrailLogs = json.data.auditTrailLogs || [];
        renderQueue();
        renderAuditLogs();
      }
    } catch {
      // ignore
    }
    updateKpis();
  }

  $('paBtnSyncCloud').addEventListener('click', async () => {
    await persistAll(true);
    ctx.showToast('Register berhasil disinkronkan ke Cloudflare KV!', 'ok');
  });

  renderChk();
  renderQueue();
  renderAuditLogs();
  updateHkBanner();

  return {
    syncFromCloud,
    prefill({ uraian = '', jenisDokumen = '', tglBastIso = '', noBast = '' }) {
      if (uraian) $('paUraian').value = uraian;
      if (tglBastIso) $('paTglBast').value = tglBastIso;
      if (noBast) $('paNoBast').value = noBast;
      if (/111/.test(jenisDokumen)) $('paJenis').value = 'LS Kontraktual (111)';
      else if (/231/.test(jenisDokumen)) $('paJenis').value = 'LS Non-Kontraktual (231)';
      else if (/237/.test(jenisDokumen)) $('paJenis').value = 'LS Banyak Penerima (237)';
      else if (/312|322/.test(jenisDokumen)) $('paJenis').value = 'GUP / PTUP (312/322)';
      else if (/211|221|229|271/.test(jenisDokumen)) $('paJenis').value = 'Belanja Pegawai (211/221/229/271)';
      updateHkBanner();
    },
  };
}
