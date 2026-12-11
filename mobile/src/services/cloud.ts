/**
 * The single entry point to Firebase-backed services, always loaded with
 * `import('@/services/cloud')`. Keeping one entry point puts all Firebase
 * code in one separate web file that downloads only when first needed,
 * instead of in the first download.
 */
export { forgetRegistration, registerAnonymously, reportDailyOpen } from './registration';
export { createEmailAccount, sendPasswordReset, signInWithEmail } from './accounts';
