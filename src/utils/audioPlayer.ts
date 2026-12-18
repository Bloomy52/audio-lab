export class AudioStudioPlayer {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  private buffer: AudioBuffer | null = null;
  private playing = false;
  private looping = true;
  private startTime = 0;
  private offset = 0;
  private loopStart = 0;
  private loopEnd = 0;
  private volume = 1;
  private playbackRate = 1;
  private sliceEndTime: number | null = null;
  private epoch = 0;
  private frame: number | null = null;
  private timeCallback: ((time: number) => void) | null = null;
  private stateCallback: ((playing: boolean) => void) | null = null;
  // Level metering, created on first use: the source is split per channel
  // into analysers, before the monitor volume, so the meter shows the audio's
  // own level whatever the volume is set to.
  private meterSplit: ChannelSplitterNode | null = null;
  private analysers: AnalyserNode[] = [];
  private meterData: Float32Array<ArrayBuffer> | null = null;
  private freqData: Float32Array<ArrayBuffer> | null = null;
  getContext() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.gain = this.ctx.createGain();
      this.gain.gain.value = this.volume;
      this.gain.connect(this.ctx.destination);
    }
    return this.ctx;
  }
  onTimeUpdate(cb: (time: number) => void) {
    this.timeCallback = cb;
  }
  onStateChange(cb: (playing: boolean) => void) {
    this.stateCallback = cb;
  }
  loadBuffer(buffer: AudioBuffer, start = 0, end = buffer.duration) {
    this.stop();
    this.buffer = buffer;
    this.loopStart = start;
    this.loopEnd = end;
  }
  /** True when `buffer` is the one loaded for playback. */
  holds(buffer: AudioBuffer) {
    return this.buffer === buffer;
  }
  setLoopPoints(start: number, end: number) {
    if (
      !this.buffer ||
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end > this.buffer.duration ||
      end <= start
    )
      throw new Error("Invalid playback loop.");
    const was = this.playing;
    this.pause();
    this.loopStart = start;
    this.loopEnd = end;
    if (was) void this.play().catch(() => this.stop());
  }
  setLooping(enabled: boolean) {
    if (this.looping === enabled) return;
    const was = this.playing;
    this.pause();
    this.looping = enabled;
    if (was) void this.play().catch(() => this.stop());
  }
  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.gain && this.ctx)
      this.gain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.01);
  }
  setPlaybackRate(rate: number) {
    const next = Math.max(0.25, Math.min(4, Number.isFinite(rate) ? rate : 1));
    if (next === this.playbackRate) return;
    if (this.playing && this.ctx) {
      this.offset = this.getCurrentTime();
      this.startTime = this.ctx.currentTime;
      if (this.source?.playbackRate) this.source.playbackRate.value = next;
    }
    this.playbackRate = next;
  }
  getPlaybackRate() {
    return this.playbackRate;
  }
  async play(from?: number) {
    if (!this.buffer) return;
    let offset =
      from !== undefined
        ? Math.max(0, Math.min(this.buffer.duration, from))
        : this.offset;
    if (
      offset >= this.buffer.duration ||
      (this.looping && offset >= this.loopEnd)
    )
      offset = this.looping ? this.loopStart : 0;
    await this.startBufferSource(offset, null, this.looping);
  }
  async playSlice(startSec: number, endSec: number) {
    if (!this.buffer) return;
    const start = Math.max(0, Math.min(this.buffer.duration, startSec));
    const end = Math.max(start, Math.min(this.buffer.duration, endSec));
    if (end <= start) return;
    await this.startBufferSource(start, end, false);
  }
  private async startBufferSource(
    offset: number,
    sliceEnd: number | null,
    loop: boolean,
  ) {
    if (!this.buffer) return;
    const ctx = this.getContext();
    this.pause();
    const request = ++this.epoch;
    await ctx.resume();
    if (request !== this.epoch || !this.buffer) return;
    const s = ctx.createBufferSource();
    s.buffer = this.buffer;
    s.loop = loop;
    if (loop) {
      s.loopStart = this.loopStart;
      s.loopEnd = this.loopEnd;
    }
    if (s.playbackRate) s.playbackRate.value = this.playbackRate;
    s.connect(this.gain!);
    if (this.meterSplit) s.connect(this.meterSplit);
    s.onended = () => {
      if (this.source === s) {
        this.stop();
      }
    };
    this.source = s;
    this.offset = offset;
    this.sliceEndTime = sliceEnd;
    this.startTime = ctx.currentTime;
    if (sliceEnd !== null) s.start(0, offset, sliceEnd - offset);
    else s.start(0, offset);
    this.playing = true;
    this.stateCallback?.(true);
    this.track();
  }
  pause() {
    this.epoch++;
    if (!this.playing) return;
    this.offset = this.getCurrentTime();
    this.sliceEndTime = null;
    this.stopSource();
    this.playing = false;
    this.stateCallback?.(false);
    this.stopTracking();
  }
  stop() {
    this.epoch++;
    this.sliceEndTime = null;
    this.stopSource();
    this.playing = false;
    this.offset = 0;
    this.stopTracking();
    this.stateCallback?.(false);
    this.timeCallback?.(0);
  }
  async togglePlay() {
    if (this.playing) this.pause();
    else await this.play();
  }
  seek(time: number) {
    const was = this.playing;
    this.pause();
    this.offset = Math.max(0, Math.min(this.buffer?.duration ?? 0, time));
    this.timeCallback?.(this.offset);
    if (was) void this.play().catch(() => this.stop());
  }
  getCurrentTime() {
    if (!this.playing || !this.ctx) return this.offset;
    const t =
      this.offset +
      (this.ctx.currentTime - this.startTime) * this.playbackRate;
    if (this.sliceEndTime !== null) return Math.min(this.sliceEndTime, t);
    if (!this.looping || t < this.loopEnd)
      return Math.min(this.buffer?.duration ?? 0, t);
    return (
      this.loopStart + ((t - this.loopEnd) % (this.loopEnd - this.loopStart))
    );
  }
  /** Start measuring levels for a meter. Safe to call more than once. */
  enableMetering() {
    if (this.meterSplit) return;
    const ctx = this.getContext();
    const split = ctx.createChannelSplitter(2);
    this.analysers = [0, 1].map((channel) => {
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      split.connect(analyser, channel);
      return analyser;
    });
    this.meterSplit = split;
    this.source?.connect(split);
  }
  /** Stop measuring levels and release the metering nodes. */
  disableMetering() {
    this.analysers.forEach((a) => a.disconnect());
    this.meterSplit?.disconnect();
    this.analysers = [];
    this.meterSplit = null;
  }
  /**
   * Peak level of each channel (0–1, linear) over the last ~43 ms. One entry
   * for mono, two for stereo; all zero while paused or before metering starts.
   */
  getLevels(): number[] {
    const channels = Math.min(2, this.buffer?.numberOfChannels ?? 1);
    if (!this.playing || !this.analysers.length)
      return Array.from({ length: channels }, () => 0);
    const data = (this.meterData ??= new Float32Array(2048));
    return this.analysers.slice(0, channels).map((analyser) => {
      analyser.getFloatTimeDomainData(data);
      let peak = 0;
      for (const v of data) peak = Math.max(peak, Math.abs(v));
      return peak;
    });
  }
  /** Live channel-1 time-domain window for oscilloscope drawing. */
  getWaveformScope(): Float32Array {
    const out = (this.meterData ??= new Float32Array(2048));
    if (!this.playing || !this.analysers[0]) {
      out.fill(0);
      return out;
    }
    this.analysers[0].getFloatTimeDomainData(out);
    return out;
  }
  /** Live channel-1 FFT magnitudes in dBFS, with context sample rate. */
  getSpectrum(): { bins: Float32Array; sampleRate: number } {
    const analyser = this.analysers[0];
    const size = analyser?.frequencyBinCount ?? 1024;
    const bins = (this.freqData ??= new Float32Array(size));
    const sampleRate = this.ctx?.sampleRate ?? this.buffer?.sampleRate ?? 48000;
    if (!this.playing || !analyser?.getFloatFrequencyData) {
      bins.fill(-120);
      return { bins, sampleRate };
    }
    analyser.getFloatFrequencyData(bins);
    return { bins, sampleRate };
  }
  getIsPlaying() {
    return this.playing;
  }
  getIsLooping() {
    return this.looping;
  }
  private stopSource() {
    const s = this.source;
    this.source = null;
    if (s) {
      s.onended = null;
      try {
        s.stop();
      } catch {}
      s.disconnect();
    }
  }
  private stopTracking() {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
  }
  private track() {
    this.stopTracking();
    const tick = () => {
      if (this.playing) {
        this.timeCallback?.(this.getCurrentTime());
        this.frame = requestAnimationFrame(tick);
      }
    };
    this.frame = requestAnimationFrame(tick);
  }
  dispose() {
    this.stop();
    this.buffer = null;
    this.timeCallback = null;
    this.stateCallback = null;
    this.disableMetering();
    this.gain?.disconnect();
    void this.ctx?.close();
    this.ctx = null;
  }
}
