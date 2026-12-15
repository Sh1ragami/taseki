// Hybrid Real-MP3 + Web Audio Sound Effects & Ambient Soundscape Manager

export type AmbienceZone = "ranch" | "town" | "shrine" | null;
export type BgmZone = "shop" | "arena" | "battle" | "ranch" | "town" | "casino" | null;

const AMBIENCE_FILES: Record<Exclude<AmbienceZone, null>, { src: string; volume: number }> = {
  ranch: { src: "/sfx/amb_ranch.mp3", volume: 0.065 },
  town: { src: "/sfx/amb_town.mp3", volume: 0.055 },
  shrine: { src: "/sfx/amb_shrine.mp3", volume: 0.10 },
};

const BGM_FILES: Record<Exclude<BgmZone, null>, { src: string; volume: number }> = {
  shop: { src: "/sfx/bgm_shop.mp3", volume: 0.11 },
  arena: { src: "/sfx/bgm_arena.mp3", volume: 0.11 },
  battle: { src: "/sfx/bgm_battle.mp3", volume: 0.09 },
  ranch: { src: "/sfx/bgm_ranch.mp3", volume: 0.10 },
  town: { src: "/sfx/bgm_town.mp3", volume: 0.11 },
  casino: { src: "/sfx/bgm_casino.mp3", volume: 0.12 },
};

class AudioSynth {
  private ctx: AudioContext | null = null;
  private bgmInterval: any = null;
  private isBgmPlaying = false;
  private _enabled = true;

  private sfxCache = new Map<string, HTMLAudioElement>();
  private sfxBufferCache = new Map<string, AudioBuffer>();
  private sfxBufferLoading = new Map<string, Promise<AudioBuffer | null>>();
  private currentAmbienceZone: AmbienceZone = null;
  private ambienceEl: HTMLAudioElement | null = null;
  private activeAmbienceEls = new Set<HTMLAudioElement>();
  private ambienceGenId = 0;
  private pendingAmbienceZone: AmbienceZone = null;

  private currentBgmZone: BgmZone = null;
  private zoneBgmEl: HTMLAudioElement | null = null;
  private activeBgmEls = new Set<HTMLAudioElement>();
  private bgmGenId = 0;
  private pendingBgmZone: BgmZone = null;

  private stopAllElements(set: Set<HTMLAudioElement>) {
    set.forEach((el) => {
      try {
        el.pause();
        el.currentTime = 0;
        el.removeAttribute("src");
        el.load();
      } catch {}
    });
    set.clear();
  }

  public get enabled() {
    return this._enabled;
  }

  public set enabled(val: boolean) {
    this._enabled = val;
    if (!val) {
      this.stopBgm();
      this.stopSummonBgm();
      if (this.ambienceEl) { try { this.ambienceEl.pause(); } catch {} }
      if (this.zoneBgmEl) { try { this.zoneBgmEl.pause(); } catch {} }
    } else {
      if (this.ambienceEl && this.currentAmbienceZone) {
        this.ambienceEl.play().catch(() => {});
      }
      if (this.zoneBgmEl && this.currentBgmZone) {
        this.zoneBgmEl.play().catch(() => {});
      }
    }
  }

  constructor() {
    if (typeof window !== "undefined") {
      const unlock = () => {
        if (this.pendingAmbienceZone && this._enabled) {
          const z = this.pendingAmbienceZone;
          this.pendingAmbienceZone = null;
          this.setAmbience(z);
        }
        if (this.pendingBgmZone && this._enabled) {
          const bz = this.pendingBgmZone;
          this.pendingBgmZone = null;
          this.setZoneBgm(bz);
        }
        window.removeEventListener("pointerdown", unlock);
        window.removeEventListener("keydown", unlock);
      };
      window.addEventListener("pointerdown", unlock, { passive: true });
      window.addEventListener("keydown", unlock, { passive: true });
    }
  }

