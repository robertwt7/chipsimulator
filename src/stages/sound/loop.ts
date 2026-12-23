/** Plays a stretch of samples round and round. It falls silent by itself soon after the calls to `keep` stop. */
export class Loop {
  private ctx = new AudioContext();
  private gain = this.ctx.createGain();
  private source: AudioBufferSourceNode | null = null;

  constructor(private rate: number) {
    this.gain.gain.value = 0;
    this.gain.connect(this.ctx.destination);
  }
  /** Changes to other samples of the same length without losing the place in the tune. */
  play(samples: Int16Array) {
    const at = this.ctx.currentTime % (samples.length / this.rate);
    const buffer = this.ctx.createBuffer(1, samples.length, this.rate);
    buffer.getChannelData(0).forEach((_, i, all) => (all[i] = samples[i] / 32768));
    this.source?.stop();
    this.source = this.ctx.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    this.source.connect(this.gain);
    this.source.start(0, at);
  }
  keep() {
    const now = this.ctx.currentTime;
    const g = this.gain.gain;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(0.25, now, 0.02);
    g.setTargetAtTime(0, now + 0.5, 0.03);
  }
  close() {
    void this.ctx.close();
  }
}
