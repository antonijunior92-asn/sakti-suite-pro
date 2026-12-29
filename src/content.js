import panelCss from './styles/panel.css?inline';
import { mountSuiteApp } from './ui/shell.js';
import { renderIcon } from './utils/icons.js';
import { createPageBridge, executePageCommandLocally } from './utils/page-bridge.js';

(() => {
  if (window.__SAKTI_SUITE_PRO_LOADED__) return;
  window.__SAKTI_SUITE_PRO_LOADED__ = true;

  // Inject minimal page-level highlighter styles for SAKTI DOM inspection
  if (!document.getElementById('sakti-suite-highlighter-style')) {
    const pageStyle = document.createElement('style');
    pageStyle.id = 'sakti-suite-highlighter-style';
    pageStyle.textContent = `
      .ppspm-hl-ok { outline: 2px solid #10b981 !important; background-color: rgba(16,185,129,0.12) !important; box-shadow: 0 0 0 3px rgba(16,185,129,0.18) !important; border-radius: 6px !important; transition: all 0.2s ease; }
      .ppspm-hl-warn { outline: 2px solid #f59e0b !important; background-color: rgba(245,158,11,0.14) !important; box-shadow: 0 0 0 3px rgba(245,158,11,0.2) !important; border-radius: 6px !important; transition: all 0.2s ease; }
      .ppspm-hl-err { outline: 2px solid #f43f5e !important; background-color: rgba(244,63,94,0.14) !important; box-shadow: 0 0 0 3px rgba(244,63,94,0.22) !important; border-radius: 6px !important; transition: all 0.2s ease; }
      .ppspm-hl-info { outline: 2px solid #0284c7 !important; background-color: rgba(2,132,199,0.12) !important; box-shadow: 0 0 0 3px rgba(2,132,199,0.18) !important; border-radius: 6px !important; transition: all 0.2s ease; }
    `;
    document.head.appendChild(pageStyle);
  }

  // Compact translucent dock pill on the right edge (Shadow-free lightweight button)
  const dockHost = document.createElement('div');
  dockHost.id = 'sakti-suite-dock-host';
  Object.assign(dockHost.style, {
    position: 'fixed',
    right: '0px',
    top: '42%',
    zIndex: '2147483646',
    pointerEvents: 'auto',
  });

  const dockShadow = dockHost.attachShadow({ mode: 'open' });
  dockShadow.innerHTML = `
    <style>
      .dock-pill {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 9px 12px 9px 11px;
        background: rgba(15, 23, 42, 0.84);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        color: #f8fafc;
        border: 1px solid rgba(148, 163, 184, 0.28);
        border-right: none;
        border-radius: 999px 0 0 999px;
        font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
        font-size: 11.5px;
        font-weight: 600;
        letter-spacing: -0.01em;
        cursor: pointer;
        box-shadow: -4px 6px 20px rgba(15, 23, 42, 0.25);
        transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1), background 0.2s ease, border-color 0.2s ease;
      }
      .dock-pill:hover {
        transform: translateX(-3px);
        background: rgba(15, 23, 42, 0.96);
        border-color: rgba(20, 184, 166, 0.65);
      }
      .dock-dot {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: #14b8a6;
        box-shadow: 0 0 0 3px rgba(20, 184, 166, 0.25);
      }
      .dock-icon {
        display: inline-flex;
        color: #5eead4;
      }
    </style>
    <button type="button" class="dock-pill" id="sakti-suite-toggle-pill" title="Buka/Tutup SAKTI Suite Pro">
      <span class="dock-dot"></span>
      <span class="dock-icon">${renderIcon('ShieldCheck', { size: 14, strokeWidth: 2.2 })}</span>
      <span>SAKTI Suite</span>
    </button>
  `;

  // Slide-over Shadow DOM Overlay Host
  const host = document.createElement('div');
  host.id = 'sakti-suite-overlay-host';
  Object.assign(host.style, {
    position: 'fixed',
    top: '0',
    right: '0',
    height: '100vh',
    width: 'min(490px, 94vw)',
    zIndex: '2147483647',
    transform: 'translateX(100%)',
    transition: 'transform 0.26s cubic-bezier(0.4, 0, 0.2, 1)',
    boxShadow: '-10px 0 36px rgba(15, 23, 42, 0.26)',
  });

  const shadow = host.attachShadow({ mode: 'open' });
  const styleEl = document.createElement('style');
  styleEl.textContent = panelCss;
  shadow.appendChild(styleEl);

  document.body.appendChild(dockHost);
  document.body.appendChild(host);

  let isOpen = false;
  function setOpen(open) {
    isOpen = Boolean(open);
    host.style.transform = isOpen ? 'translateX(0)' : 'translateX(100%)';
    dockHost.style.opacity = isOpen ? '0' : '1';
    dockHost.style.pointerEvents = isOpen ? 'none' : 'auto';
  }

  dockShadow.getElementById('sakti-suite-toggle-pill').addEventListener('click', () => setOpen(!isOpen));

  const pageBridge = createPageBridge({ mode: 'content', hostEl: host });

  mountSuiteApp({
    root: shadow,
    mode: 'overlay',
    pageBridge,
    onClose: () => setOpen(false),
    isPanelOpen: () => isOpen,
  }).then((appApi) => {
    // Expose minimal safe hook for automated mock page testing
    window.__SAKTI_SUITE_API__ = {
      setOpen,
      isOpen: () => isOpen,
      switchTab: appApi.switchTab,
      setTheme: appApi.setTheme,
      shadowRoot: shadow,
    };
  });

  // Listen to messages from Background Worker & Native Chrome Side Panel
  if (typeof chrome !== 'undefined' && chrome?.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (!msg || typeof msg !== 'object') return;

      if (msg.action === 'TOGGLE_SAKTI_SUITE') {
        setOpen(!isOpen);
        sendResponse({ ok: true, isOpen });
        return;
      }
      if (msg.action === 'OPEN_SAKTI_SUITE') {
        setOpen(true);
        sendResponse({ ok: true, isOpen });
        return;
      }
      if (msg.action === 'CLOSE_SAKTI_SUITE') {
        setOpen(false);
        sendResponse({ ok: true, isOpen });
        return;
      }
      if (msg.action === 'SAKTI_PAGE_BRIDGE' && msg.cmd) {
        executePageCommandLocally(msg.cmd, msg.payload || {}, host)
          .then((res) => sendResponse(res))
          .catch((err) => sendResponse({ ok: false, error: err?.message || 'Bridge error' }));
        return true; // keep channel open for async response
      }
    });
  }
})();
