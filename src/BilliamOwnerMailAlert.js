import React, {useEffect, useRef, useState} from 'react';
import {AccessibilityInfo, Animated, Easing, Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {nextOwnerMailAlert} from './owner-mail-alert.mjs';

const billiam = require('../assets/characters/town-billiam.png');
const logo = require('../assets/branding/payplace-icon.png');

export default function BilliamOwnerMailAlert({show, unread}) {
  const [notice, setNotice] = useState({count: 0, serial: 0, visible: false});
  const [reduced, setReduced] = useState(null);
  const progress = useRef(new Animated.Value(1)).current;
  const lastPlayed = useRef(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(value => { if (mounted) setReduced(value); }, () => { if (mounted) setReduced(true); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { mounted = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    setNotice(previous => nextOwnerMailAlert(previous, show, unread));
  }, [show, unread]);
  const visible = show === true && Number.isSafeInteger(unread) && unread > 0 && notice.visible;
  useEffect(() => {
    if (!visible || reduced === null) { setPlaying(false); return; }
    if (reduced) { lastPlayed.current = notice.serial; setPlaying(false); return; }
    if (lastPlayed.current === notice.serial) return;
    lastPlayed.current = notice.serial;
    setPlaying(true);
    progress.setValue(0);
    const flight = Animated.timing(progress, {
      toValue: 1, duration: 1740, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    });
    let current = true;
    flight.start(() => { if (current) setPlaying(false); });
    return () => { current = false; flight.stop(); progress.setValue(1); };
  }, [visible, reduced, progress, notice.serial]);
  if (!visible) return null;
  return <>
  <View style={s.banner} testID="billiam-owner-mail-alert">
    <Animated.View accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[s.mascot,{
      transform:[{translateY:progress.interpolate({inputRange:[0,.22,.44,1],outputRange:[32,-4,0,0]})}],
    }]}>
      <Image source={billiam} resizeMode="contain" style={s.image} />
    </Animated.View>
    {[0, 1, 2, 3].map(index => {
      const delay = index * 0.037;
      return <Animated.View key={index} accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[s.envelope,{
        opacity:progress.interpolate({extrapolate:'clamp',inputRange:[0,0.02+delay,0.09+delay,0.23+delay,0.34+delay],outputRange:[0,0,1,1,0]}),
        transform:[
          {translateX:progress.interpolate({extrapolate:'clamp',inputRange:[0,.2,.44],outputRange:[-16,index*18,38+index*31]})},
          {translateY:progress.interpolate({extrapolate:'clamp',inputRange:[0,0.08+delay,0.15+delay,0.31+delay],outputRange:[7,7,-27+index*3,52]})},
          {rotate:progress.interpolate({inputRange:[0,1],outputRange:[`${-19+index*6}deg`,`${22-index*13}deg`]})},
          {scale:progress.interpolate({inputRange:[0,1],outputRange:[.55,1.26]})},
        ],
      }]}><Text style={s.envelopeInk}>✉</Text></Animated.View>;
    })}
    <View style={s.copy} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Text style={s.title}>Special delivery!</Text>
      <Text style={s.text}>{unread === 1 ? 'You have a new message.' : `You have ${unread} unread messages.`}</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss new mail alert"
      onPress={() => setNotice(previous => ({...previous, visible: false}))} style={s.dismiss}>
      <Text style={s.title}>×</Text>
    </Pressable>
    {playing && reduced === false && <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants"
      style={[s.notice, {opacity:progress.interpolate({inputRange:[0,.1,.18,.34,.4,1],outputRange:[0,0,1,1,0,0]})}]}>
      <Text style={s.noticeText}>BILLIAM’S DISCONNECT NOTICE</Text>
    </Animated.View>}
  </View>
  {playing && reduced === false && <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    testID="billiam-disconnect-prank" style={[s.blackout, {opacity:progress.interpolate({inputRange:[0,.41,.44,.89,1],outputRange:[0,0,1,1,0]})}]}>
    <Animated.View style={[s.brand, {opacity:progress.interpolate({inputRange:[0,.55,.66,.89,1],outputRange:[0,0,1,1,0]})}]}>
      <Image source={logo} style={s.logo} resizeMode="contain" />
      <Text style={s.brandText}>Money without shame.</Text>
    </Animated.View>
  </Animated.View>}
  </>;
}

const s=StyleSheet.create({
  banner:{position:'relative',flexDirection:'row',alignItems:'center',gap:10,minHeight:76,padding:8,
    marginHorizontal:18,marginTop:14,borderRadius:14,borderWidth:1,borderColor:'#C79B5C',backgroundColor:'#FFF0C9',overflow:'hidden'},
  mascot:{width:56,height:60,alignItems:'center',justifyContent:'center'},
  image:{width:56,height:60},
  copy:{flex:1},
  title:{fontWeight:'900',fontSize:17,color:'#272042'},
  text:{fontWeight:'600',fontSize:14,color:'#3E3150'},
  dismiss:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  envelope:{position:'absolute',zIndex:1,left:47,top:26,backgroundColor:'#FFF8E7',borderColor:'#6D4D30',borderWidth:1,borderRadius:3,paddingHorizontal:5},
  envelopeInk:{color:'#6D4D30',fontSize:14,lineHeight:17,fontWeight:'700'},
  notice:{position:'absolute',right:49,top:8,zIndex:2,backgroundColor:'#FFF6DF',borderColor:'#BF5848',borderWidth:2,
    paddingVertical:3,paddingHorizontal:5,borderRadius:3,transform:[{rotate:'-4deg'}]},
  noticeText:{fontSize:10,fontWeight:'900',color:'#912B25'},
  blackout:{...StyleSheet.absoluteFillObject,zIndex:10,elevation:8,backgroundColor:'#08080D',justifyContent:'center',alignItems:'center'},
  brand:{alignItems:'center',padding:20,gap:14},
  logo:{width:96,height:96},
  brandText:{color:'#FFF7E7',fontSize:23,fontWeight:'800',textAlign:'center'},
});
