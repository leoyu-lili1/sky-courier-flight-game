// Synthesised sound: no audio files. An engine hum whose pitch follows the
// throttle, wind noise that grows with speed, and one-shot chimes and thuds.
// Everything is created lazily on the first user gesture (browsers require it).

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    windGain: null,
    windSource: null,
  };

  function ensure() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return true;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      const ctx = new Ctx();
      audio.ctx = ctx;

      // Engine: two detuned sawtooths through a low-pass filter.
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 62;
      const osc2 = ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.value = 93;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc2.start();
      audio.engineOsc = osc;
      audio.engineOsc2 = osc2;
      audio.engineGain = gain;

      // Wind: looped white-noise buffer through a band-pass filter.
      const len = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 700;
      band.Q.value = 0.6;
      const windGain = ctx.createGain();
      windGain.gain.value = 0;
      noise.connect(band);
      band.connect(windGain);
      windGain.connect(ctx.destination);
      noise.start();
      audio.windSource = noise;
      audio.windGain = windGain;
      return true;
    } catch {
      return false;
    }
  }

  /** Called every frame while flying: throttle 0..1, speed in m/s. */
  audio.update = (throttle, speed, flying) => {
    if (!audio.ctx || audio.muted) {
      if (audio.engineGain) audio.engineGain.gain.value = 0;
      if (audio.windGain) audio.windGain.gain.value = 0;
      return;
    }
    const t = audio.ctx.currentTime;
    const target = flying ? 0.05 + throttle * 0.075 : 0;
    audio.engineGain.gain.setTargetAtTime(target, t, 0.1);
    audio.engineOsc.frequency.setTargetAtTime(58 + throttle * 84, t, 0.1);
    audio.engineOsc2.frequency.setTargetAtTime(87 + throttle * 126, t, 0.1);
    const wind = flying ? Math.min(0.16, (speed / 138) * 0.16) : 0;
    audio.windGain.gain.setTargetAtTime(wind, t, 0.15);
  };

  function tone(freq, dur, type, vol, when = 0) {
    if (!audio.ctx || audio.muted) return;
    const t0 = audio.ctx.currentTime + when;
    const osc = audio.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  audio.ringChime = () => {
    if (!ensure()) return;
    tone(880, 0.35, 'sine', 0.22);
    tone(1318, 0.5, 'sine', 0.16, 0.07);
  };
  audio.landingThud = () => {
    if (!ensure()) return;
    tone(72, 0.3, 'sine', 0.4);
    tone(140, 0.18, 'triangle', 0.2, 0.02);
  };
  audio.crashBang = () => {
    if (!ensure()) return;
    tone(55, 0.6, 'sawtooth', 0.3);
    tone(38, 0.8, 'sine', 0.4, 0.05);
  };
  audio.warningBeep = () => {
    if (!ensure()) return;
    tone(660, 0.12, 'square', 0.08);
  };
  audio.unlock = ensure;

  audio.toggleMute = () => {
    audio.muted = !audio.muted;
    if (audio.ctx && audio.muted) {
      audio.engineGain.gain.value = 0;
      audio.windGain.gain.value = 0;
    }
    return audio.muted;
  };

  return audio;
}
