import { renderIcon } from '@src/utils/icons.js';
import { DEFAULT_SATKER_PROFILE, storageGet, storageSet } from '@src/utils/storage.js';

export async function mountSettingsPage(rootEl, ctx) {
  rootEl.innerHTML = `
    <div class="web-grid-even">
      <!-- Left: Satker & Theme -->
      <div class="web-col-stack">
        <div class="sakti-card">
          <div class="sakti-card-header">
            <div class="sakti-card-title">${renderIcon('Building2', { size: 16 })}<span>Profil Satker &amp; PPSPM (Kop .docx &amp; .xlsx)</span></div>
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

        <div class="sakti-card">
          <div class="sakti-card-header">
            <div class="sakti-card-title">${renderIcon('Sun', { size: 16 })}<span>Tampilan Antarmuka</span></div>
          </div>
          <label class="sakti-label">Tema Warna</label>
          <select id="cfgThemeSelect" class="sakti-select">
            <option value="light">Light Mode (Clean Fintech)</option>
            <option value="dark">Dark Mode (Deep Navy)</option>
          </select>
        </div>
      </div>

      <!-- Right: Gemini API & Cloudflare Workers / Hybrid Extension -->
      <div class="web-col-stack">
        <div class="sakti-card">
          <div class="sakti-card-header">
            <div class="sakti-card-title">${renderIcon('KeyRound', { size: 16 })}<span>Konfigurasi Gemini Vision OCR</span></div>
            <span id="cfgApiStatusBadge" class="sakti-badge sakti-badge-info">Client Key</span>
          </div>
          <div id="cfgWorkerNotice" class="sakti-alert sakti-alert-info" style="margin-bottom:10px;">
            ${renderIcon('Info', { size: 15 })}<span>Di Cloudflare Workers, Anda dapat menyimpan API Key secara rahasia di server via <code>npx wrangler secret put GEMINI_API_KEY</code>.</span>
          </div>
          <label class="sakti-label">Model Gemini Vision</label>
          <select id="cfgModel" class="sakti-select" style="margin-bottom:8px;">
            <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Direkomendasikan)</option>
            <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite</option>
            <option value="gemini-3.5-flash">gemini-3.5-flash</option>
          </select>
          <label class="sakti-label">Gemini API Key (Opsional / Fallback Browser)</label>
          <input type="password" id="cfgApiKey" class="sakti-input sakti-mono" placeholder="AIzaSy...">
          <div class="sakti-btn-row">
            <button type="button" id="cfgSaveApi" class="sakti-btn sakti-btn-primary">Simpan Pengaturan API</button>
          </div>
        </div>

        <div class="sakti-card">
          <div class="sakti-card-header">
            <div class="sakti-card-title">${renderIcon('Download', { size: 16 })}<span>Mode Hybrid: Ekstensi Chrome SAKTI Suite</span></div>
            <span class="sakti-badge sakti-badge-ok">v3.1.1</span>
          </div>
          <p style="margin:0 0 10px;font-size:12px;color:var(--text-muted);line-height:1.55;">
            Untuk fitur otomasi langsung di portal <code>sakti.kemenkeu.go.id</code> (DOM Highlighter, Auto-Scan <code>&gt; Lewati</code>, Isi Form otomatis, dan Bulk Unduh Auto-Rename PDF), pasang Ekstensi Chrome lalu ekspor <code>Register_PPSPM_*.json</code> ke tab <strong>Pre-Audit Hub</strong> di web ini.
          </p>
          <a
            href="https://github.com/antonijunior92-asn/sakti-suite-pro/raw/main/releases/sakti-suite-pro-v3.1-chrome-ready.zip"
            target="_blank"
            rel="noopener noreferrer"
            class="sakti-btn sakti-btn-secondary"
            style="width:100%;text-decoration:none;"
          >
            ${renderIcon('Download', { size: 14 })}Unduh Ekstensi Chrome (ZIP Siap Pasang)
          </a>
        </div>
      </div>
    </div>
  `;

  const $ = (id) => rootEl.querySelector(`#${id}`);
  $('cfgThemeSelect').value = ctx.getTheme();

  const saved = await storageGet(['geminiApiKey', 'geminiModel', 'satkerProfile']);
  if (saved.geminiApiKey) $('cfgApiKey').value = saved.geminiApiKey;
  if (saved.geminiModel) $('cfgModel').value = saved.geminiModel;
  if (saved.satkerProfile) {
    const p = { ...DEFAULT_SATKER_PROFILE, ...saved.satkerProfile };
    $('cfgSatker').value = p.nama;
    $('cfgKodeSatker').value = p.kode;
    $('cfgPpspm').value = p.ppspm;
    $('cfgNip').value = p.nip;
  }

  function refreshHealthUI() {
    const h = ctx.getHealth();
    if (h.hasServerGeminiKey) {
      $('cfgApiStatusBadge').className = 'sakti-badge sakti-badge-ok';
      $('cfgApiStatusBadge').textContent = 'Worker Secret Aktif';
      $('cfgWorkerNotice').className = 'sakti-alert sakti-alert-ok';
      $('cfgWorkerNotice').innerHTML = `${renderIcon('CheckCircle2', { size: 15 })}<span><strong>GEMINI_API_KEY aktif di server Cloudflare Worker!</strong> Pengguna tidak perlu mengisi API Key di browser.</span>`;
    }
  }
  refreshHealthUI();

  $('cfgThemeSelect').addEventListener('change', async (e) => {
    await ctx.setTheme(e.target.value);
    ctx.showToast(`Tema disimpan: ${e.target.value === 'dark' ? 'Dark Mode' : 'Light Mode'}.`, 'ok');
  });

  $('cfgSaveApi').addEventListener('click', async () => {
    await storageSet({
      geminiApiKey: $('cfgApiKey').value.trim(),
      geminiModel: $('cfgModel').value,
    });
    ctx.showToast('Pengaturan Gemini Vision tersimpan!', 'ok');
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

  return { refreshHealthUI };
}
