// Electron uses a default import. Capacitor and native-run also use named exports.
const { build, parse } = require('plist-modern');
exports.build = build;
exports.parse = parse;
