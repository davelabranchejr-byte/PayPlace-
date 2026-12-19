import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, Image, Pressable, StyleSheet, View } from 'react-native';

const wicker = require('../assets/characters/seasonal/tate-new-year-socks.png');
const cleanTile = require('../assets/characters/seasonal/tate-basket-clear-tile.png');

export default function TateBasketLift({ width, height, dark, motion, enabled, onOpen }) {
  const position = useRef(new Animated.Value(0)).current;
  const running = useRef(null);
  const [riding, setRiding] = useState(false);
  useEffect(() => {
    if (!enabled || !motion) {
      const previous = running.current;
      running.current = null;
      previous?.stop();
      position.setValue(0);
      setRiding(false);
    }
  }, [enabled, motion, position]);
  useEffect(() => () => {
    const previous = running.current;
    running.current = null;
    previous?.stop();
  }, []);

  if (!enabled || !width || !height) return null;
  const travel = height * 0.137;
  const tapWidth = Math.max(44, width * 0.0612);
  const tapHeight = Math.max(44, height * 0.0684);
  function ride() {
    if (running.current) return;
    if (!motion) { onOpen('Tate'); return; }
    const tween = (toValue, duration) => Animated.timing(position, {
      toValue, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false,
    });
    position.setValue(0);
    const sequence = Animated.sequence([tween(1, 730), Animated.delay(160), tween(-0.46, 1010)]);
    running.current = sequence;
    setRiding(true);
    sequence.start(({ finished }) => {
      if (running.current !== sequence) return;
      running.current = null;
      setRiding(false);
      if (finished && AppState.currentState === 'active') onOpen('Tate');
    });
  }

  return <>
    {riding && <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
        testID="tate-basket-in-motion" style={StyleSheet.absoluteFillObject}>
      <View style={s.basketParked}>
        <Image source={cleanTile} accessible={false} resizeMode="stretch" style={StyleSheet.absoluteFillObject} />
        {dark && <View style={[StyleSheet.absoluteFillObject, s.night]} />}
      </View>
      <Animated.View style={[s.rope, { height: height * 0.144, transform: [{scaleY: position.interpolate({
        inputRange: [-0.46, 0, 1], outputRange: [0.54, 1, 1.96],
      })}] }]} />
      <Animated.View style={[s.lift, { width: width * 0.064, height: width * 0.066,
        transform: [{translateY: position.interpolate({inputRange: [-0.46, 1], outputRange: [-travel * 0.46, travel]})}],
      }]}>
        <Image accessible={false} source={wicker} resizeMode="contain" style={StyleSheet.absoluteFillObject} />
      </Animated.View>
    </View>}
    <Pressable testID="map-tate-basket" accessibilityRole="button" disabled={riding}
      accessibilityState={{disabled:riding,busy:riding}}
      accessibilityLabel="Ride Tate’s basket elevator" accessibilityHint="Opens Tate’s Hangout"
      onPress={ride} style={({pressed})=>[s.target,
        {left: width * 0.3249 - tapWidth / 2, top: height * 0.2783 - tapHeight / 2, width:tapWidth,height:tapHeight},
        pressed && s.pressed ]} />
  </>;
}

const s = StyleSheet.create({
  basketParked: {position:'absolute',left:'29.43%',top:'24.41%',width:'6.12%',height:'6.84%'},
  night: {backgroundColor:'rgba(8,19,56,0.52)'},
  rope: {position:'absolute',left:'32.2%',top:'10.1%',width:1.4,transformOrigin:'top',backgroundColor:'#BB926C'},
  lift: {position:'absolute',left:'29.1%',top:'20.8%'},
  target: {position:'absolute',borderRadius:9},
  pressed: {backgroundColor:'#FFDB9422',borderWidth:1,borderColor:'#FFD28A'},
});
