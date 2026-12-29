import { fmtCurrency, fmtNum, parseDigits } from '../utils/dom.js';
import { renderIcon } from '../utils/icons.js';

export const TAX_SCHEMES = {
  PPH22_BARANG: { name: 'PPh 22', rate: 0.015, akun: '411122-100', dbl: true },
  PPH23_JASA: { name: 'PPh 23', rate: 0.02, akun: '411124-100', dbl: true },
  PPH21_PNS_GOL3: { name: 'PPh 21 Gol. III', rate: 0.05, akun: '411121-402', dbl: false },
  PPH21_PNS_GOL4: { name: 'PPh 21 Gol. IV', rate: 0.15, akun: '411121-402', dbl: false },
  PPH21_NON_PNS: { name: 'PPh 21 Non-PNS', rate: 0.025, akun: '411121-100', dbl: false },
  KONSTRUKSI_KECIL: { name: 'Konstruksi Kecil', rate: 0.0175, akun: '411128-409', dbl: false },
  KONSTRUKSI_MENENGAH: { name: 'Konstruksi Men/Besar', rate: 0.0265, akun: '411128-409', dbl: false },
  KONSTRUKSI_NON_KUAL: { name: 'Konstruksi Non-SBU', rate: 0.04, akun: '411128-409', dbl: false },
  KONSTRUKSI_KONSULTAN: { name: 'Konsultansi Konstr.', rate: 0.035, akun: '411128-409', dbl: false },
  BEBAS_PPH: { name: 'Tanpa PPh', rate: 0, akun: '-', dbl: false },
};

