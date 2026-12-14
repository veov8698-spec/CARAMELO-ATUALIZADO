// Web Audio API custom sound generator & audio manager - Clean & Professional Mix
class SoundManager {
  private ctx: AudioContext | null = null;
  public enabled: boolean = true;
  private playerPlayMode: 'moto' | 'caramelo' = 'moto';
  private isPausedState = false;
  private isGameOverAudio = false;
  private nonExtremeMapId: 'favela' | 'praia' = 'favela';

  // Barramento Master de SFX com compressor suave (evita clipping) + abafamento na pausa
  private masterSfxFilter: BiquadFilterNode | null = null;
  private masterSfxGain: GainNode | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  private sharedWhiteNoiseBuffer: AudioBuffer | null = null;
  private sharedFireNoiseBuffer: AudioBuffer | null = null;

  // Nós ativos de carregamento de laser (para cancelar ao disparar)
  private activeLaserChargeStop: (() => void) | null = null;

  // Custom Audio Elements
  private ambientAudio: HTMLAudioElement | null = null;
  private motorcycleAudio: HTMLAudioElement | null = null;
  private rainAudio: HTMLAudioElement | null = null;
  private barkAudioPool: HTMLAudioElement[] = [];
  private carHornAudio: HTMLAudioElement | null = null;
  private truckHornAudio: HTMLAudioElement | null = null;
  private lastHonkTime = 0;
  private lastBarkTime = 0;
  private lastGrowlTime = 0;
  private lastCrashTime = 0;
  private lastFootstepTime = 0;
  private lastStumbleTime = 0;
  private lastCoinComboAt = 0;
  private coinComboStep = 0;
  private lastBoneComboAt = 0;
  private boneComboStep = 0;
  private isAudioLoaded = false;
  private isEngineRunning = false;

  private getPickupComboPitch(kind: 'coin' | 'bone'): number {
    const nowMs = Date.now();
    const scaleSemitones = [0, 2, 4, 7, 9, 12, 14, 16, 19];
    if (kind === 'coin') {
      const gap = nowMs - this.lastCoinComboAt;
      if (gap > 1150) {
        this.coinComboStep = 0;
      } else if (gap >= 42) {
        this.coinComboStep = Math.min(scaleSemitones.length - 1, this.coinComboStep + 1);
      }
      this.lastCoinComboAt = nowMs;
      return Math.pow(2, scaleSemitones[this.coinComboStep] / 12);
    }

    const gap = nowMs - this.lastBoneComboAt;
    if (gap > 1350) {
      this.boneComboStep = 0;
    } else if (gap >= 45) {
      this.boneComboStep = Math.min(scaleSemitones.length - 1, this.boneComboStep + 1);
    }
    this.lastBoneComboAt = nowMs;
    return Math.pow(2, scaleSemitones[this.boneComboStep] / 12);
  }

  // Nós Web Audio do motor dinâmico da motocicleta + vento de velocidade
  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private windNoiseSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private currentEngineGear = 1;
  private lastGearShiftTime = 0;
  private smoothedSpeedKmh = 0;
  private lastEngineAudioUpdateMs = 0;

  // Nós Web Audio do Helicóptero Brasileiro de Resgate (rotor pulsante + vento + atenuação por distância)
  private heliRotorOsc: OscillatorNode | null = null;
  private heliSubOsc: OscillatorNode | null = null;
  private heliRotorLfo: OscillatorNode | null = null;
  private heliRotorLfoGain: GainNode | null = null;
  private heliNoiseSource: AudioBufferSourceNode | null = null;
  private heliLowpass: BiquadFilterNode | null = null;
  private heliGain: GainNode | null = null;
  private heliWindGain: GainNode | null = null;
  private heliAudioActive = false;