  private init() {
    if (this.ctx) return;
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      this.ctx = new AudioContextClass();
    }
  }

  private loadSfxBuffer(path: string): Promise<AudioBuffer | null> {
    const cached = this.sfxBufferCache.get(path);
    if (cached) return Promise.resolve(cached);
    const pending = this.sfxBufferLoading.get(path);
    if (pending) return pending;

    this.init();
    if (!this.ctx) return Promise.resolve(null);
    const ctx = this.ctx;

    const p = fetch(path)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject()))
      .then((arr) => ctx.decodeAudioData(arr))
      .then((buf) => {
        this.sfxBufferCache.set(path, buf);
        this.sfxBufferLoading.delete(path);
        return buf;
      })
      .catch(() => {
        this.sfxBufferLoading.delete(path);
        return null;
      });
    this.sfxBufferLoading.set(path, p);
    return p;
  }

  private playFile(path: string, volume = 0.5, maxDurationMs?: number) {
    if (!this._enabled) return;
    // Use Web Audio API AudioBufferSourceNode (0 DOM/GStreamer overhead, zero memory/thread leaks in WebKitGTK!)
    try {
      this.init();
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        const cached = this.sfxBufferCache.get(path);
        if (cached) {
          const src = this.ctx.createBufferSource();
          const gain = this.ctx.createGain();
          src.buffer = cached;
          const clampedVol = Math.max(0, Math.min(1, volume));
          const now = this.ctx.currentTime;
          gain.gain.setValueAtTime(clampedVol, now);
          if (maxDurationMs) {
            const durSec = maxDurationMs / 1000;
            gain.gain.setValueAtTime(clampedVol, now + Math.max(0.02, durSec - 0.08));
            gain.gain.linearRampToValueAtTime(0.0001, now + durSec);
            src.connect(gain);
            gain.connect(this.ctx.destination);
            src.start(now);
            src.stop(now + durSec + 0.02);
          } else {
            src.connect(gain);
            gain.connect(this.ctx.destination);
            src.start(now);
          }
          return;
        }
        // First time playing this SFX: decode asynchronously into cache and play once ready
        this.loadSfxBuffer(path).then((buf) => {
          if (!buf || !this._enabled || !this.ctx) return;
          try {
            const src = this.ctx.createBufferSource();
            const gain = this.ctx.createGain();
            src.buffer = buf;
            gain.gain.setValueAtTime(Math.max(0, Math.min(1, volume)), this.ctx.currentTime);
            src.connect(gain);
            gain.connect(this.ctx.destination);
            src.start();
            if (maxDurationMs) {
              src.stop(this.ctx.currentTime + maxDurationMs / 1000);
            }
          } catch {}
        });
        return;
      }
    } catch {}

    // Fallback: single reused HTMLAudioElement (never cloneNode!)
    if (typeof Audio === "undefined") return;
    try {
      let base = this.sfxCache.get(path);
      if (!base) {
        base = new Audio(path);
        base.preload = "auto";
        this.sfxCache.set(path, base);
      }
      base.volume = Math.max(0, Math.min(1, volume));
      base.currentTime = 0;
      base.play().catch(() => {});
    } catch {}
  }

  private getGlobalAudioEl(key: "__repofarmBgmEl" | "__repofarmAmbienceEl"): HTMLAudioElement {
    const w = window as any;
    if (!w[key]) {
      const el = new Audio();
      el.loop = true;
      w[key] = el;
    }
    return w[key] as HTMLAudioElement;
  }

  public stopAll() {
    this.stopBgm();
    this.stopSummonBgm();
    if (typeof window !== "undefined") {
      const w = window as any;
      for (const k of ["__repofarmBgmEl", "__repofarmAmbienceEl"]) {
        if (w[k]) {
          try {
            w[k].pause();
            w[k].currentTime = 0;
            w[k].removeAttribute("src");
            w[k].load();
          } catch {}
        }
      }
    }
    this.ambienceEl = null;
    this.zoneBgmEl = null;
    this.currentAmbienceZone = null;
    this.currentBgmZone = null;
  }

  public setAmbience(zone: AmbienceZone) {
    if (zone === this.currentAmbienceZone) {
      if (this._enabled && this.ambienceEl && this.ambienceEl.paused && zone) {
        this.ambienceEl.play().catch(() => {
          this.pendingAmbienceZone = zone;
        });
      }
      return;
    }

    const gen = ++this.ambienceGenId;
    this.currentAmbienceZone = zone;
    this.pendingAmbienceZone = null;

    if (typeof Audio === "undefined" || typeof window === "undefined") return;

    // Window-global singleton HTMLAudioElement guarantees two ambiences can NEVER overlap (even across HMR!)
    const el = this.getGlobalAudioEl("__repofarmAmbienceEl");
    this.ambienceEl = el;

    try {
      el.pause();
      el.currentTime = 0;
    } catch {}

    if (!zone) {
      try {
        el.removeAttribute("src");
        el.load();
      } catch {}
      return;
    }

    const cfg = AMBIENCE_FILES[zone];
    el.src = cfg.src;
    el.loop = true;
    el.volume = cfg.volume;

    if (this._enabled) {
      el.play()
        .then(() => {
          if (gen !== this.ambienceGenId || !this._enabled) {
            try { el.pause(); } catch {}
          }
        })
        .catch(() => {
          if (gen === this.ambienceGenId) {
            this.pendingAmbienceZone = zone;
          }
        });
    }
  }

  public setZoneBgm(zone: BgmZone) {
    // Always stop legacy synth / summon arpeggio so two BGMs can NEVER overlap
    this.stopBgm();
    if (zone !== null) {
      this.stopSummonBgm();
    }

    if (zone === this.currentBgmZone) {
      if (this._enabled && this.zoneBgmEl && this.zoneBgmEl.paused && zone) {
        this.zoneBgmEl.play().catch(() => {
          this.pendingBgmZone = zone;
        });
      }
      return;
    }

    const gen = ++this.bgmGenId;
    this.currentBgmZone = zone;
    this.pendingBgmZone = null;

    if (typeof Audio === "undefined" || typeof window === "undefined") return;

    // Window-global singleton HTMLAudioElement makes duplicate BGM physically impossible (even across HMR!)
    const el = this.getGlobalAudioEl("__repofarmBgmEl");
    this.zoneBgmEl = el;

    try {
      el.pause();
      el.currentTime = 0;
    } catch {}

    if (!zone) {
      try {
        el.removeAttribute("src");
        el.load();
      } catch {}
      return;
    }

    const cfg = BGM_FILES[zone];
    el.src = cfg.src;
    el.loop = true;
    el.volume = cfg.volume;

    if (this._enabled) {
      el.play()
        .then(() => {
          if (gen !== this.bgmGenId || !this._enabled) {
            try { el.pause(); } catch {}
          }
        })
        .catch(() => {
          if (gen === this.bgmGenId) {
            this.pendingBgmZone = zone;
          }
        });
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
    if (!this.ctx || !this._enabled) return;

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
    gainNode.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  // --- UI & Navigation SFX (Crisp Foreground Levels over Gentle BGM) ---
  public playSelect() {
    if (!this._enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      // Subtle, crisp wooden RPG cursor tick (short, quiet, zero loud "pon" pop)
      osc.type = "triangle";
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.024);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1800, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.036);
    } catch {}
  }

  public playConfirm() {
    this.playFile("/sfx/confirm.mp3", 0.52);
  }

  public playCancel() {
    this.playFile("/sfx/cancel.mp3", 0.48);
  }

  public playError() {
    this.playFile("/sfx/error.mp3", 0.75);
  }

  public playBag() {
    this.playFile("/sfx/bag.mp3", 0.78);
  }

  public playFootsteps(surface: "dirt" | "gravel" | "door" = "dirt") {
    if (surface === "door") {
      this.playFile("/sfx/footsteps_dirt.mp3", 0.72, 420);
      setTimeout(() => this.playFile("/sfx/door_open.mp3", 0.82), 180);
    } else if (surface === "gravel") {
      this.playFile("/sfx/footsteps_gravel.mp3", 0.78, 680);
    } else {
      this.playFile("/sfx/footsteps_dirt.mp3", 0.80, 680);
    }
  }

  public playDoorOpen() {
    this.playFile("/sfx/door_open.mp3", 0.82);
  }

  // --- Combat & Arena VFX SFX (Real Studio MP3s from 効果音/戦闘!) ---
  public playSkirmishClash(step: number = 2) {
    if (!this._enabled) return;
    if (step === 1) {
      this.playFile("/sfx/skirmish_hit.mp3", 0.34);
    } else if (step === 2) {
      this.playFile("/sfx/skirmish_clash1.mp3", 0.42);
    } else {
      this.playFile("/sfx/skirmish_clash2.mp3", 0.38);
    }
  }

  public playSpecialAttack(artId: string = "cyber_slash") {
    if (!this._enabled) return;
    const fileMap: Record<string, string> = {
      cyber_slash: "/sfx/art_cyber_slash.mp3",
      crimson_inferno: "/sfx/art_crimson_inferno.mp3",
      thunder_judgement: "/sfx/art_thunder_judgement.mp3",
      sakura_storm: "/sfx/art_sakura_storm.mp3",
      void_nova: "/sfx/art_void_nova.mp3",
    };
    this.playFile(fileMap[artId] || "/sfx/art_cyber_slash.mp3", 0.78);
  }

  public playCutInFlash() {
    if (!this._enabled) return;
    this.playFile("/sfx/cutin_flash.mp3", 0.76);
  }

  public playCounterHit() {
    if (!this._enabled) return;
    this.playFile("/sfx/counter_hit.mp3", 0.78);
  }

  public playKoFinish(artId: string = "cyber_slash") {
    if (!this._enabled) return;
    this.playSpecialAttack(artId);
    setTimeout(() => {
      this.playFile("/sfx/ko_finish.mp3", 0.85);
    }, 150);
  }

  // --- Economy & Care SFX ---
  public playCoin() {
    this.playFile("/sfx/coin.mp3", 0.82);
  }

  // --- Dedicated Guild Casino SFX ---
  public playCasinoLever() {
    this.playFile("/sfx/casino_lever.mp3", 0.82);
  }

  public playCasinoReelStop() {
    this.playFile("/sfx/casino_reel_stop.mp3", 0.72);
  }

  public playCasinoCoins() {
    this.playFile("/sfx/casino_win_coins.mp3", 0.80);
  }

  public playCasinoJackpot() {
    this.playFile("/sfx/casino_jackpot.mp3", 0.85);
  }

  public playCasinoCardFlip() {
    this.playFile("/sfx/casino_card_flip.mp3", 0.72);
  }

  public playCasinoLose() {
    this.playFile("/sfx/casino_lose.mp3", 0.68);
  }

  public playThrow() {
    this.playFile("/sfx/throw.mp3", 0.80);
  }

  public playEat() {
    this.playFile("/sfx/sfx_munch.mp3", 0.85);
  }

  public playScold() {
    this.playFile("/sfx/warn.mp3", 0.78);
  }

  public playPraise() {
    this.playFile("/sfx/success.mp3", 0.78);
  }

  // --- Training, Rest & Summon SFX ---
  public playSummon() {
    this.playFile("/sfx/summon.mp3", 0.85);
  }

  public playWork() {
    this.playFile("/sfx/work.mp3", 0.80);
  }

  public playHardWork() {
    this.playFile("/sfx/hard_work.mp3", 0.82);
  }

  public playRest() {
    this.playFile("/sfx/sleep.mp3", 0.75);
  }

  public playSleep() {
    this.playFile("/sfx/sleep.mp3", 0.80);
  }

  public playStatsUp() {
    this.playFile("/sfx/stats_up.mp3", 0.80);
  }

  public playFanfare() {
    this.playFile("/sfx/sfx_victory.mp3", 0.82);
  }

  public playDefeat() {
    this.playFile("/sfx/sfx_defeat.mp3", 0.78);
  }

  // --- Dedicated Battle Arena SFX ---
  public playAttackHit() {
    this.playFile("/sfx/hit.mp3", 0.85);
  }

  public playHeavyHit() {
    this.playFile("/sfx/heavy_hit.mp3", 0.90);
  }

  public playMagicAttack(element: "fire" | "thunder" = "fire") {
    this.playFile(element === "thunder" ? "/sfx/magic_thunder.mp3" : "/sfx/magic_fire.mp3", 0.85);
  }

  public playDodge() {
    this.playFile("/sfx/dodge.mp3", 0.78);
  }

  public playGuard() {
    this.playFile("/sfx/guard.mp3", 0.82);
  }

  // --- Lightweight Synth Voice / Micro-SFX ---
  public playTextChar() {
    this.playTone(300 + Math.random() * 45, 0.025, "triangle", 0.022);
  }

  public playMonsterJoy() {
    this.playFile("/sfx/sfx_monster_joy.mp3", 0.82);
  }

  public playMonsterSad() {
    this.playFile("/sfx/sfx_monster_sad.mp3", 0.78);
  }

  // --- Optional Chiptune BGM Toggle ---
  public startBgm() {
    this.init();
    if (!this.ctx || this.isBgmPlaying) return;
    this.isBgmPlaying = true;

    const baseTempo = 420;
    const melody = [
      261.63, 329.63, 392.00, 493.88,
      392.00, 329.63, 261.63, 329.63,
      349.23, 440.00, 523.25, 659.25,
      523.25, 440.00, 349.23, 440.00,
      392.00, 493.88, 587.33, 783.99,
      587.33, 493.88, 392.00, 493.88,
      261.63, 329.63, 392.00, 523.25,
      392.00, 329.63, 261.63, 196.00,
    ];

    let noteIndex = 0;
    this.bgmInterval = setInterval(() => {
      if (!this._enabled) return;
      if (this.ctx && this.ctx.state === "suspended") return;

      const freq = melody[noteIndex];
      this.playTone(freq, 0.28, "triangle", 0.02);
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

  private summonBgmInterval: any = null;
  private isSummonBgmPlaying = false;

  public startSummonBgm() {
    this.init();
    if (!this.ctx || this.isSummonBgmPlaying) return;
    this.setZoneBgm(null);
    this.stopBgm();
    this.isSummonBgmPlaying = true;

    const melody = [
      293.66, 349.23, 440.00, 587.33,
      440.00, 349.23, 220.00, 261.63,
      329.63, 440.00, 329.63, 261.63,
      233.08, 293.66, 349.23, 466.16,
      261.63, 329.63, 392.00, 523.25,
    ];

    let noteIndex = 0;
    this.summonBgmInterval = setInterval(() => {
      if (!this._enabled || !this.ctx) return;
      if (this.ctx.state === "suspended") return;
      const freq = melody[noteIndex];
      this.playTone(freq, 0.15, "triangle", 0.045);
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

const globalWin = typeof window !== "undefined" ? (window as any) : null;
if (globalWin?.__repofarmAudio && typeof globalWin.__repofarmAudio.stopAll === "function") {
  globalWin.__repofarmAudio.stopAll();
}
export const audio: AudioSynth = new AudioSynth();
if (globalWin) {
  globalWin.__repofarmAudio = audio;
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    audio.stopAll();
  });
}
