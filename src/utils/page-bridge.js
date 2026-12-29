import {
  clearHighlights,
  clickSkipAndWaitOnPage,
  detectBulkColsOnPage,
  fillUraianOnPage,
  getPbTableOnPage,
  grabTaxNominalOnPage,
  grabVisibleTableLinesOnPage,
  isVisibleOnPage,
  markDuplicateOnPage,
  parseSaktiDateDDMMYYYY,
  scanCurrentSaktiScreen,
  sleep,
} from './dom.js';
import { sendRuntimeMessage } from './storage.js';

/**
 * Execute a page-level command directly on the current document (content script context).
 */
export async function executePageCommandLocally(cmd, payload = {}, hostEl = null) {
  switch (cmd) {
    case 'FILL_URAIAN':
      return fillUraianOnPage(payload.text || '', hostEl);

    case 'GRAB_TAX_NOMINAL':
      return grabTaxNominalOnPage(hostEl);

    case 'SCAN_ONE':
      return scanCurrentSaktiScreen(hostEl, payload.defaultTglSpmIso || '');

    case 'CLEAR_HL':
      clearHighlights();
      return { ok: true };

    case 'MARK_DUPLICATE':
      markDuplicateOnPage(hostEl);
      return { ok: true };

    case 'CLICK_SKIP_AND_WAIT':
      return clickSkipAndWaitOnPage(payload.beforeNoSpm || '', hostEl);

    case 'GRAB_TABLE_LINES':
      return grabVisibleTableLinesOnPage(hostEl);

    case 'BULK_GET_PAGE_ROWS': {
      const cols = detectBulkColsOnPage(hostEl);
      const rows = Array.from(document.querySelectorAll('tr.ui-selectable-row')).filter((r) =>
        isVisibleOnPage(r, hostEl)
      );
      const data = rows.map((row, idx) => {
        const cells = Array.from(row.querySelectorAll('td')).map((td) => (td.innerText || '').trim());
        return {
          index: idx,
          nomor: cells[cols.nomor] || `Baris ${idx + 1}`,
          tglIso: parseSaktiDateDDMMYYYY(cells[cols.tanggal] || ''),
          jKode: cells[cols.kode] || '',
          jDesc: cells[cols.desc] || '',
        };
      });
      const nextBtn = document.querySelector('.ui-paginator-next');
      const hasNext = Boolean(nextBtn && !nextBtn.classList.contains('ui-state-disabled'));
      return { mode: cols.mode, rows: data, hasNext };
    }

    case 'BULK_DOWNLOAD_ROW': {
      const rows = Array.from(document.querySelectorAll('tr.ui-selectable-row')).filter((r) =>
        isVisibleOnPage(r, hostEl)
      );
      const row = rows[payload.index];
      if (!row) return { ok: false };
      row.click();
      await sleep(550);
      const uBtn =
        document.querySelector('button[label="Unduh"]') ||
        Array.from(document.querySelectorAll('button')).find(
          (b) => isVisibleOnPage(b, hostEl) && (b.innerText || '').trim().toLowerCase() === 'unduh'
        );
      if (uBtn && !uBtn.disabled) {
        if (payload.autoRename && payload.filename) {
          await sendRuntimeMessage({ action: 'SET_NEXT_DOWNLOAD_NAME', filename: payload.filename });
        }
        uBtn.click();
        return { ok: true };
      }
      return { ok: false };
    }

    case 'CLICK_PAGINATOR_NEXT': {
      const prevRows = Array.from(document.querySelectorAll('tr.ui-selectable-row')).filter((r) =>
        isVisibleOnPage(r, hostEl)
      );
      const rowSig = (list) =>
        list
          .slice(0, 3)
          .map((r) => (r.innerText || '').trim().slice(0, 40))
          .join('|');
      const beforeSig = rowSig(prevRows);
      const nextBtn = document.querySelector('.ui-paginator-next');
      if (!nextBtn || nextBtn.classList.contains('ui-state-disabled')) {
        return { moved: false };
      }
      nextBtn.click();
      for (let t = 0; t < 24; t++) {
        await sleep(220);
        const curRows = Array.from(document.querySelectorAll('tr.ui-selectable-row')).filter((r) =>
          isVisibleOnPage(r, hostEl)
        );
        if (curRows.length && rowSig(curRows) !== beforeSig) {
          await sleep(250);
          return { moved: true };
        }
      }
      return { moved: false };
    }

    case 'PB_SCRAPE_PAGE': {
      const tbl = getPbTableOnPage(hostEl);
      if (!tbl) return { ok: false, headers: [], rows: [], hasNext: false };
      const headers = Array.from(tbl.querySelectorAll('thead th'))
        .map((th) => (th.innerText || '').trim())
        .filter(Boolean);
      const trs = Array.from(document.querySelectorAll('tr.ui-selectable-row')).filter((r) =>
        isVisibleOnPage(r, hostEl)
      );
      const rows = trs.map((tr) =>
        Array.from(tr.querySelectorAll('td')).map((td) => (td.innerText || '').replace(/\s+/g, ' ').trim())
      );
      const nextBtn = document.querySelector('.ui-paginator-next');
      const hasNext = Boolean(nextBtn && !nextBtn.classList.contains('ui-state-disabled'));
      return { ok: true, headers, rows, hasNext };
    }

    default:
      return { ok: false, error: `Unknown command: ${cmd}` };
  }
}

/**
 * Creates a bridge object used by all UI modules.
 * In content script mode, commands run locally; in side panel mode, commands proxy to active tab.
 */
export function createPageBridge({ mode = 'content', hostEl = null } = {}) {
  if (mode === 'content') {
    return {
      mode,
      run: (cmd, payload) => executePageCommandLocally(cmd, payload, hostEl),
    };
  }

  return {
    mode: 'sidepanel',
    async run(cmd, payload = {}) {
      if (typeof chrome === 'undefined' || !chrome?.tabs?.query) {
        return { ok: false, error: 'Chrome Tabs API tidak tersedia.' };
      }
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs?.[0];
      if (!tab?.id) {
        return { ok: false, error: 'Tidak ada tab SAKTI aktif yang ditemukan.' };
      }
      try {
        const res = await chrome.tabs.sendMessage(tab.id, {
          action: 'SAKTI_PAGE_BRIDGE',
          cmd,
          payload,
        });
        return res ?? { ok: false, error: 'Halaman SAKTI belum merespons.' };
      } catch {
        // Attempt lazy injection if on SAKTI domain
        if (tab.url && tab.url.includes('sakti.kemenkeu.go.id') && chrome.scripting?.executeScript) {
          try {
            await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
            await sleep(250);
            const res = await chrome.tabs.sendMessage(tab.id, {
              action: 'SAKTI_PAGE_BRIDGE',
              cmd,
              payload,
            });
            return res ?? { ok: false };
          } catch {
            return { ok: false, error: 'Gagal terhubung ke tab SAKTI. Refresh halaman SAKTI terlebih dahulu.' };
          }
        }
        return { ok: false, error: 'Buka portal sakti.kemenkeu.go.id pada tab aktif.' };
      }
    },
  };
}
