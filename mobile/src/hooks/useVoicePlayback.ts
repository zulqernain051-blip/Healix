import { useAudioPlayer, useAudioPlayerStatus, type AudioSource } from 'expo-audio';
import { appAlert } from '../components/common/AppDialogs';
export function useVoicePlayback(source?: AudioSource, durationMs = 0) {
  const player = useAudioPlayer(source || null);
  const status = useAudioPlayerStatus(player);
  const duration = status.duration * 1000 || durationMs;
  const seek = async (positionMs: number) => {
    if (!source || !duration) return;
    try { await player.seekTo(Math.max(0, Math.min(duration, positionMs)) / 1000); }
    catch { appAlert('Playback unavailable', 'Could not seek in this recording.'); }
  };
  const togglePlayback = async () => {
    if (!source) return;
    try {
      if (status.playing) player.pause();
      else {
        if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration)) await player.seekTo(0);
        player.play();
      }
    } catch (err) { appAlert('Playback unavailable', err instanceof Error ? err.message : 'Could not play this message.'); }
  };
  return { isPlaying: status.playing, position: status.currentTime * 1000, duration, togglePlayback, seek, error: status.error };
}
