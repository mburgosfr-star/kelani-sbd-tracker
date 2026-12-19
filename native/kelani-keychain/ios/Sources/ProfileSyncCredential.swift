import Capacitor
import Foundation
import Security

@objc(KelaniProfileSyncCredential)
public final class KelaniProfileSyncCredential: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "KelaniProfileSyncCredential"
    public let jsName = "ProfileSyncCredential"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "available", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "loadCredential", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveCredential", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clearCredential", returnType: CAPPluginReturnPromise)
    ]

    private let queue = DispatchQueue(label: "kelani.profile.keychain")
    private let item: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "com.kelani.sbdtracker.profile-sync",
        kSecAttrAccount as String: "remembered-session",
        kSecAttrSynchronizable as String: false
    ]

    @objc func available(_ call: CAPPluginCall) {
        call.resolve(["available": true])
    }

    @objc func loadCredential(_ call: CAPPluginCall) {
        queue.async {
            var query = self.item
            query[kSecReturnData as String] = true
            query[kSecMatchLimit as String] = kSecMatchLimitOne
            var value: CFTypeRef?
            let status = SecItemCopyMatching(query as CFDictionary, &value)
            if status == errSecItemNotFound {
                call.resolve(["credential": ""])
                return
            }
            guard status == errSecSuccess, let bytes = value as? Data,
                  let credential = String(data: bytes, encoding: .utf8) else {
                call.reject("Keychain read failed (\(status))", "credential_unavailable")
                return
            }
            call.resolve(["credential": credential])
        }
    }

    @objc func saveCredential(_ call: CAPPluginCall) {
        guard let credential = call.getString("credential"), !credential.isEmpty else {
            call.reject("Missing credential", "credential_invalid")
            return
        }
        queue.async {
            let attributes: [String: Any] = [
                kSecValueData as String: Data(credential.utf8),
                kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly
            ]
            var status = SecItemUpdate(self.item as CFDictionary, attributes as CFDictionary)
            if status == errSecItemNotFound {
                let entry = self.item.merging(attributes) { _, new in new }
                status = SecItemAdd(entry as CFDictionary, nil)
            }
            guard status == errSecSuccess else {
                call.reject("Keychain write failed (\(status))", "credential_unavailable")
                return
            }
            call.resolve()
        }
    }

    @objc func clearCredential(_ call: CAPPluginCall) {
        queue.async {
            let status = SecItemDelete(self.item as CFDictionary)
            guard status == errSecSuccess || status == errSecItemNotFound else {
                call.reject("Keychain deletion failed (\(status))", "credential_unavailable")
                return
            }
            call.resolve()
        }
    }
}
