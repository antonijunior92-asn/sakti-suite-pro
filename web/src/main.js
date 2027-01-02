import './styles/web.css';
import { renderIcon } from '@src/utils/icons.js';
import { DEFAULT_SATKER_PROFILE, storageGet, storageSet } from '@src/utils/storage.js';
import { mountUraianPage } from './pages/uraian.js';
import { mountPajakPage } from './pages/pajak.js';
import { mountPreAuditPage } from './pages/preaudit.js';
import { mountFaCleanerPage } from './pages/fa-cleaner.js';
import { mountSettingsPage } from './pages/settings.js';

const PAGES = [
  {
    id: 'uraian',
    label: 'Uraian & PDF',
    shortLabel: 'Uraian',
    icon: 'FileText',
    title: 'Generator Uraian SPM & Ekstraksi PDF Offline',
    sub: 'Pedoman S-1644/KPN.0401/2024 • Kompresor ≤ 250 karakter • PDF.js lokal & Gemini OCR',
  },
  {
    id: 'pajak',
    label: 'Kalkulator Pajak',
    shortLabel: 'Pajak',
    icon: 'Calculator',
    title: 'Kalkulator & Validasi Pajak APBN (DPP 11/12)',
    sub: 'PPN 12% × 11/12, PPh 21/22/23, dan PPh Final Konstruksi PP 9/2022 beserta akun BAS',
  },
  {
    id: 'preaudit',
    label: 'Pre-Audit Hub',
    shortLabel: 'Pre-Audit',
    icon: 'ShieldCheck',
    title: 'Register Pre-Audit PPSPM & Audit Trail',
    sub: 'Impor JSON Ekstensi Chrome • Deteksi Duplikasi • Norma 17 HK • Ekspor Native .docx & .xlsx',
  },
  {
    id: 'fa',
    label: 'FA Detail Cleaner',
    shortLabel: 'FA Clean',
    icon: 'Sparkles',
    title: 'Pembersih Laporan FA Detail → Excel Native',
    sub: 'Upload Excel/CSV atau paste tabel untuk membuang header/footer berulang & tambah rumus SUM',
  },
  {
    id: 'settings',
    label: 'Setelan & Hybrid',
    shortLabel: 'Setelan',
    icon: 'Settings',
    title: 'Setelan Satker, API & Mode Hybrid Ekstensi',
    sub: 'Profil kop dokumen Word/Excel, konfigurasi Cloudflare Worker Secret, & paket Ekstensi Chrome',
  },
];

