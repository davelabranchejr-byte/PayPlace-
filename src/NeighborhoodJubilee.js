import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Text } from './Privacy';

const show = require('../assets/characters/seasonal/new-year-fireworks.mp4');
const still = require('../assets/characters/seasonal/new-year-fireworks-still.jpg');
const socks = require('../assets/characters/seasonal/tate-new-year-socks.png');
const oldBasket = require('../assets/characters/seasonal/tate-basket-clear-tile.png');
export const TATE_OPENING_MS = 2300;

export function TateBasketDrop({ height, width, motion }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    progress.setValue(motion ? 0 : 1);
    if (!motion) return;
    const travel = Animated.timing(progress, {toValue:1,duration:TATE_OPENING_MS,
      useNativeDriver:true,isInteraction:false});
    travel.start();
    return () => travel.stop();
  }, [motion,progress]);
  const distance=height*.208;
  return <View testID="tate-new-year-sock-drop" pointerEvents="none" accessible={false}
      importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFillObject}>
    <View style={{position:'absolute',left:'29.43%',top:'24.41%',width:'6.12%',height:'6.84%'}}>
      <Image accessible={false} source={oldBasket} resizeMode="stretch" style={StyleSheet.absoluteFillObject} />
      <View style={[StyleSheet.absoluteFillObject,{backgroundColor:'rgba(8,19,56,0.52)'}]} />
    </View>
    <Animated.View style={[s.rope,{left:'32.3%',top:'10.1%',height:height*.185,
      transform:[{scaleY:progress.interpolate({inputRange:[0,1],outputRange:[1,2.11]})}]}]} />
    <Animated.Image accessible={false} source={socks} resizeMode="contain"
      style={{position:'absolute',left:'28.8%',top:'21%',width:width*.075,height:width*.075,
        transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[0,distance]})}]}} />
  </View>;
}

function FireworksVideo({ withMusic, onStop, onError }) {
  const [ready,setReady]=useState(false);
  const player=useVideoPlayer(show, p=>{
    p.loop=false;p.muted=!withMusic;p.staysActiveInBackground=false;p.audioMixingMode='mixWithOthers';
  });
  useEffect(()=>{
    let mounted=true,started=false;
    const listen=status=>{
      if(!mounted)return;
      if(status==='error'){onError();return;}
      if(status!=='readyToPlay'||started||AppState.currentState!=='active')return;
      started=true;player.muted=!withMusic;setReady(true);player.play();
    };
    const subscriptions=[
      player.addListener('statusChange',({status})=>listen(status)),
      player.addListener('playToEnd',()=>{if(mounted)onStop();}),
      AppState.addEventListener('change',next=>{if(mounted&&next!=='active')onStop();}),
    ];
    listen(player.status);
    const timeout=setTimeout(()=>{if(mounted&&!started)onError();},10000);
    return ()=>{
      mounted=false;clearTimeout(timeout);subscriptions.forEach(sub=>sub.remove());
      try{player.pause();}catch{/* native view already disposed */}
    };
  },[onError,onStop,player,withMusic]);
  return <>
    <VideoView testID="neighborhood-fireworks-video" player={player} style={s.showArtwork} contentFit="contain"
      nativeControls={false} playsInline allowsPictureInPicture={false} />
    {!ready && <Image source={still} accessible={false} style={[s.showArtwork,StyleSheet.absoluteFillObject]}
      resizeMode="contain" />}
  </>;
}

export default function NeighborhoodJubilee({ motion, withMusic, onStop, onError }) {
  return <Modal animationType="none" transparent visible onRequestClose={onStop}>
    <View style={s.veil} accessibilityViewIsModal testID="neighborhood-fireworks-show">
      <View style={s.card}>
        <Text accessibilityRole="header" style={s.title}>Happy New Year, PayPlace Lane!</Text>
        <View style={s.film}>
          {motion ? <FireworksVideo {...{withMusic,onStop,onError}} />
            : <Image testID="neighborhood-fireworks-still" source={still} style={s.showArtwork}
                accessibilityLabel="A still of the PayPlace Lane New Year celebration" resizeMode="contain" />}
        </View>
        {!motion && <Text style={s.note}>Tate lowered a whole basket of socks to ring in the New Year.</Text>}
        <Pressable style={s.button} accessibilityRole="button" onPress={onStop}
          accessibilityLabel="Back to the neighborhood"><Text style={s.buttonText}>Back to the neighborhood</Text></Pressable>
      </View>
    </View>
  </Modal>;
}

const s=StyleSheet.create({
  rope:{position:'absolute',width:1.6,backgroundColor:'#BE9D73',transformOrigin:'top'},
  veil:{flex:1,backgroundColor:'#08122BEE',justifyContent:'center',paddingHorizontal:12},
  card:{width:'100%',maxWidth:920,alignSelf:'center',alignItems:'center',gap:14,
    paddingVertical:16,borderRadius:16,backgroundColor:'#191C35'},
  title:{color:'#FFE4A0',textAlign:'center',fontSize:20,fontWeight:'800',paddingHorizontal:12},
  film:{width:'100%',aspectRatio:3,backgroundColor:'#0D1930'},
  showArtwork:{width:'100%',height:'100%'},
  note:{color:'#FFF4D0',textAlign:'center',fontSize:15,paddingHorizontal:12},
  button:{minHeight:44,paddingHorizontal:16,justifyContent:'center',borderRadius:10,backgroundColor:'#563E77'},
  buttonText:{color:'#FFF6E4',fontSize:15,fontWeight:'700'},
});
