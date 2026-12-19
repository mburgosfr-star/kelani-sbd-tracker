if (process.env.CAPACITOR_PLATFORM_NAME === 'ios') {
  const fs = require('node:fs');
  const path = 'ios/App/App/Info.plist';
  const description = 'Kelani needs full calendar access to find, update and remove its workout events in the calendar you select.';
  let xml = fs.readFileSync(path, 'utf8');
  for (const key of ['NSCalendarsUsageDescription', 'NSCalendarsFullAccessUsageDescription']) {
    if (!xml.includes('<key>' + key + '</key>')) {
      xml = xml.replace('<dict>', '<dict>\n\t<key>' + key + '</key>\n\t<string>' + description + '</string>');
    }
    if (!xml.includes('<key>' + key + '</key>')) throw new Error('Missing calendar usage description');
  }
  fs.writeFileSync(path, xml);
}
