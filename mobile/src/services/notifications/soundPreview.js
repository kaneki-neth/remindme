import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { NOTIFICATION_SOUND_MODES } from '../../domain/notifications/sound';

const SOUND_ASSETS = {
  [NOTIFICATION_SOUND_MODES.WARM_CHIME]: require('../../../assets/sounds/warm_chime.wav'),
  [NOTIFICATION_SOUND_MODES.SOFT_BELL]: require('../../../assets/sounds/soft_bell.wav'),
  [NOTIFICATION_SOUND_MODES.GENTLE_MARIMBA]: require('../../../assets/sounds/gentle_marimba.wav'),
  [NOTIFICATION_SOUND_MODES.CRISP_PULSE]: require('../../../assets/sounds/crisp_pulse.wav'),
};

let activePlayer = null;
let activeSubscription = null;
let audioModeConfigured = false;

export function stopSoundPreview() {
  if (activeSubscription) {
    try {
      activeSubscription.remove();
    } catch {
      // Ignore cleanup errors.
    }
    activeSubscription = null;
  }

  if (activePlayer) {
    const player = activePlayer;
    activePlayer = null;
    try {
      player.pause();
      player.clearLockScreenControls?.();
      player.remove();
    } catch {
      // Ignore cleanup errors if player was already released.
    }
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

  if (!audioModeConfigured) {
    try {
      await setAudioModeAsync({
        interruptionMode: 'mixWithOthers',
        playsInSilentMode: true,
        shouldPlayInBackground: false,
      });
      audioModeConfigured = true;
    } catch {
      // Continue even if audio mode configuration is unsupported in test/web environments.
    }
  }

  const player = createAudioPlayer(asset, { keepAudioSessionActive: false });
  if (loop) {
    player.loop = true;
  } else if (typeof player.addListener === 'function') {
    activeSubscription = player.addListener('playbackStatusUpdate', (status) => {
      if (status?.didJustFinish) {
        stopSoundPreview();
      }
    });
  }
  activePlayer = player;
  player.play();
  return true;
}
