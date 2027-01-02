import { TAX_SCHEMES } from '@src/modules/pajak.js';
import { fmtCurrency, fmtNum, parseDigits } from '@src/utils/dom.js';
import { renderIcon } from '@src/utils/icons.js';

export function mountPajakPage(rootEl, ctx) {
  rootEl.innerHTML = `
    <div class="web-kpi-grid-3">
      <div class="sakti-kpi-card">
        <span class="sakti-kpi-label">Bruto Tagihan</span>
        <span class="sakti-kpi-value" id="tSumBruto">Rp 0</span>
        <span class="sakti-kpi-sub">Nilai kwitansi / kontrak</span>
      </div>
      <div class="sakti-kpi-card">
        <span class="sakti-kpi-label">Total Pajak Dipungut</span>
        <span class="sakti-kpi-value" id="tSumPajak" style="color:var(--rose-dot);">Rp 0</span>
        <span class="sakti-kpi-sub" id="tSumPajakSub">PPN + PPh</span>
      </div>
      <div class="sakti-kpi-card accent">
        <span class="sakti-kpi-label">Netto Ditransfer</span>
        <span class="sakti-kpi-value" id="tSumNetto">Rp 0</span>
        <span class="sakti-kpi-sub">Diterima rekanan / penyedia</span>
      </div>
    </div>

    <div class="web-grid-even">
      <div class="sakti-card">
        <div class="sakti-card-header">
          <div class="sakti-card-title">${renderIcon('Calculator', { size: 16 })}<span>1. Input Nilai &amp; Skema Pajak (DPP 11/12)</span></div>
          <span class="sakti-badge sakti-badge-info">UU HPP &amp; PMK 59/2022</span>
        </div>

        <label class="sakti-label">Nilai Transaksi / Kwitansi (Rp)</label>
        <input type="text" id="tBruto" class="sakti-input sakti-mono" placeholder="Contoh: 22.200.000" style="font-weight:700;font-size:15px;padding:10px 12px;margin-bottom:12px;">

        <label class="sakti-label">Perlakuan PPN</label>
        <div class="sakti-segmented" style="margin-bottom:12px;">
          <label><input type="radio" name="tPpnMode" value="INCLUDE" checked> Termasuk PPN</label>
          <label><input type="radio" name="tPpnMode" value="EXCLUDE"> Belum PPN</label>
          <label><input type="radio" name="tPpnMode" value="NON_PPN"> Non-PKP</label>
        </div>

        <label class="sakti-label">Jenis Belanja &amp; Tarif PPh</label>
        <select id="tJenis" class="sakti-select" style="margin-bottom:10px;">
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

        <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--text-secondary);cursor:pointer;">
          <input type="checkbox" id="tNonNpwp" style="accent-color:var(--accent-teal);"> Non-NPWP (+100% tarif PPh 22/23)
        </label>

        <div class="sakti-chip-group" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border-hairline);">
          <span style="font-size:11px;color:var(--text-muted);align-self:center;">Contoh cepat:</span>
          <button type="button" class="sakti-chip" data-preset="1500000">1,5 Jt</button>
          <button type="button" class="sakti-chip" data-preset="11100000">11,1 Jt</button>
          <button type="button" class="sakti-chip" data-preset="45500000">45,5 Jt</button>
          <button type="button" class="sakti-chip" data-preset="125000000">125 Jt</button>
        </div>
      </div>

      <div class="web-col-stack">
        <div class="sakti-card">
          <div class="sakti-card-header">
            <div class="sakti-card-title">${renderIcon('FileSpreadsheet', { size: 16 })}<span>2. Rincian Potongan &amp; Kode Akun BAS</span></div>
          </div>
          <table class="sakti-table">
            <tbody>
              <tr>
                <td>DPP Murni (100/111)</td>
                <td style="text-align:right;">
                  <span id="tDpp" class="sakti-mono" style="font-weight:700;font-size:13px;">0</span>
                  <button type="button" class="sakti-btn sakti-btn-ghost sakti-btn-xs" data-tcopy="tDpp" style="margin-left:6px;">${renderIcon('Copy', { size: 12 })}Salin</button>
                </td>
              </tr>
              <tr>
                <td>DPP Nilai Lain (11/12)</td>
                <td style="text-align:right;">
                  <span id="tDppLain" class="sakti-mono" style="font-weight:700;font-size:13px;">0</span>
                  <button type="button" class="sakti-btn sakti-btn-ghost sakti-btn-xs" data-tcopy="tDppLain" style="margin-left:6px;">${renderIcon('Copy', { size: 12 })}Salin</button>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>PPN (12% × 11/12)</strong>
                  <span class="sakti-badge sakti-badge-info" style="margin-left:6px;">411211-100</span>
                </td>
                <td style="text-align:right;">
                  <span id="tPpn" class="sakti-mono" style="font-weight:700;font-size:13px;color:var(--sky-dot);">0</span>
                  <button type="button" class="sakti-btn sakti-btn-ghost sakti-btn-xs" data-tcopy="tPpn" style="margin-left:6px;">${renderIcon('Copy', { size: 12 })}Salin</button>
                </td>
              </tr>
              <tr>
                <td>
                  <strong id="tLblPph">PPh 22 (1,5%)</strong>
                  <span id="tAkunPph" class="sakti-badge sakti-badge-warn" style="margin-left:6px;">411122-100</span>
                </td>
                <td style="text-align:right;">
                  <span id="tPph" class="sakti-mono" style="font-weight:700;font-size:13px;color:var(--rose-dot);">0</span>
                  <button type="button" class="sakti-btn sakti-btn-ghost sakti-btn-xs" data-tcopy="tPph" style="margin-left:6px;">${renderIcon('Copy', { size: 12 })}Salin</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div id="tAlert" class="sakti-alert sakti-alert-info">
          ${renderIcon('Info', { size: 16 })}
          <span>Masukkan nilai transaksi untuk menghitung DPP Nilai Lain (11/12), PPN, PPh, dan Netto transfer.</span>
        </div>
      </div>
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
    let kind = 'info';
    if (raw > 0) {
      if (mode !== 'NON_PPN' && bruto <= 2000000) {
        kind = 'warn';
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
    alertEl.className = `sakti-alert sakti-alert-${msgs.length ? kind : raw > 0 ? 'ok' : 'info'}`;
    alertEl.innerHTML = `${renderIcon(msgs.length ? 'AlertTriangle' : raw > 0 ? 'CheckCircle2' : 'Info', { size: 16 })}<span>${
      msgs.length
        ? msgs.join(' ')
        : raw > 0
          ? 'Perhitungan tervalidasi sesuai UU HPP (DPP 11/12) & PMK 59/2022.'
          : 'Masukkan nilai transaksi untuk menghitung DPP Nilai Lain (11/12), PPN, PPh, dan Netto transfer.'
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
  rootEl.querySelectorAll('[data-preset]').forEach((btn) =>
    btn.addEventListener('click', () => {
      $('tBruto').value = fmtNum(parseInt(btn.getAttribute('data-preset'), 10));
      calcTax();
    })
  );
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

  calcTax();
}
