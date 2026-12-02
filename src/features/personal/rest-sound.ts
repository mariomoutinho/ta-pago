import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

export function prepareRestSound() {
  let player: AudioPlayer | null = null, closed = false;
  let release: ReturnType<typeof setTimeout> | undefined;
  const releaseFocus = () => { void setAudioModeAsync({ interruptionMode: 'mixWithOthers' }).catch(() => {}); };
  try {
    player = createAudioPlayer(require('../../../assets/audio/rest-alert.wav'));
  } catch { /* O contador, o anúncio visual e a vibração continuam disponíveis. */ }
  return {
    play() {
      if (!player || closed) return;
      const active = player;
      void setAudioModeAsync({ playsInSilentMode: false, shouldPlayInBackground: false, allowsRecording: false, interruptionMode: 'doNotMix' }).then(() => { if (closed) { releaseFocus(); return; } return active.seekTo(0); }).then(() => { if (!closed) { active.play(); release = setTimeout(() => { try { active.pause(); } catch {} releaseFocus(); }, 3000); } else releaseFocus(); }).catch(releaseFocus);
    },
    close() { closed = true; clearTimeout(release); try { player?.remove(); } catch {} player = null; releaseFocus(); },
  };
}
