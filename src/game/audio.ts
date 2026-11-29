/**
 * 100% Offline Procedural Web Audio + Native Indian-Voice SpeechSynthesis Engine
 * for "PC Solution The Chai Rush!":
 *  1. Audible spoken Indian-English / Hindi (en-IN / hi-IN) voice callouts during gameplay
 *     via window.speechSynthesis with varied speaker pitch/rate and strict 4-6s cooldown.
 *  2. Subtle procedural Indian street background ambience during active runs:
 *     low traffic/engine hum, soft crowd murmur bed, and occasional distant street horns/bells.
 *  3. Crisp, clean arcade SFX (harmonic coin & power-up chimes, filtered-noise air whooshes,
 *     auto/scooter double-horns, electric UPS/CAT6 zap, dog bark, ceramic clink, single drip)
 *     with ZERO harsh sawtooth formant buzz.
 *  4. Clean audio handoff: immediately cancels speechSynthesis and silences street ambience/BGM
 *     whenever a cutscene video plays, when muted, when paused, or when a run ends.
 */

import {
  DifficultyId,
  EndingSfxKind,
  GamePhase,
  RunLeg,
  RoadZoneKind,
  WeatherId,
} from './types';
import {
  AmbientAudioProfile,
  AmbientOneShotTrigger,
  EnvironmentSnapshot,
  EnvironmentTransitionCue,
  computeAmbientAudioProfile,
  detectEnvironmentTransition,
  pickAmbientTrigger,
} from './ambientAudio';

export interface AmbientMixState {
  phase: GamePhase;
  speedRatio: number; // 0..1
  customerProximity: number; // 0 (far) .. 1 (right behind runner!)
  customersPacified?: boolean;
  /** Preferred weather identifier matching RunStats.weatherId */
  weatherId?: WeatherId;
  /** Backwards-compatible alias for weatherId */
  weather?: WeatherId;
  difficulty?: DifficultyId;
  sceneryName?: string;
  activeZoneKind?: RoadZoneKind;
  leg?: RunLeg;
}

export type SpeakerStyle = 'customer_urgent' | 'customer_whiny' | 'boss' | 'shopkeeper' | 'happy_customer';

export const CHASE_VOICE_LINES: readonly { text: string; style: SpeakerStyle }[] = [
  { text: 'Arre ruk bhai!', style: 'customer_urgent' },
  { text: 'Mera laptop abhi chahiye!', style: 'customer_whiny' },
  { text: 'Printer hang ho gaya!', style: 'customer_urgent' },
  { text: 'Jaldi chai le aa!', style: 'boss' },
  { text: 'Bhaiya, Windows 7 dal do!', style: 'customer_whiny' },
  { text: 'Printer offline aa raha hai!', style: 'customer_urgent' },
];

