import { Platform } from 'react-native';

/**
 * Web preview only: hide the browser's own focus ring on text fields.
 * Each field shows its own focus cue instead (thicker underline or a
 * primary-colour border), so focus stays visible for keyboard users.
 */
export function installWebStyles(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || document.getElementById('gofinancial-web-styles')) return;
  const style = document.createElement('style');
  style.id = 'gofinancial-web-styles';
  style.textContent = 'input:focus, input:focus-visible, textarea:focus, textarea:focus-visible { outline: none !important; }';
  document.head.appendChild(style);
}
