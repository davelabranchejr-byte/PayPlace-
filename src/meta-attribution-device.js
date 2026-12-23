import { Platform, NativeModules } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { canAttribute, eventName } from './meta-attribution.mjs';

const PREFIX = 'payplace.meta.attribution.';
const configured = Constants.expoConfig?.extra?.metaAttributionEnabled === true;
let queue = Promise.resolve();
let initialized = false;
let revoked = false;
const serialize = work => {
  const job = queue.then(work, work);
  queue = job.catch(() => {});
  return job;
};

export function attributionAvailable() {
  return Platform.OS === 'ios' && configured && !!NativeModules.FBSettings;
}
export async function attributionEnabled() {
  if (!attributionAvailable() || revoked) return false;
  try { return (await SecureStore.getItemAsync(PREFIX+'consent')) === 'yes'; }
  catch { return false; }
}
async function allowed() {
  if (!await attributionEnabled()) return false;
  const { getTrackingPermissionsAsync } = require('expo-tracking-transparency');
  const { status } = await getTrackingPermissionsAsync();
  return !revoked && canAttribute({ configured, ios: Platform.OS==='ios', optedIn: true, trackingStatus: status });
}
async function sendOnce(kind) {
  const name = eventName(kind);
  if (!name || !await allowed()) return false;
  const key = PREFIX+kind;
  if (await SecureStore.getItemAsync(key)) return false;
  const { Settings, AppEventsLogger } = require('react-native-fbsdk-next');
  if (!initialized) {
    // No automatic purchases, registration, user IDs or financial values.
    Settings.setAutoLogAppEventsEnabled(false);
    Settings.setAdvertiserIDCollectionEnabled(false);
    Settings.initializeSDK();
    initialized = true;
    await Settings.setAdvertiserTrackingEnabled(false);
  }
  if (!await allowed()) return false;
  // At-most-once locally: a failed log is not automatically resent.
  await SecureStore.setItemAsync(key, 'sent');
  if (!await allowed()) return false;
  AppEventsLogger.logEvent(name);
  return true;
}
export function recordMetaTrial() {
  return serialize(() => sendOnce('trial')).catch(() => false);
}
export function setAttributionEnabled(enabled) {
  if (!enabled) revoked = true;
  return serialize(async () => {
    if (!attributionAvailable()) return false;
    if (!enabled) {
      await SecureStore.deleteItemAsync(PREFIX+'consent');
      if (initialized) {
        const { Settings } = require('react-native-fbsdk-next');
        Settings.setAutoLogAppEventsEnabled(false);
        Settings.setAdvertiserIDCollectionEnabled(false);
        await Settings.setAdvertiserTrackingEnabled(false);
      }
      return false;
    }
    const { requestTrackingPermissionsAsync } = require('expo-tracking-transparency');
    const { status } = await requestTrackingPermissionsAsync();
    if (status !== 'granted') return false;
    revoked = false;
    await SecureStore.setItemAsync(PREFIX+'consent', 'yes');
    await sendOnce('install');
    return true;
  }).catch(() => false);
}
