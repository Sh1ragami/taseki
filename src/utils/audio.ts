// Web Audio API Retro Sound Effects Synthesizer

class AudioSynth {
  private ctx: AudioContext | null = null;
  private bgmInterval: any = null;
  private isBgmPlaying = false;
  public enabled = true;

  constructor() {
    // Lazy initialized on first user interaction
  }

  private init() {
    if (this.ctx) return;
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      this.ctx = new AudioContextClass();
    }
  }

  private playTone(
    frequency: number,
    duration: number,
    type: OscillatorType = "square",
    volume = 0.1,
    slideFreq?: number
  ) {
    this.init();
    if (!this.ctx || !this.enabled) return;

    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, this.ctx.currentTime);
    
    if (slideFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideFreq, this.ctx.currentTime + duration);
    }

    gainNode.gain.setValueAtTime(volume, this.ctx.currentTime);
    // Linear decay to prevent clicking sounds
    gainNode.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  public playSelect() {
    this.playTone(880, 0.05, "square", 0.08);
  }

  public playConfirm() {
    this.playTone(660, 0.08, "square", 0.08);
    setTimeout(() => {
      this.playTone(880, 0.12, "square", 0.08);
    }, 80);
  }

  public playCancel() {
    this.playTone(440, 0.08, "square", 0.08);
    setTimeout(() => {
      this.playTone(330, 0.15, "square", 0.08);
    }, 80);
  }

  public playSummon() {
    this.init();
    if (!this.ctx || !this.enabled) return;
    
    // Laser sweeps
    let time = 0;
    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        this.playTone(1500 - i * 300, 0.15, "sawtooth", 0.05, 100);
      }, time);
      time += 150;
    }

    // High arpeggio
    setTimeout(() => {
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        setTimeout(() => {
          this.playTone(freq, 0.25, "triangle", 0.1);
        }, idx * 100);
      });
    }, 600);
  }

  public playWork() {
    // 8-bit crunch sound
    let time = 0;
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        this.playTone(300 + Math.random() * 200, 0.08, "triangle", 0.15);
      }, time);
      time += 100;
    }
  }

  public playHardWork() {
    let time = 0;
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        this.playTone(200 + i * 150, 0.06, "sawtooth", 0.08);
      }, time);
      time += 80;
    }
  }

  public playRest() {
    this.playTone(220, 0.2, "sine", 0.15, 330);
    setTimeout(() => {
      this.playTone(330, 0.3, "sine", 0.15, 440);
    }, 200);
  }

  public playStatsUp() {
    // Chime sound
    const notes = [523.25, 587.33, 659.25, 698.46, 783.99, 880.00, 987.77, 1046.50];
    notes.forEach((note, idx) => {
      setTimeout(() => {
        this.playTone(note, 0.12, "square", 0.08);
      }, idx * 60);
    });
  }

  public playError() {
    this.playTone(150, 0.3, "sawtooth", 0.15);
  }

  public playFanfare() {
    // Joyous fanfare
    const arpeggio = [523.25, 659.25, 783.99, 659.25, 783.99, 1046.50];
    arpeggio.forEach((note, idx) => {
      setTimeout(() => {
        this.playTone(note, 0.15, "square", 0.08);
      }, idx * 120);
    });
  }

  public startBgm() {
    this.init();
    if (!this.ctx || this.isBgmPlaying) return;
    this.isBgmPlaying = true;

    // Simple 8-bit arpeggiated loop
    const baseTempo = 150; // ms per beat
    // Happy, cute retro progression: C - G - Am - F
    const melody = [
      // Bar 1: C major
      261.63, 329.63, 392.00, 329.63,
      261.63, 329.63, 392.00, 523.25,
      // Bar 2: G major
      196.00, 246.94, 293.66, 246.94,
      196.00, 246.94, 293.66, 392.00,
      // Bar 3: A minor
      220.00, 261.63, 329.63, 261.63,
      220.00, 261.63, 329.63, 440.00,
      // Bar 4: F major
      174.61, 220.00, 261.63, 220.00,
      349.23, 261.63, 220.00, 174.61
    ];

    let noteIndex = 0;
    this.bgmInterval = setInterval(() => {
      if (!this.enabled) return;
      if (this.ctx && this.ctx.state === "suspended") {
        return; // Don't crash if browser blocked it
      }
      
      const freq = melody[noteIndex];
      // Play a very soft, mellow triangle wave for BGM
      this.playTone(freq, 0.12, "triangle", 0.03);
      
      // Add a tiny bass line on beat 1 and 5
      if (noteIndex % 4 === 0) {
        this.playTone(freq / 2, 0.2, "sine", 0.04);
      }

      noteIndex = (noteIndex + 1) % melody.length;
    }, baseTempo);
  }

  public stopBgm() {
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
    this.isBgmPlaying = false;
  }

  public playSleep() {
    this.playTone(165, 0.4, "sine", 0.12, 220);
    setTimeout(() => {
      this.playTone(220, 0.5, "sine", 0.10, 165);
    }, 450);
  }

  private summonBgmInterval: any = null;
  private isSummonBgmPlaying = false;

  public startSummonBgm() {
    this.init();
    if (!this.ctx || this.isSummonBgmPlaying) return;
    this.isSummonBgmPlaying = true;
    
    // Stop normal BGM first
    this.stopBgm();

    // Mysterious synth arpeggio loop: Dm - Am - Bb - C
    const melody = [
      293.66, 349.23, 440.00, 587.33,
      440.00, 349.23, 220.00, 261.63,
      329.63, 440.00, 329.63, 261.63,
      233.08, 293.66, 349.23, 466.16,
      261.63, 329.63, 392.00, 523.25
    ];

    let noteIndex = 0;
    this.summonBgmInterval = setInterval(() => {
      if (!this.enabled || !this.ctx) return;
      if (this.ctx.state === "suspended") return;

      const freq = melody[noteIndex];
      this.playTone(freq, 0.15, "triangle", 0.045);
      
      // Fast tempo pulse
      noteIndex = (noteIndex + 1) % melody.length;
    }, 110);
  }

  public stopSummonBgm() {
    if (this.summonBgmInterval) {
      clearInterval(this.summonBgmInterval);
      this.summonBgmInterval = null;
    }
    this.isSummonBgmPlaying = false;
  }
}

export const audio = new AudioSynth();
