import { stir, type Wave } from './voice';

const TYPE = { Triangle: 'triangle', Sawtooth: 'sawtooth', Pulse: 'square' } as const;
/** How much of full volume a voice may use. */
const LOUD = 0.09;

/** Plays one voice through the browser. It falls silent by itself soon after the calls to `set` stop. */
export class Speaker {
  private ctx = new AudioContext();
  private gain = this.ctx.createGain();
  private tone = this.ctx.createOscillator();
  private hiss = this.ctx.createBufferSource();
  private toneOn = this.ctx.createGain();
  private hissOn = this.ctx.createGain();

  constructor() {
    const { ctx } = this;
    this.gain.gain.value = 0;
    this.hissOn.gain.value = 0;
    this.gain.connect(ctx.destination);
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    let s = 0x7ffff8;
    buffer.getChannelData(0).forEach((_, i, all) => (all[i] = ((s = stir(s)) & 255) / 127.5 - 1));
    this.hiss.buffer = buffer;
    this.hiss.loop = true;
    this.tone.connect(this.toneOn).connect(this.gain);
    this.hiss.connect(this.hissOn).connect(this.gain);
    this.tone.start();
    this.hiss.start();
  }

  set(wave: Wave, hz: number, level: number) {
    const now = this.ctx.currentTime;
    const noise = wave === 'Noise';
    if (!noise) this.tone.type = TYPE[wave];
    this.tone.frequency.setTargetAtTime(hz, now, 0.002);
    // Its steps come sixteen times as fast as the tone, as on the chip.
    this.hiss.playbackRate.setTargetAtTime(Math.min(1, (hz * 16) / this.ctx.sampleRate), now, 0.002);
    this.toneOn.gain.setTargetAtTime(noise ? 0 : 1, now, 0.005);
    this.hissOn.gain.setTargetAtTime(noise ? 1 : 0, now, 0.005);
    // A triangle sounds softer than the others at the same height.
    const g = this.gain.gain;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(level * LOUD * (wave === 'Triangle' ? 2 : 1), now, 0.012);
    g.setTargetAtTime(0, now + 0.5, 0.03);
  }

  close() {
    void this.ctx.close();
  }
}
