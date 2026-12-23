/** Only explicit non-financial events are allowed through this boundary. */
export const META_EVENTS = Object.freeze({ install: 'fb_mobile_activate_app', trial: 'StartTrial' });
export const TRIAL_MS = 30 * 86400000;
export function recentlyStartedTrial(status, trialEndsAt, serverTime) {
  if (status !== 'trial' || !Number.isSafeInteger(trialEndsAt) || !Number.isSafeInteger(serverTime)) return false;
  const age = TRIAL_MS - (trialEndsAt - serverTime);
  return age >= 0 && age <= 600000;
}
export function canAttribute({ configured, ios, optedIn, trackingStatus }) {
  return configured === true && ios === true && optedIn === true && trackingStatus === 'granted';
}
export function eventName(kind) {
  return Object.hasOwn(META_EVENTS, kind) ? META_EVENTS[kind] : null;
}
