import { renderIcon } from '../utils/icons.js';
import {
  DEFAULT_SATKER_PROFILE,
  getExtensionUrl,
  sendRuntimeMessage,
  storageGet,
  storageRemove,
  storageSet,
} from '../utils/storage.js';

export async function initSettings(rootEl, ctx) {
  rootEl.innerHTML = `
    <!-- Card 1: Tampilan & Mode Panel -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('PanelRight', { size: 15 })}<span>1. Tampilan &amp; Mode Panel</span></div>
      </div>

      <div class="sakti-grid-2" style="margin-bottom:10px;">
        <div>
          <label class="sakti-label">Tema Antarmuka</label>
          <select id="cfgThemeSelect" class="sakti-select">
            <option value="light">Light Mode (Clean Fintech)</option>
            <option value="dark">Dark Mode (Deep Navy)</option>
          </select>
        </div>
        <div>
          <label class="sakti-label">Aksi Klik Ikon Toolbar</label>
          <select id="cfgPanelMode" class="sakti-select">
            <option value="overlay">Floating Overlay</option>
            <option value="sidepanel">Chrome Side Panel</option>
          </select>
        </div>
      </div>

      ${
        ctx.mode === 'overlay'
          ? `
        <button type="button" id="cfgOpenSidePanelBtn" class="sakti-btn sakti-btn-secondary" style="width:100%;">
          ${renderIcon('PanelRight', { size: 14 })}Buka sebagai Chrome Side Panel (Layar Kecil)
        </button>
      `
          : `
        <div class="sakti-alert sakti-alert-ok">
          ${renderIcon('CheckCircle2', { size: 15 })}<span>Aktif di <strong>Chrome Native Side Panel</strong> — tidak menutupi tabel utama SAKTI.</span>
        </div>
      `
      }
    </div>

    <!-- Card 2: Gemini Vision API -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('KeyRound', { size: 15 })}<span>2. Konfigurasi Gemini Vision OCR</span></div>
        <span class="sakti-badge sakti-badge-info">Opsional</span>
      </div>
      <label class="sakti-label">Model Gemini Vision</label>
      <select id="cfgModel" class="sakti-select" style="margin-bottom:8px;">
        <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Direkomendasikan)</option>
        <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite</option>
        <option value="gemini-3.5-flash">gemini-3.5-flash</option>
      </select>
      <label class="sakti-label">Gemini API Key (hanya untuk OCR foto/scan miring)</label>
      <input type="password" id="cfgApiKey" class="sakti-input sakti-mono" placeholder="AIzaSy...">
      <div class="sakti-btn-row">
        <button type="button" id="cfgSaveApi" class="sakti-btn sakti-btn-primary">Simpan Pengaturan API</button>
      </div>
    </div>

    <!-- Card 3: Custom Toolbar Icon -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('Image', { size: 15 })}<span>3. Ikon Ekstensi Toolbar Chrome</span></div>
      </div>
      <div style="display:flex;align-items:center;gap:10px;">
        <img id="cfgIconPrev" width="38" height="38" alt="Pratinjau Ikon" style="border-radius:9px;border:1px solid var(--border-strong);background:var(--bg-surface);object-fit:contain;padding:2px;">
        <input type="file" id="cfgIconFile" accept="image/png,image/jpeg,image/webp,image/svg+xml" class="sakti-input" style="flex:1;padding:5px 8px;font-size:11px;">
        <button type="button" id="cfgIconReset" class="sakti-btn sakti-btn-ghost sakti-btn-xs">Reset</button>
      </div>
    </div>

    <!-- Card 4: Profil Satker (Kop .docx & .xlsx) -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('Building2', { size: 15 })}<span>4. Profil Satker &amp; PPSPM (Kop .docx)</span></div>
      </div>
      <div class="sakti-grid-2">
        <div class="sakti-span-2">
          <label class="sakti-label">Nama Satker</label>
          <input type="text" id="cfgSatker" class="sakti-input" value="${DEFAULT_SATKER_PROFILE.nama}">
        </div>
        <div>
          <label class="sakti-label">Kode Satker</label>
          <input type="text" id="cfgKodeSatker" class="sakti-input sakti-mono" value="${DEFAULT_SATKER_PROFILE.kode}">
        </div>
        <div>
          <label class="sakti-label">NIP PPSPM</label>
          <input type="text" id="cfgNip" class="sakti-input sakti-mono" value="${DEFAULT_SATKER_PROFILE.nip}">
        </div>
        <div class="sakti-span-2">
          <label class="sakti-label">Nama PPSPM</label>
          <input type="text" id="cfgPpspm" class="sakti-input" value="${DEFAULT_SATKER_PROFILE.ppspm}">
        </div>
      </div>
      <div class="sakti-btn-row">
        <button type="button" id="cfgSaveSatker" class="sakti-btn sakti-btn-teal">Simpan Profil Satker</button>
      </div>
    </div>
  `;

  const $ = (id) => rootEl.querySelector(`#${id}`);
  const defaultIconUrl = getExtensionUrl('icons/icon48.png');
  const iconPrev = $('cfgIconPrev');
  iconPrev.onerror = () => {
    if (!iconPrev.dataset.fallback) {
      iconPrev.dataset.fallback = '1';
      iconPrev.src = '../icons/icon48.png';
    }
  };
  iconPrev.src = defaultIconUrl;
  $('cfgThemeSelect').value = ctx.getTheme();

  const saved = await storageGet([
    'geminiApiKey',
    'geminiModel',
    'customIconDataUrl',
    'satkerProfile',
    'preferredPanelMode',
  ]);

  if (saved.geminiApiKey) $('cfgApiKey').value = saved.geminiApiKey;
  if (saved.geminiModel) $('cfgModel').value = saved.geminiModel;
  if (saved.customIconDataUrl) $('cfgIconPrev').src = saved.customIconDataUrl;
  if (saved.preferredPanelMode) $('cfgPanelMode').value = saved.preferredPanelMode;
  if (saved.satkerProfile) {
    const p = { ...DEFAULT_SATKER_PROFILE, ...saved.satkerProfile };
    $('cfgSatker').value = p.nama;
    $('cfgKodeSatker').value = p.kode;
    $('cfgPpspm').value = p.ppspm;
    $('cfgNip').value = p.nip;
    ctx.setSatkerProfile(p);
  }

  $('cfgThemeSelect').addEventListener('change', async (e) => {
    await ctx.setTheme(e.target.value);
    ctx.showToast(`Tema disimpan: ${e.target.value === 'dark' ? 'Dark Mode' : 'Light Mode'}.`, 'ok');
  });

  $('cfgPanelMode').addEventListener('change', async (e) => {
    const mode = e.target.value;
    await storageSet({ preferredPanelMode: mode });
    await sendRuntimeMessage({ action: 'SET_PANEL_BEHAVIOR', mode });
    ctx.showToast(
      mode === 'sidepanel'
        ? 'Klik ikon toolbar kini membuka Chrome Side Panel.'
        : 'Klik ikon toolbar kini membuka Floating Overlay.',
      'ok'
    );
  });

  const openSpBtn = $('cfgOpenSidePanelBtn');
  if (openSpBtn) {
    openSpBtn.addEventListener('click', async () => {
      const res = await sendRuntimeMessage({ action: 'OPEN_SIDE_PANEL' });
      if (!res?.ok) {
        ctx.showToast('Chrome Side Panel aktif saat ekstensi dijalankan di browser Chrome.', 'info');
      }
    });
  }

  $('cfgSaveApi').addEventListener('click', async () => {
    await storageSet({
      geminiApiKey: $('cfgApiKey').value.trim(),
      geminiModel: $('cfgModel').value,
    });
    ctx.showToast('API Key & Model Gemini tersimpan!', 'ok');
  });

  $('cfgSaveSatker').addEventListener('click', async () => {
    const satkerProfile = {
      nama: $('cfgSatker').value.trim() || DEFAULT_SATKER_PROFILE.nama,
      kode: $('cfgKodeSatker').value.trim() || DEFAULT_SATKER_PROFILE.kode,
      ppspm: $('cfgPpspm').value.trim() || DEFAULT_SATKER_PROFILE.ppspm,
      nip: $('cfgNip').value.trim() || DEFAULT_SATKER_PROFILE.nip,
    };
    await storageSet({ satkerProfile });
    ctx.setSatkerProfile(satkerProfile);
    ctx.showToast('Profil Satker & PPSPM tersimpan!', 'ok');
  });

  $('cfgIconFile').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = async () => {
      $('cfgIconPrev').src = r.result;
      await storageSet({ customIconDataUrl: r.result });
      ctx.showToast('Ikon toolbar Chrome diperbarui!', 'ok');
    };
    r.readAsDataURL(file);
  });

  $('cfgIconReset').addEventListener('click', async () => {
    await storageRemove('customIconDataUrl');
    $('cfgIconPrev').src = defaultIconUrl;
    $('cfgIconFile').value = '';
    ctx.showToast('Ikon toolbar dikembalikan ke bawaan.', 'info');
  });
}
