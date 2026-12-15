// WebAudio Procedural Sound Engine (BGM + Spatial SFX)
// All sounds are synthesized locally via Web Audio API (no external audio assets required).

const SETTINGS_KEY = 'werewolf_settings_v1';

export function loadAudioSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        bgmVolume: typeof p.bgmVolume === 'number' ? Math.max(0, Math.min(1, p.bgmVolume)) : 0.55,
        sfxVolume: typeof p.sfxVolume === 'number' ? Math.max(0, Math.min(1, p.sfxVolume)) : 0.75,
        mouseSensitivity: typeof p.mouseSensitivity === 'number' ? Math.max(0.2, Math.min(2.5, p.mouseSensitivity)) : 1.0,
        quality: ['low', 'medium', 'high'].includes(p.quality) ? p.quality : 'high',
      };
    }
  } catch (e) {}
  return { bgmVolume: 0.55, sfxVolume: 0.75, mouseSensitivity: 1.0, quality: 'high' };
}

export function saveAudioSettings(partial) {
  const cur = loadAudioSettings();
  const next = { ...cur, ...partial };
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch (e) {}
  return next;
}

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;
    this.settings = loadAudioSettings();
    this.bgmMode = 'none';
    this.bgmNodes = [];
    this.bgmTimer = null;
    this.listenerPos = { x: 0, z: 0 };
    this.listenerYaw = 0;
    this.unlocked = false;
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.9;
    this.masterGain.connect(this.ctx.destination);

    this.bgmGain = this.ctx.createGain();
    this.bgmGain.gain.value = this.settings.bgmVolume;
    this.bgmGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.settings.sfxVolume;
    this.sfxGain.connect(this.masterGain);

    // Reusable 2s white noise buffer
    const sr = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, sr * 2, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;

    this.unlocked = true;
    if (this.bgmMode !== 'none') {
      const m = this.bgmMode;
      this.bgmMode = 'none';
      this.setBgm(m);
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  setBgmVolume(v) {
    this.settings.bgmVolume = Math.max(0, Math.min(1, v));
    saveAudioSettings({ bgmVolume: this.settings.bgmVolume });
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(this.settings.bgmVolume, this.ctx.currentTime, 0.05);
    }
  }

  setSfxVolume(v) {
    this.settings.sfxVolume = Math.max(0, Math.min(1, v));
    saveAudioSettings({ sfxVolume: this.settings.sfxVolume });
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, this.ctx.currentTime, 0.05);
    }
  }

  updateListener(pos, yaw) {
    if (pos) { this.listenerPos.x = pos.x; this.listenerPos.z = pos.z; }
    if (typeof yaw === 'number') this.listenerYaw = yaw;
  }

  // Compute spatial gain & stereo pan relative to listener camera yaw
  spatialize(pos, maxDist = 36) {
    if (!pos) return { gain: 1, pan: 0 };
    const dx = pos.x - this.listenerPos.x;
    const dz = pos.z - this.listenerPos.z;
    const d = Math.hypot(dx, dz);
    if (d >= maxDist) return { gain: 0, pan: 0 };
    const gain = Math.pow(Math.max(0, 1 - d / maxDist), 1.5);
    // Camera right vector = (cos(yaw), -sin(yaw))
    const rightX = Math.cos(this.listenerYaw);
    const rightZ = -Math.sin(this.listenerYaw);
    const pan = d > 0.2 ? Math.max(-0.9, Math.min(0.9, (dx * rightX + dz * rightZ) / d)) : 0;
    return { gain, pan };
  }

  connectSpatial(node, pos, maxDist = 36, baseGain = 1) {
    const ctx = this.ctx;
    const { gain, pan } = this.spatialize(pos, maxDist);
    if (gain <= 0.005) return null;
    const g = ctx.createGain();
    g.gain.value = gain * baseGain;
    if (typeof ctx.createStereoPanner === 'function' && pos) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      node.connect(g);
      g.connect(p);
      p.connect(this.sfxGain);
    } else {
      node.connect(g);
      g.connect(this.sfxGain);
    }
    return g;
  }

  // ---------- BGM ----------
  stopBgmNodes() {
    if (this.bgmTimer) { clearInterval(this.bgmTimer); this.bgmTimer = null; }
    const ctx = this.ctx;
    const oldNodes = this.bgmNodes;
    this.bgmNodes = [];
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const item of oldNodes) {
      try {
        if (item.gain) item.gain.gain.setTargetAtTime(0.0001, t, 0.35);
        if (item.stop) setTimeout(() => { try { item.stop(); } catch (e) {} }, 1200);
      } catch (e) {}
    }
  }

  setBgm(mode) {
    if (this.bgmMode === mode && this.bgmNodes.length) return;
    this.bgmMode = mode;
    if (!this.ctx) return; // Will start on unlock()
    this.stopBgmNodes();
    if (mode === 'none') return;

    const ctx = this.ctx;
    const t = ctx.currentTime;
    const trackGain = ctx.createGain();
    trackGain.gain.setValueAtTime(0.0001, t);
    trackGain.gain.linearRampToValueAtTime(1.0, t + 1.4);
    trackGain.connect(this.bgmGain);

    // Simple eerie delay feedback loop for atmospheric space
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.37;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 1350;
    delay.connect(wetFilter);
    wetFilter.connect(fb);
    fb.connect(delay);
    wetFilter.connect(trackGain);

    const reg = (node, gainNode = null) => {
      this.bgmNodes.push({ stop: () => node.stop && node.stop(), gain: gainNode });
    };
    this.bgmNodes.push({ gain: trackGain });

    // Helper: create rich detuned drone/pad voice
    const addPad = (freqs, type, cutoff, lfoHz, vol) => {
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = cutoff;
      filt.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.value = vol;
      filt.connect(g);
      g.connect(trackGain);
      g.connect(delay);

      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.frequency.value = lfoHz;
      lfoG.gain.value = cutoff * 0.28;
      lfo.connect(lfoG);
      lfoG.connect(filt.frequency);
      lfo.start(t);
      reg(lfo);

      for (const f of freqs) {
        for (const det of [-6, 6]) {
          const osc = ctx.createOscillator();
          osc.type = type;
          osc.frequency.value = f;
          osc.detune.value = det;
          osc.connect(filt);
          osc.start(t);
          reg(osc);
        }
      }
    };

    // Helper: wind noise bed
    const addWind = (freq, q, vol) => {
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq;
      bp.Q.value = q;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.09;
      const lfoG = ctx.createGain();
      lfoG.gain.value = freq * 0.35;
      lfo.connect(lfoG);
      lfoG.connect(bp.frequency);
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(bp);
      bp.connect(g);
      g.connect(trackGain);
      src.start(t);
      lfo.start(t);
      reg(src);
      reg(lfo);
    };

    // Helper: sparse piano/bell note
    const playPiano = (freq, vol = 0.14, dur = 3.2) => {
      if (!this.ctx || this.bgmMode !== mode) return;
      const now = ctx.currentTime;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2800, now);
      lp.frequency.exponentialRampToValueAtTime(420, now + dur);

      const o1 = ctx.createOscillator();
      o1.type = 'triangle';
      o1.frequency.value = freq;
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = freq * 2.002; // slight inharmonic warmth
      const o2g = ctx.createGain();
      o2g.gain.value = 0.28;

      o1.connect(lp);
      o2.connect(o2g);
      o2g.connect(lp);
      lp.connect(g);
      g.connect(trackGain);
      g.connect(delay);
      o1.start(now); o2.start(now);
      o1.stop(now + dur + 0.05); o2.stop(now + dur + 0.05);
    };

    if (mode === 'day') {
      // Unsettling pastoral twilight: D minor / Dorian drone + wind + lonely chimes
      addPad([73.42, 110.0], 'triangle', 420, 0.11, 0.18); // D2, A2
      addPad([220.0, 261.63, 329.63], 'sawtooth', 520, 0.07, 0.045); // Am pad
      addWind(380, 1.8, 0.055);
      const scale = [293.66, 329.63, 349.23, 440.0, 523.25, 493.88]; // D4 E4 F4 A4 C5 B4
      let step = 0;
      this.bgmTimer = setInterval(() => {
        if (Math.random() < 0.65) {
          const f = scale[(step + Math.floor(Math.random() * 2)) % scale.length];
          playPiano(f, 0.10, 3.6);
        }
        step++;
      }, 2400);
    } else if (mode === 'night') {
      // Horror night: deep C# sub-drone + dissonant string pad (minor 2nd / tritone) + sparse cold piano
      addPad([69.30, 103.83], 'sawtooth', 240, 0.08, 0.14); // C#2 + G#2
      addPad([207.65, 220.0, 293.66], 'sawtooth', 620, 0.15, 0.048); // G#3 + A3 + D4 eerie cluster
      addWind(240, 2.4, 0.07);
      const eerieNotes = [554.37, 587.33, 440.0, 415.30, 783.99, 830.61]; // C#5 D5 A4 G#4 G5 G#5
      this.bgmTimer = setInterval(() => {
        const r = Math.random();
        if (r < 0.52) {
          const f = eerieNotes[Math.floor(Math.random() * eerieNotes.length)];
          playPiano(f, 0.11, 4.2);
          if (Math.random() < 0.3) setTimeout(() => playPiano(f * 1.0595, 0.07, 3.8), 650);
        }
      }, 2800);
    } else if (mode === 'discussion') {
      // Tense investigative pulse: low cello drone + muted heartbeat/clock + minor7 stabs
      addPad([65.41, 98.0], 'triangle', 340, 0.12, 0.16); // C2 + G2
      addPad([196.0, 233.08, 293.66], 'sawtooth', 500, 0.18, 0.042); // Gm7
      let beat = 0;
      this.bgmTimer = setInterval(() => {
        const now = ctx.currentTime;
        // Soft heartbeat / clock thump
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const f0 = beat % 4 === 0 ? 82 : 66;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
        g.gain.setValueAtTime(beat % 4 === 0 ? 0.18 : 0.09, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(g); g.connect(trackGain);
        osc.start(now); osc.stop(now + 0.2);
        if (beat % 8 === 0) playPiano(392.0, 0.08, 2.4);
        else if (beat % 8 === 4) playPiano(466.16, 0.07, 2.4);
        beat++;
      }, 750);
    } else if (mode === 'victory_village') {
      // Dawn relief: warm D major 9th pad + bright ascending chime
      addPad([73.42, 110.0, 146.83], 'triangle', 680, 0.09, 0.17);
      addPad([220.0, 277.18, 329.63, 369.99], 'triangle', 1200, 0.08, 0.07);
      const notes = [440, 554.37, 659.25, 739.99, 880];
      let i = 0;
      this.bgmTimer = setInterval(() => {
        playPiano(notes[i % notes.length], 0.11, 3.0);
        i++;
      }, 1500);
    } else if (mode === 'victory_wolf') {
      // Dreadful climax: heavy low brassy cluster + screeching cluster
      addPad([55.0, 58.27, 82.41], 'sawtooth', 420, 0.22, 0.15);
      addPad([220.0, 233.08, 311.13], 'sawtooth', 920, 0.28, 0.075);
      this.bgmTimer = setInterval(() => {
        playPiano(110, 0.16, 2.5);
        setTimeout(() => playPiano(155.56, 0.13, 2.5), 350);
      }, 1900);
    }
  }

  // ---------- SFX ----------
  playFootstep(stance = 'walk', pos = null, indoor = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const isSelf = !pos;
    const maxDist = stance === 'dash' ? 22 : stance === 'sneak' ? 4 : 11;
    const baseGain = stance === 'dash' ? 0.34 : stance === 'sneak' ? 0.055 : 0.17;

    // Short filtered noise crunch + low body thud
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = (indoor ? 420 : 880) + (Math.random() - 0.5) * 180;
    bp.Q.value = indoor ? 2.2 : 1.3;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(1.0, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, now + (stance === 'sneak' ? 0.065 : 0.095));

    src.connect(bp);
    bp.connect(env);

    const out = isSelf
      ? (() => { const g = ctx.createGain(); g.gain.value = baseGain; env.connect(g); g.connect(this.sfxGain); return g; })()
      : this.connectSpatial(env, pos, maxDist, baseGain);
    if (!out) return;

    src.start(now, Math.random() * 1.2, 0.12);

    // Low thud for walk/dash
    if (stance !== 'sneak') {
      const thud = ctx.createOscillator();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(indoor ? 115 : 95, now);
      thud.frequency.exponentialRampToValueAtTime(42, now + 0.07);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.55, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      thud.connect(tg);
      tg.connect(out);
      thud.start(now);
      thud.stop(now + 0.09);
    }
  }

  playDoor(open = true, pos = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const grp = ctx.createGain();
    grp.gain.value = 1;
    const out = pos ? this.connectSpatial(grp, pos, 22, 0.35) : (() => { const g = ctx.createGain(); g.gain.value = 0.35; grp.connect(g); g.connect(this.sfxGain); return g; })();
    if (!out) return;

    // Creak oscillator
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(open ? 190 : 270, now);
    osc.frequency.exponentialRampToValueAtTime(open ? 320 : 140, now + 0.24);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 4.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.45, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(bp); bp.connect(g); g.connect(grp);
    osc.start(now); osc.stop(now + 0.28);

    // Latch click
    const latch = ctx.createOscillator();
    latch.type = 'triangle';
    const lt = open ? now : now + 0.22;
    latch.frequency.setValueAtTime(520, lt);
    latch.frequency.exponentialRampToValueAtTime(120, lt + 0.05);
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(0.6, lt);
    lg.gain.exponentialRampToValueAtTime(0.001, lt + 0.06);
    latch.connect(lg); lg.connect(grp);
    latch.start(lt); latch.stop(lt + 0.07);
  }

  playKnock(pos = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const grp = ctx.createGain();
    const out = pos ? this.connectSpatial(grp, pos, 24, 0.45) : (() => { const g = ctx.createGain(); g.gain.value = 0.45; grp.connect(g); g.connect(this.sfxGain); return g; })();
    if (!out) return;
    [0, 0.16, 0.32].forEach((offset) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(175, t);
      osc.frequency.exponentialRampToValueAtTime(68, t + 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.85, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g); g.connect(grp);
      osc.start(t); osc.stop(t + 0.12);
    });
  }

  playBell(pos = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const partials = [1, 2.0, 2.41, 3.0, 4.18, 5.4];
    const base = 310;
    [0, 0.72, 1.44].forEach((toll, idx) => {
      const t = now + toll;
      const grp = ctx.createGain();
      const vol = idx === 0 ? 0.48 : idx === 1 ? 0.38 : 0.28;
      const out = pos ? this.connectSpatial(grp, pos, 75, vol) : (() => { const g = ctx.createGain(); g.gain.value = vol; grp.connect(g); g.connect(this.sfxGain); return g; })();
      if (!out) return;
      partials.forEach((ratio, pi) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = base * ratio;
        const g = ctx.createGain();
        const amp = 0.5 / (pi + 1);
        const dur = 2.6 / (1 + pi * 0.45);
        g.gain.setValueAtTime(amp, t);
        g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
        osc.connect(g); g.connect(grp);
        osc.start(t); osc.stop(t + dur + 0.05);
      });
    });
  }

  playRopeCut() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.setValueAtTime(2400, now); bp.frequency.exponentialRampToValueAtTime(600, now + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(bp); bp.connect(g); g.connect(this.sfxGain);
    src.start(now, 0, 0.2);
  }

  playGlassBreak(pos = null) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const grp = ctx.createGain();
    const out = pos ? this.connectSpatial(grp, pos, 60, 0.55) : (() => { const g = ctx.createGain(); g.gain.value = 0.55; grp.connect(g); g.connect(this.sfxGain); return g; })();
    if (!out) return;

    // Crash burst
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 1800;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.9, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(hp); hp.connect(ng); ng.connect(grp);
    src.start(now, 0, 0.45);

    // Sparkling falling glass shards
    for (let i = 0; i < 10; i++) {
      const st = now + i * 0.035 + Math.random() * 0.04;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 2600 + Math.random() * 4200;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.18, st);
      sg.gain.exponentialRampToValueAtTime(0.0005, st + 0.14);
      osc.connect(sg); sg.connect(grp);
      osc.start(st); osc.stop(st + 0.15);
    }
  }

  playScream(pos = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // 悲鳴は村中に響く。距離で消えず、遠くても方向が分かる音量を確保する
    // （2026-12-15: 実際に叫び声が上がるように、という指摘で増強）。
    const grp = ctx.createGain();
    let out = pos ? this.connectSpatial(grp, pos, 90, 1.15) : null;
    if (!out) {
      const g = ctx.createGain(); g.gain.value = 0.32;
      grp.connect(g); g.connect(this.sfxGain); out = g;
    } else if (out.gain.value < 0.3) out.gain.value = 0.3;

    // 声帯（ノコギリ波）＋息のノイズを、フォルマント2つに通して「ああっ」という叫びにする。
    // 2回叫ぶ: 短い悲鳴 → 少し置いて長い悲鳴。
    const burst = (t0, dur, f0, fPeak, fEnd, vol) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f0, t0);
      osc.frequency.linearRampToValueAtTime(fPeak, t0 + dur * 0.18);
      osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);
      const vib = ctx.createOscillator();
      const vibG = ctx.createGain();
      vib.frequency.value = 24; vibG.gain.value = 34;
      vib.connect(vibG); vibG.connect(osc.frequency);
      const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 2.2;
      f1.frequency.setValueAtTime(750, t0);
      f1.frequency.linearRampToValueAtTime(1150, t0 + dur * 0.25);
      f1.frequency.linearRampToValueAtTime(620, t0 + dur);
      const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 3.0;
      f2.frequency.setValueAtTime(2100, t0);
      f2.frequency.linearRampToValueAtTime(2900, t0 + dur * 0.25);
      f2.frequency.linearRampToValueAtTime(1700, t0 + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.04);
      g.gain.setValueAtTime(vol * 0.85, t0 + dur * 0.55);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(f1); osc.connect(f2);
      f1.connect(g); f2.connect(g);
      g.connect(grp);
      osc.start(t0); vib.start(t0);
      osc.stop(t0 + dur + 0.05); vib.stop(t0 + dur + 0.05);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource(); src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.8;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.001, t0);
        ng.gain.linearRampToValueAtTime(vol * 0.22, t0 + 0.05);
        ng.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        src.connect(bp); bp.connect(ng); ng.connect(grp);
        src.start(t0, Math.random(), dur + 0.05);
      }
    };
    burst(now, 0.55, 640, 1080, 520, 0.95);
    burst(now + 0.62, 1.05, 580, 980, 340, 0.85);
  }

  playAttack(mode = 'lunge', pos = null) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const grp = ctx.createGain();
    const vol = mode === 'silent' ? 0.35 : 0.52;
    const out = pos ? this.connectSpatial(grp, pos, 30, vol) : (() => { const g = ctx.createGain(); g.gain.value = vol; grp.connect(g); g.connect(this.sfxGain); return g; })();
    if (!out) return;

    if (mode === 'shot') {
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(4200, now); lp.frequency.exponentialRampToValueAtTime(320, now + 0.35);
      const ng = ctx.createGain(); ng.gain.setValueAtTime(1.0, now); ng.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      src.connect(lp); lp.connect(ng); ng.connect(grp);
      src.start(now, 0, 0.4);
      const boom = ctx.createOscillator(); boom.type = 'sine';
      boom.frequency.setValueAtTime(180, now); boom.frequency.exponentialRampToValueAtTime(35, now + 0.25);
      const bg = ctx.createGain(); bg.gain.setValueAtTime(0.85, now); bg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      boom.connect(bg); bg.connect(grp); boom.start(now); boom.stop(now + 0.28);
      return;
    }

    // Claw slash noise sweep
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.setValueAtTime(mode === 'silent' ? 1400 : 2200, now);
    bp.frequency.exponentialRampToValueAtTime(350, now + 0.18);
    const sg = ctx.createGain(); sg.gain.setValueAtTime(0.8, now); sg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    src.connect(bp); bp.connect(sg); sg.connect(grp);
    src.start(now, 0, 0.22);

    // Beast growl (omit or keep very subtle for silent)
    if (mode !== 'silent') {
      const growl = ctx.createOscillator(); growl.type = 'sawtooth';
      growl.frequency.setValueAtTime(125, now); growl.frequency.exponentialRampToValueAtTime(52, now + 0.36);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 460;
      const gg = ctx.createGain(); gg.gain.setValueAtTime(0.7, now); gg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      growl.connect(lp); lp.connect(gg); gg.connect(grp);
      growl.start(now); growl.stop(now + 0.4);
    }
  }

  playDivine() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((f, i) => {
      const t = now + i * 0.08;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 1.1);
      osc.connect(g); g.connect(this.sfxGain);
      osc.start(t); osc.stop(t + 1.15);
    });
  }

  playVote() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Heavy wooden seal/gavel thud + confirmation chime
    const thud = ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(150, now);
    thud.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.55, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    thud.connect(tg); tg.connect(this.sfxGain);
    thud.start(now); thud.stop(now + 0.24);

    const chime = ctx.createOscillator();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(440, now + 0.04);
    chime.frequency.setValueAtTime(330, now + 0.16);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.18, now + 0.04);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    chime.connect(cg); cg.connect(this.sfxGain);
    chime.start(now + 0.04); chime.stop(now + 0.58);
  }

  playSwitch(on = true) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 980 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 1420 : 410, now + 0.035);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g); g.connect(this.sfxGain);
    osc.start(now); osc.stop(now + 0.05);
  }

  playCardFlip() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 1.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(bp); bp.connect(g); g.connect(this.sfxGain);
    src.start(now, 0, 0.16);
  }
}

export const sound = new SoundEngine();
