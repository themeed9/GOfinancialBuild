import { router } from 'expo-router';

/**
 * Back/close that always works. A screen can be opened with nothing behind
 * it: Safari reopening a tab at the last page, a refresh, or a saved link.
 * Then there is no history to go back to, so go to the dashboard instead.
 */
export function goBack(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
