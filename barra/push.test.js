// node barra/push.test.js  — un móvil de mentira descifra el aviso y comprueba la firma.
const { newKey, build } = require('./push.js'), a = require('assert'), c = require('crypto');
(async () => {
  const ua = c.createECDH('prime256v1'), auth = c.randomBytes(16), dev = await newKey(); ua.generateKeys();
  dev.sub = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: ua.getPublicKey('base64url'), auth: auth.toString('base64url') } };
  const m = await build(dev, { title: 'Peter te apunta: ñ 🍺' }), b = Buffer.from(m.b, 'base64url');
  const salt = b.subarray(0, 16), pub = b.subarray(21, 86), h = (s, k, i, n) => Buffer.from(c.hkdfSync('sha256', k, s, i, n));
  const ikm = h(auth, ua.computeSecret(pub), Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), pub]), 32);
  const d = c.createDecipheriv('aes-128-gcm', h(salt, ikm, 'Content-Encoding: aes128gcm\0', 16), h(salt, ikm, 'Content-Encoding: nonce\0', 12)), x = b.subarray(86);
  d.setAuthTag(x.subarray(-16)); const t = Buffer.concat([d.update(x.subarray(0, -16)), d.final()]);
  a.equal(t.at(-1), 2); a.equal(JSON.parse(t.subarray(0, -1)).title, 'Peter te apunta: ñ 🍺');
  const [, jwt, k] = m.a.match(/^vapid t=(.+), k=(.+)$/), [p1, p2, sig] = jwt.split('.'), q = Buffer.from(k, 'base64url');
  const key = c.createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: q.subarray(1, 33).toString('base64url'), y: q.subarray(33).toString('base64url') } });
  a.ok(c.verify('sha256', Buffer.from(p1 + '.' + p2), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')));
  a.equal(JSON.parse(Buffer.from(p2, 'base64url')).aud, 'https://web.push.apple.com');
  console.log('ok');
})();
