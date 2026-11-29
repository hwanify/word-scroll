import { router } from 'expo-router';

/** Return to home without stacking a second copy of it. */
export function goHome(): void {
  router.dismissTo('/');
}

/** Close the current modal, or go home if there is nothing to go back to. */
export function closeScreen(): void {
  if (router.canGoBack()) router.back();
  else goHome();
}
