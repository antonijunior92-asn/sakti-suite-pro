import {
  downloadBlob,
  escapeHtml,
  evalNormaWaktu,
  fmtCurrency,
  parseDigits,
  sleep,
} from '../utils/dom.js';
import {
  exportAuditTrailXlsx,
  exportPreAuditDocx,
  exportPreAuditXlsx,
} from '../utils/exporters.js';
import { renderIcon } from '../utils/icons.js';
import { storageGet, storageSet } from '../utils/storage.js';

export const CHK_MAP = {
  KONTRAKTUAL: [
    'Ketersediaan pagu DIPA & akun BAS 6-digit.',
    'Data kontrak terdaftar (NRK) & Karwas mutakhir.',
    'Kelengkapan BAST/BAPP, BAP, Faktur Pajak & Kuitansi.',
    'Norma waktu tagihan ≤ 17 hari kerja sejak BAST.',
    'Jaminan Uang Muka/Pemeliharaan dilegalisir PPSPM.',
    'Potongan PPN (DPP 11/12) & PPh 22/23/Konstruksi benar.',
    'Format uraian SPM (111) sesuai S-1644 (≤ 250 kar).',
  ],
  NON_KONTRAKTUAL: [
    'Ketersediaan pagu DIPA & kesesuaian akun.',
    'Kelengkapan bukti tagihan sah (Kuitansi/ST/SPD/SK).',
    'Validitas nomor rekening penerima / daftar nominatif.',
    'Potongan PPh 21/22/23 & PPN (> Rp 2 juta) benar.',
    'Tanggal bukti sesuai tahun anggaran berjalan.',
    'SPTJM ditandatangani PPK (honor/perjadin).',
    'Format uraian SPM (231/237) sesuai S-1644.',
  ],
  GUP_TUP: [
    'Kesesuaian DRPP dengan kuitansi SPBy Bendahara.',
    'Revolving GUP ≥ 50% atau GUP Nihil LLAT.',
    'Seluruh kuitansi diuji PPK & dibayar Bendahara.',
    'Bukti setor sisa UP/TUP (NTPN) terlampir jika ada.',
    'Potongan pajak UP/TUP telah disetor benar.',
    'Kesesuaian sumber dana (RM/PNBP/PHLN).',
    'Format uraian SPM (312/322) sesuai S-1644.',
  ],
  PEGAWAI: [
    'Daftar gaji/PPPK/PPNPN direkon via gaji.kemenkeu.go.id.',
    'Lampiran memuat nama penerima & rekening valid.',
    'Perubahan data pegawai (KGB/KP/dll) lengkap.',
    'SPKL, ST & Daftar Hadir Lembur lengkap (jika lembur).',
    'Potongan PPh 21 & IWP benar.',
    'SPTJM ditandatangani KPA/PPK (Tunkin/Profesi).',
    'Format uraian SPM (211/221/229/271) sesuai S-1644.',
  ],
};

