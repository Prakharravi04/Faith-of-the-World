import type { Religion } from '../types';

interface ReligionTrackConfig {
  droneFreqs: number[];
  scale: number[];
  waveform: OscillatorType;
  tempoMs: number;
  label: string;
}

const TRACKS: Record<Religion, ReligionTrackConfig> = {
  Islam: {
    label: 'Islamic Nasheed Karaoke',
    droneFreqs: [146.83, 220.0], // D3, A3
    // Hijaz Maqam: D, Eb, F#, G, A, Bb, C, D
    scale: [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 523.25, 587.33],
    waveform: 'sine',
    tempoMs: 950,
  },
  Hinduism: {
    label: 'Hindu Bhajan & Aarti Karaoke',
    droneFreqs: [130.81, 196.0], // Tanpura Sa-Pa (C3, G3)
    // Raag Bhupali: C, D, E, G, A, C5
    scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0],
    waveform: 'triangle',
    tempoMs: 850,
  },
  Christianity: {
    label: 'Christian Gospel Hymn Karaoke',
    droneFreqs: [130.81, 164.81, 196.0], // C Major Organ Pad
    scale: [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25],
    waveform: 'sine',
    tempoMs: 1000,
  },
  Sikhism: {
    label: 'Sikh Shabad Kirtan Karaoke',
    droneFreqs: [146.83, 220.0], // Harmonium Drone
    // Raag Asa: D, E, F#, G, A, B, D5
    scale: [293.66, 329.63, 369.99, 392.0, 440.0, 493.88, 587.33],
    waveform: 'triangle',
    tempoMs: 900,
  },
  Buddhism: {
    label: 'Buddhist Singing Bowl & Flute',
    droneFreqs: [108.0, 216.0], // Deep resonant bowl harmonic
    // Pentatonic Zen: C, D, F, G, A
    scale: [261.63, 293.66, 349.23, 392.0, 440.0],
    waveform: 'sine',
    tempoMs: 1350,
  },
  Atheist: {
    label: 'Ambient Cosmos Instrumental',
    droneFreqs: [110.0, 164.81],
    scale: [220.0, 261.63, 329.63, 392.0, 440.0],
    waveform: 'sine',
    tempoMs: 1200,
  },
};

class ReligionAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private timer: number | null = null;
  private currentReligion: Religion | null = null;
  private muted = false;
  private stepIdx = 0;

  public getTrackLabel(religion: Religion): string {
    return TRACKS[religion].label;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.14, this.ctx.currentTime, 0.12);
    }
  }

  public playForReligion(religion: Religion) {
    if (this.currentReligion === religion && this.timer !== null) return;
    this.stop();
    this.currentReligion = religion;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const track = TRACKS[religion];
    const master = this.ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.14;
    master.connect(this.ctx.destination);
    this.masterGain = master;

    // Soft continuous background drone
    for (const freq of track.droneFreqs) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.value = 0.16 / track.droneFreqs.length;
      osc.connect(g);
      g.connect(master);
      osc.start();
      this.droneOscs.push(osc);
    }

    // Gentle karaoke melody notes
    const pattern = [0, 2, 4, 3, 2, 1, 2, 0];
    this.stepIdx = 0;
    this.timer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted) return;
      if (this.ctx.state === 'suspended') return;

      const idx = pattern[this.stepIdx % pattern.length] % track.scale.length;
      const freq = track.scale[idx];
      this.stepIdx++;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();
      osc.type = track.waveform;
      osc.frequency.setValueAtTime(freq, now);

      noteGain.gain.setValueAtTime(0.001, now);
      noteGain.gain.linearRampToValueAtTime(0.28, now + 0.08);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + track.tempoMs / 1000);

      osc.connect(noteGain);
      noteGain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + track.tempoMs / 1000 + 0.05);
    }, track.tempoMs);
  }

  public stop() {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    for (const o of this.droneOscs) {
      try {
        o.stop();
      } catch {
        // ignore
      }
    }
    this.droneOscs = [];
    if (this.masterGain) {
      this.masterGain.disconnect();
      this.masterGain = null;
    }
    this.currentReligion = null;
  }
}

export const religionAudio = new ReligionAudioEngine();
