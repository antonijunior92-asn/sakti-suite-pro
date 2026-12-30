let pendingRename = null; // { filename, expiresAt }
let renameCleanupTimer = null;

function detachRenameListener() {
  if (renameCleanupTimer) {
    clearTimeout(renameCleanupTimer);
    renameCleanupTimer = null;
  }
  pendingRename = null;
  if (chrome.downloads?.onDeterminingFilename?.hasListener(handleDeterminingFilename)) {
    chrome.downloads.onDeterminingFilename.removeListener(handleDeterminingFilename);
  }
}

function handleDeterminingFilename(item, suggest) {
  if (pendingRename && Date.now() <= pendingRename.expiresAt) {
    const extMatch = (item.filename || '').match(/(\.[a-zA-Z0-9]{2,5})$/);
    const ext = extMatch ? extMatch[1] : '.pdf';
    let targetName = pendingRename.filename;
    if (!/\.[a-zA-Z0-9]{2,5}$/.test(targetName)) targetName += ext;
    detachRenameListener();
    suggest({ filename: targetName, conflictAction: 'uniquify' });
    return;
  }
  detachRenameListener();
  suggest();
}

function armRenameListener(safeName, ttlMs = 20000) {
  pendingRename = { filename: safeName, expiresAt: Date.now() + ttlMs };
  if (
    chrome.downloads?.onDeterminingFilename &&
    !chrome.downloads.onDeterminingFilename.hasListener(handleDeterminingFilename)
  ) {
    chrome.downloads.onDeterminingFilename.addListener(handleDeterminingFilename);
  }
  if (renameCleanupTimer) clearTimeout(renameCleanupTimer);
  renameCleanupTimer = setTimeout(detachRenameListener, ttlMs + 500);
}

async function applySavedToolbarIcon() {
  try {
    const res = await chrome.storage.local.get(['customIconDataUrl']);
    if (!res.customIconDataUrl) {
      await chrome.action.setIcon({
        path: {
          16: 'icons/icon16.png',
          48: 'icons/icon48.png',
          128: 'icons/icon128.png',
        },
      });
      return;
    }
    const resp = await fetch(res.customIconDataUrl);
    const blob = await resp.blob();
    const bmp = await createImageBitmap(blob);
    const imageData = {};
    for (const sz of [16, 32, 48]) {
      const canvas = new OffscreenCanvas(sz, sz);
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, sz, sz);
      ctx.drawImage(bmp, 0, 0, sz, sz);
      imageData[sz] = ctx.getImageData(0, 0, sz, sz);
    }
    await chrome.action.setIcon({ imageData });
  } catch {
    // ignore icon load failures
  }
}

async function applyPanelBehavior(explicitMode = null) {
  if (!chrome.sidePanel?.setPanelBehavior) return;
  try {
    const mode =
      explicitMode ||
      (await chrome.storage.local.get(['preferredPanelMode'])).preferredPanelMode ||
      'overlay';
    await chrome.sidePanel.setPanelBehavior({
      openPanelOnActionClick: mode === 'sidepanel',
    });
  } catch {
    // ignore on browsers without sidePanel support
  }
}

chrome.runtime.onInstalled.addListener(() => {
  applySavedToolbarIcon();
  applyPanelBehavior();
});

chrome.runtime.onStartup.addListener(() => {
  applySavedToolbarIcon();
  applyPanelBehavior();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.customIconDataUrl) applySavedToolbarIcon();
  if (changes.preferredPanelMode) applyPanelBehavior(changes.preferredPanelMode.newValue);
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return;

  if (msg.action === 'SET_NEXT_DOWNLOAD_NAME' && msg.filename) {
    const safeName = msg.filename.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim();
    armRenameListener(safeName, 20000);
    sendResponse({ ok: true });
    return true;
  }

  if (msg.action === 'SET_PANEL_BEHAVIOR') {
    applyPanelBehavior(msg.mode).then(() => sendResponse({ ok: true }));
    return true;
  }

  if (msg.action === 'OPEN_SIDE_PANEL') {
    const tabId = sender?.tab?.id;
    if (tabId && chrome.sidePanel?.open) {
      chrome.sidePanel
        .open({ tabId })
        .then(() => sendResponse({ ok: true }))
        .catch((err) => sendResponse({ ok: false, error: err?.message }));
      return true;
    }
    sendResponse({ ok: false, error: 'Side Panel API tidak tersedia.' });
    return true;
  }
});

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !tab.url || !tab.url.includes('sakti.kemenkeu.go.id')) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { action: 'TOGGLE_SAKTI_SUITE' });
  } catch {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    });
    setTimeout(() => {
      chrome.tabs.sendMessage(tab.id, { action: 'OPEN_SAKTI_SUITE' }).catch(() => {});
    }, 150);
  }
});
