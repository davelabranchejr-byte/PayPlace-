import React from 'react';
import { Image, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import PayPlaceBrand from './PayPlaceBrand';
import { neighborhoodWelcomeTheme } from './neighborhood-time.mjs';
import useNeighborhoodClock from './useNeighborhoodClock';

const scenes = {
  spring: require('../assets/characters/lock-seasons/spring.jpg'),
  summer: require('../assets/characters/lock-seasons/summer.jpg'),
  autumn: require('../assets/characters/lock-seasons/autumn.jpg'),
  winter: require('../assets/characters/lock-seasons/winter.jpg'),
  easter: require('../assets/characters/lock-seasons/easter.jpg'),
  halloween: require('../assets/characters/lock-seasons/halloween.jpg'),
  thanksgiving: require('../assets/characters/lock-seasons/thanksgiving.jpg'),
  'independence-day': require('../assets/characters/lock-seasons/independence-day.jpg'),
  'winter-holidays': require('../assets/characters/lock-seasons/winter-holidays.jpg'),
  'new-year': require('../assets/characters/lock-seasons/new-year.jpg'),
};

export default function SecurityLockScreen({ hidden, ready, busy, error, onUnlock }) {
  const theme = neighborhoodWelcomeTheme(useNeighborhoodClock());
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const size = Math.max(1, landscape
    ? Math.min(width * 0.39, height * 0.74, 550)
    : Math.min(width - 32, height * 0.53, 620));
  return (
    <SafeAreaView style={s.screen} accessibilityViewIsModal>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={[s.stage, landscape && s.row]}>
        <Image source={scenes[theme]} testID="lock-season-artwork" resizeMode="contain"
          accessible={false} style={[s.art, { width: size, height: size }]} />
        <View style={[s.panel, landscape && s.sidePanel]}>
          <PayPlaceBrand compact light />
          <Text accessibilityRole="header" style={s.heading}>Your place is protected.</Text>
          <Text style={s.hint}>Unlock with Face ID, Touch ID, or your device passcode.</Text>
          {!hidden && <TouchableOpacity accessibilityRole="button"
            accessibilityLabel={busy ? 'Checking device authentication' : 'Unlock PayPlace'}
            accessibilityHint="Authenticate with your device to open PayPlace"
            accessibilityState={{ disabled: busy || !ready, busy }}
            disabled={busy || !ready} onPress={onUnlock}
            style={[s.button, (busy || !ready) && s.disabled]}>
            <Text style={s.buttonText}>{busy ? 'Checking…' : 'Unlock PayPlace'}</Text>
          </TouchableOpacity>}
          {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={s.error}>{error}</Text>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#073B43' },
  stage: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 16, gap: 16 },
  row: { flexDirection: 'row' },
  art: { borderRadius: 18 },
  panel: { width: '100%', maxWidth: 460, alignItems: 'center', gap: 9 },
  sidePanel: { flex: 1, minWidth: 0 },
  heading: { fontSize: 28, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  hint: { fontSize: 16, color: '#E7FAF8', textAlign: 'center' },
  button: { width: '100%', minHeight: 50, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 25,
    backgroundColor: '#6236C9', alignItems: 'center', justifyContent: 'center', marginTop: 5 },
  disabled: { opacity: 0.7 },
  buttonText: { fontSize: 19, color: '#FFFFFF', fontWeight: '800', textAlign: 'center' },
  error: { color: '#FFE8AC', fontSize: 16, textAlign: 'center' },
});
