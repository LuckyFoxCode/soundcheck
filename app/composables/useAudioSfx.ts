import { readonly } from 'vue';
import { useState } from '#imports';
import { createAudioSfxEngine, type SfxKind } from '~/utils/audioSfx';

const sharedSfxEngine = createAudioSfxEngine();

export function useAudioSfx() {
  const enabled = useState<boolean>('soundcheck-sfx-enabled', () => false);

  function play(kind: SfxKind, force = false): void {
    if (!force && !enabled.value) {
      return;
    }
    sharedSfxEngine.play(kind);
  }

  function playClick(): void {
    play('click');
  }

  function playToggle(nextState: boolean): void {
    play(nextState ? 'toggle-on' : 'toggle-off');
  }

  function playRelay(): void {
    play('relay');
  }

  function playError(): void {
    play('error');
  }

  function setEnabled(next: boolean): void {
    enabled.value = next;
    if (next) {
      play('toggle-on', true);
    }
  }

  function toggleSfx(): boolean {
    const next = !enabled.value;
    setEnabled(next);
    return next;
  }

  return {
    enabled: readonly(enabled),
    play,
    playClick,
    playToggle,
    playRelay,
    playError,
    setEnabled,
    toggleSfx,
  };
}