export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private trafficGain: GainNode | null = null;
  private trafficFilter: BiquadFilterNode | null = null;
  private murmurGain: GainNode | null = null;
  private murmurFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private kettleGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private roadRumbleSource: AudioBufferSourceNode | null = null;
  private crowdMurmurSource: AudioBufferSourceNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private kettleSource: AudioBufferSourceNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineLfo: OscillatorNode | null = null;
  private murmurLfo: OscillatorNode | null = null;

  private muted = false;
  private externalVideoPlaying = false;
  private started = false;
  private mixState: AmbientMixState = {
    phase: 'title',
    speedRatio: 0.2,
    customerProximity: 0.15,
    customersPacified: false,
    weatherId: 'clear',
    weather: 'clear',
    difficulty: 'easy',
    sceneryName: 'Morning Bazaar',
    activeZoneKind: 'normal',
    leg: 'to_teashop',
  };
  private lastEnvSnapshot: EnvironmentSnapshot | null = null;
  private activeSoundscape: AmbientAudioProfile['activeSoundscape'] = 'silent';

  private musicTimer = 0;
  private musicStep = 0;
  private ambientAccentCooldown = 2.6;
  private thunderCooldown = 5.5;
  private chaseFootstepCooldown = 0.7;
  private voiceAmbientCooldown = 3.2;

  // SpeechSynthesis state
  private preferredVoices: SpeechSynthesisVoice[] = [];
  private lastSpokenAtMs = 0;
  private nextSpeechCooldownMs = 4500;
  private speechListenerAttached = false;
  private unlockListenersAttached = false;

  constructor(muted = false) {
    this.muted = muted;
    this.initSpeechVoices();
    this.attachGlobalUnlockListeners();
  }

  private attachGlobalUnlockListeners(): void {
    if (typeof window === 'undefined' || this.unlockListenersAttached) return;
    this.unlockListenersAttached = true;
    const onFirstGesture = () => {
      this.unlock();
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('touchstart', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('touchstart', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });
  }

  private initSpeechVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const refresh = () => {
      try {
        const all = window.speechSynthesis.getVoices();
        if (!all || all.length === 0) return;
        const ranked = [...all].sort((a, b) => {
          const score = (v: SpeechSynthesisVoice) => {
            const lang = v.lang.toLowerCase();
            if (lang === 'en-in') return 4;
            if (lang === 'hi-in') return 3;
            if (lang.startsWith('en-')) return 2;
            if (lang.startsWith('hi')) return 1;
            return 0;
          };
          return score(b) - score(a);
        });
        this.preferredVoices = ranked;
      } catch {
        // Ignore browser speech voice errors
      }
    };
    refresh();
    if (!this.speechListenerAttached) {
      this.speechListenerAttached = true;
      try {
        window.speechSynthesis.addEventListener('voiceschanged', refresh);
      } catch {
        // Safari fallback
      }
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isSilenced() ? 0 : 0.78;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.0;
      this.musicGain.connect(this.masterGain);

      this.trafficGain = this.ctx.createGain();
      this.trafficGain.gain.value = 0.0;
      this.trafficGain.connect(this.masterGain);

      this.murmurGain = this.ctx.createGain();
      this.murmurGain.gain.value = 0.0;
      this.murmurGain.connect(this.masterGain);

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0.0;
      this.rainGain.connect(this.masterGain);

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.0;
      this.windGain.connect(this.masterGain);

      this.kettleGain = this.ctx.createGain();
      this.kettleGain.gain.value = 0.0;
      this.kettleGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.8;
      this.sfxGain.connect(this.masterGain);

      this.buildNoiseBuffer();
      this.startContinuousStreetBed();
      this.started = true;
    }

    if (this.ctx.state === 'suspended' && !this.externalVideoPlaying) {
      this.ctx.resume().catch(() => {});
    }
  }

  private isSilenced(): boolean {
    return this.muted || this.externalVideoPlaying;
  }

  private syncMasterVolume(): void {
    if (!this.masterGain || !this.ctx) return;
    this.masterGain.gain.setTargetAtTime(
      this.isSilenced() ? 0 : 0.78,
      this.ctx.currentTime,
      0.03
    );
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.cancelSpeech();
    }
    this.syncMasterVolume();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /** Cleanly mutes & suspends all Web Audio + speechSynthesis while MP4 cutscenes play */
  public setExternalVideoPlaying(active: boolean): void {
    this.externalVideoPlaying = active;
    if (active) {
      this.cancelSpeech();
      this.silenceAmbienceImmediately();
    }
    this.syncMasterVolume();
    if (this.ctx) {
      if (active && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      } else if (!active && !this.muted && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
  }

  /** Immediately stops spoken voices and drops street ambience/BGM on Pause, Cutscene, or Run End */
  public stopAllGameplayAudio(): void {
    this.cancelSpeech();
    this.silenceAmbienceImmediately();
  }

  private silenceAmbienceImmediately(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.trafficGain?.gain.setTargetAtTime(0, now, 0.03);
    this.murmurGain?.gain.setTargetAtTime(0, now, 0.03);
    this.rainGain?.gain.setTargetAtTime(0, now, 0.03);
    this.windGain?.gain.setTargetAtTime(0, now, 0.03);
    this.kettleGain?.gain.setTargetAtTime(0, now, 0.03);
    this.musicGain?.gain.setTargetAtTime(0, now, 0.03);
  }

  public getActiveSoundscape(): AmbientAudioProfile['activeSoundscape'] {
    return this.activeSoundscape;
  }

  public cancelSpeech(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }

  /**
   * Speaks short energetic Indian-street Hinglish lines via window.speechSynthesis
   * with Indian voice preference (en-IN / hi-IN), per-speaker pitch/rate variation,
   * and a 4–6 second cooldown so voices never overlap or spam.
   */
  public speakLine(text: string, style: SpeakerStyle = 'customer_urgent', force = false): void {
    if (this.isSilenced()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (this.mixState.phase !== 'playing' && !force) return;

    const nowMs = performance.now();
    if (!force && nowMs - this.lastSpokenAtMs < this.nextSpeechCooldownMs) {
      return;
    }

    try {
      const synth = window.speechSynthesis;
      if (synth.speaking && !force) return;
      if (force) synth.cancel();

      const utter = new SpeechSynthesisUtterance(text);
      const voices = this.preferredVoices.length > 0 ? this.preferredVoices : synth.getVoices();
      const indianVoices = voices.filter((v) => {
        const l = v.lang.toLowerCase();
        return l === 'en-in' || l === 'hi-in' || l.startsWith('hi');
      });

      if (indianVoices.length > 0) {
        utter.voice = indianVoices[Math.floor(Math.random() * indianVoices.length)];
        utter.lang = utter.voice.lang;
      } else if (voices.length > 0) {
        utter.voice = voices[0];
        utter.lang = 'en-IN';
      } else {
        utter.lang = 'en-IN';
      }

      switch (style) {
        case 'customer_urgent':
          utter.pitch = 1.08 + Math.random() * 0.14;
          utter.rate = 1.18 + Math.random() * 0.1;
          break;
        case 'customer_whiny':
          utter.pitch = 1.2 + Math.random() * 0.16;
          utter.rate = 1.14 + Math.random() * 0.1;
          break;
        case 'boss':
          utter.pitch = 0.84 + Math.random() * 0.1;
          utter.rate = 1.08;
          break;
        case 'shopkeeper':
          utter.pitch = 0.94 + Math.random() * 0.12;
          utter.rate = 1.12;
          break;
        case 'happy_customer':
          utter.pitch = 1.1 + Math.random() * 0.1;
          utter.rate = 1.06;
          break;
      }

      utter.volume = 0.85;
      this.lastSpokenAtMs = nowMs;
      this.nextSpeechCooldownMs = 4200 + Math.random() * 1800; // Strict 4.2s - 6.0s cooldown!
      synth.speak(utter);
    } catch {
      // Ignore browser speech errors gracefully
    }
  }

  public dispose(): void {
    this.cancelSpeech();
    try {
      this.roadRumbleSource?.stop();
      this.crowdMurmurSource?.stop();
      this.rainSource?.stop();
      this.windSource?.stop();
      this.kettleSource?.stop();
      this.engineOsc?.stop();
      this.engineLfo?.stop();
      this.murmurLfo?.stop();
    } catch {
      // ignore
    }
    this.roadRumbleSource = null;
    this.crowdMurmurSource = null;
    this.rainSource = null;
    this.windSource = null;
    this.kettleSource = null;
    this.trafficFilter = null;
    this.murmurFilter = null;
    this.rainFilter = null;
    this.windFilter = null;
    this.engineOsc = null;
    this.engineLfo = null;
    this.murmurLfo = null;
    this.lastEnvSnapshot = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.started = false;
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2;
    const brownBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const brownData = brownBuf.getChannelData(0);
    const whiteBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const whiteData = whiteBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      whiteData[i] = white * 0.48;
      last = (last + 0.045 * white) / 1.045;
      brownData[i] = last * 3.0;
    }
    this.noiseBuffer = brownBuf;
    this.whiteNoiseBuffer = whiteBuf;
  }

  /**
   * Multi-layered procedural street, weather, and location ambience beds:
   *  1. Dynamic street traffic & scooter hum (lowpass shifts with scenery, fog, and awning)
   *  2. Indian bazaar crowd murmur (bandpass tightens inside Tight Galis)
   *  3. Dedicated Monsoon rain downpour layer (crisp filtered white noise)
   *  4. Dedicated Wind layer (Summer Loo hot gusts, Winter Fog chill, Monsoon squalls)
   *  5. Sharma Chai Tapri simmering kettle steam layer
   */
  private startContinuousStreetBed(): void {
    if (
      !this.ctx ||
      !this.trafficGain ||
      !this.murmurGain ||
      !this.noiseBuffer ||
      !this.whiteNoiseBuffer
    ) {
      return;
    }

    // 1. Low-frequency road & traffic hum
    const rumble = this.ctx.createBufferSource();
    rumble.buffer = this.noiseBuffer;
    rumble.loop = true;

    const roadFilter = this.ctx.createBiquadFilter();
    roadFilter.type = 'lowpass';
    roadFilter.frequency.value = 185;
    roadFilter.Q.value = 0.7;

    const rumbleGain = this.ctx.createGain();
    rumbleGain.gain.value = 0.36;

    rumble.connect(roadFilter);
    roadFilter.connect(rumbleGain);
    rumbleGain.connect(this.trafficGain);
    rumble.start();
    this.roadRumbleSource = rumble;
    this.trafficFilter = roadFilter;

    // 2. Soft distant scooter/auto engine purr
    const eng = this.ctx.createOscillator();
    eng.type = 'triangle';
    eng.frequency.value = 58;

    const engFilter = this.ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 165;

    const engGain = this.ctx.createGain();
    engGain.gain.value = 0.055;

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 12.5;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.022;
    lfo.connect(lfoGain);
    lfoGain.connect(engGain.gain);

    eng.connect(engFilter);
    engFilter.connect(engGain);
    engGain.connect(this.trafficGain);
    eng.start();
    lfo.start();
    this.engineOsc = eng;
    this.engineLfo = lfo;

    // 3. Soft Indian market crowd murmur bed (warm bandpass-filtered noise with slow swell)
    const murmur = this.ctx.createBufferSource();
    murmur.buffer = this.noiseBuffer;
    murmur.loop = true;

    const murmurFilter = this.ctx.createBiquadFilter();
    murmurFilter.type = 'bandpass';
    murmurFilter.frequency.value = 530;
    murmurFilter.Q.value = 1.35;

    const murmurLevel = this.ctx.createGain();
    murmurLevel.gain.value = 0.24;

    const mLfo = this.ctx.createOscillator();
    mLfo.frequency.value = 0.38;
    const mLfoGain = this.ctx.createGain();
    mLfoGain.gain.value = 0.07;
    mLfo.connect(mLfoGain);
    mLfoGain.connect(murmurLevel.gain);

    murmur.connect(murmurFilter);
    murmurFilter.connect(murmurLevel);
    murmurLevel.connect(this.murmurGain);
    murmur.start();
    mLfo.start();
    this.crowdMurmurSource = murmur;
    this.murmurFilter = murmurFilter;
    this.murmurLfo = mLfo;

    // 4. Dedicated Monsoon rain hiss layer (crisp filtered white noise)
    if (this.rainGain) {
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = this.whiteNoiseBuffer;
      rainSrc.loop = true;

      const rFilter = this.ctx.createBiquadFilter();
      rFilter.type = 'bandpass';
      rFilter.frequency.value = 2500;
      rFilter.Q.value = 0.55;

      rainSrc.connect(rFilter);
      rFilter.connect(this.rainGain);
      rainSrc.start();
      this.rainSource = rainSrc;
      this.rainFilter = rFilter;
    }

    // 5. Dedicated sweeping Wind layer (Summer Loo hot gusts / Winter Fog chill / storm draft)
    if (this.windGain) {
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuffer;
      windSrc.loop = true;

      const wFilter = this.ctx.createBiquadFilter();
      wFilter.type = 'bandpass';
      wFilter.frequency.value = 540;
      wFilter.Q.value = 1.5;

      windSrc.connect(wFilter);
      wFilter.connect(this.windGain);
      windSrc.start();
      this.windSource = windSrc;
      this.windFilter = wFilter;
    }

    // 6. Sharma Chai Tapri boiling kettle simmer layer
    if (this.kettleGain) {
      const kettleSrc = this.ctx.createBufferSource();
      kettleSrc.buffer = this.whiteNoiseBuffer;
      kettleSrc.loop = true;

      const kFilter = this.ctx.createBiquadFilter();
      kFilter.type = 'bandpass';
      kFilter.frequency.value = 3400;
      kFilter.Q.value = 1.8;

      kettleSrc.connect(kFilter);
      kFilter.connect(this.kettleGain);
      kettleSrc.start();
      this.kettleSource = kettleSrc;
    }
  }

  public tick(dt: number, state: AmbientMixState): void {
    this.mixState = state;
    const weatherId: WeatherId = state.weatherId ?? state.weather ?? 'clear';
    const difficulty: DifficultyId = state.difficulty ?? 'easy';
    const activeZoneKind: RoadZoneKind = state.activeZoneKind ?? 'normal';
    const nowSec = this.ctx ? this.ctx.currentTime : performance.now() / 1000;

    const profile = computeAmbientAudioProfile({
      phase: state.phase,
      weatherId,
      difficulty,
      sceneryName: state.sceneryName,
      activeZoneKind,
      leg: state.leg,
      speedRatio: state.speedRatio,
      customerProximity: state.customerProximity,
      customersPacified: state.customersPacified,
      timeSec: nowSec,
    });
    this.activeSoundscape = profile.activeSoundscape;

    const envSnapshot: EnvironmentSnapshot = {
      phase: state.phase,
      weatherId,
      difficulty,
      activeZoneKind,
    };
    const transitionCue = detectEnvironmentTransition(this.lastEnvSnapshot, envSnapshot);
    this.lastEnvSnapshot = envSnapshot;

    if (!this.started || !this.ctx || this.ctx.state !== 'running' || this.isSilenced()) return;

    const now = this.ctx.currentTime;
    const isPlaying = state.phase === 'playing';
    const isTeaShop = state.phase === 'teashop';
    const pacified = Boolean(state.customersPacified);
    const prox = pacified ? 0.1 : Math.max(0, Math.min(1, state.customerProximity));

    // Smoothly crossfade all location- and weather-aware ambient channels
    this.trafficGain?.gain.setTargetAtTime(profile.trafficGain, now, 0.16);
    this.trafficFilter?.frequency.setTargetAtTime(profile.trafficFilterHz, now, 0.24);
    this.murmurGain?.gain.setTargetAtTime(profile.murmurGain, now, 0.18);
    this.murmurFilter?.frequency.setTargetAtTime(profile.murmurFilterHz, now, 0.24);
    this.murmurFilter?.Q.setTargetAtTime(profile.murmurFilterQ, now, 0.24);
    this.musicGain?.gain.setTargetAtTime(profile.musicGain, now, 0.16);

    this.rainGain?.gain.setTargetAtTime(profile.rainGain, now, 0.28);
    this.rainFilter?.frequency.setTargetAtTime(profile.rainFilterHz, now, 0.28);

    this.windGain?.gain.setTargetAtTime(profile.windGain, now, 0.22);
    this.windFilter?.frequency.setTargetAtTime(profile.windFilterHz, now, 0.2);
    this.windFilter?.Q.setTargetAtTime(profile.windFilterQ, now, 0.25);

    this.kettleGain?.gain.setTargetAtTime(profile.kettleGain, now, 0.22);

    if (transitionCue) {
      this.playEnvironmentTransitionCue(transitionCue, weatherId);
    }

    if (this.engineOsc) {
      const targetFreq = isPlaying ? 56 + state.speedRatio * 28 : 48;
      this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.18);
    }

    // 1. Crisp upbeat street rhythm (dhol/tabla groove during active runs)
    if (isPlaying) {
      const stepDur = 0.148 - state.speedRatio * 0.022;
      this.musicTimer += dt;
      if (this.musicTimer >= stepDur) {
        this.musicTimer -= stepDur;
        this.playMusicStep(this.musicStep);
        this.musicStep = (this.musicStep + 1) % 16;
      }
    }

    // 2. Location- & weather-aware ambient one-shot triggers (rain gusts, wind swirls, horns, birds, tapri steam)
    if (isPlaying || isTeaShop) {
      this.ambientAccentCooldown -= dt;
      if (this.ambientAccentCooldown <= 0) {
        const trigger = pickAmbientTrigger({
          phase: state.phase,
          weatherId,
          difficulty,
          activeZoneKind,
        });
        this.playAmbientTrigger(trigger);
        const [minCd, maxCd] = profile.accentCooldownRange;
        this.ambientAccentCooldown = minCd + Math.random() * Math.max(0.2, maxCd - minCd);
      }

      if (isPlaying && weatherId === 'monsoon') {
        this.thunderCooldown -= dt;
        if (this.thunderCooldown <= 0) {
          this.playDistantThunder();
          this.thunderCooldown = 8.0 + Math.random() * 6.5;
        }
      }
    }

    // 3. Subtle rhythmic chase footsteps + periodic spoken Hinglish customer lines (4-6s cooldown)
    if (isPlaying && !pacified) {
      if (prox > 0.45) {
        this.chaseFootstepCooldown -= dt;
        if (this.chaseFootstepCooldown <= 0) {
          this.playCustomerFootsteps(prox);
          this.chaseFootstepCooldown = Math.max(0.28, 0.65 - prox * 0.32);
        }
      }

      this.voiceAmbientCooldown -= dt;
      if (this.voiceAmbientCooldown <= 0) {
        const pick = CHASE_VOICE_LINES[Math.floor(Math.random() * CHASE_VOICE_LINES.length)];
        this.speakLine(pick.text, pick.style);
        this.voiceAmbientCooldown = 5.0 + Math.random() * 2.4;
      }
    }
  }

  private playMusicStep(step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;

    const boomSteps = [0, 3, 6, 8, 11, 14];
    if (boomSteps.includes(step)) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const accent = step === 0 || step === 8;
      osc.frequency.setValueAtTime(accent ? 142 : 120, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.1);
      gain.gain.setValueAtTime(accent ? 0.28 : 0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    if (step % 2 === 1 || step === 4 || step === 12) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(step === 4 || step === 12 ? 410 : 325, now);
      osc.frequency.exponentialRampToValueAtTime(185, now + 0.05);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.06);
    }

    // Clean plucked pentatonic bounce (sine + soft triangle, zero harsh sawtooth rasp)
    const melody: (number | null)[] = [
      587.3, null, 659.3, 740.0,
      880.0, null, 740.0, 659.3,
      587.3, 659.3, 880.0, null,
      987.8, 880.0, 740.0, 659.3,
    ];
    const freq = melody[step];
    if (freq) {
      const lead = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      lead.type = 'triangle';
      lead.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      lead.connect(gain);
      gain.connect(this.musicGain);
      lead.start(now);
      lead.stop(now + 0.13);
    }
  }

  /** Dispatches location- and weather-aware procedural ambient one-shot SFX */
  private playAmbientTrigger(trigger: AmbientOneShotTrigger): void {
    switch (trigger) {
      case 'auto_horn':
        this.playDistantStreetAccent('auto_horn');
        break;
      case 'cycle_bell':
        this.playDistantStreetAccent('cycle_bell');
        break;
      case 'bus_horn':
        this.playDistantStreetAccent('bus_horn');
        break;
      case 'morning_birds':
        this.playMorningBirdsSfx();
        break;
      case 'vendor_chime':
        this.playVendorChimeSfx();
        break;
      case 'rain_gust':
        this.playRainGustSfx();
        break;
      case 'puddle_drip':
        this.playPuddleDripSfx();
        break;
      case 'distant_thunder':
        this.playDistantThunder();
        break;
      case 'wind_gust':
        this.playWindGustSfx(true);
        break;
      case 'dust_swirl':
        this.playWindGustSfx(true, 1.18);
        break;
      case 'chill_breeze':
        this.playWindGustSfx(false);
        break;
      case 'fog_horn_echo':
        this.playFogHornEchoSfx();
        break;
      case 'kettle_steam':
        this.playKettleSteamSfx();
        break;
      case 'tapri_clink':
        this.playTapriClinkSfx();
        break;
    }
  }

  /** Subtle transition cue when entering a new weather, scenery, Tight Gali, or Sharma Chai Tapri */
  private playEnvironmentTransitionCue(
    cue: Exclude<EnvironmentTransitionCue, null>,
    weatherId: WeatherId
  ): void {
    if (!this.ctx || this.isSilenced()) return;
    if (cue === 'enter_teashop') {
      this.playKettleSteamSfx();
      this.playTapriClinkSfx();
    } else if (cue === 'exit_teashop') {
      this.playDistantStreetAccent('auto_horn');
    } else if (cue === 'enter_tight_gali') {
      this.playVendorChimeSfx();
    } else if (cue === 'enter_pothole_lane') {
      if (weatherId === 'monsoon') this.playPuddleDripSfx();
      else this.playDistantStreetAccent('auto_horn');
    } else if (cue === 'weather_shift') {
      if (weatherId === 'monsoon') this.playRainGustSfx();
      else if (weatherId === 'summer_loo') this.playWindGustSfx(true);
      else if (weatherId === 'winter_fog') this.playWindGustSfx(false);
      else this.playMorningBirdsSfx();
    } else if (cue === 'scenery_shift') {
      this.playDistantStreetAccent('cycle_bell');
    }
  }

  /** Quiet distant Indian street horn / bicycle bell accent mixed softly underneath gameplay */
  private playDistantStreetAccent(kind?: 'auto_horn' | 'cycle_bell' | 'bus_horn'): void {
    if (!this.ctx || !this.trafficGain || this.isSilenced()) return;
    const now = this.ctx.currentTime;
    const pick =
      kind ??
      (Math.random() < 0.45 ? 'auto_horn' : Math.random() < 0.6 ? 'cycle_bell' : 'bus_horn');

    if (pick === 'auto_horn') {
      // Soft distant auto-rickshaw beep-beep
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.17;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(480 + Math.random() * 50, t);
        filter.type = 'bandpass';
        filter.frequency.value = 900;
        filter.Q.value = 1.6;
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.trafficGain);
        osc.start(t);
        osc.stop(t + 0.13);
      }
    } else if (pick === 'cycle_bell') {
      // Distant bicycle bell "tring-tring"
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.11;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2360, t);
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(gain);
        gain.connect(this.trafficGain);
        osc.start(t);
        osc.stop(t + 0.17);
      }
    } else {
      // Soft distant bus horn
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(215, now);
      filter.type = 'lowpass';
      filter.frequency.value = 480;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.trafficGain);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  /** Swelling monsoon rain sheet & crisp droplet splatter */
  private playRainGustSfx(): void {
    if (!this.ctx || !this.sfxGain || !this.whiteNoiseBuffer || this.isSilenced()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(3600, now + 0.45);
    filter.frequency.exponentialRampToValueAtTime(1800, now + 1.15);
    filter.Q.value = 0.85;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.095, now + 0.32);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 1.24);
  }

  /** Crisp water droplet plinks for monsoon rain & waterlogged pothole stretches */
  private playPuddleDripSfx(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    const now = this.ctx.currentTime;
    const count = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < count; i++) {
      const t = now + i * (0.09 + Math.random() * 0.08);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const startHz = 950 + Math.random() * 550;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startHz, t);
      osc.frequency.exponentialRampToValueAtTime(startHz * 1.65, t + 0.055);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.045, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.075);
    }
  }

  /** Sweeping procedural wind gust (warm dusty howl for Summer Loo, airy whistle for Winter Fog) */
  private playWindGustSfx(warm: boolean, intensity = 1.0): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.isSilenced()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const lo = warm ? 320 : 780;
    const hi = warm ? 740 : 1480;
    filter.frequency.setValueAtTime(lo, now);
    filter.frequency.exponentialRampToValueAtTime(hi, now + 0.52);
    filter.frequency.exponentialRampToValueAtTime(lo * 0.9, now + 1.35);
    filter.Q.value = warm ? 2.6 : 3.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11 * intensity, now + 0.42);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 1.44);
  }

  /** Distant fog-muffled horn echo for Winter Fog mornings */
  private playFogHornEchoSfx(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    const now = this.ctx.currentTime;
    for (let echo = 0; echo < 2; echo++) {
      const t = now + echo * 0.36;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(196, t);
      filter.type = 'lowpass';
      filter.frequency.value = echo === 0 ? 380 : 280;
      const peak = echo === 0 ? 0.065 : 0.032;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.38);
    }
  }

  /** Bright, subtle morning birdsong chirps for Clear Morning Bazaar */
  private playMorningBirdsSfx(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    const now = this.ctx.currentTime;
    const notes = [2450, 2980, 2680];
    notes.forEach((hz, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.18, t + 0.045);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.94, t + 0.085);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.032, t + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.095);
    });
  }

  /** Small brass street-vendor / chai-cart bell chime for Tight Galis & bustling markets */
  private playVendorChimeSfx(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1760 + i * 180, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.048, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.24);
    }
  }

  /** Cozy steam puff from Sharma Chai Tapri boiling kettle */
  private playKettleSteamSfx(): void {
    if (!this.ctx || !this.sfxGain || !this.whiteNoiseBuffer || this.isSilenced()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3900;
    filter.Q.value = 2.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.5);
  }

  /** Gentle ceramic teacup clink in the background at Sharma Chai Tapri */
  private playTapriClinkSfx(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    const now = this.ctx.currentTime;
    const freqs = [2840, 4180];
    freqs.forEach((hz, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, now);
      gain.gain.setValueAtTime(idx === 0 ? 0.036 : 0.022, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.15);
    });
  }

  /** Soft rolling distant Monsoon thunder rumble mixed cleanly below gameplay SFX */
  public playDistantThunder(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.isSilenced()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, now);
    filter.frequency.exponentialRampToValueAtTime(52, now + 1.8);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.18);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.65);
    gain.gain.linearRampToValueAtTime(0.19, now + 0.95);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 1.95);
  }

  private playCustomerFootsteps(proximity: number): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.11;
      const thud = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(118, t);
      thud.frequency.exponentialRampToValueAtTime(48, t + 0.055);
      g.gain.setValueAtTime(0.11 * proximity, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      thud.connect(g);
      g.connect(this.sfxGain);
      thud.start(t);
      thud.stop(t + 0.065);
    }
  }

  /** Clean filtered-noise whoosh for movement polish (lane switch, jump, slide, fast-drop roll) */
  private playAirWhoosh(centerFreq: number, endFreq: number, duration: number, volume: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.isSilenced()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), now + duration);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + duration * 0.2);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 0.5, duration + 0.03);
  }

  /** Crisp comic pop cue (replaces old robotic sawtooth formant buzz!) */
  public playComicAlert(highPitch = false): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    const base = highPitch ? 520 : 410;
    this.playTone(base, base * 1.45, 0.075, 'triangle', 0.13, 0);
  }

  /** Electric zap crackle for CAT6 cable bundles & smoking SMPS/UPS hazards */
  public playElectricZap(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    for (let i = 0; i < 3; i++) {
      this.playTone(1350 + i * 260, 290, 0.045, 'sawtooth', 0.15, i * 0.05);
      this.playTone(140, 660, 0.04, 'square', 0.09, i * 0.05 + 0.014);
    }
  }

  /** Snappy startled stray street dog bark */
  public playStrayDogBark(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.135;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(430 + i * 45, t);
      osc.frequency.exponentialRampToValueAtTime(195, t + 0.095);
      filter.type = 'bandpass';
      filter.frequency.value = 880;
      filter.Q.value = 2.2;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.105);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.115);
    }
  }

  /** Sharp double-horn "Peep-peep!" for oncoming auto-rickshaw / CPU delivery scooter */
  public playScooterDoubleHorn(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    this.playTone(810, 805, 0.085, 'square', 0.15, 0);
    this.playTone(845, 840, 0.09, 'square', 0.16, 0.125);
  }

  /** Bright celebratory chime when player hits 15 Coins ("CHAI MONEY READY!") */
  public playChaiMoneyReady(): void {
    this.playTone(659.25, 660, 0.11, 'triangle', 0.22, 0);
    this.playTone(880, 882, 0.12, 'triangle', 0.22, 0.085);
    this.playTone(1318.5, 1322, 0.26, 'sine', 0.24, 0.17);
  }

  /** Crisp harmonic chime when collecting a 3D lane power-up */
  public playPowerUpPickup(): void {
    this.playTone(587.33, 587.33, 0.09, 'triangle', 0.2, 0);
    this.playTone(880, 880, 0.11, 'triangle', 0.21, 0.065);
    this.playTone(1174.66, 1318.5, 0.2, 'sine', 0.23, 0.13);
  }

  /** Punchy chord when activating a stored lane power-up */
  public playPowerUpActivate(): void {
    this.playAirWhoosh(420, 1650, 0.22, 0.24);
    this.playTone(440, 880, 0.18, 'triangle', 0.22, 0);
    this.playTone(659.25, 1318.5, 0.22, 'sine', 0.2, 0.06);
  }

  /** Crisp single resonant "plip!" drop sound */
  public playSingleDrip(): void {
    this.playTone(540, 1420, 0.11, 'sine', 0.26, 0.25);
    this.playTone(1420, 880, 0.06, 'sine', 0.15, 0.35);
  }

  /** Comedic low stomach-rumble SFX */
  public playStomachRumble(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    const now = this.ctx.currentTime + 0.25;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.linearRampToValueAtTime(68, now + 0.35);
    osc.frequency.linearRampToValueAtTime(102, now + 0.62);
    osc.frequency.linearRampToValueAtTime(58, now + 0.9);

    lfo.frequency.value = 16;
    lfoGain.gain.value = 14;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filter.type = 'lowpass';
    filter.frequency.value = 240;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.95);
    lfo.stop(now + 0.95);
  }

  /** Warm ceramic clink for Double Chai Win & VIP Tea Party */
  public playCupClink(): void {
    this.playTone(2180, 2320, 0.11, 'sine', 0.22, 0.08);
    this.playTone(2950, 2860, 0.14, 'triangle', 0.16, 0.1);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    volume = 0.2,
    delay = 0
  ): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playLaneSwitch(): void {
    this.playAirWhoosh(620, 1280, 0.09, 0.16);
    this.playTone(320, 520, 0.075, 'sine', 0.12);
  }

  public playJump(): void {
    this.playAirWhoosh(420, 1180, 0.14, 0.18);
    this.playTone(250, 620, 0.15, 'triangle', 0.2);
  }

  public playSlide(): void {
    this.playAirWhoosh(1100, 320, 0.17, 0.22);
    this.playTone(340, 130, 0.15, 'triangle', 0.12);
  }

  public playFastDrop(): void {
    this.playAirWhoosh(1480, 240, 0.16, 0.26);
    this.playTone(460, 95, 0.13, 'triangle', 0.21);
  }

  public playCoin(combo = 0): void {
    const pitch = Math.min(1.55, 1 + combo * 0.04);
    this.playTone(900 * pitch, 1340 * pitch, 0.085, 'sine', 0.17);
    this.playTone(1340 * pitch, 1680 * pitch, 0.095, 'triangle', 0.12, 0.042);
  }

  /** Distinct crystalline futuristic chime for Leg 2 PC Tech Coins */
  public playTechCoin(combo = 0): void {
    const pitch = Math.min(1.5, 1 + combo * 0.045);
    this.playTone(1120 * pitch, 1680 * pitch, 0.09, 'sine', 0.18);
    this.playTone(1680 * pitch, 2240 * pitch, 0.12, 'triangle', 0.13, 0.04);
  }

  /** Procedural doppler air-whoosh + falling-pitch engine/horn blip as a car/rickshaw passes close */
  public playVehiclePassBy(speedFactor = 1): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    const clamped = Math.max(0.75, Math.min(1.45, speedFactor));
    this.playAirWhoosh(980 * clamped, 210, 0.24, 0.24);
    // Doppler falling engine pitch
    this.playTone(170 * clamped, 76, 0.26, 'triangle', 0.16, 0.01);
    // Subtle passing horn blip
    if (Math.random() < 0.65) {
      this.playTone(620 * clamped, 540 * clamped, 0.09, 'triangle', 0.09, 0.02);
    }
  }

  /** Short tire brake squeak + polite double-horn when oncoming traffic stops cleanly before an obstacle */
  public playVehicleBrakeHorn(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    this.playAirWhoosh(1800, 650, 0.14, 0.11);
    this.playTone(720, 700, 0.065, 'triangle', 0.1, 0.04);
    this.playTone(745, 725, 0.075, 'triangle', 0.1, 0.13);
  }

  /** Crisp single-hit shield shatter + low punch thud */
  public playShieldShatter(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    this.playAirWhoosh(2200, 420, 0.22, 0.24);
    this.playTone(185, 62, 0.22, 'triangle', 0.25, 0);
    // Glass/crystal chime shards
    this.playTone(1960, 1420, 0.09, 'sine', 0.15, 0.01);
    this.playTone(2480, 1760, 0.085, 'sine', 0.13, 0.045);
    this.playTone(1540, 980, 0.11, 'triangle', 0.12, 0.08);
  }

  /** Comical cartoon boing/tumble when an oncoming car or barrier knocks a chaser flying */
  public playChaserTumble(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    this.playTone(260, 680, 0.12, 'triangle', 0.17, 0);
    this.playTone(680, 190, 0.22, 'sine', 0.16, 0.11);
    this.playAirWhoosh(760, 260, 0.18, 0.13);
  }

  public playTeaCup(): void {
    this.playTone(1680, 2120, 0.08, 'sine', 0.16, 0);
    this.playTone(520, 780, 0.13, 'triangle', 0.19, 0.04);
    this.playTone(780, 1180, 0.17, 'triangle', 0.19, 0.11);
    this.playTone(1040, 1560, 0.22, 'sine', 0.21, 0.18);
  }

  public playNearMiss(): void {
    this.playAirWhoosh(850, 1520, 0.09, 0.14);
    this.playTone(640, 960, 0.09, 'sine', 0.11);
  }

  public playAbility(): void {
    this.playPowerUpActivate();
  }

  public playShieldSmash(): void {
    this.playShieldShatter();
  }

  public playTeaSpillHit(): void {
    this.playTone(320, 115, 0.18, 'triangle', 0.25);
    this.playTone(1160, 420, 0.13, 'sine', 0.16, 0.035);
    this.playCustomerFootsteps(0.95);
  }

  public playFunnyUTurn(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    this.playAirWhoosh(1500, 380, 0.32, 0.28);
    this.playTone(940, 190, 0.18, 'triangle', 0.26, 0);
    this.playTone(360, 1320, 0.24, 'sine', 0.22, 0.42);
    this.playTone(1320, 460, 0.2, 'sine', 0.2, 0.68);
    this.playTone(460, 920, 0.2, 'triangle', 0.22, 0.9);
  }

  public playTeaShopArrive(): void {
    this.playTone(523, 659, 0.14, 'triangle', 0.2, 0);
    this.playTone(659, 784, 0.15, 'triangle', 0.2, 0.1);
    this.playTone(784, 1046, 0.22, 'sine', 0.22, 0.2);
  }

  public playBossPraise(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.01, 0.22, 'triangle', 0.2, idx * 0.08);
    });
  }

  public playBossScold(): void {
    this.playTone(311, 293, 0.2, 'triangle', 0.2, 0);
    this.playTone(293, 277, 0.2, 'triangle', 0.2, 0.22);
    this.playTone(277, 235, 0.48, 'triangle', 0.22, 0.44);
  }

  public playPurchase(): void {
    this.playTone(540, 810, 0.1, 'triangle', 0.18);
    this.playTone(810, 1140, 0.15, 'sine', 0.2, 0.075);
  }

  /** Metallic Indian railway level-crossing warning bell clang-clang */
  public playRailwayBell(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    for (const delay of [0, 0.24]) {
      this.playTone(1180, 1140, 0.22, 'triangle', 0.16, delay);
      this.playTone(1775, 1740, 0.19, 'sine', 0.11, delay);
      this.playTone(2360, 2320, 0.12, 'sine', 0.07, delay + 0.01);
    }
  }

  /** Express train clatter & rushing wind swoosh across the crossing */
  public playTrainRumble(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    this.playAirWhoosh(480, 160, 0.42, 0.22);
    this.playTone(110, 72, 0.36, 'sawtooth', 0.09, 0);
    this.playTone(135, 88, 0.22, 'triangle', 0.1, 0.16);
  }

  /** Crisp 90-degree street corner turn whoosh + rewarding chime */
  public playTurnWhoosh(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    this.playAirWhoosh(520, 1520, 0.22, 0.24);
    this.playTone(440, 880, 0.16, 'triangle', 0.18, 0.02);
    this.playTone(880, 1320, 0.16, 'sine', 0.15, 0.09);
  }

  /** Wet muddy splash + stumble thud when stepping into a sunken pothole lane-closure */
  public playPotholeSplash(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    this.playAirWhoosh(1650, 280, 0.28, 0.28);
    this.playTone(210, 74, 0.22, 'triangle', 0.24, 0);
    this.playTone(940, 320, 0.16, 'sine', 0.12, 0.04);
  }

  /** Deep dual-tone Indian Railways locomotive horn blast when crashing into a train crossing */
  public playTrainHornBlast(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    this.playTone(185, 178, 0.58, 'sawtooth', 0.18, 0);
    this.playTone(233, 224, 0.58, 'sawtooth', 0.15, 0.02);
    this.playTone(92, 65, 0.42, 'triangle', 0.24, 0);
    this.playAirWhoosh(680, 140, 0.45, 0.25);
  }

  /** Brassy Assam elephant/rhino trumpet + heavy earth-shaking thud */
  public playElephantTrumpet(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    this.playTone(320, 690, 0.22, 'sawtooth', 0.16, 0);
    this.playTone(690, 410, 0.34, 'sawtooth', 0.15, 0.2);
    this.playTone(115, 52, 0.28, 'triangle', 0.28, 0.04);
  }

  /** Comical warm cow "Moooo!" + rubbery cartoon bounce */
  public playCowMooBounce(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    this.playTone(148, 172, 0.22, 'sawtooth', 0.14, 0);
    this.playTone(172, 118, 0.36, 'sawtooth', 0.14, 0.2);
    this.playTone(260, 520, 0.14, 'triangle', 0.18, 0.06);
  }

  /** Fender-bender metallic crunch + stuck Indian car horn */
  public playCarCrashHorn(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    this.playAirWhoosh(2400, 320, 0.26, 0.28);
    this.playTone(140, 58, 0.24, 'triangle', 0.26, 0);
    this.playTone(466, 460, 0.42, 'sawtooth', 0.14, 0.08);
    this.playTone(587, 580, 0.42, 'sawtooth', 0.11, 0.08);
  }

  /** Blazing Temple Run-style Turbo Headstart rocket whoosh + rising power chord */
  public playTurboBlast(): void {
    if (!this.ctx || !this.sfxGain || this.isSilenced()) return;
    this.playAirWhoosh(320, 2200, 0.55, 0.3);
    this.playTone(261.6, 523.2, 0.25, 'triangle', 0.22, 0);
    this.playTone(392.0, 784.0, 0.28, 'sine', 0.2, 0.06);
    this.playTone(523.2, 1046.5, 0.34, 'sine', 0.2, 0.12);
  }

  /**
   * Plays an outcome-specific synthesized Web Audio SFX the exact moment the
   * Boss Verdict / Ending Card appears (100% offline, strictly respects mute).
   */
  public playEndingCardSfx(kind: EndingSfxKind): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    // Ensure context is resumed right after an ending MP4 finishes/skips
    if (this.ctx.state === 'suspended' && !this.externalVideoPlaying) {
      this.ctx.resume().catch(() => {});
    }
    if (this.isSilenced()) return;

    switch (kind) {
      case 'perfect_fanfare':
        this.playEndingPerfectFanfare();
        break;
      case 'boss_and_me_chime':
        this.playEndingBossAndMeChime();
        break;
      case 'damaged_barely_made_it':
        this.playEndingDamagedCadence();
        break;
      case 'udhaar_late_scold':
        this.playEndingUdhaarScold();
        break;
      case 'caught_wipeout':
        this.playEndingCaughtWipeout();
        break;
    }
  }

  /** 1. All Chai / Perfect Delivery (0 hits): Bright celebratory arcade fanfare chord + crisp teacup clink */
  private playEndingPerfectFanfare(): void {
    // Rising triumphant arpeggio into warm major-9th arcade chord
    const arp = [523.25, 659.25, 783.99, 1046.5];
    arp.forEach((f, idx) => {
      this.playTone(f, f * 1.005, 0.24, 'triangle', 0.22, idx * 0.075);
      this.playTone(f * 2, f * 2.005, 0.16, 'sine', 0.09, idx * 0.075 + 0.01);
    });
    // Full celebratory chord sustain
    this.playTone(523.25, 523.25, 0.55, 'triangle', 0.18, 0.3);
    this.playTone(659.25, 659.25, 0.55, 'triangle', 0.17, 0.3);
    this.playTone(783.99, 783.99, 0.55, 'sine', 0.18, 0.3);
    this.playTone(1046.5, 1046.5, 0.62, 'sine', 0.2, 0.3);
    this.playTone(1318.5, 1318.5, 0.58, 'sine', 0.13, 0.34);
    // Crisp ceramic teacup clink on top
    this.playTone(2420, 2560, 0.12, 'sine', 0.22, 0.44);
    this.playTone(3280, 3120, 0.16, 'triangle', 0.14, 0.46);
  }

  /** 2. Boss + Me Delivery (clean): Upbeat 3-note success chime */
  private playEndingBossAndMeChime(): void {
    this.playTone(587.33, 587.33, 0.16, 'triangle', 0.22, 0);
    this.playTone(880.0, 880.0, 0.18, 'triangle', 0.23, 0.11);
    this.playTone(1174.66, 1180.0, 0.38, 'sine', 0.25, 0.23);
    this.playTone(1760.0, 1765.0, 0.28, 'sine', 0.1, 0.25);
  }

  /** 3. Delivered With Hits / Damaged Tray / Boss Only: Slightly awkward wobbly brass "phew, barely made it" + rattling cup clink */
  private playEndingDamagedCadence(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Wobbly brass "phew" triad with slight pitch bend
    const notes: Array<{ f0: number; f1: number; delay: number; dur: number }> = [
      { f0: 349.23, f1: 332, delay: 0, dur: 0.16 },
      { f0: 392.0, f1: 374, delay: 0.16, dur: 0.16 },
      { f0: 440.0, f1: 466.16, delay: 0.33, dur: 0.36 },
    ];
    for (const n of notes) {
      const t = now + n.delay;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.f0, t);
      osc.frequency.linearRampToValueAtTime(n.f1, t + n.dur);

      lfo.frequency.value = 9.5;
      lfoGain.gain.value = 11;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.value = 1050;

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + n.dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      lfo.start(t);
      osc.stop(t + n.dur + 0.03);
      lfo.stop(t + n.dur + 0.03);
    }
    // Rattling half-empty cup clink-clink
    this.playTone(1880, 1740, 0.075, 'sine', 0.16, 0.56);
    this.playTone(2190, 1980, 0.09, 'triangle', 0.13, 0.66);
  }

  /** 4. Udhaar / Late Delivery / Empty-Handed Scolding: Comedic descending "wah-wah" + stern buzzer riff */
  private playEndingUdhaarScold(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Stern double buzzer hit
    this.playTone(165, 152, 0.14, 'sawtooth', 0.16, 0);
    this.playTone(207, 196, 0.14, 'square', 0.1, 0);
    // Comedic descending "wah-wah-waaaah"
    const wahNotes: Array<{ f0: number; f1: number; delay: number; dur: number }> = [
      { f0: 349.23, f1: 311.13, delay: 0.18, dur: 0.22 },
      { f0: 311.13, f1: 277.18, delay: 0.42, dur: 0.22 },
      { f0: 277.18, f1: 207.65, delay: 0.66, dur: 0.48 },
    ];
    for (const w of wahNotes) {
      const t = now + w.delay;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(w.f0, t);
      osc.frequency.exponentialRampToValueAtTime(w.f1, t + w.dur);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(980, t);
      filter.frequency.exponentialRampToValueAtTime(420, t + w.dur);
      filter.Q.value = 2.6;

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.24, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + w.dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + w.dur + 0.03);
    }
  }

  /** 5. Caught / Wipeout: Classic slapstick record-scratch + sad descending trombone notes */
  private playEndingCaughtWipeout(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Quick slapstick vinyl record-scratch chirp
    this.playAirWhoosh(2600, 520, 0.16, 0.26);
    this.playTone(1450, 320, 0.11, 'sawtooth', 0.15, 0);
    this.playTone(360, 1180, 0.08, 'sawtooth', 0.12, 0.09);

    // Classic sad descending brass trombone ("ba-ba-ba-baaaam")
    const notes: Array<{ f0: number; f1: number; delay: number; dur: number }> = [
      { f0: 293.66, f1: 286, delay: 0.22, dur: 0.2 },
      { f0: 277.18, f1: 270, delay: 0.44, dur: 0.2 },
      { f0: 261.63, f1: 254, delay: 0.66, dur: 0.2 },
      { f0: 246.94, f1: 185.0, delay: 0.88, dur: 0.56 },
    ];
    for (const n of notes) {
      const t = now + n.delay;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.f0, t);
      osc.frequency.exponentialRampToValueAtTime(n.f1, t + n.dur);

      lfo.frequency.value = 6.2;
      lfoGain.gain.value = n.dur > 0.4 ? 9 : 3;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(860, t);
      filter.frequency.exponentialRampToValueAtTime(340, t + n.dur);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + n.dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      lfo.start(t);
      osc.stop(t + n.dur + 0.03);
      lfo.stop(t + n.dur + 0.03);
    }
  }
}
