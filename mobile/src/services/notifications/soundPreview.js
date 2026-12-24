import { createAudioPlayer } from 'expo-audio';
import { NOTIFICATION_SOUND_MODES } from '../../domain/notifications/sound';

const SOUND_ASSETS = {
  [NOTIFICATION_SOUND_MODES.WARM_CHIME]: require('../../../assets/sounds/warm_chime.wav'),
  [NOTIFICATION_SOUND_MODES.SOFT_BELL]: require('../../../assets/sounds/soft_bell.wav'),
  [NOTIFICATION_SOUND_MODES.GENTLE_MARIMBA]: require('../../../assets/sounds/gentle_marimba.wav'),
  [NOTIFICATION_SOUND_MODES.CRISP_PULSE]: require('../../../assets/sounds/crisp_pulse.wav'),
};

let activePlayer = null;

export function stopSoundPreview() {
  if (activePlayer) {
    try {
      activePlayer.pause();
      activePlayer.remove();
    } catch {
      // Ignore cleanup errors if player was already released.
    }
    activePlayer = null;
  }
}

export async function playSoundPreview(soundMode, { loop = false } = {}) {
  const asset =
    SOUND_ASSETS[soundMode] ??
    (loop && soundMode !== NOTIFICATION_SOUND_MODES.SILENT
      ? SOUND_ASSETS[NOTIFICATION_SOUND_MODES.WARM_CHIME]
      : null);

  if (!asset) {
    return false;
  }

  stopSoundPreview();
  const player = createAudioPlayer(asset);
  if (loop) {
    player.loop = true;
  }
  activePlayer = player;
  player.play();
  return true;
}
