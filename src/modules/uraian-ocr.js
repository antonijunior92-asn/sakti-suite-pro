import { fmtDate, parseIndoDateToISO, MONTHS_FULL } from '../utils/dom.js';
import { renderIcon } from '../utils/icons.js';
import { extractPdfTextOffline, parseDocumentTextToFields } from '../utils/pdf-extract.js';
import { DEFAULT_FAV_SPMS, storageGet, storageSet } from '../utils/storage.js';

export const SPM_DB = [
  {
    id: '111',
    title: '111 - Non Gaji Kontraktual',
    cat: 'Kontraktual',
    variants: [
      {
        id: '111_termin',
        name: 'Sekaligus / Termin',
        fields: [
          { id: 'belanja', label: 'Jenis Belanja', type: 'select', options: ['Barang', 'Modal', 'Lain-lain'], def: 'Modal' },
          { id: 'caraBayar', label: 'Sifat Pembayaran', type: 'select', options: ['Sekaligus', 'Termin ke-I', 'Termin ke-II', 'Termin ke-III', 'Termin ke-IV'], def: 'Sekaligus' },
          { id: 'uraianKontrak', label: 'Uraian Kontrak / Pekerjaan', type: 'text', ph: 'Pengadaan Alat Praktik Kehutanan' },
          { id: 'jenisBA', label: 'Jenis BA', type: 'select', options: ['BAST', 'BAPP'], def: 'BAST' },
          { id: 'nomorBA', label: 'No. BAST/BAPP', type: 'text', ph: 'BAST.08/SMKKN-2/2026' },
          { id: 'tglBA', label: 'Tgl BAST/BAPP', type: 'date' },
          { id: 'nomorBAP', label: 'No. BAP', type: 'text', ph: 'BAP.08/SMKKN-2/2026' },
          { id: 'tglBAP', label: 'Tgl BAP', type: 'date' },
        ],
        tpl: (d, omit, m) =>
          `Pembayaran Belanja ${d.belanja || 'Modal'} ${d.caraBayar || 'Sekaligus'}${omit ? '' : ` berupa ${d.uraianKontrak || '[uraian kontrak]'}`} sesuai ${d.jenisBA || 'BAST'} Nomor ${d.nomorBA || '...'} Tanggal ${fmtDate(d.tglBA, m) || '...'}, BAP Nomor ${d.nomorBAP || '...'} Tanggal ${fmtDate(d.tglBAP, m) || '...'}`,
      },
      {
        id: '111_um',
        name: 'Uang Muka',
        fields: [
          { id: 'belanja', label: 'Jenis Belanja', type: 'select', options: ['Barang', 'Modal'], def: 'Barang' },
          { id: 'uraianKontrak', label: 'Uraian Kontrak', type: 'text', ph: 'Pengadaan...' },
          { id: 'nomorJUM', label: 'No. JUM', type: 'text' },
          { id: 'tglJUM', label: 'Tgl JUM', type: 'date' },
          { id: 'nomorBAP', label: 'No. BAP', type: 'text' },
          { id: 'tglBAP', label: 'Tgl BAP', type: 'date' },
        ],
        tpl: (d, omit, m) =>
          `Pembayaran Belanja ${d.belanja || 'Barang'} berupa Uang Muka${omit ? '' : ` ${d.uraianKontrak || ''}`} sesuai Jaminan Uang Muka Nomor ${d.nomorJUM || '...'} Tanggal ${fmtDate(d.tglJUM, m) || '...'}${d.nomorBAP ? ` BAP Nomor ${d.nomorBAP} Tanggal ${fmtDate(d.tglBAP, m)}` : ''}`,
      },
      {
        id: '111_retensi',
        name: 'Retensi (5%)',
        fields: [
          { id: 'belanja', label: 'Jenis Belanja', type: 'select', options: ['Modal', 'Barang'], def: 'Modal' },
          { id: 'uraianKontrak', label: 'Uraian Kontrak', type: 'text' },
          { id: 'nomorBA', label: 'No. BAST', type: 'text' },
          { id: 'tglBA', label: 'Tgl BAST', type: 'date' },
          { id: 'nomorJP', label: 'No. Jampel', type: 'text' },
          { id: 'tglJP', label: 'Tgl Jampel', type: 'date' },
        ],
        tpl: (d, omit, m) =>
          `Pembayaran Belanja ${d.belanja || 'Modal'} Retensi${omit ? '' : ` berupa ${d.uraianKontrak || ''}`} sesuai BAST Nomor ${d.nomorBA || '...'} Tanggal ${fmtDate(d.tglBA, m) || '...'} Jaminan Pemeliharaan Nomor ${d.nomorJP || '...'} Tgl ${fmtDate(d.tglJP, m) || '...'}`,
      },
    ],
  },
  {
    id: '211',
    title: '211/222/223 - Gaji Induk / Susulan / Kekurangan PNS',
    cat: 'Pegawai',
    fields: [
      { id: 'jenisGaji', label: 'Jenis Gaji', type: 'select', options: ['Gaji Induk', 'Gaji Susulan', 'Kekurangan Gaji'], def: 'Gaji Induk' },
      { id: 'bulan', label: 'Bulan', type: 'month', def: 'Desember' },
      { id: 'tahun', label: 'Tahun', type: 'number', def: 2026 },
      { id: 'pegawai', label: 'Jml Pegawai', type: 'number', def: 32 },
      { id: 'jiwa', label: 'Jml Jiwa', type: 'number', def: 98 },
    ],
    tpl: (d) =>
      `Pembayaran Belanja Pegawai berupa ${d.jenisGaji || 'Gaji Induk'} bulan ${d.bulan} tahun ${d.tahun} untuk ${d.pegawai} pegawai / ${d.jiwa} jiwa`,
  },
  {
    id: '221_229',
    title: '221/229 - Uang Makan / Lembur PNS & PPPK',
    cat: 'Pegawai',
    fields: [
      { id: 'jenis', label: 'Jenis', type: 'select', options: ['Uang Makan', 'Uang Lembur', 'Uang Makan PPPK', 'Uang Lembur PPPK'], def: 'Uang Lembur' },
      { id: 'bulan', label: 'Bulan', type: 'month', def: 'Desember' },
      { id: 'tahun', label: 'Tahun', type: 'number', def: 2026 },
      { id: 'pegawai', label: 'Jml Pegawai', type: 'number', def: 10 },
      { id: 'nomorDasar', label: 'No. SPKL (jika lembur)', type: 'text', ph: 'ST.121/SMKKN-2/2026' },
      { id: 'tglDasar', label: 'Tgl SPKL', type: 'date' },
    ],
    tpl: (d, o, m) =>
      `Pembayaran Belanja Pegawai berupa ${d.jenis} bulan ${d.bulan} tahun ${d.tahun} untuk ${d.pegawai} Pegawai${d.nomorDasar ? ` sesuai SPKL No. ${d.nomorDasar} Tanggal ${fmtDate(d.tglDasar, m)}` : ''}`,
  },
  {
    id: '231',
    title: '231 - LS Non-Kontraktual',
    cat: 'LS Non-Gaji',
    fields: [
      { id: 'belanja', label: 'Jenis Belanja', type: 'select', options: ['Barang', 'Modal'], def: 'Barang' },
      { id: 'uraian', label: 'Uraian', type: 'text', ph: 'Pembelian bahan praktik siswa' },
      { id: 'bukti', label: 'Bukti', type: 'select', options: ['Kuitansi', 'Invoice', 'Tagihan'], def: 'Kuitansi' },
      { id: 'nomorBukti', label: 'No. Bukti', type: 'text' },
      { id: 'tglBukti', label: 'Tgl Bukti', type: 'date' },
    ],
    tpl: (d, o, m) =>
      `Pembayaran Belanja ${d.belanja || 'Barang'} berupa ${d.uraian || '...'} sesuai ${d.bukti || 'Kuitansi'} Nomor ${d.nomorBukti || '...'} Tanggal ${fmtDate(d.tglBukti, m) || '...'}`,
  },
  {
    id: '237',
    title: '237 - LS Banyak Penerima (Perjadin / Honor)',
    cat: 'LS Banyak Penerima',
    fields: [
      { id: 'jenis', label: 'Keperluan', type: 'text', ph: 'Perjalanan Dinas / Honorarium Tim' },
      { id: 'pegawai', label: 'Jml Pegawai', type: 'number', def: 3 },
      { id: 'dasar', label: 'Dasar', type: 'select', options: ['ST', 'SPD', 'SK'], def: 'ST' },
      { id: 'nomorDasar', label: 'No. ST/SK', type: 'text' },
      { id: 'tglDasar', label: 'Tgl ST/SK', type: 'date' },
    ],
    tpl: (d, o, m) =>
      `Pembayaran Belanja Barang berupa ${d.jenis || 'Perjalanan Dinas'} untuk ${d.pegawai} Pegawai sesuai ${d.dasar || 'ST'} No. ${d.nomorDasar || '...'} Tanggal ${fmtDate(d.tglDasar, m) || '...'}`,
  },
  {
    id: '271',
    title: '271/272/273 - Tunjangan Kinerja (Tunkin)',
    cat: 'Pegawai',
    fields: [
      { id: 'bulan', label: 'Bulan', type: 'month', def: 'Desember' },
      { id: 'tahun', label: 'Tahun', type: 'number', def: 2026 },
      { id: 'pegawai', label: 'Jml Penerima', type: 'number', def: 32 },
    ],
    tpl: (d) => `Pembayaran Tunjangan Kinerja bulan ${d.bulan} tahun ${d.tahun} untuk ${d.pegawai} pegawai`,
  },
  {
    id: '312',
    title: '312/313/317 - GUP / GUP Nihil / KKP',
    cat: 'UP/TUP',
    fields: [
      { id: 'sumber', label: 'Jenis UP', type: 'select', options: ['RM', 'PNBP', 'KKP'], def: 'RM' },
      { id: 'belanja', label: 'Belanja', type: 'select', options: ['Barang', 'Modal'], def: 'Barang' },
    ],
    tpl: (d) => `Penggantian Uang Persediaan ${d.sumber || 'RM'} untuk Keperluan Belanja ${d.belanja || 'Barang'}`,
  },
  {
    id: '322',
    title: '322/323 - Pertanggungjawaban TUP (PTUP)',
    cat: 'UP/TUP',
    fields: [
      { id: 'sumber', label: 'Jenis TUP', type: 'select', options: ['RM', 'PNBP', 'KKP'], def: 'RM' },
      { id: 'belanja', label: 'Belanja', type: 'select', options: ['Barang', 'Modal', 'Pegawai'], def: 'Barang' },
    ],
    tpl: (d) => `Pertanggungjawaban Tambahan Uang Persediaan ${d.sumber || 'RM'} untuk keperluan belanja ${d.belanja || 'Barang'}`,
  },
];

