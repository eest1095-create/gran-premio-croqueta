// «Cartero» de Barra Libre: reenvía avisos ya cifrados a los móviles. No puede leerlos ni guarda nada.
// Se pega en script.google.com y se implementa como aplicación web (pasos en LEEME.md).
const SITIOS = /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)\//;

function doPost(e) {
  const lista = JSON.parse(e.postData.contents).filter(x => SITIOS.test(x.u)).slice(0, 40);
  const r = UrlFetchApp.fetchAll(lista.map(x => ({
    url: x.u, method: 'post', contentType: 'application/octet-stream', muteHttpExceptions: true,
    headers: { Authorization: x.a, TTL: '86400', Urgency: 'high', 'Content-Encoding': 'aes128gcm' },
    payload: Utilities.base64DecodeWebSafe(x.b + '='.repeat((4 - x.b.length % 4) % 4)),
  })));
  return ContentService.createTextOutput(JSON.stringify(r.map(x => x.getResponseCode())));
}

function doGet() { return ContentService.createTextOutput('El cartero de Barra Libre funciona.'); }
