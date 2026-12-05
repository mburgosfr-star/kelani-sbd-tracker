const fs = require('node:fs/promises');
const { randomUUID } = require('node:crypto');

const secureLinuxBackends = new Set(['gnome_libsecret', 'kwallet', 'kwallet5', 'kwallet6']);

function createProfileSyncCredentialStore({ safeStorage, platform, filename }) {
  function available() {
    return safeStorage.isEncryptionAvailable() &&
      (platform !== 'linux' || secureLinuxBackends.has(safeStorage.getSelectedStorageBackend()));
  }

  return {
    available,
    async loadCredential() {
      if (!available()) throw new Error('Secure sign-in storage unavailable');
      let bytes;
      try {
        bytes = await fs.readFile(filename);
      } catch (error) {
        if (error.code === 'ENOENT') return {};
        throw error;
      }
      return { credential: safeStorage.decryptString(bytes) };
    },
    async saveCredential({ credential } = {}) {
      if (!available()) throw new Error('Secure sign-in storage unavailable');
      if (typeof credential !== 'string' || !credential.trim() || Buffer.byteLength(credential) > 16384) {
        throw new Error('Invalid sign-in credential');
      }
      const temporary = filename + '.' + randomUUID();
      try {
        await fs.writeFile(temporary, safeStorage.encryptString(credential), { mode: 0o600, flag: 'wx', flush: true });
        await fs.rename(temporary, filename);
      } finally {
        await fs.rm(temporary, { force: true });
      }
    },
    clearCredential() {
      return fs.rm(filename, { force: true });
    },
  };
}

module.exports = { createProfileSyncCredentialStore };
