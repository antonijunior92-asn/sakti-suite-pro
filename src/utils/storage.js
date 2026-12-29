const FALLBACK_PREFIX = 'sakti_suite_pro_v3_';

export const DEFAULT_SATKER_PROFILE = {
  nama: 'SMK KEHUTANAN NEGERI PEKANBARU',
  kode: '693705',
  ppspm: 'Antoni Junior, SE',
  nip: '19920610 201502 1 001',
};

export const DEFAULT_FAV_SPMS = ['111', '221_229', '231', '237', '312'];

export function hasChromeStorage() {
  return typeof chrome !== 'undefined' && Boolean(chrome?.storage?.local);
}

export async function storageGet(keys) {
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.local.get(keys, (res) => resolve(res || {}));
    });
  }
  const list = Array.isArray(keys) ? keys : [keys];
  const out = {};
  for (const k of list) {
    try {
      const raw = window.localStorage.getItem(FALLBACK_PREFIX + k);
      if (raw !== null) out[k] = JSON.parse(raw);
    } catch {
      // ignore corrupted fallback item
    }
  }
  return out;
}

export async function storageSet(items) {
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.local.set(items, () => resolve());
    });
  }
  for (const [k, v] of Object.entries(items)) {
    try {
      window.localStorage.setItem(FALLBACK_PREFIX + k, JSON.stringify(v));
    } catch {
      // ignore quota errors in mock environment
    }
  }
}

export async function storageRemove(keys) {
  if (hasChromeStorage()) {
    return new Promise((resolve) => {
      chrome.storage.local.remove(keys, () => resolve());
    });
  }
  const list = Array.isArray(keys) ? keys : [keys];
  for (const k of list) {
    window.localStorage.removeItem(FALLBACK_PREFIX + k);
  }
}

export function onStorageChanged(callback) {
  if (typeof chrome !== 'undefined' && chrome?.storage?.onChanged) {
    const handler = (changes, area) => {
      if (area === 'local') callback(changes);
    };
    chrome.storage.onChanged.addListener(handler);
    return () => chrome.storage.onChanged.removeListener(handler);
  }
  return () => {};
}

export function getExtensionUrl(relPath) {
  if (typeof chrome !== 'undefined' && chrome?.runtime?.getURL) {
    return chrome.runtime.getURL(relPath);
  }
  return relPath;
}

export async function sendRuntimeMessage(msg) {
  if (typeof chrome !== 'undefined' && chrome?.runtime?.sendMessage) {
    try {
      return await chrome.runtime.sendMessage(msg);
    } catch {
      return null;
    }
  }
  return null;
}
