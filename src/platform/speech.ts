import * as Speech from 'expo-speech';

/**
 * Says an English word or sentence with the phone's own voice: nothing is recorded, downloaded
 * or sent. Whatever was being said stops first, so quick taps don't queue up.
 */
export function sayAloud(text: string): void {
  Speech.stop()
    .catch(() => undefined)
    // Its own audio session: music that is playing gets quieter for a moment instead of stopping.
    .then(() => Speech.speak(text, { language: 'en-US', useApplicationAudioSession: false }));
}
