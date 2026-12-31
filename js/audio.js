// Sonido sintetizado: sin archivos externos. Las melodías son originales.
const Sound = (() => {
  let ac, master, mus, eng, engG, noise, timer, song = null, step = 0, next = 0, muted = false;
  const f = m => 440 * 2 ** ((m - 69) / 12);
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A();
    master = ac.createGain(); master.gain.value = muted ? 0 : .8; master.connect(ac.destination); mus = ac.createGain(); mus.gain.value = .32; mus.connect(master);
    const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noise = b;
    eng = ac.createOscillator(); eng.type = 'sawtooth'; const e2 = ac.createOscillator(); e2.type = 'square'; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; engG = ac.createGain(); engG.gain.value = 0; const g2 = ac.createGain(); g2.gain.value = .4; eng.connect(lp); e2.connect(g2).connect(lp); lp.connect(engG).connect(master); eng.start(); e2.start(); eng.e2 = e2;
    timer = setInterval(tick, 40);
  }
  function tone(fr, t, d, type = 'triangle', v = .3, to, out = master) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(fr, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .02); }
  function hiss(t, d, v, fr = 2500, out = master, q = 1) { if (!ac) return; const s = ac.createBufferSource(), g = ac.createGain(), bp = ac.createBiquadFilter(); s.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(bp).connect(g).connect(out); s.start(t, Math.random() * .5, d + .05); }
  const SONGS = [
    { bpm: 118, ch: [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 56, 59]], mel: [76, 0, 77, 76, 74, 0, 72, 0, 74, 0, 76, 74, 71, 0, 67, 0, 72, 0, 74, 72, 69, 0, 65, 69, 71, 0, 68, 71, 74, 71, 68, 64], clap: [0, 3, 6, 10, 12] },
    { bpm: 132, ch: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]], mel: [79, 0, 76, 0, 72, 74, 76, 0, 76, 0, 72, 0, 69, 0, 72, 0, 77, 0, 76, 77, 81, 0, 77, 0, 79, 78, 79, 0, 74, 0, 71, 74], clap: [4, 12] },
  ];
  function tick() {
    if (!song || !ac) return; if (next < ac.currentTime - .5) next = ac.currentTime + .05; const s = 60 / song.bpm / (song.fast ? 4.6 : 4);
    while (next < ac.currentTime + .14) {
      const n = step % 64, ch = song.ch[(n / 16) | 0], q = n % 16, m = n % 2 ? 0 : song.mel[n / 2];
      if (m) tone(f(m), next, .26, 'square', .11, 0, mus); if (q % 4 === 0) tone(f(ch[0] - (q === 8 ? 17 : 12)), next, .3, 'triangle', .5, 0, mus);
      if ([0, 3, 6, 8, 11, 14].includes(q)) ch.forEach((c, i) => tone(f(c), next + i * .012, .16, 'sawtooth', .055, 0, mus));
      if (song.clap.includes(q)) hiss(next, .07, .35, 1900, mus, 1.4); if (q % 2 === 0) hiss(next, .03, .09, 8000, mus); if (q === 0 || q === 8) tone(120, next, .14, 'sine', .8, 42, mus);
      next += s; step++;
    }
  }
  const now = () => ac ? ac.currentTime : 0;
  return {
    init, get muted() { return muted; },
    mute(v) { muted = v; if (master) master.gain.value = v ? 0 : .8; },
    music(i, fast) { const s = i === null ? null : SONGS[i]; if (s && song && s === song.src && !!fast === !!song.fast) return; song = s ? { ...s, src: s, fast } : null; step = 0; next = now() + .06; },
    engine(v, on) { if (!ac) return; const t = ac.currentTime; engG.gain.setTargetAtTime(on ? .05 + v * .035 : 0, t, .08); eng.frequency.setTargetAtTime(46 + v * 92, t, .06); eng.e2.frequency.setTargetAtTime(23.3 + v * 46, t, .06); },
    beep(go) { tone(go ? 880 : 440, now(), go ? .7 : .22, 'square', .22); }, tap() { tone(620, now(), .07, 'triangle', .3, 880); },
    candy() { tone(1180, now(), .09, 'triangle', .22); tone(1570, now() + .05, .12, 'triangle', .22); }, box() { [660, 830, 990, 1320].forEach((x, i) => tone(x, now() + i * .055, .12, 'square', .1)); },
    boost() { hiss(now(), .7, .4, 900); tone(180, now(), .5, 'sawtooth', .16, 720); }, throw() { tone(700, now(), .2, 'triangle', .3, 260); }, splat() { hiss(now(), .22, .4, 500); tone(220, now(), .2, 'sine', .35, 80); },
    hit() { hiss(now(), .3, .6, 700); tone(480, now(), .6, 'square', .13, 110); }, bump() { hiss(now(), .1, .3, 300); tone(120, now(), .12, 'sine', .4, 60); }, spark(n) { tone(500 + n * 260, now(), .12, 'square', .1); },
    lap() { [784, 988, 1175].forEach((x, i) => tone(x, now() + i * .1, .2, 'square', .14)); }, win() { [523, 659, 784, 1047, 784, 1047].forEach((x, i) => { tone(x, now() + i * .15, i === 5 ? .9 : .2, 'square', .16); tone(x / 2, now() + i * .15, .25, 'triangle', .3); }); },
    pause(p) { if (ac) p ? ac.suspend() : ac.resume(); },
  };
})();
