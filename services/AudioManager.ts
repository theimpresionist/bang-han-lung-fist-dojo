
import { Side } from '../types';

class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicInterval: any = null;
  private currentStep = 0;
  private bpm = 120;
  private combo = 0;

  constructor() {}

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.3;
    this.masterGain.connect(this.ctx.destination);
    this.startMusic();
  }

  setCombo(combo: number) {
    this.combo = combo;
    // Speed up BPM slightly with combo
    const targetBpm = 120 + Math.min(combo * 1.5, 60);
    if (Math.abs(this.bpm - targetBpm) > 5) {
      this.bpm = targetBpm;
      this.restartMusic();
    }
  }

  private restartMusic() {
    if (this.musicInterval) clearInterval(this.musicInterval);
    this.startMusic();
  }

  private playStep() {
    if (!this.ctx || !this.masterGain) return;
    const time = this.ctx.currentTime;
    
    // Kick: Heavy and bit-crushed feel
    if (this.currentStep % 4 === 0) {
      this.playKick(time);
    }

    // Snare: Noisy burst
    if (this.currentStep % 4 === 2) {
      this.playSnare(time);
    }

    // Bassline: Pentatonic steady groove
    if (this.currentStep % 2 === 0) {
        this.playBass(time);
    }

    // Arpeggios: Kick in at x10 combo
    if (this.combo >= 10 && this.currentStep % 1 === 0) {
      this.playArp(time);
    }

    // Frenzy Lead: Kick in at x30 combo
    if (this.combo >= 30 && this.currentStep % 2 === 1) {
      this.playLead(time);
    }

    this.currentStep = (this.currentStep + 1) % 16;
  }

  private playKick(time: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.setValueAtTime(120, time);
    osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.15);
    gain.gain.setValueAtTime(0.6, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  private playSnare(time: number) {
    if (!this.ctx || !this.masterGain) return;
    const bufferSize = this.ctx.sampleRate * 0.08;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.08);
    noise.connect(gain);
    gain.connect(this.masterGain);
    noise.start(time);
  }

  private playBass(time: number) {
    if (!this.ctx || !this.masterGain) return;
    const scale = [55, 65.4, 73.4, 82.4]; // A1, C2, D2, E2
    const freq = scale[Math.floor(this.currentStep / 4) % scale.length];
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.04, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.1);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.1);
  }

  private playArp(time: number) {
    if (!this.ctx || !this.masterGain) return;
    const notes = [220, 261.6, 293.7, 329.6, 392, 440];
    const freq = notes[this.currentStep % notes.length];
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.02, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.05);
  }

  private playLead(time: number) {
    if (!this.ctx || !this.masterGain) return;
    const notes = [440, 523.3, 587.3, 659.3, 784];
    const freq = notes[(this.currentStep * 7) % notes.length];
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.5, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.03, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.1);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.1);
  }

  playStrike(combo: number) {
    if (!this.ctx || !this.masterGain) return;
    const time = this.ctx.currentTime;
    // Pitch ladder: do-re-mi-fa-so
    const pitchSteps = [1.0, 1.12, 1.25, 1.33, 1.5, 1.66, 1.87, 2.0];
    const pitchFactor = pitchSteps[combo % pitchSteps.length];
    
    // Impact "THWACK"
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(180 * pitchFactor, time);
    osc.frequency.exponentialRampToValueAtTime(30, time + 0.1);
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.1);
    
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.1);

    // Subtle wooden tinkle
    const noise = this.ctx.createOscillator();
    noise.type = 'triangle';
    noise.frequency.setValueAtTime(1500, time);
    const ngain = this.ctx.createGain();
    ngain.gain.setValueAtTime(0.05, time);
    ngain.gain.exponentialRampToValueAtTime(0.01, time + 0.05);
    noise.connect(ngain);
    ngain.connect(this.masterGain);
    noise.start(time);
    noise.stop(time + 0.05);

    // Randomized Kiai (Hah! Ho! Hyah!)
    if (combo > 0 && Math.random() < 0.15) {
      this.playKiai(time);
    }
  }

  playWhoosh() {
    if (!this.ctx || !this.masterGain) return;
    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(400, time);
    osc.frequency.exponentialRampToValueAtTime(100, time + 0.05);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.05, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.05);
  }

  private playKiai(time: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    // Low-bitrate grunt sound
    const baseFreq = 80 + Math.random() * 40;
    osc.frequency.setValueAtTime(baseFreq, time);
    osc.frequency.linearRampToValueAtTime(baseFreq - 20, time + 0.15);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  playGameOver() {
    if (!this.ctx || !this.masterGain) return;
    const time = this.ctx.currentTime;
    // Comical Wood Clack
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(120, time);
    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.8, time);
    g1.gain.exponentialRampToValueAtTime(0.01, time + 0.2);
    osc1.connect(g1);
    g1.connect(this.masterGain);
    osc1.start(time);
    osc1.stop(time + 0.2);

    // Whistle Down
    const osc2 = this.ctx.createOscillator();
    osc2.frequency.setValueAtTime(600, time + 0.2);
    osc2.frequency.exponentialRampToValueAtTime(100, time + 0.8);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.15, time + 0.2);
    g2.gain.exponentialRampToValueAtTime(0.01, time + 0.8);
    osc2.connect(g2);
    g2.connect(this.masterGain);
    osc2.start(time + 0.2);
    osc2.stop(time + 0.8);
  }

  playLevelUp() {
    if (!this.ctx || !this.masterGain) return;
    const time = this.ctx.currentTime;
    // Arpeggiated Level Up fanfair
    const fanfair = [523.25, 659.25, 783.99, 1046.5];
    fanfair.forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        osc.frequency.setValueAtTime(f, time + i * 0.1);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.1, time + i * 0.1);
        g.gain.exponentialRampToValueAtTime(0.01, time + i * 0.1 + 0.2);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(time + i * 0.1);
        osc.stop(time + i * 0.1 + 0.2);
    });
  }

  startMusic() {
    this.musicInterval = setInterval(() => {
      this.playStep();
    }, (60 / this.bpm) * 1000 / 4);
  }

  stop() {
    if (this.musicInterval) clearInterval(this.musicInterval);
    if (this.ctx) this.ctx.close();
    this.ctx = null;
  }
}

export const audioManager = new AudioManager();