export async function initUraianOcr(rootEl, ctx) {
  rootEl.innerHTML = `
    <!-- Card 1: Jenis SPM -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('FileText', { size: 15 })}<span>1. Jenis SPM (S-1644/KPN.0401/2024)</span></div>
        <button type="button" id="uBtnReset" class="sakti-btn sakti-btn-ghost sakti-btn-xs">${renderIcon('RotateCcw', { size: 12 })}Reset</button>
      </div>
      <input type="text" id="uSearch" class="sakti-input" placeholder="Cari kode/jenis SPM (111, 221, 229, 231, 237, GUP)..." style="margin-bottom:8px;">
      <div style="display:flex;gap:6px;align-items:center;">
        <select id="uSelect" class="sakti-select" style="flex:1;"></select>
        <button type="button" id="uBtnPin" class="sakti-btn sakti-btn-secondary" style="padding:8px 10px;" title="Pin / Unpin Favorit">${renderIcon('Star', { size: 14 })}</button>
      </div>
      <div id="uFavWrap" class="sakti-chip-group" style="margin-top:8px;"></div>
      <div id="uVariantWrap" class="hidden" style="margin-top:10px;">
        <label class="sakti-label">Sub-Varian Pembayaran</label>
        <div id="uVariantBtns" class="sakti-chip-group"></div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px solid var(--border-hairline);">
        <select id="uDateFmt" class="sakti-select" style="width:auto;padding:5px 8px;font-size:11px;">
          <option value="FULL">11 November 2026</option>
          <option value="SHORT">11 Nov 2026</option>
          <option value="NUMERIC">11-11-2026</option>
        </select>
        <label id="uOmitWrap" class="hidden" style="display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:600;color:var(--text-secondary);cursor:pointer;">
          <input type="checkbox" id="uOmitContract" style="accent-color:var(--accent-teal);"> Tanpa Uraian Kontrak
        </label>
      </div>
    </div>

    <!-- Card 2: Ekstraksi PDF Offline & Gemini Vision OCR -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('FileUp', { size: 15 })}<span>Ekstraksi Dokumen (PDF Offline &amp; OCR)</span></div>
        <span class="sakti-badge sakti-badge-ok">PDF Offline</span>
      </div>

      <!-- Sub-mode switcher -->
      <div class="sakti-segmented" style="margin-bottom:10px;">
        <label><input type="radio" name="uExtractMode" value="PDF" checked> PDF Lokal</label>
        <label><input type="radio" name="uExtractMode" value="OCR"> OCR Gambar</label>
        <label><input type="radio" name="uExtractMode" value="RAW"> Teks Paste</label>
      </div>

      <!-- Mode A: Offline PDF -->
      <div id="uModePdf">
        <div id="pdfDropzone" class="sakti-dropzone">
          <div style="display:flex;flex-direction:column;align-items:center;gap:6px;">
            <div style="color:var(--accent-teal);">${renderIcon('FileUp', { size: 22 })}</div>
            <div style="font-size:11.5px;font-weight:600;color:var(--text-primary);">Unggah PDF BAST / BAPP / BAP / Ringkasan Kontrak</div>
            <div style="font-size:10.5px;color:var(--text-muted);">Diproses 100% offline dengan PDF.js lokal — tanpa API Key &amp; tanpa screenshot</div>
            <label for="pdfFile" class="sakti-btn sakti-btn-teal sakti-btn-xs" style="margin-top:4px;cursor:pointer;">
              ${renderIcon('Upload', { size: 13 })} Pilih File PDF
            </label>
            <input type="file" id="pdfFile" accept="application/pdf,.pdf" class="hidden">
          </div>
        </div>
        <div id="pdfLoading" class="hidden" style="margin-top:8px;">
          <div style="display:flex;align-items:center;gap:7px;font-size:11px;font-weight:600;color:var(--accent-teal-text);margin-bottom:6px;">
            ${renderIcon('Loader2', { size: 14, className: 'sakti-spin' })}
            <span id="pdfLoadingText">Membaca teks PDF lokal...</span>
          </div>
          <div class="sakti-skeleton" style="width:100%;margin-bottom:5px;"></div>
          <div class="sakti-skeleton" style="width:72%;"></div>
        </div>
        <div id="pdfResultBox" class="hidden" style="margin-top:8px;">
          <div class="sakti-alert sakti-alert-ok" id="pdfResultBanner"></div>
          <details style="margin-top:6px;">
            <summary style="font-size:10.5px;color:var(--text-muted);cursor:pointer;font-weight:600;">Lihat cuplikan teks terekstrak</summary>
            <pre id="pdfSnippet" class="sakti-mono" style="margin-top:5px;padding:8px;border-radius:8px;background:var(--bg-subtle);font-size:10px;white-space:pre-wrap;max-height:90px;overflow-y:auto;color:var(--text-secondary);"></pre>
          </details>
        </div>
      </div>

      <!-- Mode B: Gemini Vision Multi-Image OCR -->
      <div id="uModeOcr" class="hidden">
        <div class="sakti-dropzone">
          <div style="display:flex;flex-direction:column;align-items:center;gap:5px;">
            <div style="color:var(--accent-teal);">${renderIcon('Image', { size: 20 })}</div>
            <div style="font-size:11.5px;font-weight:600;color:var(--text-primary);">Paste Screenshot (Ctrl+V) atau Unggah Foto Scan</div>
            <div style="font-size:10.5px;color:var(--text-muted);">Mendukung banyak gambar sekaligus via Gemini Vision API</div>
            <label for="ocrFile" class="sakti-btn sakti-btn-secondary sakti-btn-xs" style="margin-top:4px;cursor:pointer;">
              ${renderIcon('Upload', { size: 13 })} Pilih Gambar
            </label>
            <input type="file" id="ocrFile" accept="image/*" multiple class="hidden">
          </div>
          <div id="ocrPrevWrap" style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:8px;"></div>
        </div>
        <div id="ocrLoading" class="hidden" style="margin-top:8px;">
          <div style="display:flex;align-items:center;gap:7px;font-size:11px;font-weight:600;color:var(--accent-teal-text);margin-bottom:6px;">
            ${renderIcon('Loader2', { size: 14, className: 'sakti-spin' })}
            <span id="ocrLoadingText">Menganalisis gambar via Gemini Vision...</span>
          </div>
          <div class="sakti-skeleton" style="width:100%;margin-bottom:5px;"></div>
          <div class="sakti-skeleton" style="width:65%;"></div>
        </div>
        <div class="sakti-btn-row">
          <button type="button" id="btnRunOcr" class="sakti-btn sakti-btn-teal">${renderIcon('Sparkles', { size: 14 })}Ekstrak Gambar (Gemini)</button>
          <button type="button" id="btnClearOcr" class="sakti-btn sakti-btn-danger hidden">${renderIcon('Trash2', { size: 13 })}Hapus</button>
        </div>
      </div>

      <!-- Mode C: Paste Raw Text -->
      <div id="uModeRaw" class="hidden">
        <textarea id="txtRaw" rows="3" class="sakti-textarea" placeholder="Tempel teks mentah BAST / BAPP / BAP / Kontrak di sini..."></textarea>
        <div class="sakti-btn-row">
          <button type="button" id="btnParseRaw" class="sakti-btn sakti-btn-teal">${renderIcon('ClipboardPaste', { size: 14 })}Proses Teks ke Form</button>
        </div>
      </div>
    </div>

    <!-- Card 3: Parameter Kalimat -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('Layers', { size: 15 })}<span>2. Parameter Kalimat</span></div>
      </div>
      <div id="uForm" class="sakti-grid-2"></div>
    </div>

    <!-- Card 4: Hasil Uraian -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('CheckCircle2', { size: 15 })}<span>3. Hasil Uraian (Maks 250 Kar.)</span></div>
        <span id="uCharBadge" class="sakti-badge sakti-badge-ok"><span id="uCharCount">0</span> / 250</span>
      </div>
      <div class="sakti-progress-track" style="margin-bottom:9px;">
        <div id="uProgress" class="sakti-progress-fill" style="width:0%"></div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;gap:6px;">
        <label style="display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:600;color:var(--text-secondary);cursor:pointer;">
          <input type="checkbox" id="uManual" style="accent-color:var(--accent-teal);"> Edit Manual
        </label>
        <div style="display:flex;gap:5px;">
          <button type="button" id="uCompress" class="sakti-btn sakti-btn-secondary sakti-btn-xs">${renderIcon('Minimize2', { size: 12 })}Ringkas</button>
          <button type="button" id="uUpper" class="sakti-btn sakti-btn-secondary sakti-btn-xs">${renderIcon('CaseUpper', { size: 12 })}BESAR</button>
        </div>
      </div>
      <textarea id="uResult" class="sakti-textarea sakti-textarea-mono" readonly></textarea>
      <div class="sakti-btn-row">
        <button type="button" id="uCopy" class="sakti-btn sakti-btn-secondary">${renderIcon('Copy', { size: 14 })}Salin</button>
        <button type="button" id="uFill" class="sakti-btn sakti-btn-primary">${renderIcon('Zap', { size: 14 })}Isi ke Form SAKTI</button>
      </div>
    </div>
  `;

  const $ = (id) => rootEl.querySelector(`#${id}`);

  let curSpm = SPM_DB[0];
  let curVar = curSpm.variants[0];
  let uFormData = {};
  let uManualMode = false;
  let favSpms = [...DEFAULT_FAV_SPMS];
  let ocrImages = [];

  const uSearch = $('uSearch');
  const uSelect = $('uSelect');
  const uVarWrap = $('uVariantWrap');
  const uVarBtns = $('uVariantBtns');
  const uDateFmt = $('uDateFmt');
  const uOmitWrap = $('uOmitWrap');
  const uOmitChk = $('uOmitContract');
  const uForm = $('uForm');
  const uResult = $('uResult');
  const uCharCnt = $('uCharCount');
  const uCharBadge = $('uCharBadge');
  const uProg = $('uProgress');
  const uFavWrap = $('uFavWrap');

  function populateUSelect(kw = '') {
    const k = kw.toLowerCase();
    const list = SPM_DB.filter((x) => !k || x.title.toLowerCase().includes(k) || x.cat.toLowerCase().includes(k));
    uSelect.innerHTML = '';
    list.forEach((item) => {
      const o = document.createElement('option');
      o.value = item.id;
      o.textContent = item.title;
      uSelect.appendChild(o);
    });
    if (list.length && !list.some((x) => x.id === curSpm.id)) {
      curSpm = list[0];
      curVar = curSpm.variants ? curSpm.variants[0] : null;
    }
    uSelect.value = curSpm.id;
  }

  function renderUVar() {
    uOmitWrap.classList.toggle('hidden', curSpm.id !== '111');
    if (!curSpm.variants) {
      uVarWrap.classList.add('hidden');
      curVar = null;
      return;
    }
    uVarWrap.classList.remove('hidden');
    uVarBtns.innerHTML = '';
    curSpm.variants.forEach((v) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `sakti-chip ${curVar?.id === v.id ? 'active' : ''}`;
      b.textContent = v.name;
      b.addEventListener('click', () => {
        curVar = v;
        uManualMode = false;
        renderUVar();
        buildUForm();
      });
      uVarBtns.appendChild(b);
    });
  }

  function updateCharUI(len) {
    uCharCnt.textContent = len;
    uProg.style.width = `${Math.min(100, Math.round((len / 250) * 100))}%`;
    uProg.style.background = len > 250 ? '#f43f5e' : len > 200 ? '#f59e0b' : '#0d9488';
    uCharBadge.className = `sakti-badge ${len > 250 ? 'sakti-badge-err' : len > 200 ? 'sakti-badge-warn' : 'sakti-badge-ok'}`;
  }

  function updateUOutput() {
    if (uManualMode) return;
    const cfg = curVar || curSpm;
    const txt = cfg.tpl(uFormData, uOmitChk.checked, uDateFmt.value);
    uResult.value = txt;
    updateCharUI(txt.length);
  }

  function buildUForm() {
    uForm.innerHTML = '';
    uFormData = {};
    const cfg = curVar || curSpm;
    (cfg.fields || []).forEach((f) => {
      const w = document.createElement('div');
      if (f.id === 'uraianKontrak' || f.id === 'uraian' || f.id === 'jenis') w.className = 'sakti-span-2';
      const lbl = document.createElement('label');
      lbl.className = 'sakti-label';
      lbl.textContent = f.label;
      let inp;
      if (f.type === 'select' || f.type === 'month') {
        inp = document.createElement('select');
        inp.className = 'sakti-select';
        const opts = f.type === 'month' ? MONTHS_FULL : f.options;
        opts.forEach((ov) => {
          const o = document.createElement('option');
          o.value = ov;
          o.textContent = ov;
          if (f.def === ov) o.selected = true;
          inp.appendChild(o);
        });
        uFormData[f.id] = f.def || opts[0];
      } else {
        inp = document.createElement('input');
        inp.className = 'sakti-input';
        inp.type = f.type || 'text';
        if (f.ph) inp.placeholder = f.ph;
        if (f.def !== undefined) inp.value = f.def;
        uFormData[f.id] = f.def ?? '';
      }
      inp.id = 'uf_' + f.id;
      const onChg = (e) => {
        uFormData[f.id] = e.target.value;
        uManualMode = false;
        updateUOutput();
      };
      inp.addEventListener('input', onChg);
      inp.addEventListener('change', onChg);
      w.appendChild(lbl);
      w.appendChild(inp);
      uForm.appendChild(w);
    });
    updateUOutput();
  }

  function renderFavs() {
    uFavWrap.innerHTML = '';
    favSpms.forEach((fid) => {
      const it = SPM_DB.find((x) => x.id === fid);
      if (!it) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sakti-chip fav';
      b.innerHTML = `${renderIcon('Star', { size: 11 })}<span>${it.id}</span>`;
      b.addEventListener('click', () => {
        curSpm = it;
        curVar = it.variants ? it.variants[0] : null;
        uSelect.value = it.id;
        uManualMode = false;
        renderUVar();
        buildUForm();
      });
      uFavWrap.appendChild(b);
    });
  }

  function applyExtractedToUForm(ex, sourceLabel = 'dokumen') {
    if (curSpm.id !== '111' && (ex.nomorBA || ex.nomorBAP || ex.uraianKontrak || ex.nomorJUM || ex.nomorJP)) {
      curSpm = SPM_DB[0];
      curVar = ex.nomorJUM ? curSpm.variants[1] : ex.nomorJP ? curSpm.variants[2] : curSpm.variants[0];
      uSelect.value = '111';
      renderUVar();
      buildUForm();
    } else if (curSpm.id === '111' && ex.nomorJUM && curVar?.id !== '111_um') {
      curVar = curSpm.variants[1];
      renderUVar();
      buildUForm();
    } else if (curSpm.id === '111' && ex.nomorJP && curVar?.id !== '111_retensi') {
      curVar = curSpm.variants[2];
      renderUVar();
      buildUForm();
    }

    const map = {
      uraianKontrak: ex.uraianKontrak,
      uraian: ex.uraian,
      jenisBA: ex.jenisBA,
      nomorBA: ex.nomorBA,
      tglBA: parseIndoDateToISO(ex.tglBA) || ex.tglBA,
      nomorBAP: ex.nomorBAP,
      tglBAP: parseIndoDateToISO(ex.tglBAP) || ex.tglBAP,
      nomorJUM: ex.nomorJUM,
      tglJUM: parseIndoDateToISO(ex.tglJUM) || ex.tglJUM,
      nomorJP: ex.nomorJP,
      tglJP: parseIndoDateToISO(ex.tglJP) || ex.tglJP,
      nomorBukti: ex.nomorBukti,
      tglBukti: parseIndoDateToISO(ex.tglBukti) || ex.tglBukti,
      nomorDasar: ex.nomorDasar,
      tglDasar: parseIndoDateToISO(ex.tglDasar) || ex.tglDasar,
    };

    let cnt = 0;
    for (const [k, v] of Object.entries(map)) {
      if (!v) continue;
      const el = $('uf_' + k);
      if (el) {
        el.value = v;
        uFormData[k] = v;
        cnt++;
      }
    }
    uManualMode = false;
    updateUOutput();
    ctx.showToast(
      cnt > 0
        ? `Berhasil mengisi ${cnt} kolom dari ${sourceLabel}!`
        : `Teks terbaca, namun belum ada pola BAST/BAP yang cocok.`,
      cnt > 0 ? 'ok' : 'warn'
    );
    return cnt;
  }

  // Sub-mode switcher (PDF Offline / OCR Gemini / Teks Paste)
  rootEl.querySelectorAll('input[name="uExtractMode"]').forEach((r) => {
    r.addEventListener('change', () => {
      const val = rootEl.querySelector('input[name="uExtractMode"]:checked').value;
      $('uModePdf').classList.toggle('hidden', val !== 'PDF');
      $('uModeOcr').classList.toggle('hidden', val !== 'OCR');
      $('uModeRaw').classList.toggle('hidden', val !== 'RAW');
    });
  });

  // Offline PDF extraction handler
  async function handlePdfFile(file) {
    if (!file) return;
    const loadingEl = $('pdfLoading');
    const loadingText = $('pdfLoadingText');
    const resBox = $('pdfResultBox');
    const resBanner = $('pdfResultBanner');
    const snippet = $('pdfSnippet');

    loadingEl.classList.remove('hidden');
    resBox.classList.add('hidden');
    loadingText.textContent = `Membaca ${file.name} secara offline...`;

    try {
      const { text, pageCount } = await extractPdfTextOffline(file, ({ page, total }) => {
        loadingText.textContent = `Mengekstrak teks halaman ${page} / ${total}...`;
      });

      if (!text || text.length < 10) {
        resBox.classList.remove('hidden');
        resBanner.className = 'sakti-alert sakti-alert-warn';
        resBanner.innerHTML = `${renderIcon('AlertTriangle', { size: 15 })}<div><strong>PDF berupa gambar scan.</strong> Tidak ditemukan lapisan teks. Gunakan mode <strong>OCR Gambar (Gemini)</strong> untuk dokumen hasil scan.</div>`;
        snippet.textContent = '(Tidak ada lapisan teks terdeteksi)';
        ctx.showToast('PDF ini tampak berupa scan gambar. Gunakan mode OCR Gambar.', 'warn', 3500);
        return;
      }

      const parsed = parseDocumentTextToFields(text);
      const filled = applyExtractedToUForm(parsed, `PDF "${file.name}" (${pageCount} hal.)`);

      resBox.classList.remove('hidden');
      resBanner.className = `sakti-alert ${filled > 0 ? 'sakti-alert-ok' : 'sakti-alert-info'}`;
      resBanner.innerHTML = `${renderIcon(filled > 0 ? 'CheckCircle2' : 'Info', { size: 15 })}<div><strong>${file.name}</strong> (${pageCount} hal.) — ${filled} kolom otomatis terisi offline.</div>`;
      snippet.textContent = text.slice(0, 700) + (text.length > 700 ? '...' : '');
    } catch (err) {
      resBox.classList.remove('hidden');
      resBanner.className = 'sakti-alert sakti-alert-err';
      resBanner.innerHTML = `${renderIcon('XCircle', { size: 15 })}<div>Gagal membaca PDF: ${err.message}</div>`;
      ctx.showToast(`Gagal ekstraksi PDF: ${err.message}`, 'err');
    } finally {
      loadingEl.classList.add('hidden');
    }
  }

  $('pdfFile').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handlePdfFile(file);
    e.target.value = '';
  });

  const pdfDropzone = $('pdfDropzone');
  ['dragenter', 'dragover'].forEach((ev) =>
    pdfDropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      pdfDropzone.classList.add('dragover');
    })
  );
  ['dragleave', 'drop'].forEach((ev) =>
    pdfDropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      pdfDropzone.classList.remove('dragover');
    })
  );
  pdfDropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file && (/\.pdf$/i.test(file.name) || file.type === 'application/pdf')) {
      handlePdfFile(file);
    } else if (file && file.type.startsWith('image/')) {
      rootEl.querySelector('input[name="uExtractMode"][value="OCR"]').click();
      loadOcrFile(file);
    }
  });

  // Multi-image OCR (Ctrl+V + Gemini Vision)
  const ocrPrevWrap = $('ocrPrevWrap');
  const btnClearOcr = $('btnClearOcr');

  function renderOcrThumbs() {
    ocrPrevWrap.innerHTML = '';
    btnClearOcr.classList.toggle('hidden', ocrImages.length === 0);
    ocrImages.forEach((im, idx) => {
      const box = document.createElement('div');
      box.style.cssText = 'position:relative;display:inline-block;';
      box.innerHTML = `
        <img src="${im.dataUrl}" style="height:62px;border-radius:7px;border:1px solid var(--border-strong);object-fit:cover;">
        <button type="button" data-rm="${idx}" style="position:absolute;top:-5px;right:-5px;background:#f43f5e;color:#fff;border:none;border-radius:999px;width:18px;height:18px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:11px;font-weight:700;">×</button>
      `;
      box.querySelector('[data-rm]').addEventListener('click', () => {
        ocrImages.splice(idx, 1);
        renderOcrThumbs();
      });
      ocrPrevWrap.appendChild(box);
    });
  }

  function loadOcrFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const r = new FileReader();
    r.onload = () => {
      ocrImages.push({ mime: file.type, data: r.result.split(',')[1], dataUrl: r.result });
      renderOcrThumbs();
      ctx.showToast(`${ocrImages.length} gambar OCR siap diekstrak!`, 'info');
    };
    r.readAsDataURL(file);
  }

  btnClearOcr.addEventListener('click', () => {
    ocrImages = [];
    renderOcrThumbs();
  });

  $('ocrFile').addEventListener('change', (e) => {
    Array.from(e.target.files || []).forEach(loadOcrFile);
    e.target.value = '';
  });

  document.addEventListener('paste', (e) => {
    if (!ctx.isPanelOpen()) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const it of items) {
      if (it.type.startsWith('image/')) {
        rootEl.querySelector('input[name="uExtractMode"][value="OCR"]').click();
        loadOcrFile(it.getAsFile());
        e.preventDefault();
      }
    }
  });

  $('btnRunOcr').addEventListener('click', async () => {
    if (!ocrImages.length) {
      return ctx.showToast('Paste screenshot (Ctrl+V) atau unggah gambar dulu.', 'warn');
    }
    const cfg = await storageGet(['geminiApiKey', 'geminiModel']);
    const apiKey = (cfg.geminiApiKey || '').trim();
    if (!apiKey) {
      ctx.switchTab('TAB_CFG');
      return ctx.showToast('Isi Gemini API Key di tab Setelan terlebih dahulu.', 'warn');
    }
    const modelName = (cfg.geminiModel || 'gemini-3.5-flash-lite').trim();
    const btn = $('btnRunOcr');
    const ocrLoading = $('ocrLoading');
    $('ocrLoadingText').textContent = `Membaca ${ocrImages.length} gambar via ${modelName}...`;
    btn.disabled = true;
    ocrLoading.classList.remove('hidden');

    const prompt =
      'Gabungkan informasi dari seluruh gambar dokumen pengadaan (BAST/BAPP/BAP/Jaminan/Kontrak) ini ke JSON murni tanpa markdown: {"uraianKontrak":"","jenisBA":"BAST/BAPP","nomorBA":"","tglBA":"YYYY-MM-DD","nomorBAP":"","tglBAP":"YYYY-MM-DD","nomorJUM":"","tglJUM":"YYYY-MM-DD","nomorJP":"","tglJP":"YYYY-MM-DD"}';
    const parts = [
      { text: prompt },
      ...ocrImages.map((im) => ({ inline_data: { mime_type: im.mime, data: im.data } })),
    ];

    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
          }),
        }
      );
      if (!resp.ok) {
        const e = await resp.json().catch(() => ({}));
        throw new Error(e?.error?.message || `HTTP ${resp.status}`);
      }
      const data = await resp.json();
      const parsed = JSON.parse(data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}');
      applyExtractedToUForm(parsed, `${ocrImages.length} gambar OCR`);
    } catch (err) {
      ctx.showToast(`Gagal OCR: ${err.message}`, 'err');
    } finally {
      btn.disabled = false;
      ocrLoading.classList.add('hidden');
    }
  });

  // Raw text parser
  $('btnParseRaw').addEventListener('click', () => {
    const raw = ($('txtRaw').value || '').trim();
    if (!raw) return ctx.showToast('Tempel teks terlebih dahulu.', 'warn');
    const parsed = parseDocumentTextToFields(raw);
    applyExtractedToUForm(parsed, 'teks tempel');
  });

  // Form events
  uSearch.addEventListener('input', (e) => {
    populateUSelect(e.target.value);
    renderUVar();
    buildUForm();
  });
  uSelect.addEventListener('change', (e) => {
    const f = SPM_DB.find((x) => x.id === e.target.value);
    if (f) {
      curSpm = f;
      curVar = f.variants ? f.variants[0] : null;
      uManualMode = false;
      renderUVar();
      buildUForm();
    }
  });
  uDateFmt.addEventListener('change', () => {
    uManualMode = false;
    updateUOutput();
  });
  uOmitChk.addEventListener('change', () => {
    uManualMode = false;
    updateUOutput();
  });
  $('uBtnReset').addEventListener('click', () => {
    uManualMode = false;
    buildUForm();
    ctx.showToast('Form Uraian direset.', 'info', 1600);
  });
  $('uManual').addEventListener('change', (e) => {
    uResult.readOnly = !e.target.checked;
  });
  uResult.addEventListener('input', () => {
    uManualMode = true;
    updateCharUI(uResult.value.length);
  });
  $('uUpper').addEventListener('click', () => {
    uResult.value = uResult.value.toUpperCase();
    uManualMode = true;
    updateCharUI(uResult.value.length);
  });
  $('uCompress').addEventListener('click', () => {
    let t = uResult.value;
    [
      ['Pembayaran Belanja', 'Pemb. Bel.'],
      ['Pembayaran', 'Pemb.'],
      ['Belanja', 'Bel.'],
      ['berupa', 'brp'],
      ['sesuai', 'ses.'],
      ['Nomor', 'No.'],
      ['Tanggal', 'Tgl.'],
      ['bulan', 'bln'],
      ['tahun', 'thn'],
      ['untuk', 'utk'],
      ['Pegawai', 'Peg.'],
      ['Jaminan Pemeliharaan', 'Jampel'],
      ['Jaminan Uang Muka', 'JUM'],
      ['Perjalanan Dinas', 'Perjadin'],
    ].forEach(([a, b]) => {
      t = t.replace(new RegExp(`\\b${a}\\b`, 'gi'), b);
    });
    uResult.value = t;
    uManualMode = true;
    updateCharUI(t.length);
    ctx.showToast(`Diringkas menjadi ${t.length}/250 karakter!`, t.length <= 250 ? 'ok' : 'warn');
  });

  $('uCopy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(uResult.value);
      ctx.showToast('Uraian SPM disalin ke clipboard!', 'ok');
    } catch {
      ctx.showToast('Gagal mengakses clipboard.', 'err');
    }
  });

  $('uFill').addEventListener('click', async () => {
    const res = await ctx.pageBridge.run('FILL_URAIAN', { text: uResult.value });
    ctx.showToast(res?.message || 'Gagal mengisi form SAKTI.', res?.ok ? 'ok' : 'warn');
  });

  $('uBtnPin').addEventListener('click', async () => {
    const id = curSpm.id;
    if (favSpms.includes(id)) favSpms = favSpms.filter((x) => x !== id);
    else favSpms.push(id);
    await storageSet({ favSpms });
    renderFavs();
    ctx.showToast(favSpms.includes(id) ? `Kode ${id} disematkan ke Favorit!` : `Kode ${id} dihapus dari Favorit.`, 'info');
  });

  const saved = await storageGet(['favSpms']);
  if (Array.isArray(saved.favSpms)) favSpms = saved.favSpms;

  populateUSelect('');
  renderUVar();
  buildUForm();
  renderFavs();
}