  private initCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.masterSfxGain) {
      try {
        const now = this.ctx.currentTime;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(this.isOverlayMuffled ? 920 : 19500, now);
        filter.Q.setValueAtTime(0.6, now);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(this.enabled ? 0.92 : 0.0, now);

        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-10, now);
        comp.knee.setValueAtTime(14, now);
        comp.ratio.setValueAtTime(4.5, now);
        comp.attack.setValueAtTime(0.004, now);
        comp.release.setValueAtTime(0.18, now);

        filter.connect(gain);
        gain.connect(comp);
        comp.connect(this.ctx.destination);

        this.masterSfxFilter = filter;
        this.masterSfxGain = gain;
        this.masterCompressor = comp;
      } catch {}
    }
  }

  private sfxOut(): AudioNode {
    this.initCtx();
    return this.masterSfxFilter ?? this.masterSfxGain ?? this.ctx!.destination;
  }

  private getWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.sharedWhiteNoiseBuffer && this.sharedWhiteNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.sharedWhiteNoiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 2.0);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    this.sharedWhiteNoiseBuffer = buf;
    return buf;
  }

  private getFireNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.sharedFireNoiseBuffer && this.sharedFireNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.sharedFireNoiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 1.1);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.08 * white) / 1.08;
      const crackle = Math.random() > 0.985 ? (Math.random() * 2 - 1) * 0.85 : 0;
      ch[i] = Math.max(-1, Math.min(1, lastOut * 2.5 + white * 0.28 + crackle));
    }
    this.sharedFireNoiseBuffer = buf;
    return buf;
  }

  private bindCleanup(src: AudioScheduledSourceNode, ...nodesToDisconnect: AudioNode[]) {
    src.onended = () => {
      try {
        src.disconnect();
      } catch {}
      for (const n of nodesToDisconnect) {
        try {
          n.disconnect();
        } catch {}
      }
    };
  }

  public setPlayerPlayMode(mode: 'moto' | 'caramelo') {
    this.playerPlayMode = mode;
    if (mode !== 'moto') {
      this.stopProceduralBikeEngine();
    }
  }

  public warmUpWebAudio() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.getWhiteNoiseBuffer(this.ctx);

      const osc1 = this.ctx.createOscillator();
      const gain1 = this.ctx.createGain();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(480, now);
      gain1.gain.setValueAtTime(0.00001, now);
      osc1.connect(gain1);
      gain1.connect(this.sfxOut());
      this.bindCleanup(osc1, gain1);
      osc1.start(now);
      osc1.stop(now + 0.04);
    } catch {}
  }

  public initCustomSounds() {
    if (typeof window === 'undefined' || this.isAudioLoaded) return;
    try {
      // Não pré-carrega múltiplos áudios de mapas inteiros na inicialização — cada mapa carrega sob demanda
      this.rainAudio = new Audio('/sounds/chuva.mp3');
      this.rainAudio.preload = 'none';
      this.rainAudio.loop = true;
      this.rainAudio.volume = 0;

      // Mantém 1 latido leve em metadata e os demais em lazy preload para zero rajadas de rede no startup
      for (let i = 0; i < 3; i++) {
        const b = new Audio('/sounds/CACHOROR.mp3');
        b.preload = i === 0 ? 'metadata' : 'none';
        b.volume = 0.85;
        this.barkAudioPool.push(b);
      }

      this.carHornAudio = new Audio('/sounds/car_honk.mp3');
      this.carHornAudio.preload = 'none';
      this.carHornAudio.volume = 0.65;

      this.truckHornAudio = new Audio('/sounds/truck_horn.mp3');
      this.truckHornAudio.preload = 'none';
      this.truckHornAudio.volume = 0.80;

      this.isAudioLoaded = true;
    } catch {}
  }

  public playVehicleHonk(isTruck = false, distanceVolume = 0.35) {
    if (!this.enabled || this.activeMapId === 'inferno') return;
    this.initCustomSounds();
    const now = Date.now();
    if (now - this.lastHonkTime < 4000) return; // Limita para no máximo 1 buzina a cada 4 segundos
    this.lastHonkTime = now;

    const audio = isTruck ? this.truckHornAudio : this.carHornAudio;
    if (audio) {
      audio.volume = Math.max(0.08, Math.min(0.35, distanceVolume));
      audio.currentTime = 0;
      audio.play().catch(() => {});
    }
  }

  // 🎵 PLAYLIST DO MENU — As 2 músicas oficiais de samba/aventura em alternância contínua com fade suave
  private menuPlaylist: string[] = [
    '/sounds/menu/aventura_no_samba.mp3',
    '/sounds/menu/samba_de_aventura.mp3',
  ];
  private currentMenuTrackIdx = 0;
  private currentMenuAudio: HTMLAudioElement | null = null;
  private isMenuPlaying = false;
  private menuFadeInterval: any = null;
  private menuCrossfadeTriggered = false;

  // 🎮 CONTROLE DINÂMICO E ALEATÓRIO DA MÚSICA DA GAMEPLAY (FAVELA, PRAIA E INFERNO)
  private activeMapId: 'favela' | 'praia' | 'inferno' = 'favela';
  private beachPlaylist: string[] = [
    '/assets/music/praia/sol_do_rio.mp3',
    '/assets/music/praia/praia_theme_2.mp3',
  ];
  private infernoPlaylist: string[] = [
    '/sounds/inferno_bgm_1.mp3',
    '/sounds/inferno_bgm_2.mp3',
    '/sounds/inferno_bgm_3.mp3',
  ];
  private favelaPlaylist: string[] = [
    '/sounds/vila_bgm_1.mp3',
  ];
  private currentBeachTrackIdx = -1;
  private currentInfernoTrackIdx = -1;
  private currentFavelaTrackIdx = -1;
  private beachAudioElements: HTMLAudioElement[] = [];
  private infernoAudioElements: HTMLAudioElement[] = [];
  private favelaAudioElements: HTMLAudioElement[] = [];
  private activeBeachAudio: HTMLAudioElement | null = null;
  private activeInfernoAudio: HTMLAudioElement | null = null;
  private activeFavelaAudio: HTMLAudioElement | null = null;
  private favelaTrafficAudio: HTMLAudioElement | null = null;
  private favelaTrafficFadeInterval: any = null;
  private baseFavelaTrafficVolume = 0.22;
  private seagullAudioPool: HTMLAudioElement[] = [];
  private seagullInterval: any = null;
  private seagullIdx = 0;
  private gameplayAudioFadeInterval: any = null;
  private currentGameplayVolume = 0.10; // Inicia em volume suave e macio
  private baseGameplayVolume = 0.26;
  private isGameplayMusicActive = false;
  private isInActiveGameplay = false;
  private gameplayMusicEpoch = 0;
  private pendingGameplayRetryCleanup: (() => void) | null = null;

  // 🎻 TRILHA ÚNICA CONTÍNUA DO FINAL HARDCORE (dispara exatamente em 50 pizzas e toca sem interrupção até a praia + fade final)
  private readonly hardcoreFinaleTracks = [
    {
      url: '/assets/music/hardcore/cristo_emotive_cut.mp3',
      fallbackDurationSec: 194.52,
    },
  ];
  private isHardcoreClimaxActive = false;
  private hardcoreMusicStage: 'approach' | 'climax' | 'beach' | 'fadeout' = 'approach';
  private currentHardcoreTrackIdx = -1;
  private hardcoreUnifiedAudio: HTMLAudioElement | null = null;
  private hardcoreMediaSrcNode: MediaElementAudioSourceNode | null = null;
  private hardcoreBoostGain: GainNode | null = null;
  private activeHardcoreAudio: HTMLAudioElement | null = null;
  private hardcoreFadeInterval: any = null;

  private ensureHardcoreBoostChain(track: HTMLAudioElement) {
    try {
      this.initCtx();
      if (!this.ctx || this.hardcoreMediaSrcNode) return;
      const src = this.ctx.createMediaElementSource(track);
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-12, this.ctx.currentTime);
      comp.knee.setValueAtTime(18, this.ctx.currentTime);
      comp.ratio.setValueAtTime(3.6, this.ctx.currentTime);
      comp.attack.setValueAtTime(0.015, this.ctx.currentTime);
      comp.release.setValueAtTime(0.18, this.ctx.currentTime);

      const boost = this.ctx.createGain();
      boost.gain.setValueAtTime(1.45, this.ctx.currentTime);

      src.connect(comp);
      comp.connect(boost);
      boost.connect(this.ctx.destination);
      this.hardcoreMediaSrcNode = src;
      this.hardcoreBoostGain = boost;
    } catch {}
  }

  private clearHardcoreFadeInterval() {
    if (this.hardcoreFadeInterval) {
      clearInterval(this.hardcoreFadeInterval);
      this.hardcoreFadeInterval = null;
    }
  }

  private getTargetHardcoreVolumeForStage(stage: 'approach' | 'climax' | 'beach' | 'fadeout'): number {
    if (stage === 'fadeout') return 0;
    if (this.isOverlayMuffled) return 0.14;
    if (stage === 'climax') return 0.98;
    if (stage === 'beach') return 0.82;
    return 0.62;
  }

  private stopHardcoreClimaxTracksImmediate() {
    this.isHardcoreClimaxActive = false;
    this.hardcoreMusicStage = 'approach';
    this.clearHardcoreFadeInterval();
    for (const a of [this.hardcoreUnifiedAudio, this.activeHardcoreAudio]) {
      if (a) {
        try {
          a.ontimeupdate = null;
          a.onended = null;
          a.pause();
          a.currentTime = 0;
          a.volume = 0;
        } catch {}
      }
    }
    this.activeHardcoreAudio = null;
  }

  /**
   * Pré-carrega a trilha do clímax Hardcore antecipadamente para evitar travamento de rede/decodificação ao entrar na cutscene.
   */
  public preloadHardcoreFinaleAudio() {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    const spec = this.hardcoreFinaleTracks[0];
    if (!spec) return;
    if (!this.hardcoreUnifiedAudio) {
      this.hardcoreUnifiedAudio = new Audio(spec.url);
      this.hardcoreUnifiedAudio.crossOrigin = 'anonymous';
      this.hardcoreUnifiedAudio.preload = 'auto';
      try {
        this.hardcoreUnifiedAudio.load();
      } catch {}
    }
  }

  /**
   * Inicia UMA ÚNICA trilha cinematográfica quando o jogador atinge 50 pizzas no Hardcore.
   * Abaixamento suave da música do Inferno e crescimento contínuo da faixa escolhida sem interrupções ou reinícios.
   */
  public startHardcoreUnifiedFinaleMusic() {
    if (!this.enabled || !this.isInActiveGameplay || !this.isGameplayMusicActive) return;
    if (this.isHardcoreClimaxActive) return;

    this.isHardcoreClimaxActive = true;
    this.hardcoreMusicStage = 'approach';
    this.clearHardcoreFadeInterval();

    const nextIdx = this.pickNonRepeatingIndex(
      this.hardcoreFinaleTracks.length,
      this.currentHardcoreTrackIdx
    );
    this.currentHardcoreTrackIdx = nextIdx;
    const spec = this.hardcoreFinaleTracks[nextIdx];

    const outgoingInferno =
      this.activeInfernoAudio && !this.activeInfernoAudio.paused
        ? this.activeInfernoAudio
        : null;

    if (!this.hardcoreUnifiedAudio) {
      this.hardcoreUnifiedAudio = new Audio(spec.url);
      this.hardcoreUnifiedAudio.crossOrigin = 'anonymous';
    } else {
      try {
        this.hardcoreUnifiedAudio.pause();
      } catch {}
      this.hardcoreUnifiedAudio.src = spec.url;
    }

    const track = this.hardcoreUnifiedAudio;
    this.ensureHardcoreBoostChain(track);
    track.preload = 'auto';
    track.loop = false;
    track.currentTime = 0;
    track.volume = 0.005;
    track.ontimeupdate = null;
    track.onended = () => {
      // Mantém a trilha da cutscene tocando suavemente durante a cena e até sair dos painéis de vitória/records/ranking
      if (this.isHardcoreClimaxActive && this.hardcoreMusicStage !== 'fadeout') {
        try {
          track.currentTime = 0;
          track.play().catch(() => {});
        } catch {}
      } else if (this.activeHardcoreAudio === track) {
        this.activeHardcoreAudio = null;
      }
    };
    this.activeHardcoreAudio = track;

    const startPlayback = () => {
      this.ensureAudioContextRunning();
      track.muted = false;
      track.play().catch(() => {});
    };

    if (track.readyState >= 1) {
      startPlayback();
    } else {
      track.addEventListener('loadedmetadata', startPlayback, { once: true });
      try {
        track.load();
      } catch {}
    }

    const fadeEpoch = this.gameplayMusicEpoch;
    const infernoStartVol = outgoingInferno ? outgoingInferno.volume : 0;
    const totalSteps = 48; // ~2.4s crossfade suave único
    let step = 0;
    this.hardcoreFadeInterval = setInterval(() => {
      if (fadeEpoch !== this.gameplayMusicEpoch || !this.isHardcoreClimaxActive) {
        this.clearHardcoreFadeInterval();
        return;
      }
      step++;
      const t = Math.min(1, step / totalSteps);
      const ease = t * t * (3 - 2 * t);
      if (outgoingInferno) {
        try {
          outgoingInferno.volume = Math.max(0, infernoStartVol * (1 - ease));
        } catch {}
      }
      const effTarget = this.getTargetHardcoreVolumeForStage(this.hardcoreMusicStage);
      try {
        track.volume = Math.min(1, 0.005 + Math.max(0, effTarget - 0.005) * ease);
        this.currentGameplayVolume = track.volume;
      } catch {}
      if (t >= 1) {
        this.clearHardcoreFadeInterval();
        if (outgoingInferno) {
          try {
            outgoingInferno.pause();
            outgoingInferno.currentTime = 0;
          } catch {}
        }
      }
    }, 50);
  }

  /**
   * Ajusta suavemente a dinâmica emocional da MESMA instância de áudio em execução (sem cortes nem reinício).
   */
  public setHardcoreFinaleMusicStage(stage: 'approach' | 'climax' | 'beach' | 'fadeout') {
    if (!this.isHardcoreClimaxActive || !this.hardcoreUnifiedAudio) return;
    if (this.hardcoreMusicStage === stage) return;
    this.hardcoreMusicStage = stage;
    this.clearHardcoreFadeInterval();

    const track = this.hardcoreUnifiedAudio;
    const fadeEpoch = this.gameplayMusicEpoch;
    const startVol = track.volume;
    const targetVol = this.getTargetHardcoreVolumeForStage(stage);
    const durationMs = stage === 'fadeout' ? 1450 : 950;
    const totalSteps = Math.max(12, Math.round(durationMs / 45));
    let step = 0;

    this.hardcoreFadeInterval = setInterval(() => {
      if (fadeEpoch !== this.gameplayMusicEpoch || !this.isHardcoreClimaxActive) {
        this.clearHardcoreFadeInterval();
        return;
      }
      step++;
      const u = Math.min(1, step / totalSteps);
      const ease = u * u * (3 - 2 * u);
      const destVol =
        stage === 'fadeout'
          ? 0
          : this.isOverlayMuffled
          ? 0.065
          : targetVol;
      try {
        track.volume = Math.max(0, Math.min(1, startVol + (destVol - startVol) * ease));
        this.currentGameplayVolume = track.volume;
      } catch {}
      if (u >= 1) {
        this.clearHardcoreFadeInterval();
        if (stage === 'fadeout') {
          try {
            track.pause();
            track.currentTime = 0;
          } catch {}
          this.isHardcoreClimaxActive = false;
          if (this.activeHardcoreAudio === track) {
            this.activeHardcoreAudio = null;
          }
        }
      }
    }, 45);
  }

  public isHardcoreCutsceneTrackPlaying(): boolean {
    return Boolean(
      this.isHardcoreClimaxActive ||
        (this.hardcoreUnifiedAudio && !this.hardcoreUnifiedAudio.paused),
    );
  }

  /**
   * Realiza fade-out elegante da música da cutscene final Hardcore quando o usuário sai
   * dos painéis finais (O Inferno Foi Selado / Records / Ranking), iniciando a música do menu ao terminar.
   */
  public fadeOutHardcoreCutsceneAndStartMenu(fadeDurationMs = 1350, startMenuAfter = true) {
    this.isGameplayMusicActive = false;
    this.isPausedState = false;
    this.isGameOverAudio = false;
    this.stopProceduralBikeEngine();
    this.stopHelicopterRescueAudio();
    this.stopBeachSeagullAmbience();
    this.stopFavelaTrafficAmbience();
    this.stopSuperLaserChargeSfx();
    this.clearPendingGameplayRetry();
    this.clearGameplayFadeInterval();
    this.clearHardcoreFadeInterval();

    const track = this.hardcoreUnifiedAudio;
    if (!track || track.paused) {
      this.isHardcoreClimaxActive = false;
      this.hardcoreMusicStage = 'approach';
      if (this.activeHardcoreAudio === track) this.activeHardcoreAudio = null;
      if (startMenuAfter && !this.isInActiveGameplay) {
        this.startMenuMusic(true, false);
      }
      return;
    }

    const fadeEpoch = ++this.gameplayMusicEpoch;
    this.hardcoreMusicStage = 'fadeout';
    const startVol = Math.max(0.01, track.volume);
    const totalSteps = Math.max(14, Math.round(fadeDurationMs / 45));
    let step = 0;

    this.hardcoreFadeInterval = setInterval(() => {
      if (fadeEpoch !== this.gameplayMusicEpoch || this.isGameplayMusicActive || this.isInActiveGameplay) {
        this.clearHardcoreFadeInterval();
        return;
      }
      step++;
      const u = Math.min(1, step / totalSteps);
      const ease = 1 - u * u * (3 - 2 * u);
      try {
        track.volume = Math.max(0, startVol * ease);
        this.currentGameplayVolume = track.volume;
      } catch {}
      if (u >= 1) {
        this.clearHardcoreFadeInterval();
        try {
          track.pause();
          track.currentTime = 0;
        } catch {}
        this.isHardcoreClimaxActive = false;
        this.hardcoreMusicStage = 'approach';
        if (this.activeHardcoreAudio === track) this.activeHardcoreAudio = null;
        if (startMenuAfter && fadeEpoch === this.gameplayMusicEpoch && !this.isInActiveGameplay) {
          this.startMenuMusic(true, false);
        }
      }
    }, 45);
  }

  private clearGameplayFadeInterval() {
    if (this.gameplayAudioFadeInterval) {
      clearInterval(this.gameplayAudioFadeInterval);
      this.gameplayAudioFadeInterval = null;
    }
  }

  private clearPendingGameplayRetry() {
    if (this.pendingGameplayRetryCleanup) {
      this.pendingGameplayRetryCleanup();
      this.pendingGameplayRetryCleanup = null;
    }
  }

  private ensureAudioContextRunning() {
    this.initCtx();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private bindContextResumeOnGesture() {
    if (typeof window === 'undefined' || !this.ctx || this.ctx.state !== 'suspended') return;
    if (this.pendingGameplayRetryCleanup) return;
    const resumeCtx = () => {
      this.clearPendingGameplayRetry();
      this.ensureAudioContextRunning();
      const active = this.getActiveGameplayAudio();
      if (this.enabled && this.isGameplayMusicActive && active && active.paused) {
        active.play().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', resumeCtx, { once: true, capture: true });
    window.addEventListener('keydown', resumeCtx, { once: true, capture: true });
    window.addEventListener('touchstart', resumeCtx, { once: true, capture: true });
    this.pendingGameplayRetryCleanup = () => {
      window.removeEventListener('pointerdown', resumeCtx, true);
      window.removeEventListener('keydown', resumeCtx, true);
      window.removeEventListener('touchstart', resumeCtx, true);
    };
  }

  private playGameplayElementSafely(audio: HTMLAudioElement, targetVol: number, fadeSec: number) {
    this.clearPendingGameplayRetry();
    this.ensureAudioContextRunning();
    audio.muted = false;
    // Se já foi conectado a um nó BiquadFilter de WebAudio, restaura frequência se não estiver abafado
    if (this.muffleFilterNodes.has(audio)) {
      this.attachLowpassMuffleIfPossible(audio, this.isOverlayMuffled);
      if (!this.isOverlayMuffled && this.ctx) {
        const f = this.muffleFilterNodes.get(audio);
        if (f) {
          try {
            f.frequency.value = 19500;
          } catch {}
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.bindContextResumeOnGesture();
      }
    }

    const startFade = () => {
      if (!this.isGameplayMusicActive || !this.enabled || this.isGameOverAudio) return;
      const effectiveTarget = this.isOverlayMuffled ? Math.min(targetVol, 0.065) : targetVol;
      this.fadeGameplayVolume(effectiveTarget, fadeSec);
    };

    try {
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          startFade();
        }).catch(() => {
          // Fallback caso o navegador aguarde interação recente do usuário
          if (typeof window === 'undefined' || !this.isGameplayMusicActive) return;
          const retry = () => {
            this.clearPendingGameplayRetry();
            if (!this.enabled || !this.isGameplayMusicActive) return;
            this.ensureAudioContextRunning();
            audio.muted = false;
            audio.play().then(startFade).catch(() => {});
          };
          window.addEventListener('pointerdown', retry, { once: true, capture: true });
          window.addEventListener('keydown', retry, { once: true, capture: true });
          window.addEventListener('touchstart', retry, { once: true, capture: true });
          this.pendingGameplayRetryCleanup = () => {
            window.removeEventListener('pointerdown', retry, true);
            window.removeEventListener('keydown', retry, true);
            window.removeEventListener('touchstart', retry, true);
          };
        });
      } else {
        startFade();
      }
    } catch {}
  }

  public setInGameplay(inGameplay: boolean) {
    const changed = this.isInActiveGameplay !== inGameplay;
    this.isInActiveGameplay = inGameplay;
    if (inGameplay) {
      if (changed) {
        this.gameplayMusicEpoch++;
      }
      this.ensureBeachSoundsLoaded(this.activeMapId);
      this.ensureAudioContextRunning();
    } else {
      this.stopBeachSeagullAmbience();
      this.stopFavelaTrafficAmbience();
    }
  }

  private pickNonRepeatingIndex(length: number, prevIdx: number): number {
    if (length <= 1) return 0;
    let next = Math.floor(Math.random() * length);
    if (next === prevIdx) {
      next = (prevIdx + 1 + Math.floor(Math.random() * (length - 1))) % length;
    }
    return next;
  }

  private isBrasilRegionalMap = false;

  public setActiveMap(mapId: string) {
    const prev = this.activeMapId;
    const prevRegional = this.isBrasilRegionalMap;
    const resolved: 'favela' | 'praia' | 'inferno' =
      mapId === 'praia' || mapId === 'inferno' ? mapId : 'favela';
    this.isBrasilRegionalMap = mapId !== 'favela' && mapId !== 'praia' && mapId !== 'inferno';
    this.activeMapId = resolved;
    if (resolved !== 'inferno') {
      this.nonExtremeMapId = resolved;
    }
    if (this.isBrasilRegionalMap && this.favelaTrafficAudio && !this.favelaTrafficAudio.paused) {
      try {
        this.favelaTrafficAudio.pause();
      } catch {}
    }
    if ((prev !== resolved || prevRegional !== this.isBrasilRegionalMap) && this.isGameplayMusicActive && this.isInActiveGameplay) {
      this.startMusic(false);
    }
  }

  private ensureBeachSoundsLoaded(targetMap: 'favela' | 'praia' | 'inferno' = this.activeMapId) {
    if (typeof window === 'undefined') return;
    if (targetMap === 'praia') {
      if (this.beachAudioElements.length === 0) {
        this.beachAudioElements = this.beachPlaylist.map((url, idx) => {
          const a = new Audio(url);
          a.preload = 'none';
          a.loop = false;
          a.volume = 0;
          a.onended = () => {
            if (this.isGameplayMusicActive && this.activeMapId === 'praia') {
              this.currentBeachTrackIdx = this.pickNonRepeatingIndex(this.beachAudioElements.length, idx);
              this.playCurrentBeachTrack(true);
            }
          };
          return a;
        });
      }
      if (this.seagullAudioPool.length === 0) {
        const urls = [
          '/assets/music/praia/seagulls_scottish.mp3',
          '/assets/music/praia/seagulls_1.mp3',
          '/assets/music/praia/seagulls_2.mp3',
        ];
        this.seagullAudioPool = urls.map((u) => {
          const s = new Audio(u);
          s.preload = 'none';
          s.volume = 0.40;
          return s;
        });
      }
      return;
    }

    if (targetMap === 'inferno') {
      if (this.infernoAudioElements.length === 0) {
        this.infernoAudioElements = this.infernoPlaylist.map((url) => {
          const a = new Audio(url);
          a.preload = 'none';
          a.loop = false;
          a.volume = 0;
          a.onended = () => {
            if (this.isGameplayMusicActive && this.activeMapId === 'inferno') {
              this.playCurrentInfernoTrack(true);
            }
          };
          return a;
        });
      }
      return;
    }

    if (this.favelaAudioElements.length === 0) {
      this.favelaAudioElements = this.favelaPlaylist.map((url, idx) => {
        const a = new Audio(url);
        a.preload = 'none';
        a.loop = this.favelaPlaylist.length === 1;
        a.volume = 0;
        a.onended = () => {
          if (this.isGameplayMusicActive && this.activeMapId === 'favela') {
            this.currentFavelaTrackIdx = this.pickNonRepeatingIndex(this.favelaAudioElements.length, idx);
            this.playCurrentFavelaTrack(true);
          }
        };
        return a;
      });
    }
    if (!this.favelaTrafficAudio) {
      this.favelaTrafficAudio = new Audio('/sounds/favela_traffic_ambience.mp3');
      this.favelaTrafficAudio.preload = 'none';
      this.favelaTrafficAudio.loop = true;
      this.favelaTrafficAudio.volume = 0;
    }
  }

  private getActiveGameplayAudio(): HTMLAudioElement | null {
    if (this.isHardcoreClimaxActive && this.activeHardcoreAudio) {
      return this.activeHardcoreAudio;
    }
    if (this.activeMapId === 'praia') {
      return this.activeBeachAudio;
    }
    if (this.activeMapId === 'inferno') {
      return this.activeInfernoAudio;
    }
    return this.activeFavelaAudio ?? this.ambientAudio;
  }

  private pauseAllGameplayTracksExcept(keep: HTMLAudioElement | null) {
    const all = [
      this.ambientAudio,
      this.activeBeachAudio,
      this.activeInfernoAudio,
      this.activeFavelaAudio,
      this.hardcoreUnifiedAudio,
      this.activeHardcoreAudio,
      ...this.beachAudioElements,
      ...this.infernoAudioElements,
      ...this.favelaAudioElements,
    ];
    for (const a of all) {
      if (a && a !== keep && !a.paused) {
        // Se for a trilha da cutscene Hardcore e ela está tocando, faz fade-out suave em vez de corte seco
        if (a === this.hardcoreUnifiedAudio) {
          this.setHardcoreFinaleMusicStage('fadeout');
          continue;
        }
        try {
          a.pause();
          a.currentTime = 0;
        } catch {}
      }
    }
  }

  private playCurrentInfernoTrack(crossfade = false) {
    this.ensureBeachSoundsLoaded();
    if (this.infernoAudioElements.length === 0) return;
    // Sempre troca sequencialmente entre as 3 músicas do Extremo ao sair e entrar ou ao terminar uma faixa
    this.currentInfernoTrackIdx = (this.currentInfernoTrackIdx + 1) % this.infernoAudioElements.length;
    const nextAudio = this.infernoAudioElements[this.currentInfernoTrackIdx];
    this.pauseAllGameplayTracksExcept(nextAudio);
    this.activeInfernoAudio = nextAudio;
    if (nextAudio.readyState >= 1) {
      try {
        nextAudio.currentTime = 0;
      } catch {}
    }
    nextAudio.volume = 0.08;
    this.playGameplayElementSafely(nextAudio, 0.34, crossfade ? 1.2 : 0.75);
  }

  private playCurrentFavelaTrack(crossfade = false) {
    this.ensureBeachSoundsLoaded();
    if (this.favelaAudioElements.length === 0) return;
    if (this.currentFavelaTrackIdx < 0 || !crossfade) {
      this.currentFavelaTrackIdx = this.pickNonRepeatingIndex(
        this.favelaAudioElements.length,
        this.currentFavelaTrackIdx
      );
    }
    const nextAudio = this.favelaAudioElements[this.currentFavelaTrackIdx % this.favelaAudioElements.length];
    this.pauseAllGameplayTracksExcept(nextAudio);
    this.activeFavelaAudio = nextAudio;
    if (nextAudio.readyState >= 1) {
      try {
        nextAudio.currentTime = 0;
      } catch {}
    }
    nextAudio.volume = 0.08;
    this.playGameplayElementSafely(nextAudio, this.baseGameplayVolume, crossfade ? 1.1 : 0.75);
  }

  private playCurrentBeachTrack(crossfade = false) {
    this.ensureBeachSoundsLoaded();
    if (this.beachAudioElements.length === 0) return;
    if (this.currentBeachTrackIdx < 0 || !crossfade) {
      this.currentBeachTrackIdx = this.pickNonRepeatingIndex(
        this.beachAudioElements.length,
        this.currentBeachTrackIdx
      );
    }

    const nextAudio = this.beachAudioElements[this.currentBeachTrackIdx % this.beachAudioElements.length];
    this.pauseAllGameplayTracksExcept(nextAudio);

    this.activeBeachAudio = nextAudio;
    if (nextAudio.readyState >= 1) {
      try {
        nextAudio.currentTime = 0;
      } catch {}
    }
    nextAudio.volume = 0.08;
    this.playGameplayElementSafely(nextAudio, this.baseGameplayVolume, crossfade ? 1.1 : 0.8);
  }

  public isMapGameplayTrackPlaying(mapId: string): boolean {
    const resolved: 'favela' | 'praia' | 'inferno' =
      mapId === 'praia' || mapId === 'inferno' ? mapId : 'favela';
    if (!this.isGameplayMusicActive || this.activeMapId !== resolved) return false;
    const audio = this.getActiveGameplayAudio();
    return Boolean(audio && !audio.paused);
  }

  private scheduleNextBeachSeagull() {
    if (this.seagullInterval) {
      clearTimeout(this.seagullInterval);
      this.seagullInterval = null;
    }
    if (!this.enabled || !this.isInActiveGameplay || !this.isGameplayMusicActive || this.activeMapId !== 'praia') return;

    // Intervalo natural e espaçado (14s a 22s) para escutar com nitidez sem tocar toda hora
    const delay = 14000 + Math.random() * 8000;
    this.seagullInterval = setTimeout(() => {
      if (!this.enabled || !this.isInActiveGameplay || !this.isGameplayMusicActive || this.activeMapId !== 'praia') return;
      if (this.seagullAudioPool.length === 0) return;

      const clip = this.seagullAudioPool[this.seagullIdx % this.seagullAudioPool.length];
      this.seagullIdx++;
      if (clip && clip.paused) {
        // Volume aumentado e nítido (0.42), abafado suavemente se estiver com menu/pausa aberto
        clip.volume = this.isOverlayMuffled ? 0.09 : 0.42;
        clip.currentTime = 0;
        clip.play().catch(() => {});
      }
      this.scheduleNextBeachSeagull();
    }, delay);
  }

  private startBeachSeagullAmbience() {
    this.stopBeachSeagullAmbience();
    if (!this.enabled || !this.isInActiveGameplay || !this.isGameplayMusicActive || this.activeMapId !== 'praia') return;
    this.ensureBeachSoundsLoaded();
    // Toca a primeira gaivota em ~3.5s para ambientar imediatamente ao entrar na praia
    this.seagullInterval = setTimeout(() => {
      if (!this.enabled || !this.isInActiveGameplay || !this.isGameplayMusicActive || this.activeMapId !== 'praia') return;
      if (this.seagullAudioPool.length > 0) {
        const firstClip = this.seagullAudioPool[0];
        firstClip.volume = this.isOverlayMuffled ? 0.09 : 0.44;
        firstClip.currentTime = 0;
        firstClip.play().catch(() => {});
      }
      this.scheduleNextBeachSeagull();
    }, 3500);
  }

  private stopBeachSeagullAmbience() {
    if (this.seagullInterval) {
      clearTimeout(this.seagullInterval);
      this.seagullInterval = null;
    }
    for (const s of this.seagullAudioPool) {
      if (!s.paused) {
        try {
          s.pause();
          s.currentTime = 0;
        } catch {}
      }
    }
  }

  // 🚗 SOM DE TRÁFEGO AMBIENTE DE FUNDO DO PRIMEIRO MAPA (VILA & QUEBRADA TROPICAL)
  private startFavelaTrafficAmbience() {
    this.ensureBeachSoundsLoaded();
    if (!this.enabled || !this.isInActiveGameplay || !this.isGameplayMusicActive || this.activeMapId !== 'favela' || this.isBrasilRegionalMap) return;
    if (!this.favelaTrafficAudio) return;
    if (this.favelaTrafficFadeInterval) {
      clearInterval(this.favelaTrafficFadeInterval);
      this.favelaTrafficFadeInterval = null;
    }
    const audio = this.favelaTrafficAudio;
    const targetVol = this.isOverlayMuffled ? 0.05 : this.baseFavelaTrafficVolume;
    audio.play().then(() => {
      let v = audio.volume;
      this.favelaTrafficFadeInterval = setInterval(() => {
        if (!this.isInActiveGameplay || !this.isGameplayMusicActive || this.activeMapId !== 'favela') {
          clearInterval(this.favelaTrafficFadeInterval);
          this.favelaTrafficFadeInterval = null;
          try {
            audio.pause();
            audio.currentTime = 0;
          } catch {}
          return;
        }
        v = Math.min(targetVol, v + 0.02);
        audio.volume = v;
        if (v >= targetVol) {
          clearInterval(this.favelaTrafficFadeInterval);
          this.favelaTrafficFadeInterval = null;
        }
      }, 40);
    }).catch(() => {});
  }

  private stopFavelaTrafficAmbience() {
    if (this.favelaTrafficFadeInterval) {
      clearInterval(this.favelaTrafficFadeInterval);
      this.favelaTrafficFadeInterval = null;
    }
    if (this.favelaTrafficAudio) {
      const audio = this.favelaTrafficAudio;
      let v = audio.volume;
      this.favelaTrafficFadeInterval = setInterval(() => {
        v = Math.max(0, v - 0.03);
        audio.volume = v;
        if (v <= 0) {
          clearInterval(this.favelaTrafficFadeInterval);
          this.favelaTrafficFadeInterval = null;
          try {
            audio.pause();
            audio.currentTime = 0;
          } catch {}
        }
      }, 35);
    }
  }

  public startMenuMusic(fadeIn = true, resetToInitial = false) {
    this.isInActiveGameplay = false;
    this.stopBeachSeagullAmbience();
    this.stopFavelaTrafficAmbience();
    if (!this.enabled) return;
    if (resetToInitial) {
      this.currentMenuTrackIdx = 0;
    }
    if (this.isMenuPlaying && this.currentMenuAudio && !this.currentMenuAudio.paused && !resetToInitial) {
      return;
    }
    this.isMenuPlaying = true;
    this.playMenuTrack(this.currentMenuTrackIdx, fadeIn);
  }

  private menuAudioElement: HTMLAudioElement | null = null;
  private menuPlayToken = 0;

  private playMenuTrack(index: number, fadeIn = false) {
    if (!this.isMenuPlaying) return;
    try {
      if (this.menuFadeInterval) {
        clearInterval(this.menuFadeInterval);
        this.menuFadeInterval = null;
      }
      this.menuCrossfadeTriggered = false;
      this.menuPlayToken++;
      const playToken = this.menuPlayToken;
      const url = this.menuPlaylist[index % this.menuPlaylist.length];

      if (!this.menuAudioElement) {
        this.menuAudioElement = new Audio(url);
      } else {
        try {
          this.menuAudioElement.pause();
        } catch {}
        this.menuAudioElement.src = url;
        this.menuAudioElement.currentTime = 0;
      }
      const audio = this.menuAudioElement;
      this.currentMenuAudio = audio;
      audio.preload = 'metadata';
      const targetVol = this.isOverlayMuffled ? 0.055 : 0.18;
      audio.volume = fadeIn ? 0.01 : targetVol;

      // Transição suave (fade-out nos últimos 2.4s da faixa atual e fade-in na próxima faixa)
      audio.ontimeupdate = () => {
        if (!this.isMenuPlaying || this.currentMenuAudio !== audio) return;
        if (
          !this.menuCrossfadeTriggered &&
          Number.isFinite(audio.duration) &&
          audio.duration > 6 &&
          audio.duration - audio.currentTime <= 2.4
        ) {
          this.menuCrossfadeTriggered = true;
          if (this.menuFadeInterval) {
            clearInterval(this.menuFadeInterval);
            this.menuFadeInterval = null;
          }
          const startVol = audio.volume;
          const steps = 18;
          let step = 0;
          this.menuFadeInterval = setInterval(() => {
            step++;
            if (!this.isMenuPlaying || this.currentMenuAudio !== audio) {
              clearInterval(this.menuFadeInterval);
              this.menuFadeInterval = null;
              return;
            }
            audio.volume = Math.max(0.01, startVol * (1 - step / steps));
            if (step >= steps) {
              clearInterval(this.menuFadeInterval);
              this.menuFadeInterval = null;
              this.currentMenuTrackIdx = (this.currentMenuTrackIdx + 1) % this.menuPlaylist.length;
              this.playMenuTrack(this.currentMenuTrackIdx, true);
            }
          }, 115);
        }
      };

      audio.onended = () => {
        if (this.isMenuPlaying && !this.menuCrossfadeTriggered && this.menuPlayToken === playToken) {
          this.currentMenuTrackIdx = (this.currentMenuTrackIdx + 1) % this.menuPlaylist.length;
          this.playMenuTrack(this.currentMenuTrackIdx, true);
        }
      };

      audio.play().then(() => {
        if (!this.isMenuPlaying || this.menuPlayToken !== playToken) {
          try { audio.pause(); } catch {}
          return;
        }
        if (fadeIn) {
          let v = audio.volume;
          const desiredVol = this.isOverlayMuffled ? 0.055 : 0.18;
          this.menuFadeInterval = setInterval(() => {
            if (!this.isMenuPlaying || this.currentMenuAudio !== audio || this.menuPlayToken !== playToken) {
              clearInterval(this.menuFadeInterval);
              this.menuFadeInterval = null;
              return;
            }
            v = Math.min(desiredVol, v + 0.012);
            audio.volume = v;
            if (v >= desiredVol) {
              clearInterval(this.menuFadeInterval);
              this.menuFadeInterval = null;
            }
          }, 45);
        }
      }).catch(() => {});
    } catch (_) {}
  }

  /**
   * Alterna a trilha sonora no Menu Principal quando o Modo Extremo é ativado ou desativado:
   * - Ao ativar o Modo Extremo: faz fade-out da música do menu e entra com a música do Extremo.
   * - Ao desativar o Modo Extremo: faz fade-out suave da música do Extremo e entra com fade-in na música inicial do menu,
   *   preservando o mapa não-extremo selecionado anteriormente.
   */
  public setMenuExtremeMode(isExtreme: boolean) {
    this.isInActiveGameplay = false;
    this.stopFavelaTrafficAmbience();
    this.stopBeachSeagullAmbience();
    this.gameplayMusicEpoch++;
    this.clearGameplayFadeInterval();
    this.clearPendingGameplayRetry();
    if (!this.enabled) return;
    if (isExtreme) {
      this.stopMenuMusic();
      if (this.activeMapId !== 'inferno') {
        this.nonExtremeMapId = this.activeMapId;
      }
      this.activeMapId = 'inferno';
      this.isGameplayMusicActive = true;
      const alreadyPlayingInferno =
        this.activeInfernoAudio && !this.activeInfernoAudio.paused && this.activeInfernoAudio.volume > 0.02;
      if (!alreadyPlayingInferno) {
        this.playCurrentInfernoTrack(false);
      }
    } else {
      this.activeMapId = this.nonExtremeMapId;
      this.fadeOutAllGameplayTracksAndStartMenu(true);
    }
  }

  public fadeOutAllGameplayTracksAndStartMenu(resetToInitialMenuTrack = false) {
    this.isGameplayMusicActive = false;
    this.stopProceduralBikeEngine();
    this.stopBeachSeagullAmbience();
    this.stopFavelaTrafficAmbience();
    this.clearPendingGameplayRetry();
    this.clearGameplayFadeInterval();
    const fadeEpoch = ++this.gameplayMusicEpoch;

    this.isHardcoreClimaxActive = false;
    this.hardcoreMusicStage = 'approach';
    this.clearHardcoreFadeInterval();

    const playingTracks = [
      this.ambientAudio,
      this.activeBeachAudio,
      this.activeInfernoAudio,
      this.activeFavelaAudio,
      this.hardcoreUnifiedAudio,
      this.activeHardcoreAudio,
      ...this.beachAudioElements,
      ...this.infernoAudioElements,
      ...this.favelaAudioElements,
    ].filter((a, idx, arr): a is HTMLAudioElement => !!a && !a.paused && arr.indexOf(a) === idx);

    if (playingTracks.length > 0) {
      const startVols = playingTracks.map((a) => a.volume);
      let step = 0;
      const totalSteps = 18; // ~630ms de fade-out suave
      this.gameplayAudioFadeInterval = setInterval(() => {
        if (fadeEpoch !== this.gameplayMusicEpoch || this.isGameplayMusicActive || this.isInActiveGameplay) {
          this.clearGameplayFadeInterval();
          return;
        }
        step++;
        const ratio = Math.max(0, 1 - step / totalSteps);
        playingTracks.forEach((a, i) => {
          try {
            a.volume = Math.max(0, startVols[i] * ratio);
          } catch {}
        });
        if (step >= totalSteps) {
          this.clearGameplayFadeInterval();
          playingTracks.forEach((a) => {
            try {
              a.pause();
              a.currentTime = 0;
            } catch {}
          });
          this.activeHardcoreAudio = null;
          if (fadeEpoch === this.gameplayMusicEpoch && !this.isInActiveGameplay && !this.isGameplayMusicActive) {
            this.startMenuMusic(true, resetToInitialMenuTrack);
          }
        }
      }, 35);
    } else if (!this.isInActiveGameplay && !this.isGameplayMusicActive) {
      this.activeHardcoreAudio = null;
      this.startMenuMusic(true, resetToInitialMenuTrack);
    }
  }

  public stopMenuMusic(immediate = false) {
    this.isMenuPlaying = false;
    this.menuPlayToken++;
    if (this.menuFadeInterval) {
      clearInterval(this.menuFadeInterval);
      this.menuFadeInterval = null;
    }
    const targetAudio = this.currentMenuAudio ?? this.menuAudioElement;
    if (targetAudio) {
      const a = targetAudio;
      if (immediate) {
        try {
          a.volume = 0;
          a.pause();
        } catch (_) {}
        return;
      }
      let vol = a.volume;
      this.menuFadeInterval = setInterval(() => {
        if (this.isMenuPlaying) {
          clearInterval(this.menuFadeInterval);
          this.menuFadeInterval = null;
          return;
        }
        vol = Math.max(0, vol - 0.04);
        a.volume = vol;
        if (vol <= 0) {
          clearInterval(this.menuFadeInterval);
          this.menuFadeInterval = null;
          try { a.pause(); } catch (_) {}
        }
      }, 30);
    }
  }

  public startMusic(startLowVolume: boolean = true) {
    this.gameplayMusicEpoch++;
    this.stopHardcoreClimaxTracksImmediate();
    this.clearGameplayFadeInterval();
    this.clearPendingGameplayRetry();
    this.stopMenuMusic(true);
    this.isPausedState = false;
    this.isGameOverAudio = false;
    if (!this.enabled) return;
    this.isGameplayMusicActive = true;
    this.ensureAudioContextRunning();
    this.warmUpWebAudio();
    this.initCustomSounds();
    this.ensureBeachSoundsLoaded();
    if (this.playerPlayMode === 'moto') {
      this.startProceduralBikeEngine();
    } else {
      this.stopProceduralBikeEngine();
    }

    if (this.activeMapId === 'praia') {
      this.stopFavelaTrafficAmbience();
      this.playCurrentBeachTrack(false);
      if (this.isInActiveGameplay) {
        this.startBeachSeagullAmbience();
      }
      return;
    }

    this.stopBeachSeagullAmbience();

    if (this.activeMapId === 'inferno') {
      this.stopFavelaTrafficAmbience();
      this.playCurrentInfernoTrack(false);
      return;
    }

    // Mapa Favela ("Vila & Quebrada Tropical"): Música da vila + som de tráfego ambiente de fundo (APENAS na gameplay!)
    this.playCurrentFavelaTrack(!startLowVolume);
    if (this.isInActiveGameplay) {
      this.startFavelaTrafficAmbience();
    } else {
      this.stopFavelaTrafficAmbience();
    }
  }

  // 🚀 Acelera/eleva dinamicamente a intensidade da música (ex: ao desviar de jato de água)
  public boostGameplayMusicIntensity(targetVol = 0.30, durationSec = 1.6) {
    const audio = this.getActiveGameplayAudio();
    if (!this.enabled || !audio || this.isPausedState || this.isGameOverAudio) return;
    this.fadeGameplayVolume(targetVol, durationSec);
  }

  // ⏸️ Pausa da gameplay: Reduz/abafa música e pausa ambiências sem cortar o loop principal
  public setGameplayPausedVolume(isPaused: boolean) {
    this.isPausedState = isPaused;
    this.setDynamicOverlayMuffle(isPaused);
    if (isPaused) {
      this.stopBeachSeagullAmbience();
      if (this.engineGain && this.ctx) {
        try {
          this.engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
        } catch {}
      }
      if (this.windGain && this.ctx) {
        try {
          this.windGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
        } catch {}
      }
      if (this.heliGain && this.ctx) {
        try {
          this.heliGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
        } catch {}
      }
      if (this.rainAudio && !this.rainAudio.paused) {
        try { this.rainAudio.pause(); } catch {}
      }
    } else if (this.enabled && this.isInActiveGameplay && this.isGameplayMusicActive && !this.isGameOverAudio) {
      if (this.activeMapId === 'praia') {
        this.startBeachSeagullAmbience();
      } else if (this.activeMapId === 'favela' && this.favelaTrafficAudio?.paused) {
        this.startFavelaTrafficAmbience();
      }
    }
  }

  private isOverlayMuffled = false;
  private menuMuffleInterval: any = null;
  private muffleFilterNodes = new WeakMap<HTMLAudioElement, BiquadFilterNode>();

  private attachLowpassMuffleIfPossible(audio: HTMLAudioElement, muffled: boolean) {
    try {
      this.ensureAudioContextRunning();
      if (!this.ctx) return;
      let filter = this.muffleFilterNodes.get(audio);
      if (!filter) {
        if (!muffled) return; // Evita rotear áudio normal pelo WebAudio antes da interação se não estiver abafado
        if (this.ctx.state !== 'running') return;
        const src = this.ctx.createMediaElementSource(audio);
        filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(20000, this.ctx.currentTime);
        filter.Q.setValueAtTime(0.7, this.ctx.currentTime);
        src.connect(filter);
        filter.connect(this.ctx.destination);
        this.muffleFilterNodes.set(audio, filter);
      }
      const now = this.ctx.currentTime;
      filter.frequency.cancelScheduledValues(now);
      filter.frequency.setValueAtTime(filter.frequency.value, now);
      filter.frequency.exponentialRampToValueAtTime(muffled ? 620 : 19500, now + 0.28);
    } catch {}
  }

  /**
   * 🎧 Efeito dinâmico de "música abafada de longe" (Low-Pass + Redução suave de volume)
   * ativado ao abrir Configurações, Garagem, Loja, Mapas, Ranking ou Pausar tanto no Menu quanto na Gameplay!
   */
  public setDynamicOverlayMuffle(isMuffled: boolean) {
    this.isOverlayMuffled = isMuffled;
    if (this.masterSfxFilter && this.masterSfxGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.masterSfxFilter.frequency.setTargetAtTime(isMuffled ? 1100 : 19500, now, 0.08);
        this.masterSfxGain.gain.setTargetAtTime(this.enabled ? (isMuffled ? 0.65 : 0.92) : 0, now, 0.08);
      } catch {}
    }
    if (!this.enabled) return;

    // 1) Abafa / restaura a música do Menu Principal
    if (this.currentMenuAudio && !this.currentMenuAudio.paused) {
      this.attachLowpassMuffleIfPossible(this.currentMenuAudio, isMuffled);
      const targetMenuVol = isMuffled ? 0.055 : 0.18;
      if (this.menuMuffleInterval) {
        clearInterval(this.menuMuffleInterval);
        this.menuMuffleInterval = null;
      }
      const audio = this.currentMenuAudio;
      const startVol = audio.volume;
      const diff = targetMenuVol - startVol;
      let step = 0;
      const steps = 8;
      this.menuMuffleInterval = setInterval(() => {
        step++;
        const p = Math.min(1, step / steps);
        try {
          audio.volume = Math.max(0.01, Math.min(1, startVol + diff * p));
        } catch {}
        if (p >= 1) {
          clearInterval(this.menuMuffleInterval);
          this.menuMuffleInterval = null;
        }
      }, 28);
    }

    // 2) Abafa / restaura a música da Gameplay (ou música do Modo Extremo no menu)
    const gpAudio = this.getActiveGameplayAudio();
    if (gpAudio && !gpAudio.paused && !this.isGameOverAudio) {
      this.attachLowpassMuffleIfPossible(gpAudio, isMuffled);
      const normalVol = this.isHardcoreClimaxActive
        ? this.getTargetHardcoreVolumeForStage(this.hardcoreMusicStage)
        : this.activeMapId === 'inferno'
          ? 0.34
          : this.baseGameplayVolume;
      const targetGpVol = isMuffled ? 0.065 : normalVol;
      this.fadeGameplayVolume(targetGpVol, 0.28);
    }

    // 3) Se o som de tráfego do primeiro mapa estiver tocando, abafa e reduz o volume
    if (this.favelaTrafficAudio && !this.favelaTrafficAudio.paused) {
      this.attachLowpassMuffleIfPossible(this.favelaTrafficAudio, isMuffled);
      const targetTrafficVol = isMuffled ? 0.035 : this.baseFavelaTrafficVolume;
      try {
        this.favelaTrafficAudio.volume = targetTrafficVol;
      } catch {}
    }
  }

  // 🏁 Fim de jogo / Game Over: Música continua tocando bem baixa e com clima abafado cinematográfico
  public setGameOverMuffledVolume() {
    this.isGameOverAudio = true;
    this.stopProceduralBikeEngine();
    this.stopHelicopterRescueAudio();
    this.stopBeachSeagullAmbience();
    this.stopFavelaTrafficAmbience();
    this.stopSuperLaserChargeSfx();
    if (this.rainAudio) {
      this.rainAudio.pause();
    }
    const audio = this.getActiveGameplayAudio();
    if (!this.enabled || !audio) return;
    this.attachLowpassMuffleIfPossible(audio, true);
    // Volume bem baixo (~0.07) estilo rádio distante/abafado
    this.fadeGameplayVolume(0.07, 0.8);
  }

  public fadeGameplayVolume(targetVol: number, durationSec: number = 0.5) {
    const audio = this.getActiveGameplayAudio();
    if (!audio) return;
    this.clearGameplayFadeInterval();
    const fadeEpoch = this.gameplayMusicEpoch;
    const stepInterval = 40;
    const totalSteps = Math.max(1, Math.round((durationSec * 1000) / stepInterval));
    const startVol = audio.volume;
    const volDiff = targetVol - startVol;
    let step = 0;

    this.gameplayAudioFadeInterval = setInterval(() => {
      if (fadeEpoch !== this.gameplayMusicEpoch) {
        this.clearGameplayFadeInterval();
        return;
      }
      step++;
      const progress = Math.min(1.0, step / totalSteps);
      audio.volume = Math.max(0, Math.min(1.0, startVol + volDiff * progress));
      this.currentGameplayVolume = audio.volume;
      if (progress >= 1.0) {
        this.clearGameplayFadeInterval();
      }
    }, stepInterval);
  }

  public stopMusic() {
    this.isGameplayMusicActive = false;
    this.isPausedState = false;
    this.isGameOverAudio = false;
    this.stopProceduralBikeEngine();
    this.stopHelicopterRescueAudio();
    this.stopBeachSeagullAmbience();
    this.stopFavelaTrafficAmbience();
    this.stopSuperLaserChargeSfx();
    this.clearPendingGameplayRetry();
    this.clearGameplayFadeInterval();
    const stopEpoch = ++this.gameplayMusicEpoch;
    this.isHardcoreClimaxActive = false;
    this.hardcoreMusicStage = 'approach';
    this.clearHardcoreFadeInterval();

    const playingTracks = [
      this.ambientAudio,
      this.activeBeachAudio,
      this.activeInfernoAudio,
      this.activeFavelaAudio,
      this.hardcoreUnifiedAudio,
      this.activeHardcoreAudio,
      ...this.beachAudioElements,
      ...this.infernoAudioElements,
      ...this.favelaAudioElements,
    ].filter((a, idx, arr): a is HTMLAudioElement => !!a && !a.paused && arr.indexOf(a) === idx);

    if (playingTracks.length > 0) {
      const startVols = playingTracks.map((a) => a.volume);
      let step = 0;
      const totalSteps = 16;
      this.gameplayAudioFadeInterval = setInterval(() => {
        if (stopEpoch !== this.gameplayMusicEpoch || this.isGameplayMusicActive) {
          this.clearGameplayFadeInterval();
          return;
        }
        step++;
        const ratio = Math.max(0, 1 - step / totalSteps);
        playingTracks.forEach((a, i) => {
          try {
            a.volume = Math.max(0, startVols[i] * ratio);
          } catch {}
        });
        if (step >= totalSteps) {
          this.clearGameplayFadeInterval();
          playingTracks.forEach((a) => {
            try {
              a.pause();
              a.currentTime = 0;
            } catch {}
          });
          this.activeHardcoreAudio = null;
        }
      }, 30);
    } else {
      this.activeHardcoreAudio = null;
    }
    if (this.rainAudio) {
      this.rainAudio.volume = 0;
      this.rainAudio.pause();
      this.rainAudio.currentTime = 0;
    }
  }

  // 🌧️ Atualiza o volume e a reprodução do som ambiente de chuva real (volume mais presente)
  public updateRainSound(isRaining: boolean, intensity: number) {
    if (!this.enabled || this.isPausedState || this.isGameOverAudio) {
      if (this.rainAudio && !this.rainAudio.paused) {
        this.rainAudio.pause();
      }
      return;
    }
    this.initCustomSounds();
    if (!this.rainAudio) return;

    if (isRaining && intensity > 0.02) {
      const targetVol = Math.max(0.32, Math.min(0.85, 0.22 + intensity * 0.62));
      this.rainAudio.volume = this.isOverlayMuffled ? targetVol * 0.3 : targetVol;
      if (this.rainAudio.paused) {
        this.rainAudio.play().catch(() => {});
      }
    } else {
      if (!this.rainAudio.paused) {
        this.rainAudio.volume = Math.max(0, this.rainAudio.volume - 0.05);
        if (this.rainAudio.volume <= 0.02) {
          this.rainAudio.pause();
        }
      }
    }
  }

  public startProceduralBikeEngine() {
    if (!this.enabled || this.playerPlayMode !== 'moto') return;
    this.initCustomSounds();
    this.initCtx();
    if (!this.ctx) return;

    if (this.isEngineRunning && this.engineOscMain) return;
    this.stopProceduralBikeEngine();

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const dest = this.sfxOut();

      const oscMain = ctx.createOscillator();
      const oscSub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      oscMain.type = 'sawtooth';
      oscSub.type = 'triangle';
      oscMain.frequency.setValueAtTime(46, now);
      oscSub.frequency.setValueAtTime(23, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(210, now);
      filter.Q.setValueAtTime(2.2, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.048, now + 0.25);

      oscMain.connect(filter);
      oscSub.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      oscMain.start(now);
      oscSub.start(now);

      // Ruído filtrado suave de vento em velocidade (reutiliza buffer compartilhado!)
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = this.getWhiteNoiseBuffer(ctx);
      windSrc.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.setValueAtTime(320, now);
      windFilter.Q.setValueAtTime(1.1, now);

      const windGain = ctx.createGain();
      windGain.gain.setValueAtTime(0.0001, now);

      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(dest);
      windSrc.start(now);

      this.engineOscMain = oscMain;
      this.engineOscSub = oscSub;
      this.engineFilter = filter;
      this.engineGain = gain;
      this.windNoiseSource = windSrc;
      this.windFilter = windFilter;
      this.windGain = windGain;
      this.currentEngineGear = 1;
      this.smoothedSpeedKmh = 0;
      this.isEngineRunning = true;
    } catch {}
  }

  public updateEngineRPM(speedKmh: number, isAccelerating = false, isWheelie = false) {
    if (!this.enabled || this.playerPlayMode !== 'moto') {
      if (this.isEngineRunning) this.stopProceduralBikeEngine();
      return;
    }
    if (this.isPausedState || this.isGameOverAudio) return;
    if (!this.isEngineRunning || !this.engineOscMain || !this.ctx) {
      this.startProceduralBikeEngine();
    }
    if (!this.ctx || !this.engineOscMain || !this.engineOscSub || !this.engineFilter || !this.engineGain) {
      return;
    }

    const perfNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (perfNow - this.lastEngineAudioUpdateMs < 42) {
      return;
    }
    this.lastEngineAudioUpdateMs = perfNow;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const clampedKmh = Math.max(0, Math.min(165, speedKmh));
      const isDecelerating = clampedKmh < this.smoothedSpeedKmh - 0.8;
      this.smoothedSpeedKmh += (clampedKmh - this.smoothedSpeedKmh) * 0.14;

      // Cálculo de marcha de 5 velocidades (1ª a 5ª) com passagem de marcha realista
      const targetGear =
        this.smoothedSpeedKmh < 24
          ? 1
          : this.smoothedSpeedKmh < 46
            ? 2
            : this.smoothedSpeedKmh < 70
              ? 3
              : this.smoothedSpeedKmh < 96
                ? 4
                : 5;

      const nowMs = Date.now();
      if (targetGear !== this.currentEngineGear && nowMs - this.lastGearShiftTime > 450) {
        const upshift = targetGear > this.currentEngineGear;
        this.currentEngineGear = targetGear;
        this.lastGearShiftTime = nowMs;
        if (upshift && this.smoothedSpeedKmh > 18) {
          this.playGearShiftBlip();
        }
      }

      const gearRanges: [number, number][] = [
        [0, 26],
        [20, 50],
        [42, 74],
        [64, 100],
        [88, 155],
      ];
      const [gMin, gMax] = gearRanges[this.currentEngineGear - 1] || [0, 100];
      const gearRatio = Math.max(0, Math.min(1, (this.smoothedSpeedKmh - gMin) / Math.max(1, gMax - gMin)));

      // Marcha lenta (idle) com pulsação rítmica quando quase parado
      const idlePulse = this.smoothedSpeedKmh < 8 ? Math.sin(now * 26) * 2.4 : 0;
      const wheelieBoost = isWheelie ? 14 : 0;
      const accelBoost = isAccelerating ? 5.5 : isDecelerating ? -4.0 : 0;

      const shiftDip = nowMs - this.lastGearShiftTime < 130 ? -12 : 0;
      const baseHz =
        42 +
        this.currentEngineGear * 6.5 +
        gearRatio * 54 +
        wheelieBoost +
        accelBoost +
        shiftDip +
        idlePulse;

      const finalHz = Math.max(36, Math.min(148, baseHz));
      this.engineOscMain.frequency.setTargetAtTime(finalHz, now, 0.045);
      this.engineOscSub.frequency.setTargetAtTime(finalHz * 0.5, now, 0.045);

      const cutoff = 185 + gearRatio * 340 + (isWheelie ? 140 : 0) + (isAccelerating ? 65 : 0);
      this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);

      const targetEngineGain =
        this.smoothedSpeedKmh < 4
          ? 0.036
          : Math.min(0.082, 0.044 + (this.smoothedSpeedKmh / 140) * 0.032 + (isWheelie ? 0.012 : 0));
      this.engineGain.gain.setTargetAtTime(targetEngineGain, now, 0.06);

      // Som de vento proporcional à velocidade
      if (this.windFilter && this.windGain) {
        const windFactor = Math.max(0, Math.min(1, (this.smoothedSpeedKmh - 28) / 110));
        this.windFilter.frequency.setTargetAtTime(280 + windFactor * 520, now, 0.08);
        this.windGain.gain.setTargetAtTime(windFactor * windFactor * 0.042, now, 0.08);
      }
    } catch {}
  }

  private playGearShiftBlip() {
    if (!this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.09);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {}
  }

  public stopProceduralBikeEngine() {
    if (this.motorcycleAudio) {
      try {
        this.motorcycleAudio.pause();
        this.motorcycleAudio.currentTime = 0;
      } catch {}
    }
    try {
      if (this.engineOscMain) {
        this.engineOscMain.stop();
        this.engineOscMain.disconnect();
      }
    } catch {}
    try {
      if (this.engineOscSub) {
        this.engineOscSub.stop();
        this.engineOscSub.disconnect();
      }
    } catch {}
    try {
      if (this.windNoiseSource) {
        this.windNoiseSource.stop();
        this.windNoiseSource.disconnect();
      }
    } catch {}
    this.engineOscMain = null;
    this.engineOscSub = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.windNoiseSource = null;
    this.windFilter = null;
    this.windGain = null;
    this.isEngineRunning = false;
  }

  public updateVolumes(distanceToMotoboy: number, isClose: boolean) {
    if (!this.enabled) return;
    if (this.ambientAudio) {
      this.ambientAudio.volume = isClose ? 0.35 : 0.45;
    }
  }

  public toggleMute(isMenuState?: boolean): boolean {
    this.enabled = !this.enabled;
    const menuMode = isMenuState !== undefined ? isMenuState : !this.isInActiveGameplay;
    if (this.masterSfxGain && this.ctx) {
      try {
        this.masterSfxGain.gain.setTargetAtTime(
          this.enabled ? (this.isOverlayMuffled ? 0.65 : 0.92) : 0,
          this.ctx.currentTime,
          0.03
        );
      } catch {}
    }
    if (!this.enabled) {
      this.stopMusic();
      this.stopMenuMusic();
    } else {
      if (menuMode) {
        if (this.activeMapId === 'inferno') {
          this.setMenuExtremeMode(true);
        } else {
          this.startMenuMusic();
        }
      } else {
        this.startMusic();
      }
    }
    return this.enabled;
  }

  public stopAllAudio() {
    this.isInActiveGameplay = false;
    if (this.menuMuffleInterval) {
      clearInterval(this.menuMuffleInterval);
      this.menuMuffleInterval = null;
    }
    this.stopMusic();
    this.stopMenuMusic();
    this.stopFavelaTrafficAmbience();
    this.stopBeachSeagullAmbience();
    this.stopSuperLaserChargeSfx();
  }

  playCustomBark() {
    if (!this.enabled) return;
    const now = Date.now();
    if (now - this.lastBarkTime < 340) return; // Prevent overlapping audio burst
    this.lastBarkTime = now;

    this.initCustomSounds();
    if (this.barkAudioPool.length > 0) {
      // Round-robin from audio pool
      const bark = this.barkAudioPool.shift()!;
      this.barkAudioPool.push(bark);
      bark.currentTime = 0;
      // Pitch mais grave e imponente (0.80 - 0.84) para latido sério de cão de guarda
      bark.playbackRate = 0.82;
      bark.volume = 0.90;
      bark.play().catch(() => {
        this.playBark();
      });
    } else {
      this.playBark();
    }

    // Camada de impacto e rosnado sub-grave por cima do latido para encorpar o som
    this.playBarkDeepLayer();
  }

  // Camada sonora encorpada (Sub-Grave + Rosnado + Ressonância de Peito) sobreposta ao latido
  private playBarkDeepLayer() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const dur = 0.32;

      // Oscilador 1: Sub-harmônico grave de peito (95Hz -> 58Hz)
      const subOsc = ctx.createOscillator();
      subOsc.type = 'sawtooth';
      subOsc.frequency.setValueAtTime(95, now);
      subOsc.frequency.exponentialRampToValueAtTime(58, now + dur);

      // Oscilador 2: Rosnado rústico e sério (130Hz -> 72Hz)
      const growlOsc = ctx.createOscillator();
      growlOsc.type = 'triangle';
      growlOsc.frequency.setValueAtTime(130, now);
      growlOsc.frequency.exponentialRampToValueAtTime(72, now + dur);

      // Filtro Low-Pass e Ressonância de Garganta
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(320, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + dur);
      filter.Q.setValueAtTime(2.2, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      subOsc.connect(filter);
      growlOsc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      subOsc.start(now);
      growlOsc.start(now);
      subOsc.stop(now + dur + 0.02);
      growlOsc.stop(now + dur + 0.02);
    } catch {}
  }

  playDogGrowl(intensity = 0.7) {
    if (!this.enabled) return;
    const nowMs = Date.now();
    if (nowMs - this.lastGrowlTime < 1450) return;
    this.lastGrowlTime = nowMs;

    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const dur = 0.38;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(74, now);
      osc1.frequency.linearRampToValueAtTime(62, now + dur);
      osc2.frequency.setValueAtTime(81, now);
      osc2.frequency.linearRampToValueAtTime(67, now + dur);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(240, now);
      filter.Q.setValueAtTime(2.4, now);

      const peakGain = Math.max(0.06, Math.min(0.18, intensity * 0.16));
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + dur + 0.02);
      osc2.stop(now + dur + 0.02);
    } catch {}
  }

  playRecoverySound() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.16);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    } catch {}
  }

  playBark() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      // Frequências mais graves e encorpadas para latido sério
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(88, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.24);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.Q.setValueAtTime(2.2, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.34, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.26);
    } catch {}
  }

  playClick() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.04);

      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } catch {}
  }

  playBoing() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.14);

      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    } catch {}
  }

  /**
   * Latido suave e amigável do Caramelo para chegada da barra de notificação de missão diária.
   * Volume propositalmente baixo e doce para não assustar no celular ou PC.
   */
  playSoftNotificationBark() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;

      const ctx = this.ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const out = this.sfxOut();

      const triggerGentleYip = (offsetSec: number, baseFreq: number, peakFreq: number, gainLevel: number) => {
        const start = now + offsetSec;
        const osc = ctx.createOscillator();
        const subOsc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const g = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(baseFreq, start);
        osc.frequency.exponentialRampToValueAtTime(peakFreq, start + 0.032);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.56, start + 0.105);

        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(baseFreq * 0.52, start);
        subOsc.frequency.exponentialRampToValueAtTime(baseFreq * 0.34, start + 0.105);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(980, start);
        filter.frequency.exponentialRampToValueAtTime(520, start + 0.105);
        filter.Q.setValueAtTime(1.4, start);

        g.gain.setValueAtTime(0.0008, start);
        g.gain.linearRampToValueAtTime(gainLevel, start + 0.022);
        g.gain.exponentialRampToValueAtTime(0.0008, start + 0.115);

        osc.connect(filter);
        subOsc.connect(filter);
        filter.connect(g);
        g.connect(out);

        osc.start(start);
        subOsc.start(start);
        osc.stop(start + 0.125);
        subOsc.stop(start + 0.125);
      };

      triggerGentleYip(0.01, 390, 510, 0.075);
      triggerGentleYip(0.145, 445, 575, 0.085);
    } catch {}
  }

  playCoin() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;

      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxOut();
      const pitch = this.getPickupComboPitch('coin');

      // Campainha metálica cristalina em 2 notas + cintilação harmônica aguda
      const mainOsc = ctx.createOscillator();
      const sparkleOsc = ctx.createOscillator();
      const bodyOsc = ctx.createOscillator();
      const mainGain = ctx.createGain();
      const sparkleGain = ctx.createGain();
      const bodyGain = ctx.createGain();

      mainOsc.type = 'sine';
      mainOsc.frequency.setValueAtTime(1046.5 * pitch, now); // C6
      mainOsc.frequency.setValueAtTime(1567.98 * pitch, now + 0.048); // G6

      sparkleOsc.type = 'triangle';
      sparkleOsc.frequency.setValueAtTime(2093.0 * pitch, now);
      sparkleOsc.frequency.setValueAtTime(3135.96 * pitch, now + 0.048);

      bodyOsc.type = 'triangle';
      bodyOsc.frequency.setValueAtTime(523.25 * pitch, now);
      bodyOsc.frequency.exponentialRampToValueAtTime(784.0 * pitch, now + 0.055);

      mainGain.gain.setValueAtTime(0.001, now);
      mainGain.gain.linearRampToValueAtTime(0.19, now + 0.008);
      mainGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      sparkleGain.gain.setValueAtTime(0.001, now + 0.045);
      sparkleGain.gain.linearRampToValueAtTime(0.085, now + 0.055);
      sparkleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      bodyGain.gain.setValueAtTime(0.001, now);
      bodyGain.gain.linearRampToValueAtTime(0.11, now + 0.006);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

      mainOsc.connect(mainGain);
      sparkleOsc.connect(sparkleGain);
      bodyOsc.connect(bodyGain);
      mainGain.connect(out);
      sparkleGain.connect(out);
      bodyGain.connect(out);

      this.bindCleanup(mainOsc, mainGain);
      this.bindCleanup(sparkleOsc, sparkleGain);
      this.bindCleanup(bodyOsc, bodyGain);

      mainOsc.start(now);
      sparkleOsc.start(now);
      bodyOsc.start(now);
      mainOsc.stop(now + 0.29);
      sparkleOsc.stop(now + 0.25);
      bodyOsc.stop(now + 0.095);
    } catch {}
  }

  playPowerup() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const out = this.sfxOut();
      const notes = [330.0, 440.0, 554.37, 659.25]; // E4, A4, C#5, E5
      notes.forEach((freq, idx) => {
        const noteTime = now + idx * 0.06;
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, noteTime);

        gain.gain.setValueAtTime(0.001, noteTime);
        gain.gain.linearRampToValueAtTime(0.18, noteTime + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.22);

        osc.connect(gain);
        gain.connect(out);
        this.bindCleanup(osc, gain);

        osc.start(noteTime);
        osc.stop(noteTime + 0.23);
      });
    } catch {}
  }

  playBite() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const out = this.sfxOut();
      // Snappy, fleshy chomp
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.10);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(850, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.35, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      this.bindCleanup(osc, filter, gain);

      osc.start(now);
      osc.stop(now + 0.13);
    } catch {}
  }

  playCrash() {
    if (!this.enabled) return;
    const nowMs = Date.now();
    if (nowMs - this.lastCrashTime < 650) return;
    this.lastCrashTime = nowMs;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const dest = this.sfxOut();

      // Impacto grave encorpado + baque cartoon (limpo, sem chiado estridente)
      const thudOsc = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thudOsc.type = 'triangle';
      thudOsc.frequency.setValueAtTime(165, now);
      thudOsc.frequency.exponentialRampToValueAtTime(38, now + 0.24);
      thudGain.gain.setValueAtTime(0.32, now);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      thudOsc.connect(thudGain);
      thudGain.connect(dest);
      this.bindCleanup(thudOsc, thudGain);
      thudOsc.start(now);
      thudOsc.stop(now + 0.27);

      const crunchSrc = ctx.createBufferSource();
      crunchSrc.buffer = this.getWhiteNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(720, now);
      filter.frequency.exponentialRampToValueAtTime(160, now + 0.18);
      const crunchGain = ctx.createGain();
      crunchGain.gain.setValueAtTime(0.18, now);
      crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      crunchSrc.connect(filter);
      filter.connect(crunchGain);
      crunchGain.connect(dest);
      this.bindCleanup(crunchSrc, filter, crunchGain);
      crunchSrc.start(now, 0, 0.2);
    } catch {}
  }

  playSyntheticCrash() {
    this.playCrash();
  }

  playSplash() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.22);

      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.26);
    } catch {}
  }

  playWaterGeyserBurst() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // 1. Batida metálica oca da tampa de bueiro voando
      const clangOsc = ctx.createOscillator();
      const clangGain = ctx.createGain();
      clangOsc.type = 'triangle';
      clangOsc.frequency.setValueAtTime(520, now);
      clangOsc.frequency.exponentialRampToValueAtTime(165, now + 0.16);
      clangGain.gain.setValueAtTime(0.28, now);
      clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      clangOsc.connect(clangGain);
      clangGain.connect(ctx.destination);
      clangOsc.start(now);
      clangOsc.stop(now + 0.19);

      // 2. Jato pressurizado de água espirrando (ruído filtrado ascendente)
      const dur = 0.48;
      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        const t = i / bufSize;
        ch[i] = (Math.random() * 2 - 1) * Math.sin(Math.min(1, t * 5) * Math.PI * 0.5) * (1 - t * 0.78);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(650, now);
      filter.frequency.exponentialRampToValueAtTime(1850, now + 0.14);
      filter.frequency.exponentialRampToValueAtTime(780, now + dur);
      filter.Q.setValueAtTime(1.3, now);

      const sprayGain = ctx.createGain();
      sprayGain.gain.setValueAtTime(0.32, now);
      sprayGain.gain.exponentialRampToValueAtTime(0.008, now + dur);
      src.connect(filter);
      filter.connect(sprayGain);
      sprayGain.connect(ctx.destination);
      src.start(now);
    } catch {}
  }

  playCashPickup(denomination = 50) {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxOut();
      const pitch = this.getPickupComboPitch('coin');

      const rootFreq =
        (denomination >= 200 ? 1174.66 : denomination >= 100 ? 1046.5 : denomination >= 50 ? 987.77 : 880.0) *
        Math.min(1.5, 0.94 + (pitch - 1) * 0.55);

      // 1. Ataque metálico cristalino da moeda ("Plim-Tilin!") com oitava cintilante
      const coinBell = ctx.createOscillator();
      const coinBellGain = ctx.createGain();
      coinBell.type = 'sine';
      coinBell.frequency.setValueAtTime(rootFreq, now);
      coinBell.frequency.setValueAtTime(rootFreq * 1.5, now + 0.044);
      coinBellGain.gain.setValueAtTime(0.001, now);
      coinBellGain.gain.linearRampToValueAtTime(0.22, now + 0.008);
      coinBellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      coinBell.connect(coinBellGain);
      coinBellGain.connect(out);
      this.bindCleanup(coinBell, coinBellGain);
      coinBell.start(now);
      coinBell.stop(now + 0.26);

      // 2. Brilho agudo de cristal para satisfação imediata na sequência de coleta
      const shimmerOsc = ctx.createOscillator();
      const shimmerGain = ctx.createGain();
      shimmerOsc.type = 'triangle';
      shimmerOsc.frequency.setValueAtTime(rootFreq * 2.0, now + 0.015);
      shimmerOsc.frequency.setValueAtTime(rootFreq * 3.0, now + 0.05);
      shimmerGain.gain.setValueAtTime(0.001, now + 0.015);
      shimmerGain.gain.linearRampToValueAtTime(0.085, now + 0.025);
      shimmerGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      shimmerOsc.connect(shimmerGain);
      shimmerGain.connect(out);
      this.bindCleanup(shimmerOsc, shimmerGain);
      shimmerOsc.start(now + 0.015);
      shimmerOsc.stop(now + 0.23);

      // 3. Acorde bônus cintilante em notas/moedas de alto valor (50, 100, 200)
      if (denomination >= 50) {
        const chordMults = denomination >= 200 ? [1.25, 1.5, 2.0] : [1.25, 1.5];
        chordMults.forEach((mult, idx) => {
          const t0 = now + 0.055 + idx * 0.036;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(rootFreq * mult, t0);
          osc.frequency.exponentialRampToValueAtTime(rootFreq * mult * 1.015, t0 + 0.14);
          gain.gain.setValueAtTime(0.001, t0);
          gain.gain.linearRampToValueAtTime(0.11, t0 + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.19);
          osc.connect(gain);
          gain.connect(out);
          this.bindCleanup(osc, gain);
          osc.start(t0);
          osc.stop(t0 + 0.20);
        });
      }
    } catch {}
  }

  playStumble() {
    if (!this.enabled) return;
    const nowMs = Date.now();
    if (nowMs - this.lastStumbleTime < 350) return;
    this.lastStumbleTime = nowMs;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.11);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(this.sfxOut());
      this.bindCleanup(osc, gain);
      osc.start(now);
      osc.stop(now + 0.13);
    } catch {}
  }

  playWin() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const out = this.sfxOut();

      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const now = this.ctx!.currentTime + i * 0.12;
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

        osc.connect(gain);
        gain.connect(out);
        this.bindCleanup(osc, gain);

        osc.start(now);
        osc.stop(now + 0.29);
      });
    } catch {}
  }

  playWhoosh() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const out = this.sfxOut();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(400, now);
      filter.frequency.exponentialRampToValueAtTime(1200, now + 0.08);
      filter.frequency.exponentialRampToValueAtTime(300, now + 0.22);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(350, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.22);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.25, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      this.bindCleanup(osc, filter, gain);

      osc.start(now);
      osc.stop(now + 0.23);
    } catch {}
  }

  /**
   * Som cômico e crocante ao coletar Osso Branco no modo Caramelo (+ boing melódico de recompensa!)
   */
  playBoneCrunch() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxOut();
      const pitch = Math.min(1.5, this.getPickupComboPitch('bone'));

      // 1. Estalo crocante filtrado com ruído curto (zero zumbido quadrado estridente)
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.getWhiteNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450 * pitch, now);
      bp.Q.setValueAtTime(2.6, now);
      const snapGain = ctx.createGain();
      snapGain.gain.setValueAtTime(0.001, now);
      snapGain.gain.linearRampToValueAtTime(0.26, now + 0.006);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      noiseSrc.connect(bp);
      bp.connect(snapGain);
      snapGain.connect(out);
      this.bindCleanup(noiseSrc, bp, snapGain);
      noiseSrc.start(now);
      noiseSrc.stop(now + 0.06);

      const crunchPop = ctx.createOscillator();
      const crunchPopGain = ctx.createGain();
      crunchPop.type = 'triangle';
      crunchPop.frequency.setValueAtTime(340 * pitch, now);
      crunchPop.frequency.exponentialRampToValueAtTime(680 * pitch, now + 0.042);
      crunchPopGain.gain.setValueAtTime(0.001, now);
      crunchPopGain.gain.linearRampToValueAtTime(0.18, now + 0.007);
      crunchPopGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      crunchPop.connect(crunchPopGain);
      crunchPopGain.connect(out);
      this.bindCleanup(crunchPop, crunchPopGain);
      crunchPop.start(now);
      crunchPop.stop(now + 0.07);

      // 2. Boing elástico cômico + brilho de coleta recompensadora
      const boingOsc = ctx.createOscillator();
      const boingGain = ctx.createGain();
      boingOsc.type = 'sine';
      boingOsc.frequency.setValueAtTime(290 * pitch, now + 0.025);
      boingOsc.frequency.exponentialRampToValueAtTime(680 * pitch, now + 0.13);
      boingOsc.frequency.exponentialRampToValueAtTime(540 * pitch, now + 0.23);
      boingGain.gain.setValueAtTime(0.001, now + 0.025);
      boingGain.gain.linearRampToValueAtTime(0.22, now + 0.05);
      boingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      boingOsc.connect(boingGain);
      boingGain.connect(out);
      this.bindCleanup(boingOsc, boingGain);
      boingOsc.start(now + 0.025);
      boingOsc.stop(now + 0.26);

      const chimeOsc = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chimeOsc.type = 'sine';
      chimeOsc.frequency.setValueAtTime(1046.5 * pitch, now + 0.045);
      chimeOsc.frequency.exponentialRampToValueAtTime(1318.51 * pitch, now + 0.15);
      chimeGain.gain.setValueAtTime(0.001, now + 0.045);
      chimeGain.gain.linearRampToValueAtTime(0.11, now + 0.06);
      chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      chimeOsc.connect(chimeGain);
      chimeGain.connect(out);
      this.bindCleanup(chimeOsc, chimeGain);
      chimeOsc.start(now + 0.045);
      chimeOsc.stop(now + 0.23);
    } catch {}
  }

  /**
   * Som suculento + turbo ascendente ao pegar Carne Vermelha na rua
   */
  playMeatPowerup() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxOut();

      const notes = [392.0, 523.25, 659.25, 880.0, 1046.5];
      notes.forEach((freq, idx) => {
        const t0 = now + idx * 0.045;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.08, t0 + 0.16);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(idx % 2 === 0 ? 0.22 : 0.12, t0 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
        osc.connect(gain);
        gain.connect(out);
        this.bindCleanup(osc, gain);
        osc.start(t0);
        osc.stop(t0 + 0.25);
      });
    } catch {}
  }

  /**
   * Alerta cômico diagonal antes do Caramelo pular nas costas do Motoboy
   */
  playAttackWarning() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      [0, 0.13].forEach((offset, idx) => {
        const t0 = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const fStart = idx === 0 ? 580 : 740;
        osc.frequency.setValueAtTime(fStart, t0);
        osc.frequency.exponentialRampToValueAtTime(fStart * 1.42, t0 + 0.095);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.24, t0 + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.115);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.12);
      });
    } catch {}
  }

  /**
   * Som sincronizado de Mordida Cartoon (nhac + impacto cômico!)
   */
  playBiteAttack() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // 1. Estalo forte de mandíbula ("NHAC!")
      const snapOsc = ctx.createOscillator();
      const snapGain = ctx.createGain();
      snapOsc.type = 'sawtooth';
      snapOsc.frequency.setValueAtTime(480, now);
      snapOsc.frequency.exponentialRampToValueAtTime(95, now + 0.085);
      snapGain.gain.setValueAtTime(0.32, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      snapOsc.connect(snapGain);
      snapGain.connect(ctx.destination);
      snapOsc.start(now);
      snapOsc.stop(now + 0.1);

      // 2. Impacto grave cartoon + segunda mordidinha rápida
      const thudOsc = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thudOsc.type = 'triangle';
      thudOsc.frequency.setValueAtTime(210, now + 0.09);
      thudOsc.frequency.exponentialRampToValueAtTime(75, now + 0.22);
      thudGain.gain.setValueAtTime(0.26, now + 0.09);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      thudOsc.connect(thudGain);
      thudGain.connect(ctx.destination);
      thudOsc.start(now + 0.09);
      thudOsc.stop(now + 0.25);
    } catch {}
  }

  /**
   * Som sincronizado de confirmação do Desafio de Precisão da Mordida (Vermelho / Laranja / Amarelo / Verde!)
   */
  playBitePrecisionConfirm(quality: 'miss' | 'weak' | 'good' | 'perfect', isLaser = false) {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const dest = this.sfxOut();

      if (quality === 'miss') {
        // Mordida/feixe no vazio + descida cômica ("whiff!")
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(115, now + 0.22);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(gain);
        gain.connect(dest);
        this.bindCleanup(osc, gain);
        osc.start(now);
        osc.stop(now + 0.25);
        return;
      }

      // 1. Mordida firme ("NHAC!") apenas para cães de mordida (Super Cão usa impacto do laser!)
      if (!isLaser) {
        this.playBiteAttack();
      }

      const squashOsc = ctx.createOscillator();
      const squashGain = ctx.createGain();
      squashOsc.type = 'sine';
      const peakFreq = quality === 'perfect' ? 620 : quality === 'good' ? 490 : 390;
      squashOsc.frequency.setValueAtTime(150, now + 0.04);
      squashOsc.frequency.exponentialRampToValueAtTime(peakFreq, now + 0.14);
      squashOsc.frequency.exponentialRampToValueAtTime(210, now + 0.28);
      squashGain.gain.setValueAtTime(0.22, now + 0.04);
      squashGain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
      squashOsc.connect(squashGain);
      squashGain.connect(dest);
      this.bindCleanup(squashOsc, squashGain);
      squashOsc.start(now + 0.04);
      squashOsc.stop(now + 0.31);

      // 2. Acorde brilhante extra para Bom / Perfeito!
      const notes =
        quality === 'perfect' ? [587.33, 880, 1174.66] : quality === 'good' ? [523.25, 783.99] : [440];
      notes.forEach((freq, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        const t0 = now + 0.05 + idx * 0.045;
        o.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(quality === 'perfect' ? 0.18 : 0.13, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
        o.connect(g);
        g.connect(dest);
        this.bindCleanup(o, g);
        o.start(t0);
        o.stop(t0 + 0.24);
      });
    } catch {}
  }

  /**
   * Feedback sonoro satisfatório ao esquivar da faixa vermelha de ataque do Caramelo!
   */
  playCartoonDodgeSuccess() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      this.playWhoosh();
      [659.25, 987.77].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t0 = now + idx * 0.055;
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t0 + 0.14);
        gain.gain.setValueAtTime(0.18, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.17);
      });
    } catch {}
  }

  /**
   * Sequência sonora cômica estilo desenho animado para a Briga Final na Nuvem de Poeira (0 vidas)!
   */
  playCartoonBrawlFinale() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // 1. Assobio ascendente do grande salto do Caramelo (0.0s -> 0.36s)
      const leapOsc = ctx.createOscillator();
      const leapGain = ctx.createGain();
      leapOsc.type = 'sine';
      leapOsc.frequency.setValueAtTime(280, now);
      leapOsc.frequency.exponentialRampToValueAtTime(1120, now + 0.34);
      leapGain.gain.setValueAtTime(0.24, now);
      leapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.37);
      leapOsc.connect(leapGain);
      leapGain.connect(ctx.destination);
      leapOsc.start(now);
      leapOsc.stop(now + 0.38);

      // 2. Sequência ritmada de pancadas cômicas, molas ("boing!") e peças metálicas quicando (0.38s -> 2.55s)
      const hits = [0.38, 0.58, 0.78, 0.98, 1.18, 1.40, 1.62, 1.86, 2.10, 2.34];
      hits.forEach((offset, idx) => {
        const t0 = now + offset;
        const thud = ctx.createOscillator();
        const thudG = ctx.createGain();
        thud.type = idx % 2 === 0 ? 'triangle' : 'sine';
        if (idx % 3 === 1) {
          // Mola cartoon ("BOING!") quando roda/peça salta
          thud.frequency.setValueAtTime(190, t0);
          thud.frequency.exponentialRampToValueAtTime(640, t0 + 0.16);
        } else {
          // Pancada cartoon na nuvem de poeira + tilintar metálico
          thud.frequency.setValueAtTime(idx % 2 === 0 ? 220 : 880, t0);
          thud.frequency.exponentialRampToValueAtTime(idx % 2 === 0 ? 52 : 340, t0 + 0.14);
        }
        thudG.gain.setValueAtTime(0.28, t0);
        thudG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
        thud.connect(thudG);
        thudG.connect(ctx.destination);
        thud.start(t0);
        thud.stop(t0 + 0.19);
      });
    } catch {}
  }

  /**
   * Item 3: Som específico de atração magnética e coleta de Notas/Moedas de Dinheiro
   */
  playCashMagnetCollect(denom: 10 | 50 | 100 | 200 = 10) {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxOut();

      // Brilho magnético curto e cristalino puxando para o tilintar da moeda
      const magOsc = ctx.createOscillator();
      const magGain = ctx.createGain();
      magOsc.type = 'sine';
      magOsc.frequency.setValueAtTime(560, now);
      magOsc.frequency.exponentialRampToValueAtTime(1280, now + 0.055);
      magGain.gain.setValueAtTime(0.001, now);
      magGain.gain.linearRampToValueAtTime(0.085, now + 0.008);
      magGain.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
      magOsc.connect(magGain);
      magGain.connect(out);
      this.bindCleanup(magOsc, magGain);
      magOsc.start(now);
      magOsc.stop(now + 0.072);

      this.playCashPickup(denom);
    } catch {}
  }

  /**
   * Item 3: Som específico de atração e coleta satisfatória de Ossos no Modo Caramelo
   */
  playBoneMagnetCollect() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxOut();

      // Pop magnético leve + crocância cômica do osso
      const popOsc = ctx.createOscillator();
      const popGain = ctx.createGain();
      popOsc.type = 'triangle';
      popOsc.frequency.setValueAtTime(340, now);
      popOsc.frequency.exponentialRampToValueAtTime(840, now + 0.055);
      popGain.gain.setValueAtTime(0.001, now);
      popGain.gain.linearRampToValueAtTime(0.14, now + 0.008);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
      popOsc.connect(popGain);
      popGain.connect(out);
      this.bindCleanup(popOsc, popGain);
      popOsc.start(now);
      popOsc.stop(now + 0.072);

      this.playBoneCrunch();
    } catch {}
  }

  /**
   * Item 6 & 7: Grito vocal cômico e engraçado do Motoboy ao cair do Grau / entrar na nuvem de pancadaria!
   */
  playMotoboyFunnyScream() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Formante vocal estilo desenho animado ("UAAAAH-HAAA-UI!") com vibrato cômico
      const carrier = ctx.createOscillator();
      const vibrato = ctx.createOscillator();
      const vibratoGain = ctx.createGain();
      const formantFilter = ctx.createBiquadFilter();
      const mainGain = ctx.createGain();

      carrier.type = 'sawtooth';
      carrier.frequency.setValueAtTime(340, now);
      carrier.frequency.exponentialRampToValueAtTime(690, now + 0.18);
      carrier.frequency.exponentialRampToValueAtTime(520, now + 0.42);
      carrier.frequency.exponentialRampToValueAtTime(240, now + 0.68);

      vibrato.type = 'sine';
      vibrato.frequency.setValueAtTime(16.0, now);
      vibratoGain.gain.setValueAtTime(38.0, now);
      vibrato.connect(vibratoGain);
      vibratoGain.connect(carrier.frequency);

      formantFilter.type = 'bandpass';
      formantFilter.frequency.setValueAtTime(920, now);
      formantFilter.frequency.linearRampToValueAtTime(1280, now + 0.22);
      formantFilter.frequency.linearRampToValueAtTime(740, now + 0.65);
      formantFilter.Q.setValueAtTime(3.2, now);

      mainGain.gain.setValueAtTime(0.001, now);
      mainGain.gain.linearRampToValueAtTime(0.32, now + 0.04);
      mainGain.gain.setValueAtTime(0.28, now + 0.42);
      mainGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

      carrier.connect(formantFilter);
      formantFilter.connect(mainGain);
      mainGain.connect(ctx.destination);

      carrier.start(now);
      vibrato.start(now);
      carrier.stop(now + 0.74);
      vibrato.stop(now + 0.74);
    } catch {}
  }

  /**
   * Item 7: Som cômico exclusivo de derrota do Caramelo (0 vidas)
   */
  playCarameloComicalDefeat() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const notes = [520, 440, 350, 220];
      notes.forEach((freq, idx) => {
        const t0 = now + idx * 0.14;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.78, t0 + 0.12);
        g.gain.setValueAtTime(0.24, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.15);
      });
    } catch {}
  }

  /**
   * Chorinho/gemido suave e triste de filhote quando o Motoboy foge e o Caramelo senta no chão.
   */
  playCarameloSadWhimper() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1450, now);
      filter.frequency.exponentialRampToValueAtTime(620, now + 0.95);
      filter.connect(ctx.destination);

      // Dois chorinhos suaves descendentes ("hmmm... uuu...")
      const phrases = [
        { offset: 0.0, dur: 0.42, fStart: 690, fMid: 740, fEnd: 460, peak: 0.16 },
        { offset: 0.48, dur: 0.56, fStart: 560, fMid: 590, fEnd: 330, peak: 0.14 },
      ];

      for (const p of phrases) {
        const t0 = now + p.offset;
        const osc = ctx.createOscillator();
        const harmonic = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const g = ctx.createGain();

        osc.type = 'sine';
        harmonic.type = 'triangle';
        osc.frequency.setValueAtTime(p.fStart, t0);
        osc.frequency.linearRampToValueAtTime(p.fMid, t0 + p.dur * 0.22);
        osc.frequency.exponentialRampToValueAtTime(p.fEnd, t0 + p.dur);

        harmonic.frequency.setValueAtTime(p.fStart * 2, t0);
        harmonic.frequency.linearRampToValueAtTime(p.fMid * 2, t0 + p.dur * 0.22);
        harmonic.frequency.exponentialRampToValueAtTime(p.fEnd * 2, t0 + p.dur);

        lfo.frequency.setValueAtTime(6.2, t0);
        lfoGain.gain.setValueAtTime(11, t0);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        const hGain = ctx.createGain();
        hGain.gain.setValueAtTime(0.18, t0);

        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(p.peak, t0 + p.dur * 0.18);
        g.gain.linearRampToValueAtTime(p.peak * 0.72, t0 + p.dur * 0.65);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + p.dur);

        osc.connect(g);
        harmonic.connect(hGain);
        hGain.connect(g);
        g.connect(filter);

        osc.start(t0);
        harmonic.start(t0);
        lfo.start(t0);
        osc.stop(t0 + p.dur + 0.03);
        harmonic.stop(t0 + p.dur + 0.03);
        lfo.stop(t0 + p.dur + 0.03);
      }
    } catch {}
  }

  /**
   * Item 8: Som de arremesso da caixa de pizza com uma mão
   */
  playPizzaThrowWhoosh() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.11);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.21);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    } catch {}
  }

  /**
   * Item 8: Sino alegre de Pizzaria + confirmação cartoon quando o cliente recebe a pizza!
   */
  playPizzaDeliveredChime() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const notes = [587.33, 783.99, 1046.5, 1318.5];
      notes.forEach((freq, idx) => {
        const t0 = now + idx * 0.055;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === notes.length - 1 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.26, t0 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.30);
      });
    } catch {}
  }

  /**
   * Item 2: Efeito sonoro de transição para Câmera Lenta Cinematográfica do Tutorial Inicial
   */
  playSlowMoTransition(entering: boolean) {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(entering ? 420 : 160, now);
      osc.frequency.exponentialRampToValueAtTime(entering ? 130 : 540, now + 0.32);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    } catch {}
  }

  /**
   * Som de erupção e queimadura do Ataque de Lava (Modo Extremo: Inferno)
   */
  playLavaEruptionSfx() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Sub-grave vulcânico + chiado de magma fervente
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.48);
      gain.gain.setValueAtTime(0.38, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.54);

      const sizzleOsc = ctx.createOscillator();
      const sizzleGain = ctx.createGain();
      sizzleOsc.type = 'square';
      sizzleOsc.frequency.setValueAtTime(620, now);
      sizzleOsc.frequency.exponentialRampToValueAtTime(180, now + 0.36);
      sizzleGain.gain.setValueAtTime(0.18, now);
      sizzleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      sizzleOsc.connect(sizzleGain);
      sizzleGain.connect(ctx.destination);
      sizzleOsc.start(now);
      sizzleOsc.stop(now + 0.4);
    } catch {}
  }

  /**
   * Som da Baforada de Fogo do Caramelo Diabo (Modo Extremo: Inferno)
   * Rajada intensa de lança-chamas (whoosh de fogo + crepitar de labaredas + combustão grave, sem latido!)
   */
  playDemonFireBreathSfx() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const dur = 0.95;

      // 1. Jato de fogo com buffer compartilhado (zero alocação por sopro)
      const dest = this.sfxOut();
      const fireNoise = ctx.createBufferSource();
      fireNoise.buffer = this.getFireNoiseBuffer(ctx);

      const flameBand = ctx.createBiquadFilter();
      flameBand.type = 'bandpass';
      flameBand.Q.setValueAtTime(1.1, now);
      flameBand.frequency.setValueAtTime(420, now);
      flameBand.frequency.exponentialRampToValueAtTime(1650, now + 0.14);
      flameBand.frequency.exponentialRampToValueAtTime(780, now + 0.55);
      flameBand.frequency.exponentialRampToValueAtTime(280, now + dur);

      const fireGain = ctx.createGain();
      fireGain.gain.setValueAtTime(0.001, now);
      fireGain.gain.linearRampToValueAtTime(0.36, now + 0.06);
      fireGain.gain.setValueAtTime(0.32, now + 0.48);
      fireGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      fireNoise.connect(flameBand);
      flameBand.connect(fireGain);
      fireGain.connect(dest);

      // 2. Camada aguda de chiado/crepitar de brasa incandescente
      const sizzleFilter = ctx.createBiquadFilter();
      sizzleFilter.type = 'highpass';
      sizzleFilter.frequency.setValueAtTime(2200, now);
      const sizzleGain = ctx.createGain();
      sizzleGain.gain.setValueAtTime(0.001, now);
      sizzleGain.gain.linearRampToValueAtTime(0.14, now + 0.08);
      sizzleGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.85);
      fireNoise.connect(sizzleFilter);
      sizzleFilter.connect(sizzleGain);
      sizzleGain.connect(dest);
      this.bindCleanup(fireNoise, flameBand, fireGain, sizzleFilter, sizzleGain);
      fireNoise.start(now, 0, dur);

      // 3. Combustão grave do sopro de fogo
      const roarOsc = ctx.createOscillator();
      const roarFilter = ctx.createBiquadFilter();
      const roarGain = ctx.createGain();
      roarOsc.type = 'sawtooth';
      roarOsc.frequency.setValueAtTime(135, now);
      roarOsc.frequency.linearRampToValueAtTime(88, now + 0.25);
      roarOsc.frequency.exponentialRampToValueAtTime(48, now + 0.85);
      roarFilter.type = 'lowpass';
      roarFilter.frequency.setValueAtTime(340, now);
      roarGain.gain.setValueAtTime(0.001, now);
      roarGain.gain.linearRampToValueAtTime(0.22, now + 0.06);
      roarGain.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
      roarOsc.connect(roarFilter);
      roarFilter.connect(roarGain);
      roarGain.connect(dest);
      this.bindCleanup(roarOsc, roarFilter, roarGain);
      roarOsc.start(now);
      roarOsc.stop(now + 0.90);
    } catch {}
  }

  /**
   * Som celestial de Libertação da Alma ao entregar pizza para um Fantasma no Inferno!
   */
  playSoulLiberationSfx() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = this.sfxOut();

      const chord = [523.25, 659.25, 783.99, 1046.5, 1567.98];
      chord.forEach((freq, idx) => {
        const t0 = now + idx * 0.065;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.06, t0 + 0.55);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.20, t0 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.62);
        osc.connect(gain);
        gain.connect(out);
        this.bindCleanup(osc, gain);
        osc.start(t0);
        osc.stop(t0 + 0.65);
      });
    } catch {}
  }

  /**
   * Risada/Rosnado sinistro de entrada do Monstro Caramelo Diabo ao abrir o painel do Inferno!
   */
  playMonsterIntroGrowl() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const syllables = [138, 122, 108, 92];
      syllables.forEach((baseFreq, i) => {
        const t0 = now + i * 0.095;
        const osc = ctx.createOscillator();
        const sub = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        sub.type = 'triangle';
        osc.frequency.setValueAtTime(baseFreq * 1.12, t0);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.82, t0 + 0.085);
        sub.frequency.setValueAtTime(baseFreq * 0.5, t0);

        filter.type = 'bandpass';
        filter.Q.setValueAtTime(1.8, t0);
        filter.frequency.setValueAtTime(360, t0);
        filter.frequency.exponentialRampToValueAtTime(640, t0 + 0.035);
        filter.frequency.exponentialRampToValueAtTime(280, t0 + 0.085);

        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.52, t0 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.092);

        osc.connect(filter);
        sub.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxOut());
        this.bindCleanup(osc, filter, gain);
        this.bindCleanup(sub);

        osc.start(t0);
        sub.start(t0);
        osc.stop(t0 + 0.092);
        sub.stop(t0 + 0.092);
      });
    } catch {}
  }

  /**
   * Voz de Monstro / Character Chatter (Gibberish Voice) sincronizada com cada letra digitada!
   */
  playMonsterChatterBlip(charIndex: number, ch = '') {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const upper = ch.toUpperCase();
      const isVowel = 'AEIOUÁÉÍÓÚÃÕÂÊÔ'.includes(upper);
      const isQuestion = upper === '?';
      const isExclaim = upper === '!';

      // Contorno de entonação silábica estilo Banjo-Kazooie / Undertale (grave e gutural de monstro)
      const contour = [112, 128, 98, 136, 105, 142, 94, 122];
      const basePitch =
        contour[charIndex % contour.length] *
        (isQuestion ? 1.32 : isExclaim ? 1.24 : isVowel ? 1.08 : 0.94);

      const dur = isQuestion || isExclaim ? 0.085 : 0.058;

      const osc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const formant = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      subOsc.type = 'square';

      osc.frequency.setValueAtTime(basePitch * 0.92, now);
      osc.frequency.linearRampToValueAtTime(
        isQuestion ? basePitch * 1.38 : basePitch * 1.14,
        now + dur * 0.45
      );
      osc.frequency.exponentialRampToValueAtTime(
        isQuestion ? basePitch * 1.28 : basePitch * 0.78,
        now + dur
      );

      subOsc.frequency.setValueAtTime(basePitch * 0.5, now);
      subOsc.frequency.exponentialRampToValueAtTime(basePitch * 0.42, now + dur);

      formant.type = 'bandpass';
      formant.Q.setValueAtTime(1.5, now);
      const fStart = isVowel ? 360 : 280;
      const fPeak = isVowel ? 780 : 560;
      formant.frequency.setValueAtTime(fStart, now);
      formant.frequency.exponentialRampToValueAtTime(fPeak, now + dur * 0.42);
      formant.frequency.exponentialRampToValueAtTime(310, now + dur);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.46, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(formant);
      subOsc.connect(formant);
      formant.connect(gain);
      gain.connect(this.sfxOut());
      this.bindCleanup(osc, formant, gain);
      this.bindCleanup(subOsc);

      osc.start(now);
      subOsc.start(now);
      osc.stop(now + dur + 0.008);
      subOsc.stop(now + dur + 0.008);
    } catch {}
  }

  /**
   * Risada/chamada confiante do Motoboy ao cortar a câmera ("Passar bem, zé ruela hahaha!").
   */
  public playMotoboyTauntSfx() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const laughNotes = [392, 493.88, 587.33, 659.25];
      laughNotes.forEach((freq, i) => {
        const t0 = now + i * 0.082;
        const osc = ctx.createOscillator();
        const over = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        over.type = 'sine';
        osc.frequency.setValueAtTime(freq * 0.96, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t0 + 0.065);
        over.frequency.setValueAtTime(freq * 2.0, t0);

        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.32, t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.095);

        osc.connect(gain);
        over.connect(gain);
        gain.connect(this.sfxOut());
        this.bindCleanup(osc, gain);
        this.bindCleanup(over);
        osc.start(t0);
        over.start(t0);
        osc.stop(t0 + 0.1);
        over.stop(t0 + 0.1);
      });
    } catch {}
  }

  /**
   * Voz cartoon mais clara e divertida do Motoboy por letra digitada (com risada subindo no "HAHA").
   */
  public playMotoboyChatterBlip(charIndex: number, ch = '') {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const upper = ch.toUpperCase();
      const isLaugh = charIndex >= 20 && (upper === 'H' || upper === 'A');
      const isVowel = 'AEIOUÁÉÍÓÚÃÕÂÊÔ'.includes(upper);
      const contour = isLaugh
        ? [360, 440, 392, 494, 420, 523]
        : [235, 268, 248, 294, 258, 312, 242, 282];
      const basePitch = contour[charIndex % contour.length] * (isVowel ? 1.08 : 0.95);
      const dur = isLaugh ? 0.062 : 0.048;

      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(basePitch * 0.94, now);
      osc.frequency.linearRampToValueAtTime(basePitch * (isLaugh ? 1.24 : 1.1), now + dur * 0.5);
      osc.frequency.exponentialRampToValueAtTime(basePitch * 0.88, now + dur);

      filter.type = 'bandpass';
      filter.Q.setValueAtTime(1.2, now);
      filter.frequency.setValueAtTime(isLaugh ? 1150 : 880, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxOut());
      this.bindCleanup(osc, filter, gain);
      osc.start(now);
      osc.stop(now + dur + 0.008);
    } catch {}
  }

  public stopSuperLaserChargeSfx() {
    if (this.activeLaserChargeStop) {
      try {
        this.activeLaserChargeStop();
      } catch {}
      this.activeLaserChargeStop = null;
    }
  }

  /**
   * Som curto de carregamento nos olhos do Super Caramelo antes do disparo laser!
   */
  public playSuperLaserChargeSfx() {
    if (!this.enabled) return;
    this.stopSuperLaserChargeSfx();
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      const now = ctx.currentTime;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(240, now);
      osc1.frequency.exponentialRampToValueAtTime(980, now + 0.34);
      osc2.frequency.setValueAtTime(480, now);
      osc2.frequency.exponentialRampToValueAtTime(1960, now + 0.34);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.sfxOut());
      this.bindCleanup(osc1, gain);
      this.bindCleanup(osc2);

      this.activeLaserChargeStop = () => {
        try {
          const t = ctx.currentTime;
          gain.gain.cancelScheduledValues(t);
          gain.gain.setValueAtTime(gain.gain.value, t);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
          osc1.stop(t + 0.035);
          osc2.stop(t + 0.035);
        } catch {}
      };

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.37);
      osc2.stop(now + 0.37);
    } catch {}
  }

  /**
   * Som cinematográfico e super satisfatório do ataque Laser pelos olhos do Super Caramelo!
   */
  public playSuperLaserSfx(hitMotoboy = false) {
    if (!this.enabled) return;
    this.stopSuperLaserChargeSfx();
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const dest = this.sfxOut();

      // 1. Sub-impacto pesado de disparo ("THUMP")
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(hitMotoboy ? 210 : 175, now);
      subOsc.frequency.exponentialRampToValueAtTime(44, now + 0.22);
      subGain.gain.setValueAtTime(hitMotoboy ? 0.32 : 0.26, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      subOsc.connect(subGain);
      subGain.connect(dest);
      this.bindCleanup(subOsc, subGain);
      subOsc.start(now);
      subOsc.stop(now + 0.25);

      // 2. Feixe duplo cartoon sci-fi ("ZAP-BZZZZW!") com ressonância encorpada
      const beamA = ctx.createOscillator();
      const beamB = ctx.createOscillator();
      const beamFilter = ctx.createBiquadFilter();
      const beamGain = ctx.createGain();

      beamA.type = 'sawtooth';
      beamB.type = 'square';
      beamA.frequency.setValueAtTime(hitMotoboy ? 1760 : 1520, now);
      beamA.frequency.exponentialRampToValueAtTime(340, now + 0.16);
      beamA.frequency.exponentialRampToValueAtTime(145, now + 0.56);

      beamB.frequency.setValueAtTime(hitMotoboy ? 880 : 760, now);
      beamB.frequency.exponentialRampToValueAtTime(172, now + 0.18);
      beamB.frequency.exponentialRampToValueAtTime(88, now + 0.56);

      beamFilter.type = 'bandpass';
      beamFilter.Q.setValueAtTime(3.0, now);
      beamFilter.frequency.setValueAtTime(2800, now);
      beamFilter.frequency.exponentialRampToValueAtTime(520, now + 0.48);

      beamGain.gain.setValueAtTime(0.001, now);
      beamGain.gain.linearRampToValueAtTime(0.24, now + 0.015);
      beamGain.gain.setValueAtTime(0.20, now + 0.12);
      beamGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

      beamA.connect(beamFilter);
      beamB.connect(beamFilter);
      beamFilter.connect(beamGain);
      beamGain.connect(dest);
      this.bindCleanup(beamA, beamFilter, beamGain);
      this.bindCleanup(beamB);

      beamA.start(now);
      beamB.start(now);
      beamA.stop(now + 0.59);
      beamB.stop(now + 0.59);

      // 3. Chiado energético no asfalto OU estouro plasmático no Motoboy (usando buffer compartilhado)
      const noiseDur = hitMotoboy ? 0.34 : 0.48;
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.getWhiteNoiseBuffer(ctx);
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(hitMotoboy ? 1800 : 2300, now);
      noiseFilter.frequency.exponentialRampToValueAtTime(hitMotoboy ? 480 : 820, now + noiseDur);
      noiseFilter.Q.setValueAtTime(1.5, now);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(hitMotoboy ? 0.18 : 0.16, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + noiseDur);

      noiseSrc.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(dest);
      this.bindCleanup(noiseSrc, noiseFilter, noiseGain);
      noiseSrc.start(now, 0, noiseDur);
    } catch {}
  }

  /**
   * Passos leves e rítmicos do Caramelo sincronizados ao contato das patas com o piso
   */
  public playFootstepSfx(surface: 'asphalt' | 'sand' | 'inferno' = 'asphalt', speedRatio = 1) {
    if (!this.enabled || this.isPausedState || this.playerPlayMode !== 'caramelo') return;
    const nowMs = Date.now();
    if (nowMs - this.lastFootstepTime < 95) return;
    this.lastFootstepTime = nowMs;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const dest = this.sfxOut();
      const pitchJitter = 0.92 + Math.random() * 0.16;

      if (surface === 'sand') {
        const src = ctx.createBufferSource();
        src.buffer = this.getWhiteNoiseBuffer(ctx);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1250 * pitchJitter, now);
        bp.Q.setValueAtTime(1.2, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.045 * Math.min(1.2, 0.7 + speedRatio * 0.4), now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        src.connect(bp);
        bp.connect(g);
        g.connect(dest);
        this.bindCleanup(src, bp, g);
        src.start(now, Math.random() * 0.5, 0.06);
      } else {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime((surface === 'inferno' ? 140 : 165) * pitchJitter, now);
        osc.frequency.exponentialRampToValueAtTime(62, now + 0.042);
        g.gain.setValueAtTime(0.048 * Math.min(1.2, 0.75 + speedRatio * 0.35), now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
        osc.connect(g);
        g.connect(dest);
        this.bindCleanup(osc, g);
        osc.start(now);
        osc.stop(now + 0.05);
      }
    } catch {}
  }

  /**
   * Som nítido de impulso e suspensão ao pular com a Moto
   */
  public playMotoJumpSfx() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.14);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxOut());
      this.bindCleanup(osc, gain);
      osc.start(now);
      osc.stop(now + 0.17);
    } catch {}
  }

  /**
   * Som de aterrissagem amortecida após salto (Moto ou Caramelo)
   */
  public playLandingSfx(isMoto: boolean, surface: 'asphalt' | 'sand' | 'inferno' = 'asphalt', impact = 1) {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const dest = this.sfxOut();
      const clampedImpact = Math.max(0.45, Math.min(1.3, impact));

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isMoto ? 135 : 155, now);
      osc.frequency.exponentialRampToValueAtTime(isMoto ? 46 : 58, now + 0.11);
      gain.gain.setValueAtTime((isMoto ? 0.16 : 0.11) * clampedImpact, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(dest);
      this.bindCleanup(osc, gain);
      osc.start(now);
      osc.stop(now + 0.13);

      if (surface === 'sand') {
        const src = ctx.createBufferSource();
        src.buffer = this.getWhiteNoiseBuffer(ctx);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(980, now);
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.08 * clampedImpact, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        src.connect(bp);
        bp.connect(sg);
        sg.connect(dest);
        this.bindCleanup(src, bp, sg);
        src.start(now, 0, 0.1);
      }
    } catch {}
  }

  /**
   * Som sutil de troca de faixa / curva rápida
   */
  public playLaneShiftSfx(isMoto: boolean) {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.getWhiteNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.0, now);
      filter.frequency.setValueAtTime(isMoto ? 520 : 680, now);
      filter.frequency.exponentialRampToValueAtTime(isMoto ? 980 : 1220, now + 0.08);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxOut());
      this.bindCleanup(src, filter, gain);
      src.start(now, Math.random() * 0.4, 0.095);
    } catch {}
  }

  /**
   * Som curto de ronco / acelerada rápida ao empinar no Grau
   */
  public playWheelieSfx() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(168, now + 0.16);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      gain.gain.setValueAtTime(0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxOut());
      this.bindCleanup(osc, filter, gain);
      osc.start(now);
      osc.stop(now + 0.20);
    } catch {}
  }

  /**
   * Efeito leve de aura heroica do Super Cão ao flutuar / Planar
   */
  public playHoverPulseSfx() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(460, now + 0.16);
      gain.gain.setValueAtTime(0.065, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(gain);
      gain.connect(this.sfxOut());
      this.bindCleanup(osc, gain);
      osc.start(now);
      osc.stop(now + 0.2);
    } catch {}
  }

  /**
   * Som acolhedor ao coletar Coração e recuperar vida
   */
  public playHeartHealSfx() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const dest = this.sfxOut();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const t0 = now + i * 0.05;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.14, t0 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
        osc.connect(gain);
        gain.connect(dest);
        this.bindCleanup(osc, gain);
        osc.start(t0);
        osc.stop(t0 + 0.24);
      });
    } catch {}
  }

  /**
   * Feedback tátil limpo para cliques e navegações em menus/botões
   */
  public playUiClick(variant: 'tap' | 'confirm' | 'back' | 'tab' = 'tap') {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const f0 = variant === 'confirm' ? 540 : variant === 'back' ? 380 : variant === 'tab' ? 480 : 620;
      const f1 = variant === 'confirm' ? 760 : variant === 'back' ? 240 : variant === 'tab' ? 580 : 420;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + 0.048);
      gain.gain.setValueAtTime(0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(this.sfxOut());
      this.bindCleanup(osc, gain);
      osc.start(now);
      osc.stop(now + 0.06);
    } catch {}
  }

  /**
   * Som cinematográfico da transição diagonal de entrada no Modo Extremo (Inferno)
   */
  public playHardcoreTransitionSfx() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const dest = this.sfxOut();

      // 1. Sub-impacto grave de portal abrindo
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(118, now);
      sub.frequency.exponentialRampToValueAtTime(38, now + 0.55);
      subG.gain.setValueAtTime(0.24, now);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      sub.connect(subG);
      subG.connect(dest);
      this.bindCleanup(sub, subG);
      sub.start(now);
      sub.stop(now + 0.6);

      // 2. Corte metálico diagonal ("SHING!") + vento flamejante
      const slash = ctx.createOscillator();
      const slashG = ctx.createGain();
      slash.type = 'triangle';
      slash.frequency.setValueAtTime(1450, now + 0.04);
      slash.frequency.exponentialRampToValueAtTime(320, now + 0.34);
      slashG.gain.setValueAtTime(0.16, now + 0.04);
      slashG.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      slash.connect(slashG);
      slashG.connect(dest);
      this.bindCleanup(slash, slashG);
      slash.start(now + 0.04);
      slash.stop(now + 0.37);

      const fireSrc = ctx.createBufferSource();
      fireSrc.buffer = this.getFireNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(600, now);
      bp.frequency.exponentialRampToValueAtTime(1600, now + 0.25);
      bp.frequency.exponentialRampToValueAtTime(420, now + 0.68);
      const fg = ctx.createGain();
      fg.gain.setValueAtTime(0.001, now);
      fg.gain.linearRampToValueAtTime(0.24, now + 0.09);
      fg.gain.exponentialRampToValueAtTime(0.001, now + 0.70);
      fireSrc.connect(bp);
      bp.connect(fg);
      fg.connect(dest);
      this.bindCleanup(fireSrc, bp, fg);
      fireSrc.start(now, 0, 0.72);
    } catch {}
  }

  /**
   * Som energético de coleta do Poder Raro de Ímã Cartoon
   */
  public playMagnetPickup() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const dest = this.sfxOut();

      const freqs = [392, 523.25, 659.25, 987.77];
      freqs.forEach((f, idx) => {
        const start = now + idx * 0.042;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f * 0.9, start);
        osc.frequency.exponentialRampToValueAtTime(f * 1.15, start + 0.11);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.16, start + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
        osc.connect(g);
        g.connect(dest);
        this.bindCleanup(osc, g);
        osc.start(start);
        osc.stop(start + 0.17);
      });
    } catch {}
  }

  /**
   * Estrondo grave cinematográfico de meteoro / rocha desabando das estátuas gigantes
   */
  public playMeteorRockCollapseSfx(heavy = false) {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const dest = this.sfxOut();

      // Grave sub-bass
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(heavy ? 88 : 112, now);
      sub.frequency.exponentialRampToValueAtTime(heavy ? 24 : 36, now + (heavy ? 0.95 : 0.45));
      subG.gain.setValueAtTime(0.001, now);
      subG.gain.linearRampToValueAtTime(heavy ? 0.34 : 0.16, now + 0.03);
      subG.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 1.0 : 0.48));
      sub.connect(subG);
      subG.connect(dest);
      this.bindCleanup(sub, subG);
      sub.start(now);
      sub.stop(now + (heavy ? 1.05 : 0.52));

      // Ruído filtrado de rocha/explosão distante
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.getFireNoiseBuffer(ctx);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(heavy ? 760 : 520, now);
      lp.frequency.exponentialRampToValueAtTime(110, now + (heavy ? 1.15 : 0.5));
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(heavy ? 0.28 : 0.12, now + 0.04);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 1.2 : 0.52));
      noiseSrc.connect(lp);
      lp.connect(ng);
      ng.connect(dest);
      this.bindCleanup(noiseSrc, lp, ng);
      noiseSrc.start(now, 0, heavy ? 1.22 : 0.55);
    } catch {}
  }

  /**
   * Impacto grave e discreto sincronizado com o texto final "O INFERNO FOI SELADO."
   */
  public playHardcoreSealImpactSfx() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const dest = this.sfxOut();

      // Bumbo cinematográfico profundo (62Hz -> 27Hz)
      const boom = ctx.createOscillator();
      const boomG = ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(64, now);
      boom.frequency.exponentialRampToValueAtTime(26, now + 1.65);
      boomG.gain.setValueAtTime(0.001, now);
      boomG.gain.linearRampToValueAtTime(0.42, now + 0.025);
      boomG.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
      boom.connect(boomG);
      boomG.connect(dest);
      this.bindCleanup(boom, boomG);
      boom.start(now);
      boom.stop(now + 1.95);

      // Acorde quente grave sutil para sensação de conclusão heroica
      const chordFreqs = [130.81, 196.0, 261.63];
      chordFreqs.forEach((f) => {
        const pad = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const pg = ctx.createGain();
        pad.type = 'triangle';
        pad.frequency.setValueAtTime(f, now + 0.03);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(620, now + 0.03);
        pg.gain.setValueAtTime(0.001, now + 0.03);
        pg.gain.linearRampToValueAtTime(0.075, now + 0.18);
        pg.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
        pad.connect(lp);
        lp.connect(pg);
        pg.connect(dest);
        this.bindCleanup(pad, lp, pg);
        pad.start(now + 0.03);
        pad.stop(now + 2.45);
      });
    } catch {}
  }

  /**
   * Som característico ao ativar ou adquirir um dos Poderes Especiais.
   */
  public playPowerActivateSfx(kind: 'immunity' | 'magnet' | 'helicopter' | 'revive') {
    if (kind === 'revive') {
      this.playRebirthSfx();
      return;
    }
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const out = this.sfxOut();

      const freqs =
        kind === 'immunity'
          ? [523.25, 659.25, 783.99, 1046.5]
          : kind === 'magnet'
            ? [440, 587.33, 880, 1174.66]
            : [329.63, 440, 659.25, 987.77];

      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = kind === 'helicopter' ? 'sawtooth' : 'triangle';
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(kind === 'helicopter' ? 1400 : 2800, now);
        const startAt = now + idx * 0.048;
        osc.frequency.setValueAtTime(f, startAt);
        g.gain.setValueAtTime(0.001, startAt);
        g.gain.linearRampToValueAtTime(0.14, startAt + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, startAt + 0.24);
        osc.connect(lp);
        lp.connect(g);
        g.connect(out);
        this.bindCleanup(osc, lp, g);
        osc.start(startAt);
        osc.stop(startAt + 0.26);
      });
    } catch {}
  }

  public playImmunityExpiredSfx() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const out = this.sfxOut();
      [740, 523.25, 392].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const t0 = now + idx * 0.06;
        osc.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.11, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
        osc.connect(g);
        g.connect(out);
        this.bindCleanup(osc, g);
        osc.start(t0);
        osc.stop(t0 + 0.2);
      });
    } catch {}
  }

  /**
   * Inicia o loop contínuo de hélices + turbina + vento do Helicóptero Brasileiro de Resgate.
   */
  public startHelicopterRescueAudio() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      if (this.heliAudioActive && this.heliGain) return;
      this.stopHelicopterRescueAudio();

      const now = ctx.currentTime;
      const out = this.sfxOut();

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, now);
      lp.Q.setValueAtTime(0.65, now);

      const masterG = ctx.createGain();
      masterG.gain.setValueAtTime(0.001, now);

      // Camada 1: Fundamental grave e macio do rotor ("thup-thup-thup" sem aspereza)
      const rotorOsc = ctx.createOscillator();
      rotorOsc.type = 'triangle';
      rotorOsc.frequency.setValueAtTime(46, now);

      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(23, now);

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(11.5, now);
      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(75, now);
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);

      // Camada 2: Brisa suave das pás (ruído branco bem filtrado e discreto)
      if (!this.sharedWhiteNoiseBuffer) {
        const len = Math.floor(ctx.sampleRate * 2.0);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          d[i] = Math.random() * 2 - 1;
        }
        this.sharedWhiteNoiseBuffer = buf;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.sharedWhiteNoiseBuffer;
      noiseSrc.loop = true;

      const windG = ctx.createGain();
      windG.gain.setValueAtTime(0.12, now);

      rotorOsc.connect(lp);
      subOsc.connect(lp);
      noiseSrc.connect(windG);
      windG.connect(lp);
      lp.connect(masterG);
      masterG.connect(out);

      rotorOsc.start(now);
      subOsc.start(now);
      lfo.start(now);
      noiseSrc.start(now);

      this.heliRotorOsc = rotorOsc;
      this.heliSubOsc = subOsc;
      this.heliRotorLfo = lfo;
      this.heliRotorLfoGain = lfoGain;
      this.heliNoiseSource = noiseSrc;
      this.heliLowpass = lp;
      this.heliGain = masterG;
      this.heliWindGain = windG;
      this.heliAudioActive = true;
    } catch {}
  }

  /**
   * Atualiza volume e corte de frequência do helicóptero em tempo real conforme distância e velocidade.
   */
  public updateHelicopterRescueAudio(distanceMeters: number, speedRatio: number, isActive: boolean) {
    if (!this.heliAudioActive && isActive && !this.isPausedState && !this.isGameOverAudio && this.enabled) {
      this.startHelicopterRescueAudio();
    }
    if (!this.heliAudioActive || !this.ctx || !this.heliGain || !this.heliLowpass) return;
    try {
      const now = this.ctx.currentTime;
      if (!this.enabled || this.isPausedState || this.isGameOverAudio || !isActive) {
        this.heliGain.gain.setTargetAtTime(0.0001, now, 0.05);
        return;
      }
      const dist = Math.max(0, distanceMeters);
      const distAtten = 1 / (1 + Math.max(0, dist - 2.5) * 0.09);
      const targetGain = Math.max(0.008, Math.min(0.105, 0.095 * distAtten * (0.72 + 0.28 * speedRatio)));
      const targetFreq = 250 + 420 * distAtten * (0.65 + 0.35 * speedRatio);

      this.heliGain.gain.setTargetAtTime(targetGain, now, 0.07);
      this.heliLowpass.frequency.setTargetAtTime(targetFreq, now, 0.08);
      if (this.heliRotorLfo) {
        this.heliRotorLfo.frequency.setTargetAtTime(10.5 + speedRatio * 3.6, now, 0.09);
      }
      if (this.heliRotorOsc) {
        this.heliRotorOsc.frequency.setTargetAtTime(42 + speedRatio * 9, now, 0.09);
      }
      if (this.heliWindGain) {
        this.heliWindGain.gain.setTargetAtTime(0.09 + speedRatio * 0.11, now, 0.09);
      }
    } catch {}
  }

  public stopHelicopterRescueAudio() {
    this.heliAudioActive = false;
    try { this.heliRotorOsc?.stop(); } catch {}
    try { this.heliSubOsc?.stop(); } catch {}
    try { this.heliRotorLfo?.stop(); } catch {}
    try { this.heliNoiseSource?.stop(); } catch {}
    try { this.heliRotorOsc?.disconnect(); } catch {}
    try { this.heliSubOsc?.disconnect(); } catch {}
    try { this.heliRotorLfo?.disconnect(); } catch {}
    try { this.heliRotorLfoGain?.disconnect(); } catch {}
    try { this.heliNoiseSource?.disconnect(); } catch {}
    try { this.heliLowpass?.disconnect(); } catch {}
    try { this.heliWindGain?.disconnect(); } catch {}
    try { this.heliGain?.disconnect(); } catch {}
    this.heliRotorOsc = null;
    this.heliSubOsc = null;
    this.heliRotorLfo = null;
    this.heliRotorLfoGain = null;
    this.heliNoiseSource = null;
    this.heliLowpass = null;
    this.heliWindGain = null;
    this.heliGain = null;
  }

  /**
   * Som mecânico satisfatório dos ganchos metálicos encaixando no personagem/moto.
   */
  public playHelicopterHookAttachSfx() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const out = this.sfxOut();

      [0, 0.085].forEach((offset, idx) => {
        const t = now + offset;
        const clack = ctx.createOscillator();
        const cg = ctx.createGain();
        clack.type = 'square';
        clack.frequency.setValueAtTime(idx === 0 ? 480 : 620, t);
        clack.frequency.exponentialRampToValueAtTime(160, t + 0.06);
        cg.gain.setValueAtTime(0.001, t);
        cg.gain.linearRampToValueAtTime(0.18, t + 0.006);
        cg.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
        clack.connect(cg);
        cg.connect(out);
        this.bindCleanup(clack, cg);
        clack.start(t);
        clack.stop(t + 0.08);
      });

      const chime = ctx.createOscillator();
      const chG = ctx.createGain();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(987.77, now + 0.1);
      chG.gain.setValueAtTime(0.001, now + 0.1);
      chG.gain.linearRampToValueAtTime(0.13, now + 0.115);
      chG.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      chime.connect(chG);
      chG.connect(out);
      this.bindCleanup(chime, chG);
      chime.start(now + 0.1);
      chime.stop(now + 0.3);
    } catch {}
  }

  /**
   * Som suave pneumático de soltura das cordas após pousar com segurança.
   */
  public playHelicopterRopeReleaseSfx() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const out = this.sfxOut();

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(out);
      this.bindCleanup(osc, g);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch {}
  }

  /**
   * Som angelical/épico de renascimento ao ativar automaticamente o poder Segunda Chance (Reviver).
   */
  public playRebirthSfx() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const out = this.sfxOut();

      // Acorde cristalino ascendente de Fênix + sino de segunda chance
      [392.0, 493.88, 587.33, 783.99, 1046.5, 1318.51].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
        const t0 = now + idx * 0.055;
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.04, t0 + 0.34);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.145, t0 + 0.018);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.38);
        osc.connect(g);
        g.connect(out);
        this.bindCleanup(osc, g);
        osc.start(t0);
        osc.stop(t0 + 0.4);
      });
    } catch {}
  }
}

export const sound = new SoundManager();
