import { nativeRestAlarm } from './rest-alarm.web';
import { Asset } from 'expo-asset';
export function prepareRestSound() {
  const player = typeof Audio !== 'undefined' ? new Audio(Asset.fromModule(require('../../../assets/audio/rest-alert.wav')).uri) : null;
  if (player) { player.preload = 'auto'; player.load(); }
  let prepared = false;
  // Desbloqueia o elemento durante o clique; a reprodução audível só ocorre no fim do descanso.
  if (player && !nativeRestAlarm()) { player.muted = true; void player.play().then(() => { player.pause(); player.currentTime = 0; player.muted = false; prepared = true; }).catch(() => { player.muted = false; }); }
  return {
    play() {
      if (!player || nativeRestAlarm() || !prepared) return;
      player.currentTime = 0; void player.play().catch(() => {});
    },
    close() { prepared = false; if (player) player.pause(); },
  };
}
