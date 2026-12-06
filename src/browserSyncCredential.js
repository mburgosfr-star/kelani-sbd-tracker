// The database belongs to this browser origin and is outside the profile/backup payload.
function record(operation, mode) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('kelani-browser-sign-in-v1', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('session');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction('session', mode);
        const request = operation(tx.objectStore('session'));
        tx.oncomplete = () => { db.close(); resolve(request.result); };
        tx.onabort = () => { db.close(); reject(tx.error || new Error('Session storage unavailable')); };
      } catch (error) { db.close(); reject(error); }
    };
  });
}

export function createBrowserCredentialStore(crypt, access = record) {
  return {
    browser: true,
    async available() {
      try { await access(s => s.count(), 'readonly'); return true; }
      catch { return false; }
    },
    async saveCredential({ credential }) {
      const key = await crypt.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      const iv = crypt.getRandomValues(new Uint8Array(12));
      const data = await crypt.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(credential));
      await access(s => s.put({ key, iv, data }, 'current'), 'readwrite');
    },
    async loadCredential() {
      const saved = await access(s => s.get('current'), 'readonly');
      if (!saved) return {};
      const bytes = await crypt.subtle.decrypt({ name: 'AES-GCM', iv: saved.iv }, saved.key, saved.data);
      return { credential: new TextDecoder().decode(bytes) };
    },
    clearCredential() { return access(s => s.delete('current'), 'readwrite'); },
  };
}

export const browserCredentialStore = globalThis.isSecureContext && globalThis.crypto?.subtle && globalThis.indexedDB
  ? createBrowserCredentialStore(globalThis.crypto) : null;