export function initPajak(rootEl, ctx) {
  rootEl.innerHTML = `
    <!-- KPI Stat Cards Strip -->
    <div class="sakti-kpi-grid">
      <div class="sakti-kpi-card">
        <span class="sakti-kpi-label">Bruto Tagihan</span>
        <span class="sakti-kpi-value" id="tSumBruto">Rp 0</span>
        <span class="sakti-kpi-sub">Nilai kwitansi</span>
      </div>
      <div class="sakti-kpi-card">
        <span class="sakti-kpi-label">Total Pajak</span>
        <span class="sakti-kpi-value" id="tSumPajak" style="color:var(--rose-dot);">Rp 0</span>
        <span class="sakti-kpi-sub" id="tSumPajakSub">PPN + PPh</span>
      </div>
      <div class="sakti-kpi-card accent">
        <span class="sakti-kpi-label">Netto Transfer</span>
        <span class="sakti-kpi-value" id="tSumNetto">Rp 0</span>
        <span class="sakti-kpi-sub">Diterima rekanan</span>
      </div>
    </div>

    <!-- Card 1: Input Nilai & Skema -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('Calculator', { size: 15 })}<span>1. Nilai &amp; Objek Pajak (DPP 11/12)</span></div>
        <span class="sakti-badge sakti-badge-info">UU HPP</span>
      </div>

      <label class="sakti-label">Nilai Transaksi / Kwitansi (Rp)</label>
      <div style="display:flex;gap:6px;margin-bottom:10px;">
        <input type="text" id="tBruto" class="sakti-input sakti-mono" placeholder="Contoh: 11.100.000" style="font-weight:700;font-size:13px;">
        <button type="button" id="tGrab" class="sakti-btn sakti-btn-secondary" style="flex-shrink:0;">
          ${renderIcon('ScanSearch', { size: 14 })}Ambil Layar
        </button>
      </div>

      <label class="sakti-label">Perlakuan PPN</label>
      <div class="sakti-segmented" style="margin-bottom:10px;">
        <label><input type="radio" name="tPpnMode" value="INCLUDE" checked> Termasuk PPN</label>
        <label><input type="radio" name="tPpnMode" value="EXCLUDE"> Belum PPN</label>
        <label><input type="radio" name="tPpnMode" value="NON_PPN"> Non-PKP</label>
      </div>

      <label class="sakti-label">Jenis Belanja &amp; Tarif PPh</label>
      <select id="tJenis" class="sakti-select" style="margin-bottom:9px;">
        <option value="PPH22_BARANG">Pengadaan Barang (PPh 22 - 1,5%)</option>
        <option value="PPH23_JASA">Jasa Lainnya / Sewa / Katering (PPh 23 - 2%)</option>
        <option value="PPH21_PNS_GOL3">Honorarium PNS Gol. III (PPh 21 - 5%)</option>
        <option value="PPH21_PNS_GOL4">Honorarium PNS Gol. IV (PPh 21 - 15%)</option>
        <option value="PPH21_NON_PNS">Jasa Non-PNS (PPh 21 - 2,5%)</option>
        <option value="KONSTRUKSI_KECIL">Konstruksi Kecil (PP 9/2022 - 1,75%)</option>
        <option value="KONSTRUKSI_MENENGAH">Konstruksi Menengah/Besar (PP 9/2022 - 2,65%)</option>
        <option value="KONSTRUKSI_NON_KUAL">Konstruksi Non-SBU (PP 9/2022 - 4%)</option>
        <option value="KONSTRUKSI_KONSULTAN">Konsultansi Konstruksi (PP 9/2022 - 3,5%)</option>
        <option value="BEBAS_PPH">Tanpa Potongan PPh</option>
      </select>

      <label style="display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;color:var(--text-secondary);cursor:pointer;">
        <input type="checkbox" id="tNonNpwp" style="accent-color:var(--accent-teal);"> Non-NPWP (+100% tarif PPh 22/23)
      </label>
    </div>

    <!-- Card 2: Rincian Potongan & Akun BAS -->
    <div class="sakti-card">
      <div class="sakti-card-header">
        <div class="sakti-card-title">${renderIcon('FileSpreadsheet', { size: 15 })}<span>2. Rincian Potongan &amp; Akun Setoran BAS</span></div>
      </div>
      <table class="sakti-table">
        <tbody>
          <tr>
            <td>DPP Murni</td>
            <td style="text-align:right;">
              <span id="tDpp" class="sakti-mono" style="font-weight:700;">0</span>
              <button type="button" class="sakti-btn sakti-btn-ghost sakti-btn-xs" data-tcopy="tDpp" style="margin-left:6px;">${renderIcon('Copy', { size: 11 })}</button>
            </td>
          </tr>
          <tr>
            <td>DPP Nilai Lain (11/12)</td>
            <td style="text-align:right;">
              <span id="tDppLain" class="sakti-mono" style="font-weight:700;">0</span>
              <button type="button" class="sakti-btn sakti-btn-ghost sakti-btn-xs" data-tcopy="tDppLain" style="margin-left:6px;">${renderIcon('Copy', { size: 11 })}</button>
            </td>
          </tr>
          <tr>
            <td>
              <strong>PPN (12% × 11/12)</strong>
              <span class="sakti-badge sakti-badge-info" style="margin-left:4px;">411211-100</span>
            </td>
            <td style="text-align:right;">
              <span id="tPpn" class="sakti-mono" style="font-weight:700;color:var(--sky-dot);">0</span>
              <button type="button" class="sakti-btn sakti-btn-ghost sakti-btn-xs" data-tcopy="tPpn" style="margin-left:6px;">${renderIcon('Copy', { size: 11 })}</button>
            </td>
          </tr>
          <tr>
            <td>
              <strong id="tLblPph">PPh 22 (1,5%)</strong>
              <span id="tAkunPph" class="sakti-badge sakti-badge-warn" style="margin-left:4px;">411122-100</span>
            </td>
            <td style="text-align:right;">
              <span id="tPph" class="sakti-mono" style="font-weight:700;color:var(--rose-dot);">0</span>
              <button type="button" class="sakti-btn sakti-btn-ghost sakti-btn-xs" data-tcopy="tPph" style="margin-left:6px;">${renderIcon('Copy', { size: 11 })}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div id="tAlert" class="sakti-alert sakti-alert-info">
      ${renderIcon('Info', { size: 15 })}
      <span>Masukkan nilai transaksi atau klik "Ambil Layar" untuk sinkronisasi otomatis.</span>
    </div>
  `;

  const $ = (id) => rootEl.querySelector(`#${id}`);

  function calcTax() {
    const raw = parseDigits($('tBruto').value);
    const mode = rootEl.querySelector('input[name="tPpnMode"]:checked').value;
    const skKey = $('tJenis').value;
    const sk = TAX_SCHEMES[skKey];
    const nonNpwp = $('tNonNpwp').checked;

    let dpp = raw;
    let ppn = 0;
    let bruto = raw;
    if (mode === 'INCLUDE') {
      dpp = Math.round(raw / 1.11);
      ppn = raw - dpp;
    } else if (mode === 'EXCLUDE') {
      ppn = Math.round(dpp * 0.11);
      bruto = dpp + ppn;
    }

    const dppLain = Math.round((11 / 12) * dpp);
    const rate = sk.rate * (nonNpwp && sk.dbl ? 2 : 1);
    let pph = Math.round(dpp * rate);

    const msgs = [];
    let alertKind = 'info';
    if (raw > 0) {
      if (mode !== 'NON_PPN' && bruto <= 2000000) {
        alertKind = 'warn';
        msgs.push('Nilai ≤ Rp 2.000.000 (termasuk PPN): PPN dipungut langsung oleh PKP Rekanan.');
      }
      if (skKey === 'PPH22_BARANG' && dpp <= 2000000) {
        pph = 0;
        msgs.push('Belanja barang ≤ Rp 2.000.000: dikecualikan dari pemungutan PPh Pasal 22.');
      }
    }

    const totalPajak = ppn + pph;
    const netto = Math.max(0, bruto - totalPajak);

    $('tDpp').textContent = fmtNum(dpp);
    $('tDppLain').textContent = fmtNum(dppLain);
    $('tPpn').textContent = fmtNum(ppn);
    $('tPph').textContent = fmtNum(pph);
    $('tLblPph').textContent = `${sk.name} (${(rate * 100).toFixed(2).replace(/\.00$/, '')}%)`;
    $('tAkunPph').textContent = sk.akun;

    $('tSumBruto').textContent = fmtCurrency(bruto);
    $('tSumPajak').textContent = fmtCurrency(totalPajak);
    $('tSumPajakSub').textContent = raw > 0 ? `PPN ${fmtNum(ppn)} • PPh ${fmtNum(pph)}` : 'PPN + PPh';
    $('tSumNetto').textContent = fmtCurrency(netto);

    const alertEl = $('tAlert');
    alertEl.className = `sakti-alert sakti-alert-${msgs.length ? alertKind : raw > 0 ? 'ok' : 'info'}`;
    alertEl.innerHTML = `${renderIcon(msgs.length ? 'AlertTriangle' : raw > 0 ? 'CheckCircle2' : 'Info', { size: 15 })}<span>${
      msgs.length
        ? msgs.join(' ')
        : raw > 0
          ? 'Perhitungan tervalidasi sesuai UU HPP (DPP 11/12) & PMK 59/2022.'
          : 'Masukkan nilai transaksi atau klik "Ambil Layar" untuk sinkronisasi otomatis.'
    }</span>`;
  }

  $('tBruto').addEventListener('input', (e) => {
    const n = parseDigits(e.target.value);
    e.target.value = n ? fmtNum(n) : '';
    calcTax();
  });

  rootEl.querySelectorAll('input[name="tPpnMode"]').forEach((r) => r.addEventListener('change', calcTax));
  $('tJenis').addEventListener('change', calcTax);
  $('tNonNpwp').addEventListener('change', calcTax);

  rootEl.querySelectorAll('[data-tcopy]').forEach((b) =>
    b.addEventListener('click', async () => {
      const val = parseDigits($(b.getAttribute('data-tcopy')).textContent);
      try {
        await navigator.clipboard.writeText(String(val));
        ctx.showToast(`Nominal ${fmtNum(val)} disalin!`, 'ok');
      } catch {
        ctx.showToast('Gagal menyalin ke clipboard.', 'err');
      }
    })
  );

  $('tGrab').addEventListener('click', async () => {
    const res = await ctx.pageBridge.run('GRAB_TAX_NOMINAL');
    if (res?.ok && res.value > 0) {
      $('tBruto').value = fmtNum(res.value);
      calcTax();
      ctx.showToast(`Nilai ${fmtCurrency(res.value)} diambil dari layar SAKTI.`, 'ok');
    } else {
      ctx.showToast('Nominal tidak ditemukan di halaman SAKTI saat ini.', 'warn');
    }
  });

  calcTax();

  return {
    syncNominal(val) {
      const n = parseDigits(val);
      if (n > 0) {
        $('tBruto').value = fmtNum(n);
        calcTax();
      }
    },
  };
}
