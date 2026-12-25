// Palo de lluvia: miles de golpecitos sintetizados que suenan según cuánto se mueven las bolitas.
export class Sonido {
  private ctx: AudioContext | null = null;
  private capas: GainNode[] = [];
  private filtro!: BiquadFilterNode;
  private salida!: GainNode;
  private n = 0;
  private puesto = false;

  constructor(boton: HTMLElement) {
    boton.addEventListener('click', () => {
      this.puesto = !this.puesto;
      boton.setAttribute('aria-pressed', String(this.puesto));
      if (this.puesto && !this.ctx) this.monta();
      if (!this.ctx) return;
      this.ctx.resume();
      this.salida.gain.setTargetAtTime(this.puesto ? 0.9 : 0, this.ctx.currentTime, 0.08);
      if (this.puesto) this.toc(0.8);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.ctx?.suspend(); else if (this.puesto) this.ctx?.resume(); });
  }

  private monta() {
    const c = (this.ctx = new AudioContext());
    this.salida = c.createGain();
    this.salida.gain.value = 0;
    const comp = c.createDynamicsCompressor();
    this.filtro = c.createBiquadFilter();
    this.filtro.type = 'lowpass';
    this.filtro.frequency.value = 5000;
    this.filtro.connect(comp).connect(this.salida).connect(c.destination);
    // Dos lluvias: una suelta y otra tupida.
    for (const [porSegundo, vol] of [[140, 0.5], [2600, 0.16]]) {
      const s = c.createBufferSource(), g = c.createGain();
      s.buffer = golpecitos(c, 4, porSegundo, vol);
      s.loop = true;
      g.gain.value = 0;
      s.connect(g).connect(this.filtro);
      s.start(0, Math.random() * 3);
      this.capas.push(g);
    }
  }

  nivel(meta: number, dt: number) {
    this.n += (meta - this.n) * (1 - Math.exp(-dt * (meta > this.n ? 14 : 2.6)));
    if (!this.ctx || !this.puesto) return;
    const t = this.ctx.currentTime;
    this.capas[0].gain.setTargetAtTime(Math.min(1, this.n * 2.2), t, 0.03);
    this.capas[1].gain.setTargetAtTime(this.n ** 1.6, t, 0.03);
    this.filtro.frequency.setTargetAtTime(2600 + 8500 * this.n, t, 0.05);
  }
  golpe(k: number) { this.n = Math.min(1, this.n + k); }

  /** Una bolita grande que cae. */
  toc(v: number) {
    if (!this.ctx || !this.puesto) return;
    const c = this.ctx, t = c.currentTime;
    for (const [f, a, d] of [[740, 0.5, 0.09], [1910, 0.25, 0.05], [3320, 0.12, 0.03]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = f * (0.97 + Math.random() * 0.06);
      g.gain.setValueAtTime(a * v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(this.salida);
      o.start(t); o.stop(t + d);
    }
  }
}

export function golpecitos(c: BaseAudioContext, seg: number, porSegundo: number, vol: number) {
  const sr = c.sampleRate, n = Math.floor(seg * sr), b = c.createBuffer(2, n, sr), L = b.getChannelData(0), R = b.getChannelData(1);
  for (let i = 0; i < seg * porSegundo; i++) {
    const en = (Math.random() * n) | 0, f = 1700 + 5200 * Math.random() ** 1.6, dura = 0.0016 + 0.006 * Math.random();
    const a = vol * (0.12 + 0.88 * Math.random() ** 4), pan = Math.random(), m = Math.floor(dura * 5 * sr), w = (6.2831853 * f) / sr;
    for (let k = 0; k < m; k++) {
      const v = a * Math.exp(-k / (dura * sr)) * Math.sin(w * k), j = (en + k) % n;
      L[j] += v * Math.sqrt(1 - pan); R[j] += v * Math.sqrt(pan);
    }
  }
  return b;
}
