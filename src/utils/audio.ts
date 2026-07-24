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
    this.playTone(880, 0.05, "square", 0.025);
  }

  public playConfirm() {
    this.playTone(660, 0.08, "square", 0.025);
    setTimeout(() => {
      this.playTone(880, 0.12, "square", 0.025);
    }, 80);
  }

  public playCancel() {
    this.playTone(440, 0.08, "square", 0.025);
    setTimeout(() => {
      this.playTone(330, 0.15, "square", 0.025);
    }, 80);
  }

  public playSummon() {
    this.init();
    if (!this.ctx || !this.enabled) return;
    
    // Laser sweeps
    let time = 0;
    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        this.playTone(1500 - i * 300, 0.15, "sawtooth", 0.02, 100);
      }, time);
      time += 150;
    }

    // High arpeggio
    setTimeout(() => {
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        setTimeout(() => {
          this.playTone(freq, 0.25, "triangle", 0.035);
        }, idx * 100);
      });
    }, 600);
  }

  public playWork() {
    // 8-bit crunch sound
    let time = 0;
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        this.playTone(300 + Math.random() * 200, 0.08, "triangle", 0.035);
      }, time);
      time += 100;
    }
  }

  public playHardWork() {
    let time = 0;
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        this.playTone(200 + i * 150, 0.06, "sawtooth", 0.025);
      }, time);
      time += 80;
    }
  }

  public playRest() {
    this.playTone(220, 0.2, "sine", 0.035, 330);
    setTimeout(() => {
      this.playTone(330, 0.3, "sine", 0.035, 440);
    }, 200);
  }

  public playStatsUp() {
    // Chime sound
    const notes = [523.25, 587.33, 659.25, 698.46, 783.99, 880.00, 987.77, 1046.50];
    notes.forEach((note, idx) => {
      setTimeout(() => {
        this.playTone(note, 0.12, "square", 0.025);
      }, idx * 60);
    });
  }

  public playError() {
    this.playTone(150, 0.3, "sawtooth", 0.04);
  }

  public playCoin() {
    this.playTone(987.77, 0.08, "square", 0.02); // B5
    setTimeout(() => {
      this.playTone(1318.51, 0.22, "square", 0.02); // E6
    }, 60);
  }

  public playTextChar() {
    // Soft, chirpy triangle wave around 300Hz-345Hz for text typing talk
    this.playTone(300 + Math.random() * 45, 0.025, "triangle", 0.015);
  }

  public playMonsterJoy() {
    // Cute high-pitched chiptune sound ("Kyuu-in! ✨")
    this.playTone(523.25, 0.05, "triangle", 0.03); // C5
    setTimeout(() => {
      this.playTone(783.99, 0.05, "triangle", 0.03); // G5
    }, 40);
    setTimeout(() => {
      this.playTone(1046.50, 0.15, "triangle", 0.03, 1318.51); // C6 -> E6 (slide)
    }, 80);
  }

  public playMonsterSad() {
    // Shonbori down-pitch sound ("Kyuuu... 😢")
    this.playTone(330, 0.12, "sine", 0.03, 220); // E4 -> A3
    setTimeout(() => {
      this.playTone(220, 0.20, "sine", 0.025, 165); // A3 -> E3
    }, 100);
  }

  public playBag() {
    this.playTone(330, 0.08, "triangle", 0.025);
    setTimeout(() => {
      this.playTone(440, 0.12, "triangle", 0.025);
    }, 50);
  }

  public playThrow() {
    this.playTone(260, 0.18, "sine", 0.025, 660);
  }

  public playEat() {
    this.playTone(600, 0.04, "triangle", 0.04);
    setTimeout(() => {
      this.playTone(450, 0.04, "triangle", 0.04);
    }, 50);
    setTimeout(() => {
      this.playTone(700, 0.07, "triangle", 0.03);
    }, 100);
  }

  public playScold() {
    this.playTone(220, 0.16, "sawtooth", 0.035, 110);
  }

  public playPraise() {
    const notes = [659.25, 783.99, 987.77, 1318.51];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone(freq, 0.12, "sine", 0.02);
      }, idx * 50);
    });
  }

  public playFanfare() {
    // Joyous fanfare
    const arpeggio = [523.25, 659.25, 783.99, 659.25, 783.99, 1046.50];
    arpeggio.forEach((note, idx) => {
      setTimeout(() => {
        this.playTone(note, 0.15, "square", 0.025);
      }, idx * 120);
    });
  }

  public startBgm() {
    this.init();
    if (!this.ctx || this.isBgmPlaying) return;
    this.isBgmPlaying = true;

    // Slower, relaxed chill tempo (420ms per beat)
    const baseTempo = 420; 
    // Healing & cozy chords: Cmaj7 -> Fmaj7 -> G -> C
    const melody = [
      // Bar 1: Cmaj7 (C-E-G-B)
      261.63, 329.63, 392.00, 493.88,
      392.00, 329.63, 261.63, 329.63,
      // Bar 2: Fmaj7 (F-A-C-E)
      349.23, 440.00, 523.25, 659.25,
      523.25, 440.00, 349.23, 440.00,
      // Bar 3: G (G-B-D-G)
      392.00, 493.88, 587.33, 783.99,
      587.33, 493.88, 392.00, 493.88,
      // Bar 4: C (C-E-G-C)
      261.63, 329.63, 392.00, 523.25,
      392.00, 329.63, 261.63, 196.00
    ];

    let noteIndex = 0;
    this.bgmInterval = setInterval(() => {
      if (!this.enabled) return;
      if (this.ctx && this.ctx.state === "suspended") {
        return; // Don't crash if browser blocked it
      }
      
      const freq = melody[noteIndex];
      // Play a soft, mellow triangle wave for chilling BGM
      this.playTone(freq, 0.28, "triangle", 0.02);
      
      // Gentle sine bass line on beat 1 of each 8-beat bar
      if (noteIndex % 8 === 0) {
        this.playTone(freq / 2, 0.8, "sine", 0.03);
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