async function bootstrapWebApp() {
  const mount = document.getElementById('app');
  mount.innerHTML = `
    <div id="webRoot" class="sakti-root web-shell">
      <!-- Desktop Sidebar Rail -->
      <aside class="web-sidebar" aria-label="Menu Utama SAKTI Suite Pro Web">
        <div class="web-sidebar-brand">
          <div class="sakti-brand-mark">${renderIcon('ShieldCheck', { size: 18, strokeWidth: 2.2 })}</div>
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;">
              <strong style="font-size:14px;color:#fff;letter-spacing:-0.015em;">SAKTI Suite Pro</strong>
              <span class="sakti-version-pill">Web</span>
            </div>
            <div id="sideSatker" style="font-size:10.5px;color:#94a3b8;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Satker 693705</div>
          </div>
        </div>

        <nav class="web-nav-list">
          ${PAGES.map(
            (p, idx) => `
            <button type="button" class="web-nav-item ${idx === 0 ? 'active' : ''}" data-page="${p.id}">
              ${renderIcon(p.icon, { size: 16 })}
              <span>${p.label}</span>
            </button>
          `
          ).join('')}
        </nav>

        <div class="web-sidebar-footer">
          <div class="web-status-pill" id="workerStatusPill">
            <span class="web-dot" id="workerStatusDot"></span>
            <span id="workerStatusText">PDF Offline Siap</span>
          </div>
          <div style="font-size:10px;color:#64748b;padding:0 4px;">
            SMK Kehutanan Negeri Pekanbaru • v3.1.1
          </div>
        </div>
      </aside>

      <!-- Main Workspace -->
      <div class="web-main">
        <header class="web-topbar">
          <div style="min-width:0;">
            <h1 class="web-page-heading" id="pageTitle">${PAGES[0].title}</h1>
            <div class="web-page-sub" id="pageSub">${PAGES[0].sub}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
            <span id="topSatkerBadge" class="sakti-badge sakti-badge-info">693705</span>
            <button type="button" id="btnWebTheme" class="sakti-btn sakti-btn-secondary sakti-btn-xs" title="Ganti Light / Dark Mode">
              <span id="webThemeIcon">${renderIcon('Moon', { size: 14 })}</span>
              <span id="webThemeLabel">Dark</span>
            </button>
          </div>
        </header>

        <!-- Mobile Nav Strip -->
        <nav class="web-mobile-nav" aria-label="Navigasi Mobile">
          ${PAGES.map(
            (p, idx) => `
            <button type="button" class="sakti-tab-btn ${idx === 0 ? 'active' : ''}" data-page="${p.id}">
              ${renderIcon(p.icon, { size: 15 })}
              <span>${p.shortLabel}</span>
            </button>
          `
          ).join('')}
        </nav>

        <main class="web-content">
          <section id="page-uraian"></section>
          <section id="page-pajak" class="hidden"></section>
          <section id="page-preaudit" class="hidden"></section>
          <section id="page-fa" class="hidden"></section>
          <section id="page-settings" class="hidden"></section>
        </main>
      </div>

      <div id="webToast" class="sakti-toast" role="status" aria-live="polite">
        <span id="webToastIcon">${renderIcon('CheckCircle2', { size: 15 })}</span>
        <span id="webToastText">Siap!</span>
      </div>
    </div>
  `;

  const root = document.getElementById('webRoot');
  const $ = (id) => document.getElementById(id);

  const state = {
    activePage: 'uraian',
    theme: 'light',
    satkerProfile: { ...DEFAULT_SATKER_PROFILE },
    health: {
      workerActive: false,
      hasServerGeminiKey: false,
      hasCloudSync: false,
    },
  };

  // Toast
  let toastTimer = null;
  const toastIcons = {
    ok: renderIcon('CheckCircle2', { size: 15 }),
    warn: renderIcon('AlertTriangle', { size: 15 }),
    err: renderIcon('XCircle', { size: 15 }),
    info: renderIcon('Info', { size: 15 }),
  };
  function showToast(msg, type = 'ok', duration = 2800) {
    const el = $('webToast');
    el.classList.remove('ok', 'warn', 'err', 'info');
    el.classList.add(type, 'show');
    $('webToastIcon').innerHTML = toastIcons[type] || toastIcons.info;
    $('webToastText').textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), duration);
  }

  // Theme
  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    root.classList.toggle('dark', state.theme === 'dark');
    document.body.style.background = state.theme === 'dark' ? '#0b1120' : '#f8fafc';
    $('webThemeIcon').innerHTML = renderIcon(state.theme === 'dark' ? 'Sun' : 'Moon', { size: 14 });
    $('webThemeLabel').textContent = state.theme === 'dark' ? 'Light' : 'Dark';
    const sel = document.getElementById('cfgThemeSelect');
    if (sel) sel.value = state.theme;
  }

  async function setTheme(theme) {
    applyTheme(theme);
    await storageSet({ uiTheme: state.theme });
  }

  $('btnWebTheme').addEventListener('click', () => {
    setTheme(state.theme === 'dark' ? 'light' : 'dark');
    showToast(`Tema diubah ke ${state.theme === 'dark' ? 'Dark Mode' : 'Light Mode'}.`, 'info', 1800);
  });

  function setSatkerProfile(profile) {
    state.satkerProfile = { ...DEFAULT_SATKER_PROFILE, ...(profile || {}) };
    $('sideSatker').textContent = `${state.satkerProfile.nama}`;
    $('topSatkerBadge').textContent = state.satkerProfile.kode;
  }

  function navigate(pageId) {
    const target = PAGES.find((p) => p.id === pageId) || PAGES[0];
    state.activePage = target.id;
    $('pageTitle').textContent = target.title;
    $('pageSub').textContent = target.sub;
    document.querySelectorAll('[data-page]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-page') === target.id);
    });
    PAGES.forEach((p) => {
      $(`page-${p.id}`).classList.toggle('hidden', p.id !== target.id);
    });
  }

  document.querySelectorAll('[data-page]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.getAttribute('data-page')));
  });

  // Load saved preferences
  const saved = await storageGet(['uiTheme', 'satkerProfile']);
  if (saved.uiTheme) applyTheme(saved.uiTheme);
  if (saved.satkerProfile) setSatkerProfile(saved.satkerProfile);

  let preAuditApi = null;
  const ctx = {
    showToast,
    navigate,
    getActivePage: () => state.activePage,
    getTheme: () => state.theme,
    setTheme,
    getSatkerProfile: () => state.satkerProfile,
    setSatkerProfile,
    getHealth: () => state.health,
    prefillPreAudit: (data) => preAuditApi?.prefill(data),
  };

  const uraianApi = await mountUraianPage($('page-uraian'), ctx);
  mountPajakPage($('page-pajak'), ctx);
  preAuditApi = await mountPreAuditPage($('page-preaudit'), ctx);
  mountFaCleanerPage($('page-fa'), ctx);
  const settingsApi = await mountSettingsPage($('page-settings'), ctx);

  // Probe Worker API capabilities (/api/health) gracefully
  try {
    const resp = await fetch('/api/health');
    if (resp.ok && resp.headers.get('content-type')?.includes('application/json')) {
      const h = await resp.json();
      if (h?.ok) {
        state.health = {
          workerActive: true,
          hasServerGeminiKey: Boolean(h.hasServerGeminiKey),
          hasCloudSync: Boolean(h.hasCloudSync),
        };
        $('workerStatusText').textContent = h.hasServerGeminiKey
          ? 'Worker + OCR Server Aktif'
          : 'Cloudflare Worker Aktif';
        uraianApi?.updateServerHint();
        settingsApi?.refreshHealthUI();
        preAuditApi?.syncFromCloud();
      }
    }
  } catch {
    // Running on pure static preview without Worker API — offline PDF & local storage still work 100%
  }
}

bootstrapWebApp();
