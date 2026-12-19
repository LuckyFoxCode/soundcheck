export type SfxKind = 'click' | 'toggle-on' | 'toggle-off' | 'relay' | 'error';

interface AudioWindow extends Window {
  webkitAudioContext?: typeof AudioContext;
}

const NOISE_BUFFER_DURATION_SECONDS = 0.08;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const audioWindow = window as AudioWindow;
  return window.AudioContext ?? audioWindow.webkitAudioContext ?? null;
}

function scheduleNoiseClick(
  ctx: AudioContext,
  noiseBuffer: AudioBuffer,
  startTime: number,
  options: { frequency: number; q: number; duration: number; peakGain: number },
): void {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(options.frequency, startTime);
  filter.Q.setValueAtTime(options.q, startTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(options.peakGain, startTime + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + options.duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  source.start(startTime);
  source.stop(startTime + options.duration + 0.005);
}

function scheduleTone(
  ctx: AudioContext,
  startTime: number,
  options: {
    type: OscillatorType;
    startFreq: number;
    endFreq: number;
    duration: number;
    peakGain: number;
  },
): void {
  const osc = ctx.createOscillator();
  osc.type = options.type;
  osc.frequency.setValueAtTime(options.startFreq, startTime);
  osc.frequency.exponentialRampToValueAtTime(
    Math.max(20, options.endFreq),
    startTime + options.duration,
  );

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(options.peakGain, startTime + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + options.duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + options.duration + 0.005);
}

function createNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * NOISE_BUFFER_DURATION_SECONDS));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export function triggerSfxVoice(ctx: AudioContext, noiseBuffer: AudioBuffer, kind: SfxKind): void {
  const now = ctx.currentTime;

  switch (kind) {
    case 'click':
      scheduleNoiseClick(ctx, noiseBuffer, now, {
        frequency: 2400,
        q: 1.8,
        duration: 0.018,
        peakGain: 0.14,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 190,
        endFreq: 80,
        duration: 0.028,
        peakGain: 0.09,
      });
      break;

    case 'toggle-on':
      scheduleNoiseClick(ctx, noiseBuffer, now, {
        frequency: 3100,
        q: 2.2,
        duration: 0.02,
        peakGain: 0.12,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 520,
        endFreq: 880,
        duration: 0.045,
        peakGain: 0.075,
      });
      break;

    case 'toggle-off':
      scheduleNoiseClick(ctx, noiseBuffer, now, {
        frequency: 1900,
        q: 2.0,
        duration: 0.02,
        peakGain: 0.1,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 620,
        endFreq: 340,
        duration: 0.045,
        peakGain: 0.07,
      });
      break;

    case 'relay':
      // First mechanical transient: coil engage
      scheduleNoiseClick(ctx, noiseBuffer, now, {
        frequency: 2200,
        q: 2.4,
        duration: 0.016,
        peakGain: 0.14,
      });
      scheduleTone(ctx, now, {
        type: 'triangle',
        startFreq: 210,
        endFreq: 110,
        duration: 0.024,
        peakGain: 0.08,
      });
      // Second transient: contact seat
      scheduleNoiseClick(ctx, noiseBuffer, now + 0.042, {
        frequency: 3200,
        q: 2.8,
        duration: 0.014,
        peakGain: 0.11,
      });
      scheduleTone(ctx, now + 0.042, {
        type: 'triangle',
        startFreq: 420,
        endFreq: 240,
        duration: 0.022,
        peakGain: 0.06,
      });
      break;

    case 'error':
      scheduleTone(ctx, now, {
        type: 'sawtooth',
        startFreq: 160,
        endFreq: 130,
        duration: 0.055,
        peakGain: 0.06,
      });
      scheduleTone(ctx, now + 0.075, {
        type: 'sawtooth',
        startFreq: 125,
        endFreq: 95,
        duration: 0.065,
        peakGain: 0.06,
      });
      break;
  }
}

export function createAudioSfxEngine() {
  let sharedContext: AudioContext | null = null;
  let cachedNoiseBuffer: AudioBuffer | null = null;

  function getOrCreateContext(): AudioContext | null {
    if (sharedContext) {
      return sharedContext;
    }
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) {
      return null;
    }
    try {
      sharedContext = new AudioCtx();
      return sharedContext;
    } catch {
      return null;
    }
  }

  function getOrCreateNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (!cachedNoiseBuffer || cachedNoiseBuffer.sampleRate !== ctx.sampleRate) {
      cachedNoiseBuffer = createNoiseBuffer(ctx);
    }
    return cachedNoiseBuffer;
  }

  function play(kind: SfxKind): void {
    const ctx = getOrCreateContext();
    if (!ctx) {
      return;
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Ignore autoplay rejection; next user gesture will resume.
      });
    }
    triggerSfxVoice(ctx, getOrCreateNoiseBuffer(ctx), kind);
  }

  function reset(): void {
    sharedContext = null;
    cachedNoiseBuffer = null;
  }

  return {
    play,
    reset,
  };
}
