import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudioSfxEngine, triggerSfxVoice } from '../../app/utils/audioSfx';

interface MockAudioNode {
  connect: ReturnType<typeof vi.fn>;
  start?: ReturnType<typeof vi.fn>;
  stop?: ReturnType<typeof vi.fn>;
  buffer?: unknown;
  type?: string;
  frequency?: {
    setValueAtTime: ReturnType<typeof vi.fn>;
    exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  };
  Q?: {
    setValueAtTime: ReturnType<typeof vi.fn>;
  };
  gain?: {
    setValueAtTime: ReturnType<typeof vi.fn>;
    linearRampToValueAtTime: ReturnType<typeof vi.fn>;
    exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  };
}

function createMockAudioContext(state: AudioContextState = 'running') {
  const createdOscillators: MockAudioNode[] = [];
  const createdBufferSources: MockAudioNode[] = [];

  const createParam = () => ({
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });

  const ctx = {
    state,
    currentTime: 0,
    sampleRate: 48000,
    destination: { id: 'destination' },
    resume: vi.fn().mockResolvedValue(undefined),
    createBuffer: vi.fn((channels: number, length: number, sampleRate: number) => ({
      numberOfChannels: channels,
      length,
      sampleRate,
      getChannelData: () => new Float32Array(length),
    })),
    createBufferSource: vi.fn(() => {
      const node: MockAudioNode = {
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        buffer: null,
      };
      createdBufferSources.push(node);
      return node;
    }),
    createBiquadFilter: vi.fn(() => ({
      type: 'lowpass',
      frequency: createParam(),
      Q: createParam(),
      connect: vi.fn(),
    })),
    createGain: vi.fn(() => ({
      gain: createParam(),
      connect: vi.fn(),
    })),
    createOscillator: vi.fn(() => {
      const node: MockAudioNode = {
        type: 'sine',
        frequency: createParam(),
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      createdOscillators.push(node);
      return node;
    }),
  };

  return {
    ctx: ctx as unknown as AudioContext,
    raw: ctx,
    createdOscillators,
    createdBufferSources,
  };
}

describe('app/utils/audioSfx', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lazily creates one AudioContext, resumes when suspended, and caches the noise buffer', () => {
    const mock = createMockAudioContext('suspended');
    const AudioCtxSpy = vi.fn(function () {
      return mock.ctx;
    });
    vi.stubGlobal('window', { AudioContext: AudioCtxSpy });

    const engine = createAudioSfxEngine();
    expect(AudioCtxSpy).not.toHaveBeenCalled();

    engine.play('toggle-on');
    expect(AudioCtxSpy).toHaveBeenCalledTimes(1);
    expect(mock.raw.resume).toHaveBeenCalledTimes(1);
    expect(mock.raw.createBuffer).toHaveBeenCalledTimes(1);
    expect(mock.createdBufferSources).toHaveLength(1);
    expect(mock.createdOscillators).toHaveLength(1);

    engine.play('click');
    expect(AudioCtxSpy).toHaveBeenCalledTimes(1);
    expect(mock.raw.createBuffer).toHaveBeenCalledTimes(1);
    expect(mock.createdBufferSources).toHaveLength(2);
    expect(mock.createdOscillators).toHaveLength(2);
  });

  it('falls back to webkitAudioContext when AudioContext is unavailable', () => {
    const mock = createMockAudioContext('running');
    const WebkitAudioCtxSpy = vi.fn(function () {
      return mock.ctx;
    });
    vi.stubGlobal('window', { webkitAudioContext: WebkitAudioCtxSpy });

    const engine = createAudioSfxEngine();
    engine.play('click');

    expect(WebkitAudioCtxSpy).toHaveBeenCalledTimes(1);
    expect(mock.createdOscillators).toHaveLength(1);
  });

  it('synthesizes distinct envelopes for all hardware SFX voices', () => {
    const mock = createMockAudioContext('running');
    const buffer = mock.ctx.createBuffer(1, 128, 48000);

    triggerSfxVoice(mock.ctx, buffer, 'relay');
    expect(mock.createdBufferSources).toHaveLength(2);
    expect(mock.createdOscillators).toHaveLength(2);

    triggerSfxVoice(mock.ctx, buffer, 'toggle-off');
    expect(mock.createdBufferSources).toHaveLength(3);
    expect(mock.createdOscillators).toHaveLength(3);

    triggerSfxVoice(mock.ctx, buffer, 'error');
    expect(mock.createdOscillators).toHaveLength(5);
  });

  it('is a safe no-op during SSR when window is undefined', () => {
    vi.stubGlobal('window', undefined);

    const engine = createAudioSfxEngine();
    expect(() => {
      engine.play('click');
      engine.play('relay');
      engine.play('error');
    }).not.toThrow();
  });

  it('swallows AudioContext constructor failures gracefully', () => {
    const BrokenAudioCtx = vi.fn(function () {
      throw new Error('blocked');
    });
    vi.stubGlobal('window', { AudioContext: BrokenAudioCtx });

    const engine = createAudioSfxEngine();
    expect(() => engine.play('click')).not.toThrow();
  });
});
