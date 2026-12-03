package com.kelani.sbdtracker;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "ProfileSyncCredential")
public class ProfileSyncCredentialPlugin extends Plugin {
    private static final String KEY_ALIAS = "kelani.profile-sync.session.v1";
    private static final int IV_BYTES = 12;
    private static final int MAX_BYTES = 16384;

    private AtomicFile credentialFile() {
        return new AtomicFile(new File(getContext().getNoBackupFilesDir(), "profile-sync-session.v1"));
    }

    private KeyStore keyStore() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        return store;
    }

    private SecretKey key(KeyStore store, boolean create) throws Exception {
        SecretKey existing = (SecretKey) store.getKey(KEY_ALIAS, null);
        if (existing != null || !create) return existing;

        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build());
        return generator.generateKey();
    }

    @PluginMethod
    public synchronized void available(PluginCall call) {
        try {
            keyStore();
            call.resolve(new JSObject().put("available", true));
        } catch (Exception unavailable) {
            call.resolve(new JSObject().put("available", false));
        }
    }

    @PluginMethod
    public synchronized void loadCredential(PluginCall call) {
        try {
            byte[] encrypted;
            try {
                encrypted = credentialFile().readFully();
            } catch (FileNotFoundException missing) {
                call.resolve();
                return;
            }
            SecretKey secret = key(keyStore(), false);
            if (secret == null || encrypted.length < IV_BYTES + 16 || encrypted.length > MAX_BYTES + IV_BYTES + 16) {
                call.reject("Saved sign-in is unavailable", "credential_invalid");
                return;
            }
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, secret, new GCMParameterSpec(128, Arrays.copyOf(encrypted, IV_BYTES)));
            byte[] plain = cipher.doFinal(encrypted, IV_BYTES, encrypted.length - IV_BYTES);
            call.resolve(new JSObject().put("credential", new String(plain, StandardCharsets.UTF_8)));
        } catch (javax.crypto.AEADBadTagException invalid) {
            call.reject("Saved sign-in is unavailable", "credential_invalid");
        } catch (Exception failure) {
            call.reject("Could not read saved sign-in");
        }
    }

    @PluginMethod
    public synchronized void saveCredential(PluginCall call) {
        byte[] plain = call.getString("credential", "").getBytes(StandardCharsets.UTF_8);
        if (plain.length == 0 || plain.length > MAX_BYTES) {
            call.reject("Invalid sign-in credential");
            return;
        }

        AtomicFile file = credentialFile();
        FileOutputStream stream = null;
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key(keyStore(), true));
            byte[] iv = cipher.getIV();
            if (iv.length != IV_BYTES) throw new IllegalStateException("Unexpected encryption IV size");
            byte[] encrypted = cipher.doFinal(plain);
            stream = file.startWrite();
            stream.write(iv);
            stream.write(encrypted);
            stream.getFD().sync();
            file.finishWrite(stream);
            call.resolve();
        } catch (Exception failure) {
            if (stream != null) file.failWrite(stream);
            call.reject("Could not save sign-in");
        }
    }

    @PluginMethod
    public synchronized void clearCredential(PluginCall call) {
        try {
            // Removing the key makes any remaining encrypted bytes unreadable.
            keyStore().deleteEntry(KEY_ALIAS);
            credentialFile().delete();
            call.resolve();
        } catch (Exception failure) {
            call.reject("Could not clear saved sign-in");
        }
    }
}
