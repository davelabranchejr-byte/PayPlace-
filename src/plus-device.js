import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import * as SecureStore from 'expo-secure-store';
export const appleStore = Platform.OS === 'ios' ? requireOptionalNativeModule('PayPlaceStore') : null;
const key = 'payplace.plus.session.v1';
const options = { keychainService:'payplace.plus', keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
export async function readPlusSession() {
  if (Platform.OS === 'web') return null;
  const raw = await SecureStore.getItemAsync(key, options);
  return raw ? JSON.parse(raw) : null;
}
export async function savePlusSession(email, token) {
  if (Platform.OS !== 'web') await SecureStore.setItemAsync(key, JSON.stringify({email, token}), options);
}
export async function clearPlusSession() {
  if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(key, options);
}
