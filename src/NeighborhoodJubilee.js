import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Image, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Text } from './Privacy';
import { TATE_COUNTDOWN_MS, jubileeFilmOffsetSeconds } from './neighborhood-fireworks.mjs';

const show = require('../assets/characters/seasonal/new-year-fireworks.mp4');
const still = require('../assets/characters/seasonal/new-year-fireworks-still.jpg');
const socks = require('../assets/characters/seasonal/tate-new-year-socks.png');
const oldBasket = require('../assets/characters/seasonal/tate-basket-clear-tile.png');
const anniePrelude = require('../assets/characters/seasonal/jubilee-annie-prelude.webp');
const tatePrelude = require('../assets/characters/seasonal/jubilee-tate-prelude.webp');
export const TATE_OPENING_MS = TATE_COUNTDOWN_MS;
export const TATE_PRELUDE_MS = 5000;

export function TatePrelude({deadline,onStop,motion}){
  const [hide,setHide]=useState(()=>deadline-Date.now()<=TATE_COUNTDOWN_MS+2200);
  useEffect(()=>{
    if(hide)return;
    const timer=setTimeout(()=>setHide(true),Math.max(0,deadline-TATE_COUNTDOWN_MS-2200-Date.now()));
    return ()=>clearTimeout(timer);
  },[deadline,hide]);
  const {width,height}=useWindowDimensions();
  const filmWidth=Math.min(920,Math.max(120,width-24),Math.max(120,height-140)*(960/864));
  return <Modal animationType="none" transparent visible onRequestClose={onStop}>
    <View style={s.veil} testID="tate-jubilee-prelude" accessibilityViewIsModal>
      <View style={[s.card,{width:filmWidth+24}]}>
        <Image accessible={false} source={hide?tatePrelude:anniePrelude} resizeMode="contain"
          style={{width:filmWidth,aspectRatio:960/864}}/>
        <Text style={s.note} accessibilityLiveRegion="polite">{hide?"Tate hides in his sock basket.":"Annie: It’s almost time, sweetheart!"}</Text>
      </View>
    </View>
  </Modal>;
}


export function TateBasketDrop({ height, width, motion, deadline }) {
  const progress = useRef(new Animated.Value(0)).current;
  const [seconds,setSeconds]=useState(()=>Math.max(0,Math.ceil((deadline-Date.now())/1000)));
  const [bulbsBright,setBulbsBright]=useState(true);
  useEffect(()=>{
    if(!motion)return;
    let timer,alive=true;
    function blink(){if(!alive)return;setBulbsBright(value=>!value);timer=setTimeout(blink,640);}
    timer=setTimeout(blink,640);
    return ()=>{alive=false;clearTimeout(timer);};
  },[motion]);
  useEffect(() => {
    let timer;
    function tick(){
      const remaining=Math.max(0,deadline-Date.now());
      setSeconds(Math.ceil(remaining/1000));
      if(remaining>0)timer=setTimeout(tick,remaining%1000||1000);
    }
    tick();
    return ()=>clearTimeout(timer);
  },[deadline]);
  useEffect(() => {
    const remaining=Math.max(0,Math.min(TATE_OPENING_MS,deadline-Date.now()));
    progress.setValue(1-remaining/TATE_OPENING_MS);
    if (!motion || !remaining) return;
    const travel = Animated.timing(progress, {toValue:1,duration:remaining,
      useNativeDriver:true,isInteraction:false});
    travel.start();
    return () => travel.stop();
  }, [motion,progress,deadline]);
  // Set the basket base at the cobblestone path beneath Tate’s hangout.
  const distance=height*.485;
  const swing=width*.177;
  return <View testID="tate-new-year-sock-drop" pointerEvents="none" accessible={false}
      importantForAccessibility="no" style={StyleSheet.absoluteFillObject}>
    <View style={{position:'absolute',left:'29.43%',top:'24.41%',width:'6.12%',height:'6.84%'}}>
      <Image accessible={false} source={oldBasket} resizeMode="stretch" style={StyleSheet.absoluteFillObject} />
      <View style={[StyleSheet.absoluteFillObject,{backgroundColor:'rgba(8,19,56,0.52)'}]} />
    </View>
    <Animated.View style={[s.rope,{left:'32.3%',top:'10.1%',height:height*.185,
      transform:[{scaleY:progress.interpolate({inputRange:[0,1],outputRange:[1,3.62]})},{rotate:progress.interpolate({inputRange:[0,1],outputRange:['0deg','-23deg']})}]}]} />
    <Animated.View accessible={false}
      style={{position:'absolute',left:'27.05%',top:'21%',width:width*.105,height:width*.105,
        transform:[{translateX:progress.interpolate({inputRange:[0,1],outputRange:[0,swing]})},{translateY:progress.interpolate({inputRange:[0,1],outputRange:[0,distance]})},{scale:progress.interpolate({inputRange:[0,1],outputRange:[.72,1]})}]}}>
      <Image accessible={false} source={socks} resizeMode="contain" style={StyleSheet.absoluteFillObject}/>
      <View testID="tate-illuminated-year" pointerEvents="none" style={[s.basketGreeting,{opacity:!motion?1:bulbsBright?(seconds<=1?1:.92):.56}]}>
        <Text style={[s.basketLights,{fontSize:Math.max(6,width*.0105),lineHeight:Math.max(7,width*.0115)}]}>HAPPY</Text>
        <Text style={[s.basketLights,{fontSize:Math.max(8,width*.014),lineHeight:Math.max(9,width*.015)}]}>{new Date(deadline).getFullYear()}</Text>
      </View>
    </Animated.View>
    <View style={s.countdown} pointerEvents="none" testID="tate-countdown-clock">
      <Text accessibilityLiveRegion="polite" style={s.countdownNumber}>{seconds}</Text>
      <Text style={s.countdownLabel}>Tate’s sock drop</Text>
    </View>
  </View>;
}