function normalizeKeyStr(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectDuplicateInvoice(rec, historyRegistry = []) {
  const curKey = rec.key;
  const curBast = normalizeKeyStr(rec.noBast);
  const curKuit = normalizeKeyStr(rec.noKuitansi);
  const curSup = normalizeKeyStr(rec.supplier);
  const curNom = rec.nominal || parseDigits(rec.totalNilai);

  const reasons = [];
  const seenPrevKeys = new Set();
  for (const prev of historyRegistry) {
    if (!prev || prev.key === curKey || seenPrevKeys.has(prev.key)) continue;
    seenPrevKeys.add(prev.key);
    const prevLabel = `SPM #${prev.noSpm || prev.noSpp} (${(prev.scannedAt || '').slice(0, 10)})`;

    if (curBast && normalizeKeyStr(prev.noBast) === curBast) {
      reasons.push(`No. BAST "${rec.noBast}" sudah tercatat pada ${prevLabel}`);
    }
    if (curKuit && normalizeKeyStr(prev.noKuitansi) === curKuit) {
      reasons.push(`No. Kuitansi "${rec.noKuitansi}" sudah tercatat pada ${prevLabel}`);
    }
    if (
      curSup &&
      curSup !== '-' &&
      curNom > 0 &&
      normalizeKeyStr(prev.supplier) === curSup &&
      (prev.nominal || 0) === curNom
    ) {
      reasons.push(`Kombinasi Supplier "${rec.supplier}" + Nominal ${fmtCurrency(curNom)} identik dengan ${prevLabel}`);
    }
  }

  return reasons.length ? reasons.join('; ') : '';
}

export async function initPreAudit(rootEl, ctx) {
  rootEl.innerHTML = `
    <!-- KPI Stat Cards Strip -->
    <div class="sakti-kpi-grid">
      <div class="sakti-kpi-card">
        <span class="sakti-kpi-label">Antrean SPM</span>
        <span class="sakti-kpi-value" id="aKpiQueue">0 SPM</span>
        <span class="sakti-kpi-sub" id="aKpiDupSub">0 duplikat</span>
      </div>
      <div class="sakti-kpi-card">
        <span class="sakti-kpi-label">Skor Checklist</span>
        <span class="sakti-kpi-value" id="aKpiScore">0/7</span>
        <span class="sakti-kpi-sub" id="aKpiScoreSub">Belum lengkap</span>
      </div>
      <div class="sakti-kpi-card">
        <span class="sakti-kpi-label">Norma Waktu</span>
        <span class="sakti-kpi-value" id="aKpiHk">— HK</span>
        <span class="sakti-kpi-sub" id="aKpiHkSub">Batas ≤ 17 HK</span>
      </div>
    </div>

    <!-- Card 1: Pemindai Layar SAKTI -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('ScanSearch', { size: 15 })}<span>1. Pemindai Layar SAKTI</span></div>
        <button type="button" id="aBtnClearHl" class="sakti-btn sakti-btn-ghost sakti-btn-xs">${renderIcon('RotateCcw', { size: 12 })}Reset Sorotan</button>
      </div>
      <div class="sakti-btn-row" style="margin-top:0;">
        <button type="button" id="aBtnScan" class="sakti-btn sakti-btn-teal">${renderIcon('ScanSearch', { size: 14 })}Pindai SPM Ini</button>
        <button type="button" id="aBtnScanAll" class="sakti-btn sakti-btn-primary">${renderIcon('Zap', { size: 14 })}Pindai Antrean</button>
      </div>
      <div id="aBatchWrap" class="hidden" style="margin-top:9px;">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:600;color:var(--accent-teal-text);margin-bottom:5px;">
          <span style="display:inline-flex;align-items:center;gap:6px;">${renderIcon('Loader2', { size: 13, className: 'sakti-spin' })}<span id="aBatchText">Memindai antrean SPM...</span></span>
          <span id="aBatchCount" class="sakti-mono">0</span>
        </div>
        <div class="sakti-progress-track">
          <div id="aBatchBar" class="sakti-progress-fill" style="width:15%;"></div>
        </div>
      </div>
      <div id="aFindings" style="display:flex;flex-direction:column;gap:6px;margin-top:10px;">
        <div class="sakti-alert sakti-alert-info">
          ${renderIcon('Info', { size: 15 })}
          <span>Buka <strong>Lihat dan Setuju SPM</strong> atau <strong>Catat/Ubah SPP</strong> di SAKTI, lalu klik Pindai.</span>
        </div>
      </div>
    </div>

    <!-- Card 2: Antrean Terpindai -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('Layers', { size: 15 })}<span>2. Antrean Terpindai (<span id="aQCount">0</span>)</span></div>
        <div style="display:flex;gap:4px;">
          <button type="button" id="aBtnExpJson" class="sakti-btn sakti-btn-secondary sakti-btn-xs" title="Ekspor JSON SiPPSPM">${renderIcon('FileCode2', { size: 12 })}JSON</button>
          <button type="button" id="aBtnExpXlsx" class="sakti-btn sakti-btn-secondary sakti-btn-xs" title="Ekspor Native Excel (.xlsx)">${renderIcon('FileSpreadsheet', { size: 12 })}.xlsx</button>
          <button type="button" id="aBtnClearQ" class="sakti-btn sakti-btn-danger sakti-btn-xs" title="Kosongkan antrean">${renderIcon('Trash2', { size: 12 })}</button>
        </div>
      </div>
      <div id="aQList" class="sakti-list"></div>
    </div>

    <!-- Card 3: Norma Waktu 17 HK -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('Clock', { size: 15 })}<span>3. Norma Waktu 17 Hari Kerja (PMK 62/2023)</span></div>
      </div>
      <div class="sakti-grid-2">
        <div>
          <label class="sakti-label">Tgl BAST / SPKL / Kuitansi</label>
          <input type="date" id="aTglBast" class="sakti-input">
        </div>
        <div>
          <label class="sakti-label">Tgl SPM</label>
          <input type="date" id="aTglSpm" class="sakti-input">
        </div>
      </div>
      <div id="aHkRes" class="sakti-alert sakti-alert-info" style="margin-top:8px;">
        ${renderIcon('Info', { size: 15 })}<span>Pilih tanggal dokumen dasar &amp; tanggal SPM.</span>
      </div>
    </div>

    <!-- Card 4: Checklist PPSPM & Ekspor Native .docx -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('ShieldCheck', { size: 15 })}<span>4. Checklist Pengujian PPSPM</span></div>
        <div style="display:flex;align-items:center;gap:6px;">
          <button type="button" id="aBtnChkAll" class="sakti-btn sakti-btn-secondary sakti-btn-xs">${renderIcon('CheckCheck', { size: 12 })}Semua</button>
          <span id="aBadgeScore" class="sakti-badge sakti-badge-warn">0/7</span>
        </div>
      </div>
      <select id="aSkema" class="sakti-select" style="margin-bottom:8px;">
        <option value="KONTRAKTUAL">LS Kontraktual (111)</option>
        <option value="NON_KONTRAKTUAL">LS Non-Kontraktual / Perjadin / Honor (231/237)</option>
        <option value="GUP_TUP">GUP / PTUP / UP (311/312/322)</option>
        <option value="PEGAWAI">Belanja Pegawai / Gaji / Lembur (211/221/229/271)</option>
      </select>
      <div id="aChkList" style="display:flex;flex-direction:column;gap:5px;"></div>
      <div class="sakti-btn-row">
        <button type="button" id="aBtnCopyNote" class="sakti-btn sakti-btn-secondary">${renderIcon('Copy', { size: 14 })}Salin</button>
        <button type="button" id="aBtnWord" class="sakti-btn sakti-btn-primary">${renderIcon('FileDown', { size: 14 })}Unduh .docx (<span id="aWordCnt">0</span> SPM)</button>
      </div>
    </div>

    <!-- Card 5: Audit Trail Lokal -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('History', { size: 15 })}<span>5. Log Audit Lokal (<span id="aLogCount">0</span>)</span></div>
        <div style="display:flex;gap:4px;">
          <button type="button" id="aBtnExpLog" class="sakti-btn sakti-btn-secondary sakti-btn-xs">${renderIcon('FileSpreadsheet', { size: 12 })}Ekspor .xlsx</button>
          <button type="button" id="aBtnClearLog" class="sakti-btn sakti-btn-danger sakti-btn-xs" title="Bersihkan Log Audit">${renderIcon('Trash2', { size: 12 })}</button>
        </div>
      </div>
      <div id="aLogList" class="sakti-list" style="max-height:150px;"></div>
    </div>
  `;

  const $ = (id) => rootEl.querySelector(`#${id}`);

  let scannedQueue = [];
  let historyRegistry = [];
  let auditTrailLogs = [];
  let activeKey = '';

  $('aTglSpm').value = new Date().toISOString().split('T')[0];

  async function persistAll() {
    await storageSet({
      persistedAuditQueue: scannedQueue,
      auditHistoryRegistry: historyRegistry.slice(-500),
      auditTrailLogs: auditTrailLogs.slice(-500),
    });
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

  function renderAuditLogs() {
    $('aLogCount').textContent = auditTrailLogs.length;
    const box = $('aLogList');
    if (!auditTrailLogs.length) {
      box.innerHTML = `<div class="sakti-empty">${renderIcon('History', { size: 18 })}<span>Belum ada aktivitas audit tercatat.</span></div>`;
      return;
    }
    box.innerHTML = auditTrailLogs
      .slice(0, 25)
      .map((l) => {
        const isAlert = l.action === 'DUPLICATE_ALERT';
        const badgeClass = isAlert ? 'sakti-badge-err' : l.action.startsWith('EXPORT') ? 'sakti-badge-info' : 'sakti-badge-ok';
        return `
          <div class="sakti-list-item ${isAlert ? 'duplicate' : ''}" style="flex-direction:column;align-items:stretch;gap:3px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span class="sakti-badge ${badgeClass}" style="font-size:9.5px;">${escapeHtml(l.action)}</span>
              <span class="sakti-mono" style="font-size:10px;color:var(--text-muted);">${escapeHtml(l.localTime)}</span>
            </div>
            <div style="font-size:11px;color:var(--text-primary);font-weight:600;">SPM #${escapeHtml(l.noSpm)} • ${escapeHtml(l.detail)}</div>
          </div>
        `;
      })
      .join('');
  }

  function updateKpiStrip() {
    const dupCount = scannedQueue.filter((x) => x.duplicateAlert).length;
    $('aKpiQueue').textContent = `${scannedQueue.length} SPM`;
    $('aKpiDupSub').textContent = dupCount > 0 ? `${dupCount} potensi duplikat!` : 'Bebas duplikasi';
    $('aKpiDupSub').style.color = dupCount > 0 ? 'var(--rose-dot)' : 'var(--emerald-dot)';

    const snap = getAChkSnap();
    $('aKpiScore').textContent = `${snap.checked}/${snap.total}`;
    const ready = snap.checked === snap.total && snap.total > 0;
    $('aKpiScore').style.color = ready ? 'var(--emerald-dot)' : 'var(--amber-dot)';
    $('aKpiScoreSub').textContent = ready ? 'Siap setuju SPM' : `${snap.total - snap.checked} item tersisa`;

    const hk = evalNormaWaktu($('aTglBast').value, $('aTglSpm').value);
    $('aKpiHk').textContent = hk.days === null ? '— HK' : `${hk.days} HK`;
    $('aKpiHk').style.color =
      hk.status === 'ok'
        ? 'var(--emerald-dot)'
        : hk.status === 'warn'
          ? 'var(--amber-dot)'
          : hk.status === 'err'
            ? 'var(--rose-dot)'
            : 'var(--text-primary)';
    $('aKpiHkSub').textContent =
      hk.status === 'ok'
        ? 'Sesuai PMK 62/2023'
        : hk.status === 'warn'
          ? 'Melebihi 17 HK'
          : hk.status === 'err'
            ? 'Tanggal tidak valid'
            : 'Batas ≤ 17 HK';
  }

  function updateHkUI(recordLog = false) {
    const hk = evalNormaWaktu($('aTglBast').value, $('aTglSpm').value);
    const el = $('aHkRes');
    el.className = `sakti-alert sakti-alert-${hk.status}`;
    const iconName = hk.status === 'ok' ? 'CheckCircle2' : hk.status === 'warn' ? 'AlertTriangle' : hk.status === 'err' ? 'XCircle' : 'Info';
    el.innerHTML = `${renderIcon(iconName, { size: 15 })}<span>${escapeHtml(hk.text)}</span>`;
    if (activeKey) {
      const idx = scannedQueue.findIndex((x) => x.key === activeKey);
      if (idx !== -1) {
        scannedQueue[idx].tglBastIso = $('aTglBast').value;
        scannedQueue[idx].tglSpmIso = $('aTglSpm').value;
        scannedQueue[idx].hkText = hk.text;
        scannedQueue[idx].hkDays = hk.days;
        scannedQueue[idx].hkStatus = hk.status;
        if (recordLog) {
          appendAuditLog('HK_DATE_CHANGE', {
            noSpm: scannedQueue[idx].noSpm,
            noSpp: scannedQueue[idx].noSpp,
            nominal: scannedQueue[idx].nominal,
            detail: `Norma waktu diperbarui: ${hk.text}`,
          });
        }
      }
    }
    updateKpiStrip();
  }

  function getAChkSnap() {
    const boxes = $('aChkList').querySelectorAll('input[type="checkbox"]');
    const items = Array.from(boxes).map((b) => ({
      text: b.parentElement.querySelector('span')?.textContent || '',
      checked: b.checked,
    }));
    const sel = $('aSkema');
    return {
      skemaValue: sel.value,
      skemaName: sel.options[sel.selectedIndex]?.text || sel.value,
      items,
      checked: items.filter((x) => x.checked).length,
      total: items.length,
    };
  }

  function updateAScore(logChange = false) {
    const snap = getAChkSnap();
    const bd = $('aBadgeScore');
    bd.textContent = `${snap.checked}/${snap.total}`;
    const ready = snap.checked === snap.total && snap.total > 0;
    bd.className = `sakti-badge ${ready ? 'sakti-badge-ok' : 'sakti-badge-warn'}`;

    $('aChkList')
      .querySelectorAll('.sakti-check-item')
      .forEach((lbl) => {
        lbl.classList.toggle('checked', lbl.querySelector('input').checked);
      });

    if (activeKey) {
      const idx = scannedQueue.findIndex((x) => x.key === activeKey);
      if (idx !== -1) {
        scannedQueue[idx].chk = snap;
        persistAll();
        if (logChange) {
          appendAuditLog('CHECKLIST_UPDATE', {
            noSpm: scannedQueue[idx].noSpm,
            noSpp: scannedQueue[idx].noSpp,
            nominal: scannedQueue[idx].nominal,
            detail: `Checklist diperbarui: ${snap.checked}/${snap.total} terpenuhi`,
          });
        }
      }
    }
    updateKpiStrip();
  }

  function renderAChk(savedItems = null) {
    const list = CHK_MAP[$('aSkema').value] || [];
    const box = $('aChkList');
    box.innerHTML = '';
    list.forEach((t, i) => {
      const isChecked = savedItems?.[i]?.checked || false;
      const l = document.createElement('label');
      l.className = `sakti-check-item ${isChecked ? 'checked' : ''}`;
      l.innerHTML = `<input type="checkbox" data-i="${i}" ${isChecked ? 'checked' : ''}><span>${escapeHtml(t)}</span>`;
      l.querySelector('input').addEventListener('change', () => updateAScore(true));
      box.appendChild(l);
    });
    updateAScore(false);
  }

  function renderQueue() {
    $('aQCount').textContent = scannedQueue.length;
    $('aWordCnt').textContent = scannedQueue.length;
    const box = $('aQList');
    if (!scannedQueue.length) {
      box.innerHTML = `<div class="sakti-empty">${renderIcon('Layers', { size: 18 })}<span>Belum ada SPM terpindai. Klik "Pindai SPM Ini" untuk memulai.</span></div>`;
      updateKpiStrip();
      return;
    }
    box.innerHTML = '';
    scannedQueue.forEach((it, idx) => {
      const d = document.createElement('div');
      d.className = `sakti-list-item ${it.duplicateAlert ? 'duplicate' : it.key === activeKey ? 'active' : ''}`;
      d.style.cursor = 'pointer';
      d.innerHTML = `
        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="sakti-mono" style="font-weight:700;color:var(--text-primary);">${idx + 1}. SPM #${escapeHtml(it.noSpm || it.noSpp)}</span>
            ${it.duplicateAlert ? `<span class="sakti-badge sakti-badge-err" style="font-size:9px;padding:1px 5px;">DUPLIKAT</span>` : ''}
          </div>
          <div style="font-size:10.5px;color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            ${escapeHtml(it.supplier)} • ${escapeHtml(it.totalNilai)} • Uji ${it.chk ? `${it.chk.checked}/${it.chk.total}` : '0/7'}
          </div>
        </div>
        <button type="button" class="sakti-btn sakti-btn-ghost sakti-btn-xs" style="color:var(--rose-dot);" data-dx="${idx}" title="Hapus dari antrean">${renderIcon('X', { size: 12 })}</button>
      `;
      d.addEventListener('click', (ev) => {
        if (ev.target.closest('[data-dx]')) return;
        activeKey = it.key;
        if (it.tglBastIso) $('aTglBast').value = it.tglBastIso;
        if (it.tglSpmIso) $('aTglSpm').value = it.tglSpmIso;
        if (it.chk?.skemaValue) {
          $('aSkema').value = it.chk.skemaValue;
          renderAChk(it.chk.items);
        }
        updateHkUI(false);
        renderQueue();
      });
      d.querySelector('[data-dx]').addEventListener('click', async () => {
        const removed = scannedQueue.splice(idx, 1)[0];
        if (activeKey === removed?.key) activeKey = scannedQueue[0]?.key || '';
        renderQueue();
        await appendAuditLog('DELETE_SPM', {
          noSpm: removed?.noSpm,
          noSpp: removed?.noSpp,
          nominal: removed?.nominal,
          detail: 'Dihapus dari antrean pre-audit',
        });
      });
      box.appendChild(d);
    });
    updateKpiStrip();
  }

  function addFinding(type, html) {
    const fBox = $('aFindings');
    const iconName =
      type === 'ok'
        ? 'CheckCircle2'
        : type === 'warn'
          ? 'AlertTriangle'
          : type === 'err'
            ? 'ShieldAlert'
            : 'Info';
    const d = document.createElement('div');
    d.className = `sakti-alert sakti-alert-${type}`;
    d.innerHTML = `${renderIcon(iconName, { size: 15 })}<div>${html}</div>`;
    fBox.appendChild(d);
  }

  async function scanOne(silent = false) {
    const fBox = $('aFindings');
    fBox.innerHTML = '';

    const res = await ctx.pageBridge.run('SCAN_ONE', { defaultTglSpmIso: $('aTglSpm').value });
    if (!res?.found || !res.rec) {
      addFinding('warn', 'Buka halaman <strong>Lihat dan Setuju SPM</strong> atau <strong>Catat/Ubah SPP</strong> di SAKTI terlebih dahulu.');
      if (!silent) ctx.showToast(res?.error || 'Dokumen SPM/SPP tidak terdeteksi di layar.', 'warn');
      return null;
    }

    const rec = res.rec;

    // Auto-select schema
    if (/\(111\)/.test(rec.jenisDokumen)) $('aSkema').value = 'KONTRAKTUAL';
    else if (/\((211|212|221|229|271)\)/.test(rec.jenisDokumen)) $('aSkema').value = 'PEGAWAI';
    else if (/\((311|312|322)\)/.test(rec.jenisDokumen)) $('aSkema').value = 'GUP_TUP';
    else if (/\((231|237)\)/.test(rec.jenisDokumen)) $('aSkema').value = 'NON_KONTRAKTUAL';

    const existing = scannedQueue.find((x) => x.key === rec.key);
    renderAChk(existing?.chk?.items || null);

    if (rec.tglBastIso) $('aTglBast').value = rec.tglBastIso;
    if (rec.tglSpmIso) $('aTglSpm').value = rec.tglSpmIso;

    // Sync nominal to Tab Pajak
    if (rec.nominal > 0 && ctx.syncTaxNominal) {
      ctx.syncTaxNominal(rec.nominal);
    }

    // Standard findings
    addFinding('info', `<strong>${escapeHtml(rec.jenisDokumen)}</strong> • SPM: <span class="sakti-mono">${escapeHtml(rec.noSpm)}</span> • Supplier: ${escapeHtml(rec.supplier)}`);
    addFinding(
      rec.uraian.length > 250 || !rec.uraian.length ? 'err' : 'ok',
      `<strong>Uraian SPM (${rec.uraian.length}/250 kar.)</strong>${rec.noBast ? ` • BAST: <span class="sakti-mono">${escapeHtml(rec.noBast)}</span>` : ''}`
    );

    // Cross-validation: SSP > Rp 2 juta
    const hasSsp = (rec.doks || []).some((t) => /\bssp\b|pajak/i.test(t));
    if (rec.nominal > 2000000 && !hasSsp) {
      addFinding(
        'warn',
        '<strong>Validasi Silang:</strong> Nilai &gt; Rp 2.000.000 namun belum terdeteksi lampiran <strong>SSP</strong> pada dokumen pendukung.'
      );
    }

    // Cross-validation: Konstruksi
    if (/konstruksi|rehabilitasi|pembangunan|renovasi/i.test(rec.uraian)) {
      addFinding(
        'info',
        '<strong>Validasi Silang:</strong> Terdeteksi pekerjaan konstruksi/rehab — pastikan menggunakan <strong>PPh Final Konstruksi (411128-409)</strong>.'
      );
    }

    // Compliance & Audit Security: Duplicate Invoice Detection
    const dupReason = detectDuplicateInvoice(rec, [...historyRegistry, ...scannedQueue]);
    rec.duplicateAlert = dupReason;
    if (dupReason) {
      await ctx.pageBridge.run('MARK_DUPLICATE');
      addFinding('err', `<strong>PERINGATAN DUPLIKASI TAGIHAN:</strong> ${escapeHtml(dupReason)}. Harap verifikasi ulang sebelum menyetujui SPM!`);
    }

    const hk = evalNormaWaktu(rec.tglBastIso || $('aTglBast').value, rec.tglSpmIso || $('aTglSpm').value);
    rec.hkText = hk.text;
    rec.hkDays = hk.days;
    rec.hkStatus = hk.status;
    rec.chk = getAChkSnap();

    const idx = scannedQueue.findIndex((x) => x.key === rec.key);
    if (idx !== -1) scannedQueue[idx] = rec;
    else scannedQueue.push(rec);

    upsertHistory(rec);
    activeKey = rec.key;
    renderQueue();
    updateHkUI(false);

    await appendAuditLog('SCAN_SPM', {
      noSpm: rec.noSpm,
      noSpp: rec.noSpp,
      nominal: rec.nominal,
      detail: `${rec.supplier} (${rec.totalNilai}) • ${hk.days !== null ? `${hk.days} HK` : 'HK -'}`,
    });

    if (dupReason) {
      await appendAuditLog('DUPLICATE_ALERT', {
        noSpm: rec.noSpm,
        noSpp: rec.noSpp,
        nominal: rec.nominal,
        detail: dupReason,
      });
      if (!silent) ctx.showToast(`DUPLIKASI TERDETEKSI pada SPM #${rec.noSpm}!`, 'err', 4200);
    } else if (!silent) {
      ctx.showToast(`SPM #${rec.noSpm} dipindai & nominal disinkronkan ke Tab Pajak!`, 'ok');
    }

    return rec;
  }

  $('aTglBast').addEventListener('change', () => updateHkUI(true));
  $('aTglSpm').addEventListener('change', () => updateHkUI(true));
  $('aSkema').addEventListener('change', () => renderAChk());
  $('aBtnChkAll').addEventListener('click', () => {
    const boxes = $('aChkList').querySelectorAll('input[type="checkbox"]');
    const all = Array.from(boxes).every((b) => b.checked);
    boxes.forEach((b) => {
      b.checked = !all;
    });
    updateAScore(true);
  });

  $('aBtnScan').addEventListener('click', () => scanOne(false));
  $('aBtnClearHl').addEventListener('click', async () => {
    await ctx.pageBridge.run('CLEAR_HL');
    ctx.showToast('Sorotan DOM di halaman SAKTI dibersihkan.', 'info');
  });

  $('aBtnClearQ').addEventListener('click', async () => {
    if (!scannedQueue.length) return;
    const prevCount = scannedQueue.length;
    scannedQueue = [];
    activeKey = '';
    renderQueue();
    await appendAuditLog('CLEAR_QUEUE', { detail: `${prevCount} SPM dikosongkan dari antrean aktif` });
    ctx.showToast('Antrean pre-audit dikosongkan.', 'info');
  });

  // Multi-SPM Auto-Scan Queue (> Lewati) with smooth progress bar
  $('aBtnScanAll').addEventListener('click', async () => {
    const btn = $('aBtnScanAll');
    const batchWrap = $('aBatchWrap');
    const batchText = $('aBatchText');
    const batchCount = $('aBatchCount');
    const batchBar = $('aBatchBar');

    btn.disabled = true;
    batchWrap.classList.remove('hidden');
    const seen = new Set();
    let cnt = 0;

    try {
      for (let i = 0; i < 25; i++) {
        batchText.textContent = `Memindai SPM ke-${i + 1}...`;
        batchBar.style.width = `${Math.min(92, 15 + i * 18)}%`;
        const rec = await scanOne(true);
        if (!rec || seen.has(rec.key)) break;

        $('aChkList')
          .querySelectorAll('input[type="checkbox"]')
          .forEach((b) => {
            b.checked = true;
          });
        updateAScore(false);
        rec.chk = getAChkSnap();
        renderQueue();
        seen.add(rec.key);
        cnt++;
        batchCount.textContent = `${cnt} SPM`;

        const skipRes = await ctx.pageBridge.run('CLICK_SKIP_AND_WAIT', { beforeNoSpm: rec.noSpm });
        if (!skipRes?.moved) break;
        await sleep(180);
      }
      batchBar.style.width = '100%';
      await persistAll();
    } finally {
      btn.disabled = false;
      setTimeout(() => batchWrap.classList.add('hidden'), 600);
    }

    const dupCnt = scannedQueue.filter((x) => x.duplicateAlert).length;
    ctx.showToast(
      `Selesai memindai ${cnt} SPM${dupCnt ? ` (${dupCnt} potensi duplikat!)` : '!' }`,
      dupCnt ? 'warn' : 'ok',
      3500
    );
  });

  // Export JSON
  $('aBtnExpJson').addEventListener('click', async () => {
    if (!scannedQueue.length) return ctx.showToast('Belum ada SPM di antrean.', 'warn');
    const blob = new Blob([JSON.stringify({ satker: ctx.getSatkerProfile(), queue: scannedQueue, auditTrail: auditTrailLogs }, null, 2)], {
      type: 'application/json',
    });
    downloadBlob(blob, `Register_PPSPM_${new Date().toISOString().slice(0, 10)}.json`);
    await appendAuditLog('EXPORT_JSON', { detail: `Ekspor ${scannedQueue.length} SPM ke JSON SiPPSPM` });
    ctx.showToast('JSON Register SiPPSPM diunduh!', 'ok');
  });

  // Export Native .xlsx (Pre-Audit Rekap + Audit Trail)
  $('aBtnExpXlsx').addEventListener('click', async () => {
    if (!scannedQueue.length) return ctx.showToast('Belum ada SPM di antrean.', 'warn');
    const { filename } = exportPreAuditXlsx(scannedQueue, auditTrailLogs, ctx.getSatkerProfile());
    await appendAuditLog('EXPORT_XLSX', { detail: `Ekspor ${scannedQueue.length} SPM ke ${filename}` });
    ctx.showToast(`Excel native (.xlsx) dengan rumus SUM diunduh!`, 'ok');
  });

  // Copy Summary Note
  $('aBtnCopyNote').addEventListener('click', async () => {
    const today = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
    const lines = scannedQueue.length
      ? scannedQueue.map(
          (r, i) =>
            `${i + 1}. SPM #${r.noSpm} | ${r.jenisDokumen} | ${r.totalNilai} | Uji: ${r.chk?.checked ?? 0}/${r.chk?.total ?? 7}${r.duplicateAlert ? ' | [DUPLIKAT]' : ''}`
        )
      : ['Belum ada SPM terpindai.'];
    try {
      await navigator.clipboard.writeText(`[REKAP PRE-AUDIT PPSPM - ${today}]\n` + lines.join('\n'));
      ctx.showToast('Ringkasan Pre-Audit disalin!', 'ok');
    } catch {
      ctx.showToast('Gagal menyalin ringkasan.', 'err');
    }
  });

  // Export Native .docx (Official Word Document)
  $('aBtnWord').addEventListener('click', async () => {
    const btn = $('aBtnWord');
    btn.disabled = true;
    try {
      const hk = evalNormaWaktu($('aTglBast').value, $('aTglSpm').value);
      const recs = scannedQueue.length
        ? scannedQueue
        : [
            {
              jenisDokumen: '-',
              noSpp: '-',
              noSpm: '-',
              tglSpp: '-',
              tglSpm: '-',
              uraian: '-',
              supplier: '-',
              nrs: '-',
              totalNilai: '-',
              doks: [],
              tglBastIso: $('aTglBast').value || '-',
              tglSpmIso: $('aTglSpm').value || '-',
              hkText: hk.text,
              chk: getAChkSnap(),
            },
          ];
      const { filename } = await exportPreAuditDocx(recs, ctx.getSatkerProfile());
      await appendAuditLog('EXPORT_DOCX', { detail: `Ekspor ${recs.length} SPM ke ${filename}` });
      ctx.showToast(`Dokumen Word asli (.docx) ${recs.length} SPM diunduh!`, 'ok');
    } catch (err) {
      ctx.showToast(`Gagal membuat .docx: ${err.message}`, 'err');
    } finally {
      btn.disabled = false;
    }
  });

  // Audit Trail Export & Clear
  $('aBtnExpLog').addEventListener('click', () => {
    if (!auditTrailLogs.length) return ctx.showToast('Log audit masih kosong.', 'warn');
    exportAuditTrailXlsx(auditTrailLogs, ctx.getSatkerProfile());
    ctx.showToast(`Audit Trail (${auditTrailLogs.length} entri) diekspor ke .xlsx!`, 'ok');
  });

  $('aBtnClearLog').addEventListener('click', async () => {
    auditTrailLogs = [];
    renderAuditLogs();
    await persistAll();
    ctx.showToast('Log Audit Lokal dibersihkan.', 'info');
  });

  // Hydrate persisted data from chrome.storage.local
  const saved = await storageGet(['persistedAuditQueue', 'auditHistoryRegistry', 'auditTrailLogs']);
  if (Array.isArray(saved.persistedAuditQueue)) scannedQueue = saved.persistedAuditQueue;
  if (Array.isArray(saved.auditHistoryRegistry)) historyRegistry = saved.auditHistoryRegistry;
  if (Array.isArray(saved.auditTrailLogs)) auditTrailLogs = saved.auditTrailLogs;

  renderAChk();
  renderQueue();
  renderAuditLogs();
  updateHkUI(false);
}
