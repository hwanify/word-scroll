import { router } from 'expo-router';

const wordListeners = new Set<() => void>();

/** Go to the word feed to answer: it shows the open question, not a card answered earlier. */
export function openWords(): void {
  router.dismissTo('/');
  for (const f of wordListeners) f();
}

/** The feed listens here. Returns the function that stops listening. */
export function onOpenWords(f: () => void): () => void {
  wordListeners.add(f);
  return () => {
    wordListeners.delete(f);
  };
}

/** Return to home without stacking a second copy of it. */
export function goHome(): void {
  router.dismissTo('/');
}

/** Close the current modal, or go home if there is nothing to go back to. */
export function closeScreen(): void {
  if (router.canGoBack()) router.back();
  else goHome();
}
