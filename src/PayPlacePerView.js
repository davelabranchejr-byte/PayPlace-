import React, { useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { payplaceLogo, payplaceLogoLabel, payplaceColors } from './brand';
import FittedArtwork from './FittedArtwork';

// The films are published Facebook ads. Leave them off-device; the TV stays a
// neighborhood destination. Opening the page never plays or awards a video.
export const PER_VIEW_FACEBOOK_URL = 'https://www.facebook.com/61594879894503';

export function DaddyTelevision({ onPress }) {
  return <View style={s.televisionArea}>
    <Pressable testID="daddy-per-view-tv" accessibilityRole="button" accessibilityLabel="Open PayPlacePerView on Daddy’s TV" onPress={onPress}
      style={({ pressed }) => [s.television, pressed && s.pressed]}>
      <View style={s.televisionScreen}>
        <FittedArtwork source={require('../assets/per-view/daddy-episode-1.jpg')} aspectRatio={512 / 910} style={s.televisionPoster} resizeMode="contain" accessible={false} />
        <View style={s.televisionCopy}><Text style={s.eyebrow}>DADDY’S TV</Text><Text style={s.televisionTitle}>PayPlace<Text style={s.coral}>PerView</Text></Text>
          <Text style={s.televisionNote}>Our neighborhood videos live on Facebook.</Text><Text style={s.televisionPlay}>See the shows</Text></View>
      </View>
    </Pressable>
    <View accessible={false} style={s.televisionStand} /><View accessible={false} style={s.televisionFoot} />
  </View>;
}

export default function PayPlacePerView({ onClose }) {
  const [status, setStatus] = useState('');
  async function openFacebook() {
    setStatus('');
    try { await Linking.openURL(PER_VIEW_FACEBOOK_URL); }
    catch { setStatus('Facebook could not open. Check your connection and try again.'); }
  }
  return <View testID="payplace-per-view" style={s.screen}>
    <View style={s.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close PayPlacePerView and return to Daddy’s house" onPress={onClose} style={s.back}><Text style={s.backText}>‹ Daddy’s house</Text></Pressable>
      <View style={s.wordmark}><Image source={payplaceLogo} resizeMode="contain" style={s.logo} accessibilityLabel={payplaceLogoLabel} /><Text accessibilityRole="header" style={s.brand}>PayPlace<Text style={s.coral}>PerView</Text></Text></View>
    </View>
    <ScrollView style={s.scroll} contentContainerStyle={s.content}>
      <View style={s.hero}>
        <FittedArtwork source={require('../assets/characters/daddy-neighborhood-feedback.webp')} aspectRatio={3 / 2} accessible={false} resizeMode="contain" style={s.heroPoster} />
        <View style={s.heroCopy}>
          <Text style={s.eyebrow}>YOUR NEIGHBORHOOD. ON SCREEN.</Text>
          <Text accessibilityRole="header" style={s.heroTitle}>See you on Facebook!</Text>
          <Text style={s.description}>Our episodes and commercials are on PayPlace’s Facebook page. Watching them there keeps your app smaller. Your budget and neighborhood still work offline.</Text>
          <Pressable accessibilityRole="link" accessibilityLabel="Open PayPlace videos on Facebook" accessibilityHint="Opens Facebook outside PayPlace" onPress={openFacebook} style={({pressed}) => [s.watch, pressed && s.pressed]}><Text style={s.watchText}>Watch on Facebook</Text></Pressable>
          {!!status && <Text accessibilityLiveRegion="polite" style={s.description}>{status}</Text>}
        </View>
      </View>
    </ScrollView>
  </View>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#111831' }, scroll: { flex: 1 }, content: { padding: 16, paddingBottom: 32, gap: 18 },
  header: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 10, gap: 5, borderBottomWidth: 1, borderColor: '#334061' },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 2 }, backText: { color: payplaceColors.turquoise, fontSize: 16, fontWeight: '700' },
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 8 }, logo: { width: 34, height: 34 }, brand: { flexShrink: 1, color: payplaceColors.turquoise, fontSize: 25, fontWeight: '900' }, coral: { color: payplaceColors.coral },
  hero: { borderRadius: 22, backgroundColor: '#202D40', overflow: 'hidden', borderWidth: 2, borderColor: payplaceColors.turquoise },
  heroPoster: { width: '100%' }, heroCopy: { padding: 18, gap: 10 },
  eyebrow: { color: payplaceColors.yellow, fontSize: 11, lineHeight: 16, fontWeight: '900', letterSpacing: 1.1 }, heroTitle: { color: '#FFFFFF', fontSize: 29, fontWeight: '900' }, description: { color: '#E0E4F1', fontSize: 16, lineHeight: 23 },
  watch: { minHeight: 46, backgroundColor: '#FFE344', borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 10 }, watchText: { color: '#14223A', fontSize: 17, fontWeight: '900' }, pressed: { opacity: 0.78 },
  televisionArea: { marginVertical: 8, alignItems: 'center' }, television: { width: '100%', borderRadius: 21, backgroundColor: '#27334C', borderWidth: 3, borderColor: payplaceColors.purple, padding: 8, shadowColor: '#071A3A', shadowOffset: { width: 0, height: 4 }, shadowRadius: 7, shadowOpacity: 0.2, elevation: 3 }, televisionScreen: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, backgroundColor: '#111831' }, televisionPoster: { width: '28%', aspectRatio: 512 / 910, borderRadius: 7 }, televisionCopy: { flex: 1, minWidth: 0, gap: 8 }, televisionTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '900' }, televisionNote: { color: '#D6DEEC', fontSize: 14, lineHeight: 20 }, televisionPlay: { color: '#FFE344', fontSize: 17, fontWeight: '900', paddingTop: 3 }, televisionStand: { width: 30, height: 13, backgroundColor: payplaceColors.purple }, televisionFoot: { width: 104, height: 7, backgroundColor: payplaceColors.purple, borderRadius: 5 },
});
