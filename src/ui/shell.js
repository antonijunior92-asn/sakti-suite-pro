import { renderIcon } from '../utils/icons.js';
import { DEFAULT_SATKER_PROFILE, onStorageChanged, sendRuntimeMessage, storageGet, storageSet } from '../utils/storage.js';
import { initUraianOcr } from '../modules/uraian-ocr.js';
import { initPajak } from '../modules/pajak.js';
import { initPreAudit } from '../modules/preaudit.js';
import { initBulkUnduh } from '../modules/bulk-unduh.js';
import { initFaCleaner } from '../modules/fa-cleaner.js';
import { initSettings } from '../modules/settings.js';

const TABS = [
  { id: 'TAB_URAIAN', label: 'Uraian', icon: 'FileText' },
  { id: 'TAB_PAJAK', label: 'Pajak', icon: 'Calculator' },
  { id: 'TAB_AUDIT', label: 'Pre-Audit', icon: 'ShieldCheck' },
  { id: 'TAB_UNDUH', label: 'Unduh', icon: 'Download' },
  { id: 'TAB_FA', label: 'FA Clean', icon: 'Sparkles' },
  { id: 'TAB_CFG', label: 'Setelan', icon: 'Settings' },
];

/**
 * Mounts the entire SAKTI Suite Pro UI inside a ShadowRoot (overlay) or Document root (sidepanel).
 */
