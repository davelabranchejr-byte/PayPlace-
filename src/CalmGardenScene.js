import { EncouragementSpot, EncouragementScene } from "./Encouragement";
import React, { useEffect, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import CaptionedArtwork from "./CaptionedArtwork";
import FittedArtwork from "./FittedArtwork";
import { Text } from "./Privacy";

const sunset = require("../assets/characters/annie-backyard-sunset.webp");
const night = require("../assets/characters/annie-backyard-night.webp");
const isNighttime = () => {
  const hour = new Date().getHours();
  return hour >= 20 || hour < 6;
};
function BackyardScene({ children }) {
  const [isNight, setIsNight] = useState(isNighttime);
  useEffect(() => {
    const app = AppState.addEventListener("change", state => {
      if (state === "active") setIsNight(isNighttime());
    });
    const timer = setInterval(() => setIsNight(isNighttime()), 60000);
    return () => { app.remove(); clearInterval(timer); };
  }, []);
  return (
    <View style={s.scene}>
      <FittedArtwork source={isNight ? night : sunset} style={StyleSheet.absoluteFillObject} testID="calm-garden-backyard-artwork"
        accessibilityLabel={isNight
          ? "Annie's fenced backyard at night, with glowing string lights and fireflies among the flowers"
          : "Annie's fenced backyard at sunset, with birds and butterflies among the flowers"} />
      {children}
      <EncouragementSpot place="garden" />
    </View>
  );
}
const pearlScenes = {
  "chapo-01": require("../assets/characters/chapo-pearl-01.webp"),
  "chapo-02": require("../assets/characters/chapo-pearl-02.webp"),
  "chapo-03": require("../assets/characters/chapo-pearl-03.webp"),
  "chapo-04": require("../assets/characters/chapo-pearl-04.webp"),
  "chapo-05": require("../assets/characters/chapo-pearl-05.webp"),
  "chapo-06": require("../assets/characters/chapo-pearl-06.webp"),
  "chapo-07": require("../assets/characters/chapo-pearl-07.webp"),
  "chapo-08": require("../assets/characters/chapo-pearl-08.webp"),
  "chapo-09": require("../assets/characters/chapo-pearl-09.webp"),
  "chapo-10": require("../assets/characters/chapo-pearl-10.webp"),
  "chapo-11": require("../assets/characters/chapo-pearl-11.webp"),
  "chapo-12": require("../assets/characters/chapo-pearl-12.webp"),
  "chapo-13": require("../assets/characters/chapo-pearl-13.webp"),
  "chapo-14": require("../assets/characters/chapo-pearl-14.webp"),
  "chapo-15": require("../assets/characters/chapo-pearl-15.webp"),
  "chapo-16": require("../assets/characters/chapo-pearl-16.webp"),
  "together-01": require("../assets/characters/annie-pearl-01.webp"),
  "together-02": require("../assets/characters/annie-pearl-02.webp"),
  "together-03": require("../assets/characters/annie-pearl-03.webp"),
  "together-04": require("../assets/characters/annie-pearl-04.webp"),
  "together-05": require("../assets/characters/annie-pearl-05.webp"),
  "together-06": require("../assets/characters/annie-pearl-06.webp"),
  "together-07": require("../assets/characters/annie-pearl-07.webp"),
  "together-08": require("../assets/characters/annie-pearl-08.webp"),
  "together-09": require("../assets/characters/annie-pearl-09.webp"),
  "together-10": require("../assets/characters/annie-pearl-10.webp"),
  "together-11": require("../assets/characters/annie-pearl-11.webp"),
  "together-12": require("../assets/characters/annie-pearl-12.webp"),
  "together-13": require("../assets/characters/annie-pearl-13.webp"),
  "together-14": require("../assets/characters/annie-pearl-14.webp"),
  "together-15": require("../assets/characters/annie-pearl-15.webp"),
  "together-16": require("../assets/characters/annie-pearl-16.webp"),
  "westley-01": require("../assets/characters/westley-pearl-01.webp"),
  "westley-02": require("../assets/characters/westley-pearl-02.webp"),
  "westley-03": require("../assets/characters/westley-pearl-03.webp"),
  "westley-04": require("../assets/characters/westley-pearl-04.webp"),
  "westley-05": require("../assets/characters/westley-pearl-05.webp"),
  "westley-06": require("../assets/characters/westley-pearl-06.webp"),
  "westley-07": require("../assets/characters/westley-pearl-07.webp"),
  "westley-08": require("../assets/characters/westley-pearl-08.webp"),
  "westley-09": require("../assets/characters/westley-pearl-09.webp"),
  "westley-10": require("../assets/characters/westley-pearl-10.webp"),
  "westley-11": require("../assets/characters/westley-pearl-11.webp"),
  "westley-12": require("../assets/characters/westley-pearl-12.webp"),
  "westley-13": require("../assets/characters/westley-pearl-13.webp"),
  "westley-14": require("../assets/characters/westley-pearl-14.webp"),
  "westley-15": require("../assets/characters/westley-pearl-15.webp"),
  "westley-16": require("../assets/characters/westley-pearl-16.webp"),
  "tate-01": require("../assets/characters/tate-pearl-01.webp"),
  "tate-02": require("../assets/characters/tate-pearl-02.webp"),
  "tate-03": require("../assets/characters/tate-pearl-03.webp"),
  "tate-04": require("../assets/characters/tate-pearl-04.webp"),
  "tate-05": require("../assets/characters/tate-pearl-05.webp"),
  "tate-06": require("../assets/characters/tate-pearl-06.webp"),
  "tate-07": require("../assets/characters/tate-pearl-07.webp"),
  "tate-08": require("../assets/characters/tate-pearl-08.webp"),
  "tate-09": require("../assets/characters/tate-pearl-09.webp"),
  "tate-10": require("../assets/characters/tate-pearl-10.webp"),
  "tate-11": require("../assets/characters/tate-pearl-11.webp"),
  "tate-12": require("../assets/characters/tate-pearl-12.webp"),
  "tate-13": require("../assets/characters/tate-pearl-13.webp"),
  "tate-14": require("../assets/characters/tate-pearl-14.webp"),
  "tate-15": require("../assets/characters/tate-pearl-15.webp"),
  "tate-16": require("../assets/characters/tate-pearl-16.webp"),
  "bobbie-01": require("../assets/characters/bobbie-pearl-01.webp"),
  "bobbie-02": require("../assets/characters/bobbie-pearl-02.webp"),
  "bobbie-03": require("../assets/characters/bobbie-pearl-03.webp"),
  "bobbie-04": require("../assets/characters/bobbie-pearl-04.webp"),
  "bobbie-05": require("../assets/characters/bobbie-pearl-05.webp"),
  "bobbie-06": require("../assets/characters/bobbie-pearl-06.webp"),
  "bobbie-07": require("../assets/characters/bobbie-pearl-07.webp"),
  "bobbie-08": require("../assets/characters/bobbie-pearl-08.webp"),
  "bobbie-09": require("../assets/characters/bobbie-pearl-09.webp"),
  "bobbie-10": require("../assets/characters/bobbie-pearl-10.webp"),
  "bobbie-11": require("../assets/characters/bobbie-pearl-11.webp"),
  "bobbie-12": require("../assets/characters/bobbie-pearl-12.webp"),
  "bobbie-13": require("../assets/characters/bobbie-pearl-13.webp"),
  "bobbie-14": require("../assets/characters/bobbie-pearl-14.webp"),
  "bobbie-15": require("../assets/characters/bobbie-pearl-15.webp"),
  "bobbie-16": require("../assets/characters/bobbie-pearl-16.webp"),
};

export function CalmGardenStory({ pearl, collectionLabel }) {
  return <CaptionedArtwork captionStyle={s.quoteCaption} testID="calm-garden-quote"
    artwork={<View style={s.storyArt}><CalmGardenScene pearl={pearl} /></View>}>
    <Text style={s.quote}>“{pearl.body}”</Text>
    <Text style={s.signature}>— {pearl.signature || collectionLabel}</Text>
  </CaptionedArtwork>;
}

export default function CalmGardenScene({ pearl, children }) {
  const pearlScene = pearlScenes[pearl?.id];
  if (pearlScene) {
    return <EncouragementScene place="garden" style={s.scene}>
    <Image source={pearlScene} style={[s.scene, { backgroundColor: "#E0F6F1" }]} contentFit="contain" cachePolicy="none" accessible accessibilityLabel={`${pearl.id.startsWith("together-") ? "Annie" : pearl.id.startsWith("chapo-") ? "Chapo" : pearl.id.startsWith("bobbie-") ? "Bobbie" : pearl.id.startsWith("tate-") ? "Tate" : "Westley"} — ${pearl.title}`} /></EncouragementScene>;
  }
  return <BackyardScene>{children}</BackyardScene>;
}

const s = StyleSheet.create({
  scene: { width: "100%", height: "100%", overflow: "hidden", backgroundColor: "#183A35" },
  storyArt: { width: "100%", aspectRatio: 1, backgroundColor: "#183A35" },
  quoteCaption: { backgroundColor: "rgba(15, 43, 39, 0.94)" },
  quote: { color: "#FFF9E9", fontSize: 15, lineHeight: 20, fontWeight: "600" },
  signature: { color: "#BFF8EF", fontSize: 13, lineHeight: 17, marginTop: 4, fontWeight: "800", textAlign: "right" },
});