function FireworksVideo({ withMusic, deadline, onStop, onError }) {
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
      started=true;player.muted=!withMusic;
      if (Number.isFinite(deadline)) player.currentTime=jubileeFilmOffsetSeconds(deadline);
      setReady(true);player.play();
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
  },[deadline,onError,onStop,player,withMusic]);
  return <>
    <VideoView testID="neighborhood-fireworks-video" player={player} style={s.showArtwork} contentFit="contain"
      nativeControls={false} playsInline allowsPictureInPicture={false} />
    {!ready && <Image source={still} accessible={false} style={[s.showArtwork,StyleSheet.absoluteFillObject]}
      resizeMode="contain" />}
  </>;
}

export default function NeighborhoodJubilee({ motion, withMusic, deadline, onStop, onError }) {
  const {width,height}=useWindowDimensions();
  const aspect=motion?9/16:960/864;
  const filmWidth=Math.min(920,Math.max(120,width-24),Math.max(120,height-180)*aspect);
  return <Modal animationType="none" transparent visible onRequestClose={onStop}>
    <View style={s.veil} accessibilityViewIsModal testID="neighborhood-fireworks-show">
      <View style={s.card}>
        <Text accessibilityRole="header" style={s.title}>Happy New Year, PayPlace Lane!</Text>
        <View style={[s.film,{width:filmWidth,aspectRatio:aspect}]}>
          {motion ? <FireworksVideo {...{withMusic,deadline,onStop,onError}} />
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
  countdown:{position:'absolute',left:'35.5%',top:'8%',alignItems:'center',
    backgroundColor:'#191C35E8',borderColor:'#FFE4A0',borderWidth:2,borderRadius:12,paddingHorizontal:9,paddingVertical:5},
  basketGreeting:{position:'absolute',left:'10%',right:'10%',top:'65%',alignItems:'center'},
  basketLights:{fontWeight:'900',color:'#FFF1A8',textShadowColor:'#FFBA40',textShadowOffset:{width:0,height:0},textShadowRadius:5},
  countdownNumber:{fontSize:30,fontWeight:'800',color:'#FFE4A0',fontVariant:['tabular-nums']},
  countdownLabel:{fontSize:11,fontWeight:'700',color:'#FFF4D0'},
  rope:{position:'absolute',width:1.6,backgroundColor:'#BE9D73',transformOrigin:'top'},
  veil:{flex:1,backgroundColor:'#08122BEE',justifyContent:'center',paddingHorizontal:12},
  card:{width:'100%',maxWidth:920,alignSelf:'center',alignItems:'center',gap:14,
    paddingVertical:16,borderRadius:16,backgroundColor:'#191C35'},
  title:{color:'#FFE4A0',textAlign:'center',fontSize:20,fontWeight:'800',paddingHorizontal:12},
  film:{width:'100%',aspectRatio:9/16,backgroundColor:'#0D1930'},
  showArtwork:{width:'100%',height:'100%'},
  note:{color:'#FFF4D0',textAlign:'center',fontSize:15,paddingHorizontal:12},
  button:{minHeight:44,paddingHorizontal:16,justifyContent:'center',borderRadius:10,backgroundColor:'#563E77'},
  buttonText:{color:'#FFF6E4',fontSize:15,fontWeight:'700'},
});