export async function mountSuiteApp({
  root,
  mode = 'overlay', // 'overlay' | 'sidepanel'
  pageBridge,
  onClose = null,
  isPanelOpen = () => true,
}) {
  const container = document.createElement('div');
  container.className = `sakti-root mode-${mode}`;
  container.style.height = '100%';
  container.innerHTML = `
    <div class="sakti-panel">
      <header class="sakti-header">
        <div class="sakti-brand">
          <div class="sakti-brand-mark">${renderIcon('ShieldCheck', { size: 17, strokeWidth: 2.2 })}</div>
          <div style="min-width:0;">
            <h1 class="sakti-brand-title">
              SAKTI Suite Pro
              <span class="sakti-version-pill">v3.1</span>
            </h1>
            <div class="sakti-brand-sub" id="hdrSatkerLabel">SMK Kehutanan Negeri Pekanbaru • 693705</div>
          </div>
        </div>
        <div class="sakti-header-actions">
          <div class="sakti-idle-pill" id="idleTimerBadge" title="Sisa perkiraan sesi aktif SAKTI (15 menit)">
            ${renderIcon('Clock', { size: 12 })}
            <span id="idleTimerText">15:00</span>
          </div>
          ${
            mode === 'overlay'
              ? `<button type="button" class="sakti-icon-btn" id="btnOpenSidePanel" title="Buka sebagai Chrome Side Panel">${renderIcon('PanelRight', { size: 14 })}</button>`
              : ''
          }
          <button type="button" class="sakti-icon-btn" id="btnToggleTheme" title="Ganti Light / Dark Mode">
            <span id="themeIconWrap">${renderIcon('Moon', { size: 14 })}</span>
          </button>
          ${
            mode === 'overlay'
              ? `<button type="button" class="sakti-icon-btn" id="btnCloseSuite" title="Tutup Panel">${renderIcon('X', { size: 14 })}</button>`
              : ''
          }
        </div>
      </header>

      <nav class="sakti-nav-wrap" aria-label="Navigasi Modul SAKTI Suite">
        <div class="sakti-nav" role="tablist">
          ${TABS.map(
            (t, idx) => `
            <button
              type="button"
              role="tab"
              aria-selected="${idx === 0 ? 'true' : 'false'}"
              class="sakti-tab-btn ${idx === 0 ? 'active' : ''}"
              data-tab="${t.id}"
            >
              ${renderIcon(t.icon, { size: 15 })}
              <span>${t.label}</span>
            </button>
          `
          ).join('')}
        </div>
      </nav>

      <main class="sakti-body">
        <section id="TAB_URAIAN" class="sakti-tab-pane"></section>
        <section id="TAB_PAJAK" class="sakti-tab-pane hidden"></section>
        <section id="TAB_AUDIT" class="sakti-tab-pane hidden"></section>
        <section id="TAB_UNDUH" class="sakti-tab-pane hidden"></section>
        <section id="TAB_FA" class="sakti-tab-pane hidden"></section>
        <section id="TAB_CFG" class="sakti-tab-pane hidden"></section>
      </main>

      <div id="saktiToast" class="sakti-toast" role="status" aria-live="polite">
        <span id="saktiToastIcon">${renderIcon('CheckCircle2', { size: 15 })}</span>
        <span id="saktiToastText">Siap!</span>
      </div>
    </div>
  `;

  root.appendChild(container);

  const $ = (id) => container.querySelector(`#${id}`);

  // Shared application state
  const state = {
    satkerProfile: { ...DEFAULT_SATKER_PROFILE },
    theme: 'light',
  };

  // Toast helper
  let toastTimer = null;
  const toastEl = $('saktiToast');
  const toastText = $('saktiToastText');
  const toastIcon = $('saktiToastIcon');
  const toastIcons = {
    ok: renderIcon('CheckCircle2', { size: 15 }),
    warn: renderIcon('AlertTriangle', { size: 15 }),
    err: renderIcon('XCircle', { size: 15 }),
    info: renderIcon('Info', { size: 15 }),
  };

  function showToast(message, type = 'ok', duration = 2600) {
    toastEl.classList.remove('ok', 'warn', 'err', 'info');
    toastEl.classList.add(type, 'show');
    toastIcon.innerHTML = toastIcons[type] || toastIcons.info;
    toastText.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('show');
    }, duration);
  }

  // Theme management (Light / Dark)
  const themeIconWrap = $('themeIconWrap');
  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    container.classList.toggle('dark', state.theme === 'dark');
    if (themeIconWrap) {
      themeIconWrap.innerHTML = renderIcon(state.theme === 'dark' ? 'Sun' : 'Moon', { size: 14 });
    }
    const cfgThemeToggle = $('cfgThemeSelect');
    if (cfgThemeToggle) cfgThemeToggle.value = state.theme;
  }

  async function setTheme(theme) {
    applyTheme(theme);
    await storageSet({ uiTheme: state.theme });
  }

  $('btnToggleTheme').addEventListener('click', () => {
    setTheme(state.theme === 'dark' ? 'light' : 'dark');
    showToast(`Tema diubah ke ${state.theme === 'dark' ? 'Dark Mode' : 'Light Mode'}.`, 'info', 1800);
  });

  // Update header Satker label
  function updateSatkerHeader(profile) {
    state.satkerProfile = { ...DEFAULT_SATKER_PROFILE, ...(profile || {}) };
    const lbl = $('hdrSatkerLabel');
    if (lbl) lbl.textContent = `${state.satkerProfile.nama} • ${state.satkerProfile.kode}`;
  }

  // Load persisted theme + satker profile
  const saved = await storageGet(['uiTheme', 'satkerProfile']);
  if (saved.uiTheme) applyTheme(saved.uiTheme);
  if (saved.satkerProfile) updateSatkerHeader(saved.satkerProfile);

  // Sync theme/profile changes across Overlay & Side Panel
  onStorageChanged((changes) => {
    if (changes.uiTheme?.newValue) applyTheme(changes.uiTheme.newValue);
    if (changes.satkerProfile?.newValue) updateSatkerHeader(changes.satkerProfile.newValue);
  });

  // Close & Side Panel buttons (overlay mode)
  const btnClose = $('btnCloseSuite');
  if (btnClose && onClose) {
    btnClose.addEventListener('click', () => onClose());
  }

  const btnSidePanel = $('btnOpenSidePanel');
  if (btnSidePanel) {
    btnSidePanel.addEventListener('click', async () => {
      const res = await sendRuntimeMessage({ action: 'OPEN_SIDE_PANEL' });
      if (res?.ok) {
        if (onClose) onClose();
      } else {
        showToast('Side Panel tersedia saat ekstensi berjalan di Chrome.', 'info');
      }
    });
  }

  // Tab navigation
  function switchTab(tabId) {
    container.querySelectorAll('.sakti-tab-btn').forEach((btn) => {
      const active = btn.getAttribute('data-tab') === tabId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    TABS.forEach((t) => {
      const pane = $(t.id);
      if (pane) pane.classList.toggle('hidden', t.id !== tabId);
    });
  }

  container.querySelectorAll('.sakti-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
  });

  // Session Idle Timer (15 min)
  let idleSec = 15 * 60;
  const idleBadge = $('idleTimerBadge');
  const idleText = $('idleTimerText');
  const resetIdle = () => {
    idleSec = 15 * 60;
  };
  ['click', 'keydown', 'input'].forEach((ev) => document.addEventListener(ev, resetIdle, { passive: true }));
  setInterval(() => {
    if (idleSec > 0) idleSec--;
    const mm = String(Math.floor(idleSec / 60)).padStart(2, '0');
    const ss = String(idleSec % 60).padStart(2, '0');
    if (idleText) idleText.textContent = `${mm}:${ss}`;
    if (idleBadge) idleBadge.classList.toggle('warn', idleSec <= 120);
    if (idleSec === 120) {
      showToast('Sesi SAKTI hampir timeout (~2 menit). Segera klik/simpan layar!', 'warn', 4500);
    }
  }, 1000);

  // Shared context passed to every module
  const ctx = {
    mode,
    pageBridge,
    showToast,
    switchTab,
    getSatkerProfile: () => state.satkerProfile,
    setSatkerProfile: updateSatkerHeader,
    getTheme: () => state.theme,
    setTheme,
    isPanelOpen,
  };

  // Initialize all 6 modular features
  const pajakApi = initPajak($('TAB_PAJAK'), ctx);
  ctx.syncTaxNominal = (val) => pajakApi.syncNominal(val);

  await initUraianOcr($('TAB_URAIAN'), ctx);
  await initPreAudit($('TAB_AUDIT'), ctx);
  initBulkUnduh($('TAB_UNDUH'), ctx);
  initFaCleaner($('TAB_FA'), ctx);
  await initSettings($('TAB_CFG'), ctx);

  return {
    container,
    switchTab,
    setTheme,
    showToast,
  };
}
