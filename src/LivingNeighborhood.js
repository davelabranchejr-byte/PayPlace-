import { EncouragementSpot } from './Encouragement';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Image, Pressable, ScrollView, View, StyleSheet, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import FittedArtwork from './FittedArtwork';
import NeighborhoodJubilee, { TateBasketDrop, TatePrelude, TATE_PRELUDE_MS } from './NeighborhoodJubilee';
import { neighborhoodFireworksWindow, neighborhoodMidnight, scheduleNeighborhoodCountdown, scheduleNeighborhoodFilm, TATE_COUNTDOWN_MS } from './neighborhood-fireworks.mjs';
import { Text } from './Privacy';
import { isNeighborhoodNight, neighborhoodSeasonalCameos, neighborhoodWelcomeTheme } from './neighborhood-time.mjs';
import { daytimeCameoChance, eveningCameoChance, SMORES_DISPLAY_MS, SNOWMAN_BUILD_DISPLAY_MS, SANTA_PORTRAITS_DISPLAY_MS } from './neighborhood-street-cameos.mjs';
import { reindeerMotion, strideFrameWidth, strideFrameHeight } from './neighborhood-reindeer-gait.mjs';
import { streetEntranceBoxes } from './neighborhood-street-entrances.mjs';
import useNeighborhoodClock from './useNeighborhoodClock';
import useNeighborhoodWeather from './useNeighborhoodWeather';
import TateBasketLift from './TateBasketLift';
import NeighborhoodStreetWeather from './NeighborhoodStreetWeather';
import { laneMoon, laneWaterBands, laneWaterSparkles, laneWarmRipples, santaReflectionOpacity } from './neighborhood-night-reflections.mjs';
import { JubileeGathering, NeighborhoodCast, NeighborhoodEffects, NeighborhoodWalkers, TownLife } from './NeighborhoodWorld';
import { isNeighborhoodLeafSeason, neighborhoodResidents, neighborhoodWalkers, neighborhoodWeatherNames, seasonalNeighborhoodWeather } from './neighborhood-world.mjs';
const laneMoonArtwork = require('../assets/characters/seasonal/lane-night-moon.png');
const laneNightArtwork = require('../assets/characters/seasonal/lane-night-sky-and-lanterns.png');
const streetMap = require('../assets/characters/payplace-lane-street-map.jpg');
const day=require('../assets/characters/neighborhood-panorama-day.jpg');
const night=require('../assets/characters/neighborhood-panorama-night.jpg');
const rainyDay = require('../assets/characters/weather/rainy-day.jpg');
const rainyNight = require('../assets/characters/weather/rainy-night.jpg');
const butterfly=require('../assets/characters/monarch-butterfly.webp');
const decorations = {
  spring: require('../assets/characters/seasonal/decor-spring.png'),
  summer: require('../assets/characters/seasonal/decor-summer.png'),
  autumn: require('../assets/characters/seasonal/decor-autumn.png'),
  winter: require('../assets/characters/seasonal/decor-winter.png'),
  easter: require('../assets/characters/seasonal/decor-easter.png'),
  'independence-day': require('../assets/characters/seasonal/decor-independence-day.png'),
  halloween: require('../assets/characters/seasonal/decor-halloween.png'),
  'new-year': require('../assets/characters/seasonal/decor-new-year.png'),
};
const seasonDecor = { easter: 'spring', 'independence-day': 'summer', thanksgiving: 'autumn',
  halloween: 'autumn', 'winter-holidays': 'winter', 'new-year': 'winter' };
const holidayDecor = { 'new-year': 'new-year' };

// Light strands follow the natural branches in the approved street art, not the face.
const annieStrands = [
  [[33.4,14.8],[36.3,16.1],[39.4,17.2],[42.6,16.4],[45.7,13.9],[48.8,12.3],[51.4,12.4],[53.8,13.1]],
  [[46.4,19.7],[49.5,18.7],[52.7,16.6],[55.1,14.4],[58.0,13.0],[60.8,11.7],[63.4,10.3]],
  [[37.1,36.2],[39.1,38.1],[41.4,39.0],[43.4,39.3],[45.5,38.8],[48.3,38.0],[50.3,36.8],[52.1,34.9],[54.0,33.6],[56.1,33.4],[58.5,33.1]],
];
const annieBulbs = ['#FF574F','#FFE180','#4BE6E1','#FF81CC','#A896FF','#98F375'];

// The second layer follows painted woodwork at left, center, and right.
const porchStrands = [
  [[7.7,16.4],[9.4,18.1],[11.2,20.2],[13,22.0],[14.8,24.1],[16.6,26.0],[18.4,28.0],[20.3,30.2]], // Daddy's sloping fascia
  [[14.1,16.5],[16.6,17.2],[18.8,17.6],[21.1,18.2],[23.7,18.6],[26.4,19.0],[29.1,19.5]], // Tate's balcony railing
  [[80.9,26.6],[81.8,25.1],[82.7,23.8],[83.6,22.4],[84.6,21.3],[85.5,22.4],[86.5,23.9],[87.5,25.2],[88.5,26.5]], // Em's gable
  [[32.6,43.9],[33.4,44],[34.3,44.2],[35.2,44.4],[36.1,44.6],[37.1,44.7]], // Chapo's awning
  [[59.4,46.7],[60.4,45.4],[61.4,44.6],[62.4,44.5],[63.4,45.3],[64.3,46.9]], // Calm Garden arch
  [[89.2,47.0],[90.6,45.0],[92.0,42.9],[93.5,41.0],[94.9,39.2],[96.3,37.2]], // boutique roof trim
];
// Wreath centers measured on the 1536 × 1024 street artwork, above the door handles.
const laneWreaths = [
  ['Annie',727,528,47],
  ['Daddy',181,558,27],
  ['Tate',338,109,20],
  ['Calm',999,559,25],
  ['Boutique',1467,656,23],
];
// Physical decorations: x and ground-point y in the 1536 × 1024 art.
const yardDisplays = [
  ['tree-daddy',78,766,86,210/147,require('../assets/characters/seasonal/lane-yard-tree.png')],
  ['tree-annie',804,642,66,210/147,require('../assets/characters/seasonal/lane-yard-tree.png')],
  ['gingerbread-daddy',258,758,40,210/151,require('../assets/characters/seasonal/lane-yard-gingerbread.png')],
  ['gingerbread-chapo',576,636,34,210/151,require('../assets/characters/seasonal/lane-yard-gingerbread.png')],
  ['santa-cabaret',1116,688,45,210/131,require('../assets/characters/seasonal/lane-yard-santa.png')],
  ['reindeer-cabaret',1353,738,56,194/164,require('../assets/characters/seasonal/lane-yard-reindeer.png')],
  ['reindeer-annie',825,655,41,194/164,require('../assets/characters/seasonal/lane-yard-reindeer.png')],
];

// Coordinates trace the two display windows below the pink awnings.
const spaWindowLights = [
  [[1188,361],[1188,350],[1188,339],[1199,339],[1210,339],[1221,339],[1232,339],[1232,350],[1232,361]],
  [[1378,360],[1378,349],[1378,338],[1388,338],[1398,338],[1408,338],[1418,338],[1418,349],[1418,360]],
];
const lightStrands = [...annieStrands,...porchStrands];


function StreetChristmas({ dark, width, height }) {
  return <View testID="annie-christmas-decor" pointerEvents="none" accessible={false}
    importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFillObject}>
    {width>0 && height>0 && yardDisplays.map(([id,x,y,artWidth,imageRatio,source])=>{
      const w=artWidth*width/1536;
      const h=w*imageRatio;
      return <Image key={id} testID={`lane-yard-${id}`} {...{source}} resizeMode="contain" accessible={false}
        style={{position:'absolute',left:x*width/1536-w/2,top:y*height/1024-h,width:w,height:h,
          opacity:dark ? 0.96 : 1}} />;
    })}
    {width>0 && height>0 && laneWreaths.map(([place,x,y,size])=>{
      const w = width*size/1536;
      const h = w*146/160;
      return <Image key={place} testID={place==='Annie' ? 'annie-door-wreath' : `street-holiday-wreath-${place}`}
        source={require('../assets/characters/seasonal/annie-door-wreath.png')} resizeMode="contain" accessible={false}
        style={{position:'absolute',left:x*width/1536-w/2,top:y*height/1024-h/2,width:w,height:h}} />;
    })}
    {width>0 && height>0 && lightStrands.flatMap((strand,j)=>strand.slice(1).map(([x,y],i)=>{
      const [px,py]=strand[i];const dx=(x-px)*width/100,dy=(y-py)*height/100;
      return <View key={`wire-${j}-${i}`} style={[s.annieWire,{left:`${(px+x)/2}%`,top:`${(py+y)/2}%`,
        width:Math.hypot(dx,dy)+1,marginLeft:-Math.hypot(dx,dy)/2,transform:[{rotate:`${Math.atan2(dy,dx)}rad`}]}]} />;
    }))}
    <View testID="annie-branch-lights" pointerEvents="none" style={StyleSheet.absoluteFillObject}>
      {annieStrands.flatMap((strand,j)=>strand.map(([x,y],i)=>{
        const color=annieBulbs[(i+j*2)%annieBulbs.length];
        return <View key={`bulb-${j}-${i}`} style={[s.annieBulbHalo,{left:`${x}%`,top:`${y}%`,backgroundColor:color+'35',opacity:dark ? 1 : 0.84}]}>
          <View style={[s.annieBulb,{backgroundColor:color,shadowColor:color,shadowOpacity:dark ? 1 : 0.45}]} />
        </View>;
      }))}
    </View>
    {width>0 && height>0 && <View testID="em-spa-santa-paws-chalkboard" pointerEvents="none"
      style={[s.spaChalkboard,{left:1170*width/1536,top:378*height/1024,width:84*width/1536,height:60*height/1024}]}>
      <Text allowFontScaling={false} style={s.spaChalkLettering}>Photos with{'\n'}Santa Paws</Text>
    </View>}
    {width>0 && height>0 && <View testID="em-spa-holiday-windows" pointerEvents="none" style={StyleSheet.absoluteFillObject}>
      {spaWindowLights.map((points,i)=>{
        const w=width*18/1536,h=w*146/160;
        return <React.Fragment key={i}>
          <Image testID={`em-spa-window-wreath-${i}`}
            source={require('../assets/characters/seasonal/annie-door-wreath.png')} resizeMode="contain" accessible={false}
            style={{position:'absolute',left:(i===0?1210:1398)*width/1536-w/2,top:354*height/1024-h/2,width:w,height:h}} />
          {points.map(([x,y],j)=>{
            const color=['#FFE7AB','#FF8DB5','#B3F5C9'][j%3];
            return <View key={j} style={[s.porchLightHalo,{left:x*width/1536,top:y*height/1024,
              backgroundColor:color+'40',opacity:dark?1:0.76}]}>
              <View style={[s.porchLight,{backgroundColor:color,shadowColor:color,shadowOpacity:dark?0.9:0.35}]} />
            </View>;
          })}
        </React.Fragment>;
      })}
    </View>}
    <View testID="street-roof-lights" pointerEvents="none" style={StyleSheet.absoluteFillObject}>
      {porchStrands.flatMap((strand,j)=>strand.map(([x,y],i)=>{
        const color=j===0||j===1 ? ['#FFE7AB','#FF6D58','#8EF3AF'][(i+j)%3] : '#FFE7AB';
        return <View key={`${j}-${i}`} style={[s.porchLightHalo,{left:`${x}%`,top:`${y}%`,
          backgroundColor:color+'40',opacity:dark ? 1 : 0.73}]}>
          <View style={[s.porchLight,{backgroundColor:color,shadowColor:color,shadowOpacity:dark ? 0.9 : 0.35}]} />
        </View>;
      }))}
    </View>
  </View>;
}

function MapDecorations({ theme, dark, street, width, height }) {
  if (street && theme === 'winter-holidays') return <StreetChristmas {...{dark,width,height}} />;
  const seasonal = seasonDecor[theme] ?? theme;
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
    style={[StyleSheet.absoluteFillObject, { opacity: dark ? 0.84 : 1 }]}>
    {(street ? [[1, 79], [25, 83], [66, 83], [90, 76]] : [[3, 75], [30, 79], [50, 81], [89, 77]]).map(([left, top]) =>
      <Image key={left} source={decorations[seasonal]} resizeMode="contain" style={[s.decor, { left: `${left}%`, top: `${top}%` }]} />)}
    {seasonDecor[theme] && (street ? [8, 38, 78] : [13, 45, 87]).map(left =>
      <Image key={left} source={decorations[holidayDecor[theme] ?? theme] ?? decorations[seasonal]}
        resizeMode="contain" style={[s.decor, { left: `${left}%`, top: '75%' }]} />)}
  </View>;
}
// Anchors are normalized to the street illustration. The clear-sky pockets
// sit between the oak canopy and mountain ridge, never over the labels or homes.
const laneStars = [
  [[57.9,18.0],[60.4,15.6],[65.1,13.0],[68.2,12.3],[73.7,10.7],[80.4,8.3],[85.6,8.9],[92.7,11.5]],
  [[59.1,16.3],[63.3,15.2],[66.5,13.7],[69.3,15.1],[75.0,8.3],[78.7,11.9],[84.7,12.5],[89.5,10.2],[95.4,13.9]],
];
const laneLanterns = [[13.7,38.1],[19.5,11.7],[25.9,11.9],[42.3,49.5],[52.0,49.5],[79.7,32.8],[91.0,32.9],[75.5,54.2],[90.9,55.8]];
const laneFairyLights = [[76.0,48.7],[77.5,47.7],[79.4,46.9],[81.2,46.3],[83.3,46.1],[85.2,46.5],[87.0,47.2],[88.9,48.1]];

function LaneShimmer({ kind, points, playing, duration, delay = 0 }) {
  const lit = useRef(new Animated.Value(0.80)).current;
  useEffect(() => {
    lit.setValue(0.8);
    if (!playing) return;
    const cycle = Animated.loop(Animated.sequence([
      Animated.timing(lit, { toValue: 0.32, duration, delay, useNativeDriver: true, isInteraction: false }),
      Animated.timing(lit, { toValue: 1, duration: duration + 450, useNativeDriver: true, isInteraction: false }),
    ]));
    cycle.start();
    return () => { cycle.stop(); lit.setValue(0.8); };
  }, [delay, duration, lit, playing]);
  const stars = kind !== 'lights';
  return <Animated.View testID={`lane-night-${kind}`} pointerEvents="none" importantForAccessibility="no-hide-descendants"
    accessible={false} style={[StyleSheet.absoluteFillObject, { opacity: playing ? lit : 0.87 }]}>
    {points.map(([x,y],index) => <View key={x} style={[stars ? s.laneStar : s.laneFairy,
      { left: `${x}%`, top: `${y}%` }, stars && index % 4 === 0 && s.laneBrightStar]} />)}
  </Animated.View>;
}

// Only the painted water gets reflections. Thin, staggered bands break up
// the mirror image like moving water without adding a timer or a video.
function StreetWaterReflection({ clearSky, width, height, travel, still }) {
  if (!width || !height) return null;
  const santa = !!travel || still;
  const ripples = clearSky ? [...laneWarmRipples, ...laneWaterSparkles] : laneWarmRipples;
  const cx = width * 0.649, cy = height * 0.365, cw = width * 0.075, ch = height * 0.04;
  return <View testID={santa ? 'street-water-santa-reflection' : 'street-water-night-reflections'}
    pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
    style={StyleSheet.absoluteFillObject}>
    {!santa ? ripples.map(([x, y, span, color], index) => <View key={index}
      style={{ position:'absolute', left:cx + cw * x / 100, top:cy + ch * y / 100,
        width:cw * span / 100, height:Math.max(0.65, height * (index % 3 === 0 ? 0.0018 : 0.0011)),
        borderRadius:2, backgroundColor:color }} />)
      : laneWaterBands.map(([x,y,w,h], index) => {
        const band = width * w / 100;
        const imageWidth = cw * 0.62;
        const slide = travel ? travel.interpolate({ inputRange:[0,1], outputRange:[-imageWidth,band] }) : band * 0.23;
        return <View key={index} style={{ position:'absolute', overflow:'hidden',
          left:width*x/100, top:height*y/100, width:band, height:height*h/100 }}>
          <Animated.View style={{ position:'absolute', width:imageWidth, height:height*0.034,
            top:-height*index*0.0046, opacity:travel ? travel.interpolate(santaReflectionOpacity) : 0.27,
            transform:[{translateX:slide}] }}>
            <Image source={skyPasses.santa.source} accessible={false} resizeMode="stretch"
              style={{ width:'100%', height:'100%', transform:[{scaleY:-1}] }} />
            {index < 3 && <View style={{ position:'absolute', left:'86%', top:'49%', width:'13%',
              height:2, borderRadius:1, backgroundColor:'#FF6658CC' }} />}
          </Animated.View>
        </View>;
      })}
  </View>;
}

function StreetNightLights({ clearSky, playing }) {
  return <View testID="street-night-lights" pointerEvents="none" importantForAccessibility="no-hide-descendants"
    accessible={false} style={StyleSheet.absoluteFillObject}>
    {clearSky && <><LaneShimmer kind="stars-a" points={laneStars[0]} playing={playing} duration={2050} />
      <LaneShimmer kind="stars-b" points={laneStars[1]} playing={playing} duration={2700} delay={350} /></>}
    {laneLanterns.map(([x,y]) => <View key={x} style={[s.laneLantern, { left: `${x}%`, top: `${y}%` }]}>
      <View style={s.laneLanternMiddle} /><View style={s.laneLanternCore} />
    </View>)}
    <LaneShimmer kind="lights" points={laneFairyLights} playing={playing} duration={2300} delay={500} />
  </View>;
}

const lastStreetCameo = { evening: -Infinity, daytime: -Infinity };
const streetCameos = {
  evening: { choose:eveningCameoChance },
  daytime: { choose:daytimeCameoChance },
  snowmanBuild: { display:SNOWMAN_BUILD_DISPLAY_MS, testID:'annie-snowman-and-gifts-cameo',
    source:require('../assets/characters/annie-snowman-and-gifts-cameo.png') },
  caroling: { display:8400, testID:'annie-holiday-carolers-cameo',
    source:require('../assets/characters/annie-holiday-carolers-cameo.png') },
  smores: { display:SMORES_DISPLAY_MS, testID:'annie-smores-cameo',
    source:require('../assets/characters/annie-smores-cameo.png') },
  santaPortraits: { display:SANTA_PORTRAITS_DISPLAY_MS, testID:'santa-portraits-cameo',
    source:require('../assets/characters/santa-portraits-cameo.png') },
  frosty: { display:8000, testID:'frosty-hat-tip-cameo',
    source:require('../assets/characters/frosty-still-cameo.png'),
    activeSource:require('../assets/characters/frosty-tip-cameo.png') },
};

function StreetCameo({ kind, month, day, hour, dark, dry, snowy, eligible, motion }) {
  const [visibleKind, setVisibleKind] = useState(null);
  const [tipped, setTipped] = useState(false);
  const cameo = streetCameos[kind];
  useEffect(() => {
    if (!eligible) return;
    const result = cameo.choose({month, day, hour, night:dark, dry, snowy, now:Date.now(),
      lastOpportunity:lastStreetCameo[kind], roll:Math.random(), delayRoll:Math.random(), choiceRoll:Math.random()});
    if (!result) return;
    lastStreetCameo[kind] = result.at;
    if (result.delayMs === null) return;
    let hide;
    const selectedKind = result.kind ?? kind;
    const reveal = setTimeout(() => {
      setVisibleKind(selectedKind);
      hide = setTimeout(() => setVisibleKind(null), streetCameos[selectedKind].display);
    }, result.delayMs);
    return () => { clearTimeout(reveal); clearTimeout(hide); setVisibleKind(null); };
  }, [cameo, day, dark, dry, eligible, hour, kind, month, snowy]);
  useEffect(() => {
    if (visibleKind !== 'frosty' || !motion) return;
    const tip = setTimeout(() => setTipped(true), 1900);
    return () => { clearTimeout(tip); setTipped(false); };
  }, [motion, visibleKind]);
  if (!visibleKind || !eligible || !dry || (kind === 'evening' ? !dark : dark)) return null;
  const visibleCameo = streetCameos[visibleKind];
  return <Image testID={visibleCameo.testID} pointerEvents="none" accessible={false}
    importantForAccessibility="no-hide-descendants" resizeMode="contain"
    source={visibleCameo.activeSource && (!motion || tipped) ? visibleCameo.activeSource : visibleCameo.source}
    style={visibleKind === 'caroling' ? s.annieCarolers : visibleKind === 'smores' ? s.annieSmores : visibleKind === 'frosty' ? s.frosty : visibleKind === 'snowmanBuild' ? s.snowmanBuild : s.santaPortraits} />;
}

const lamps=[[3,32],[10.4,25],[30.6,24],[48.6,34],[65.2,31],[80.2,17],[95.4,36]];
const flies=[[19,61],[28,72],[36,51],[44,77],[54,66],[61,55],[70,76],[80,61]];
function Glow({x,y,index,playing,firefly=false}) {
  const alpha=useRef(new Animated.Value(0.6)).current;
  const drift=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    alpha.setValue(firefly?0.45:0.65);drift.setValue(0);
    if(!playing)return undefined;
    const blink=Animated.loop(Animated.sequence([
      Animated.delay(index*173),
      Animated.timing(alpha,{toValue:firefly?0.02:0.4,duration:1400+index*61,useNativeDriver:true,isInteraction:false}),
      Animated.timing(alpha,{toValue:firefly?0.95:0.85,duration:900+index*91,useNativeDriver:true,isInteraction:false}),
    ]));
    const wander=Animated.loop(Animated.sequence([
      Animated.timing(drift,{toValue:1,duration:2700+index*83,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false}),
      Animated.timing(drift,{toValue:0,duration:3100+index*71,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false}),
    ]));
    blink.start();if(firefly)wander.start();
    return ()=>{blink.stop();wander.stop();};
  },[playing,firefly,index,alpha,drift]);
  return <Animated.View testID={firefly ? 'neighborhood-firefly' : undefined} style={[s.glow,{left:`${x}%`,top:`${y}%`,opacity:alpha,
    transform:[{translateX:firefly?drift.interpolate({inputRange:[0,1],outputRange:[-5,9]}):0},
      {translateY:firefly?drift.interpolate({inputRange:[0,1],outputRange:[3,-7]}):0}]}]}>
    <View style={[s.halo,firefly&&s.flyHalo]}/>
    {firefly&&<><View style={s.wingLeft}/><View style={s.wingRight}/><View style={s.flyBody}/><View style={s.flyLight}/></>}
  </Animated.View>;
}
function Butterfly({width,index,playing}) {
  const flight=useRef(new Animated.Value(0)).current;
  const flap=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    flight.setValue(0);flap.setValue(1);
    if(!playing||!width)return undefined;
    const glide=Animated.loop(Animated.sequence([
      Animated.delay(index*2100),
      Animated.timing(flight,{toValue:1,duration:14500+index*3700,easing:Easing.linear,useNativeDriver:true,isInteraction:false}),
      Animated.delay(1100),
    ]));
    const wings=Animated.loop(Animated.sequence([
      Animated.timing(flap,{toValue:0.22,duration:170+index*35,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false}),
      Animated.timing(flap,{toValue:1,duration:200+index*30,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false}),
    ]));
    glide.start();wings.start();return ()=>{glide.stop();wings.stop();};
  },[width,index,playing,flight,flap]);
  return <Animated.View style={{position:'absolute',top:`${index?43:21}%`,left:playing?0:`${index?72:24}%`,
    transform:[{translateX:playing?flight.interpolate({inputRange:[0,1],outputRange:index?[width+35,-35]:[-35,width+35]}):0},
      {translateY:flight.interpolate({inputRange:[0,0.2,0.45,0.7,1],outputRange:[0,-9,6,-5,0]})},
      {rotate:flight.interpolate({inputRange:[0,0.3,0.7,1],outputRange:['-18deg','12deg','-10deg','16deg']})}]}}>
    <Animated.Image source={butterfly} resizeMode="contain" accessible={false}
      style={{width:index?23:29,height:index?23:29,transform:[{scaleX:flap}]}}/>
  </Animated.View>;
}
function Waterfall({ playing }) {
  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    shimmer.setValue(0);
    if (!playing) return;
    const flow = Animated.loop(Animated.sequence([
      Animated.timing(shimmer, { toValue: 1, duration: 1900, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
      Animated.timing(shimmer, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
    ]));
    flow.start();
    return () => flow.stop();
  }, [playing, shimmer]);
  return <Animated.View style={[s.water, {
    opacity: shimmer.interpolate({ inputRange: [0, 1], outputRange: [0, 0.42] }),
    transform: [{ translateY: shimmer.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) }],
  }]} />;
}

const skyPasses = {
  airplane: { wait: 4500, duration: 11000, rest: 26000, x: 0.17, y: -0.008,
    source: require('../assets/characters/cameo-airplane.png'), width: 38, height: 20 },
  'shooting-star': { wait: 7200, duration: 1050, rest: 25000, x: -0.19, y: 0.084 },
  saucer: { wait: 16000, duration: 4200, rest: 54000, x: 0.23, y: -0.035 },
  santa: { wait: 1500, duration: 7600, rest: 24000, x: 0.30, y: -0.035,
    source: require('../assets/characters/cameo-santa.png'), width: 102, height: 34 },
  witches: { wait: 10500, duration: 5200, rest: 36500, x: -0.24, y: 0.033,
    source: require('../assets/characters/cameo-witches.png'), width: 49, height: 28 },
  cashper: { wait: 18500, duration: 5000, rest: 53000, x: 0.16, y: -0.052,
    source: require('../assets/characters/cameo-cashper.png'), width: 28, height: 32, bob: 4 },
  bunny: { wait: 8500, duration: 5300, rest: 37500, x: 0.15, y: 0,
    source: require('../assets/characters/cameo-bunny.png'), width: 35, height: 34, bob: 6 },
  turkey: { wait: 9000, duration: 5400, rest: 38000, x: 0.11, y: 0.012,
    source: require('../assets/characters/cameo-turkey.png'), width: 35, height: 35, bob: 2 },
};

const strideArtwork = require('../assets/characters/santa-reindeer-stride.png');
const sleighArtwork = require('../assets/characters/santa-sleigh-layer.png');

function SantaFlight({ travel }) {
  return <View pointerEvents="none" accessible={false} testID="santa-articulated-flight" style={s.santaFlight}>
    <View style={s.santaReins} />
    {reindeerMotion.map((deer, index) => (
      <Animated.View key={deer.phase} testID={deer.lead ? 'rudolph-red-nose' : `santa-reindeer-${index}`}
        style={[s.santaDeer, { left: deer.left, top: deer.top,
          transform: [{ translateY: travel.interpolate(deer.liftCurve) }] }]}>
        <Animated.View style={{ width: strideFrameWidth * 6, height: strideFrameHeight,
          transform: [{ translateX: travel.interpolate(deer.poses) }] }}>
          <Image source={strideArtwork} resizeMode="stretch" accessible={false}
            style={{ width: strideFrameWidth * 6, height: strideFrameHeight }} />
        </Animated.View>
        {deer.lead && <View style={s.rudolphEmberHalo}><View style={s.rudolphEmber} /></View>}
      </Animated.View>
    ))}
    <Image source={sleighArtwork} resizeMode="contain" accessible={false} style={s.santaSleigh} />
  </View>;
}

function ScenePass({ kind, width, height, reflect }) {
  const travel = useRef(new Animated.Value(0)).current;
  const flight = skyPasses[kind];
  useEffect(() => {
    const pass = Animated.loop(Animated.sequence([
      Animated.delay(flight.wait),
      Animated.timing(travel, {
        toValue: 1, duration: flight.duration, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
      }),
      Animated.delay(flight.rest),
    ]), { resetBeforeIteration: true });
    pass.start();
    return () => pass.stop();
  }, [flight, travel]);

  const rise = width * flight.y;
  const vertical = flight.bob ? travel.interpolate({
    inputRange: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1],
    outputRange: Array.from({ length: 9 }, (_, step) => rise * step / 8 - (step % 2 ? flight.bob : 0)),
  }) : travel.interpolate({ inputRange: [0, 1], outputRange: [0, rise] });
  return <>{reflect && kind === 'santa' && <StreetWaterReflection {...{ width, height, travel }} />}
  <Animated.View testID={`neighborhood-${kind}`}
    style={[s.skyPass, s[kind], {
      opacity: travel.interpolate({ inputRange: [0, 0.2, 0.73, 1], outputRange: [0, 0.92, 0.92, 0] }),
      transform: [
        { translateX: travel.interpolate({ inputRange: [0, 1], outputRange: [0, width * flight.x] }) },
        { translateY: vertical },
      ],
    }]}>
    {kind === 'santa' ? <SantaFlight travel={travel} /> : flight.source && <Image source={flight.source} resizeMode="contain" accessible={false}
      style={{ width: flight.width, height: flight.height }} />}
    {kind === 'shooting-star' && <View style={s.star}>
      <View style={s.starHead} />
      <View style={s.starTrail} />
      <View style={s.starTail} />
    </View>}
    {kind === 'saucer' && <View style={s.saucerShape}>
      <View style={s.saucerDome} />
      <View style={s.saucerRim}>
        {[0, 1, 2].map(light => <View key={light} style={s.saucerLight} />)}
      </View>
    </View>}
  </Animated.View></>;
}

const landmarks = [
  { id: 'Lighthouse', label: 'Visit Wyatt and Tomas’s Lighthouse', caption: 'Wyatt & Tomas’s Lighthouse', x: 55, y: 70 },
  { id: 'Billiam', label: 'Tap the mailbox to visit Billiam', caption: 'Billiam’s Mailbox', x: 26, y: 84 },
  { id: 'Calm', label: 'Tap the bridge to visit Calm Garden', caption: 'Calm Garden', x: 54, y: 91 },
];

const treehouses = [
  { id: 'Westley', caption: 'Westley’s Den', x: 8, y: 64 },
  { id: 'Tate', caption: 'Tate’s Hangout', x: 22, y: 39 },
  { id: 'Chapo', caption: 'Chapo’s Kitchen', x: 71, y: 58 },
  { id: 'Annie', caption: 'Annie’s House' },
  { id: 'Bobbie', caption: 'Bobbie’s Boutique', x: 93, y: 73 },
  { id: 'Cabaret', caption: 'Bobbie’s Cabaret', x: 80.5, y: 86 },
  { id: 'Daddy', caption: 'Daddy’s House', x: 39, y: 81 },
];
const spa = { id: 'Spa', caption: 'Em’s Pet Spa', x: 66.5, y: 86 };
// Anchor the base to the distant lake, behind the bridge in both panoramas.
function LakeLighthouse({ night, unread, animate, street }) {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!unread || !animate) return;
    const cycle = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 0.35, duration: 1400, useNativeDriver: true, isInteraction: false }),
      Animated.timing(pulse, { toValue: 1, duration: 1400, useNativeDriver: true, isInteraction: false }),
    ]));
    cycle.start();
    return () => { cycle.stop(); pulse.setValue(1); };
  }, [unread, animate, pulse]);

  return <View pointerEvents="none" accessible={false} style={[s.islet, street && s.streetIslet]}>
      {(night || unread) && <Animated.View testID="lighthouse-beacon"
        style={[s.beam, { opacity: unread && animate ? pulse : 1 }]}>
        <Image source={require('../assets/characters/lighthouse-lantern-beam.png')}
          resizeMode="stretch" accessible={false} style={s.tower} />
      </Animated.View>}
      {!street && <Image source={require('../assets/characters/lighthouse-islet.webp')} style={s.tower} resizeMode="contain" accessible={false} />}
    </View>;
}

export function NeighborhoodTownLife({ weatherZip, weather, onWeatherZip, onOpen }) {
  const now = useNeighborhoodClock();
  return <TownLife residents={neighborhoodResidents(now)} zip={weatherZip} weather={weather}
    weatherKind={weather?.kind || seasonalNeighborhoodWeather(now)} leaves={isNeighborhoodLeafSeason(now)}
    onOpen={onOpen} onWeatherZip={onWeatherZip} />;
}

let lastCelebratedMidnight = null;

function LivingNeighborhoodScene({ reduceAnimation = false, paused = false, onOpen, weatherZip, sharedWeather, showTreehouses = false, mapOnly = false, lighthouseUnread = false, onMeet, onMapFailure }) {
  const { width: windowWidth } = useWindowDimensions();
  const now = useNeighborhoodClock();
  const localWeather = useNeighborhoodWeather(mapOnly ? undefined : weatherZip);
  const weather = mapOnly ? sharedWeather : localWeather;
  const weatherKind = weather?.kind || seasonalNeighborhoodWeather(now);
  const leaves = isNeighborhoodLeafSeason(now);
  const residents = neighborhoodResidents(now);
  const [reduce,setReduce]=useState(true);
  const [active,setActive]=useState(AppState.currentState==='active');
  const [jubilee,setJubilee]=useState(null);
  const [jubileeMusic,setJubileeMusic]=useState(true);
  const musicPreference=useRef(true);
  musicPreference.current=jubileeMusic;
  const [jubileeError,setJubileeError]=useState(false);
  const stopJubilee=useCallback(()=>setJubilee(null),[]);
  const failJubilee=useCallback(()=>{setJubileeError(true);stopJubilee();},[stopJubilee]);
  const startJubilee=useCallback((music,target=null)=>{
    setJubileeError(false);
    if (!reduce) {
      if (target!==null) lastCelebratedMidnight=target;
      setJubilee({stage:'film',music,deadline:target,live:target!==null});
      return;
    }
    const deadline=target??(Date.now()+TATE_COUNTDOWN_MS+TATE_PRELUDE_MS);
    setJubilee({stage:target===null?'prelude':'basket',music,deadline,live:target!==null});
  },[reduce]);
  const scroll = useRef(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const offset = useRef(0);
  const panEdgesRef = useRef(3);
  const [panEdges, setPanEdges] = useState(3);
  const [{ width, height }, setBounds] = useState({ width: 0, height: 0 });
  useEffect(()=>{
    let mounted=true;
    AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(mounted)setReduce(value);}).catch(()=>{});
    const motion=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduce);
    const app=AppState.addEventListener('change',state=>setActive(state==='active'));
    return ()=>{mounted=false;motion.remove();app.remove();};
  },[]);
  const dark=isNeighborhoodNight(now);
  const month = now.getMonth();
  const showFireflies = dark && month >= 2 && month <= 10 && weatherKind !== 'snow' && weatherKind !== 'rain';
  const raining = weatherKind === 'rain';
  const panorama = mapOnly ? streetMap : raining ? (dark ? rainyNight : rainyDay) : (dark ? night : day);
  const theme = neighborhoodWelcomeTheme(now);
  const hour = now.getHours();
  const lateNight = dark && (hour >= 23 || hour < 5);
  const seasonalCameos = neighborhoodSeasonalCameos(now, dark);
  const walkers = neighborhoodWalkers(residents, now);
  const jubileeWindow = neighborhoodFireworksWindow(now, dark);
  const jubileeAllowed = mapOnly && active && !paused && !reduceAnimation;
  const midnight = jubileeAllowed && jubileeWindow === 'midnight' ? neighborhoodMidnight(now) : null;
  useEffect(()=>{
    if(!jubileeAllowed)stopJubilee();
  },[jubileeAllowed,stopJubilee]);
  useEffect(()=>{
    if(midnight===null)return;
    const schedule=reduce?scheduleNeighborhoodCountdown:scheduleNeighborhoodFilm;
    return schedule(midnight, timestamp=>{
      if(AppState.currentState!=='active'||lastCelebratedMidnight===timestamp)return;
      startJubilee(musicPreference.current,timestamp);
    }, {now:Date.now,schedule:setTimeout,cancel:clearTimeout});
  },[midnight,reduce,startJubilee]);
  useEffect(()=>{
    if(midnight===null||!reduce)return;
    const start=midnight-TATE_COUNTDOWN_MS-TATE_PRELUDE_MS;
    const now=Date.now();
    if(now>=midnight-TATE_COUNTDOWN_MS)return;
    const timer=setTimeout(()=>{
      if(AppState.currentState!=='active'||lastCelebratedMidnight===midnight||Date.now()>=midnight-TATE_COUNTDOWN_MS)return;
      setJubilee(value=>value?.stage==='basket'||value?.stage==='fireworks'?value:
        {stage:'prelude',music:musicPreference.current,deadline:midnight,live:true});
    },Math.max(0,start-now));
    return ()=>clearTimeout(timer);
  },[midnight,reduce]);
  useEffect(()=>{
    if(!jubileeAllowed||jubilee?.stage!=='prelude')return;
    const deadline=jubilee.deadline;
    const later=setTimeout(()=>setJubilee(value=>value?.stage==='prelude'&&value.deadline===deadline?{...value,stage:'basket'}:value),Math.max(0,deadline-TATE_COUNTDOWN_MS-Date.now()));
    return ()=>clearTimeout(later);
  },[jubileeAllowed,jubilee?.stage,jubilee?.deadline]);
  useEffect(()=>{
    if(!jubileeAllowed||jubilee?.stage!=='basket')return;
    const deadline=jubilee.deadline;
    const later=setTimeout(()=>{
      if(AppState.currentState!=='active')return;
      if(jubilee.live)lastCelebratedMidnight=deadline;
      setJubilee(value=>value?.stage==='basket'&&value.deadline===deadline?{...value,stage:'fireworks'}:value);
    },Math.max(0,deadline-Date.now()));
    return ()=>clearTimeout(later);
  },[jubilee?.stage,jubilee?.deadline,jubilee?.live,jubileeAllowed]);
  const playing=active&&!reduce&&!reduceAnimation&&!paused&&!jubilee;
  // Leave room for the 44-point map targets, without tying artwork size to text settings.
  const sceneWidth = mapOnly
    ? Math.max(viewportWidth || windowWidth, 960)
    : Math.max(viewportWidth, Math.min(viewportWidth * 1.85, 960));
  const aspect = mapOnly ? 1.5 : 3;
  const scrollEnd = Math.max(0, sceneWidth - viewportWidth);
  useEffect(() => {
    if (!mapOnly) return;
    // On a narrow phone, start where Annie and Billiam can both be seen.
    const focus = lighthouseUnread ? 0.671 : 0.526;
    const x = Math.max(0, Math.min(scrollEnd, sceneWidth * focus - viewportWidth / 2));
    const frame = setTimeout(() => scroll.current?.scrollTo({ x, animated: false }), 0);
    return () => clearTimeout(frame);
  }, [mapOnly, lighthouseUnread, scrollEnd, sceneWidth, viewportWidth]);
  useEffect(()=>{
    if(jubileeAllowed&&jubilee?.stage==='basket'&&viewportWidth>0){
      scroll.current?.scrollTo({x:Math.max(0,Math.min(scrollEnd,sceneWidth*.42-viewportWidth/2)),animated:false});
    }
  },[jubilee?.stage,jubileeAllowed,sceneWidth,scrollEnd,viewportWidth]);
  // Full-screen map has no pan buttons, so native scrolling needs no JS event.
  // The compact view tracks position without rendering until a button changes.
  const updatePanEdges = x => {
    const clamped = Math.max(0, Math.min(scrollEnd, x));
    offset.current = clamped;
    const nextEdges = (clamped < 1 ? 1 : 0) | (clamped >= scrollEnd - 1 ? 2 : 0);
    if (panEdgesRef.current !== nextEdges) {
      panEdgesRef.current = nextEdges;
      setPanEdges(nextEdges);
    }
  };
  useEffect(() => {
    if (!mapOnly) updatePanEdges(offset.current);
  }, [mapOnly, scrollEnd]);
  const move = direction => scroll.current?.scrollTo({
    x: Math.max(0, Math.min(scrollEnd, offset.current + direction * viewportWidth * 0.55)),
    animated: !reduce && !reduceAnimation,
  });
  const timeDescription = raining ? (dark ? 'Rain on the lantern-lit neighborhood.' : 'Rain on the neighborhood stone paths.') : dark ? (showFireflies ? 'PayPlace at night with lanterns and fireflies.' : 'PayPlace at night with lanterns.') : 'PayPlace by day with butterflies.';
  const santaVisible = active && !paused && !reduceAnimation && seasonalCameos.includes('santa');
  const description = `${mapOnly ? (dark ? 'PayPlace Lane after dark, with glowing lanterns and lights. Swipe to explore and tap doors or signs.' : 'PayPlace Lane. Swipe to explore and tap doors or signs.') : timeDescription} ${neighborhoodWeatherNames[weatherKind]}${weather?.label ? ` in ${weather.label}` : ''}.${mapOnly && theme === 'winter-holidays' ? ' Em’s Pet Spa sign reads: Photos with Santa Paws.' : ''}${santaVisible ? ' Santa’s sleigh is in the night sky, led by Rudolph.' : ''}`;
  const [lighthouse, ...otherLandmarks] = landmarks;
  const destinations = showTreehouses ? [lighthouse, spa, ...otherLandmarks, ...treehouses] : landmarks;
  return <>
  <View style={[s.viewport, mapOnly && { borderRadius: 0, height: sceneWidth / aspect }]}
    onLayout={({ nativeEvent: { layout } }) => setViewportWidth(previous => previous === layout.width ? previous : layout.width)} testID="neighborhood-panorama-viewport">
  <ScrollView ref={scroll} horizontal nestedScrollEnabled directionalLockEnabled showsHorizontalScrollIndicator={false}
    scrollEnabled={scrollEnd > 0} contentContainerStyle={mapOnly ? s.mapCenter : undefined}
    accessibilityLabel={description}
    scrollEventThrottle={mapOnly ? undefined : 32}
    onScroll={mapOnly ? undefined : event => updatePanEdges(event.nativeEvent.contentOffset.x)}
    testID="neighborhood-panorama-scroll">
  <FittedArtwork accessible={false} source={panorama} style={[s.scene, sceneWidth > 0 && { width: sceneWidth }]} aspectRatio={aspect} testID="neighborhood-panorama-artwork" onImageError={onMapFailure} onLayout={({ nativeEvent: { layout } }) => setBounds(previous => previous.width === layout.width && previous.height === layout.height
      ? previous : { width: layout.width, height: layout.height })}
    accessibilityLabel={description}>
    {mapOnly && dark && <View testID="street-night-tone" pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFillObject, s.streetNight]} />}
    {mapOnly && dark && <>
      <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
        style={StyleSheet.absoluteFillObject}>
        <Image source={laneNightArtwork} style={s.streetNightArtwork} resizeMode="stretch" fadeDuration={0} />
        {!raining && weatherKind !== 'snow' && <Image testID="street-night-moon" source={laneMoonArtwork}
          style={[s.streetNightArtwork, {left:`${laneMoon[0] - 3.125}%`, top:`${laneMoon[1]-4.06}%`,width:'6.25%',height:'8.75%'}]}
          resizeMode="stretch" fadeDuration={0} />}
      </View>
      <StreetWaterReflection clearSky={!raining && weatherKind !== 'snow'} {...{width,height}} />
    </>}
    {mapOnly && <NeighborhoodStreetWeather kind={weatherKind} locality={weather?.label || 'seasonal'}
      timestamp={now.getTime()} {...{dark, width, height}} />}
    {mapOnly && <MapDecorations theme={theme} dark={dark} width={width} height={height} street />}
    <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFillObject}>
      {!mapOnly && <Waterfall playing={playing} />}
      {playing && width > 0 && <>
        {!raining && <ScenePass key={dark ? 'night' : 'day'} kind={dark ? 'shooting-star' : 'airplane'} width={width} />}
        {lateNight && <ScenePass kind="saucer" width={width} />}
        {seasonalCameos.map(kind => <ScenePass key={kind} kind={kind} {...{width,height}} reflect={mapOnly && dark && !raining && weatherKind !== 'snow'} />)}
      </>}
      {mapOnly && santaVisible && reduce && !raining && weatherKind !== 'snow' &&
        <StreetWaterReflection {...{width,height}} still />}
      {santaVisible && reduce && width > 0 && <View testID="neighborhood-santa-still" style={[s.skyPass, s.santa]}>
        <Image testID="rudolph-red-nose" source={skyPasses.santa.source} accessible={false} resizeMode="contain"
          style={{width: skyPasses.santa.width, height: skyPasses.santa.height}} />
      </View>}
      {dark?<>
        {mapOnly ? <StreetNightLights clearSky={!raining && weatherKind !== 'snow'} playing={playing} />
          : lamps.map(([x,y],index)=><Glow key={`lamp-${index}`} x={x} y={y} index={index} playing={playing}/>)}
        {showFireflies && flies.map(([x,y],index)=><Glow key={`fly-${index}`} x={x} y={y} index={index} playing={playing} firefly/>)}
      </>:!raining && [0,1].map(index=><Butterfly key={index} index={index} width={width} playing={playing}/>)}
      <NeighborhoodEffects weather={weatherKind} street={mapOnly} {...{leaves, dark, playing, width, height}} />
    </View>
    {mapOnly && (dark ? ['evening'] : ['daytime']).map(kind =>
      <StreetCameo key={kind} kind={kind} month={now.getMonth()} day={now.getDate()} hour={hour} dark={dark}
        dry={weatherKind !== 'rain' && (kind === 'daytime' || weatherKind !== 'snow')}
        snowy={weatherKind === 'snow'} eligible={active && !paused && !jubilee && width > 0} motion={playing} />)}
    {jubileeAllowed && jubilee?.stage==='basket' && <JubileeGathering {...{width,height}} motion={!reduce} deadline={jubilee.deadline}/>}
    {jubileeAllowed && jubilee?.stage==='basket' && width>0 && height>0 && <TateBasketDrop {...{width,height}} motion={!reduce} deadline={jubilee.deadline}/>}
    <LakeLighthouse night={dark} unread={lighthouseUnread} animate={playing} street={mapOnly} />
    <EncouragementSpot place="town" style={mapOnly ? { left: '69%', top: '72%' } : { left: '73%' }} />
    <NeighborhoodWalkers {...{ walkers, playing, width, height, onMeet, raining }} street={mapOnly} />
    {mapOnly && onOpen && <TateBasketLift {...{width,height,dark,onOpen}}
      enabled={active && !paused && !jubilee} motion={!reduce && !reduceAnimation} />}
    {onOpen && destinations.map(({ id, caption, label, x, y }, index) => {
      const unread = id === 'Lighthouse' && lighthouseUnread;
      if (mapOnly) {
        return streetEntranceBoxes(id, sceneWidth, sceneWidth / aspect).map((box, entrance) => (
          <Pressable key={`${id}-${entrance}`} testID={entrance ? `map-entrance-${id}-${entrance}` : `map-pin-${id}`}
            accessible={entrance === 0} importantForAccessibility={entrance ? 'no' : 'auto'} accessibilityRole="button"
            accessibilityLabel={entrance ? undefined : id === 'Calm' ? 'Visit Calm Garden from the map' : label || `Visit ${caption} from the map`}
            accessibilityHint={entrance ? undefined : id === 'Annie' ? 'Enter through the red door in her trunk' : unread ? 'New message from Wyatt and Tomas' : undefined}
            onPress={() => onOpen(id)} style={({ pressed }) => [s.streetTarget, box, pressed && s.streetPressed]}>
            {unread && !entrance ? <View pointerEvents="none" accessible={false} style={s.unreadDot} /> : null}
          </Pressable>
        ));
      }
      if (id === 'Annie') return <Pressable key={id} testID="map-pin-Annie"
        accessibilityRole="button" accessibilityLabel="Visit Annie’s House from the map"
        accessibilityHint="Enter through the red door in her trunk"
        onPress={() => onOpen(id)} style={s.annieTarget}>
        <Image testID="map-annie-oak" accessible={false} resizeMode="contain"
          source={require('../assets/characters/town-annie-oak.png')}
          style={[s.annieOak, dark && s.annieNight]} />
        <View pointerEvents="none" style={s.annieMarker}><LocationNumber id={id} index={index} /></View>
      </Pressable>;
      return <Pressable key={id} testID={`map-pin-${id}`} accessibilityRole="button"
        accessibilityLabel={label || `Visit ${caption} from the map`}
        accessibilityHint={unread ? 'New message from Wyatt and Tomas' : undefined}
        onPress={() => onOpen(id)}
        style={[s.pinTarget, { left: `${x}%`, top: `${y}%` }]}>
        <LocationNumber id={id} index={index} unread={unread} />
      </Pressable>;
    })}
  </FittedArtwork>
  </ScrollView>
  </View>
  {jubileeAllowed && jubilee?.stage==='prelude' && <TatePrelude deadline={jubilee.deadline} onStop={stopJubilee} motion={!reduce}/>}
  {jubileeAllowed && (jubilee?.stage==='fireworks'||jubilee?.stage==='film') &&
    <NeighborhoodJubilee motion={!reduce} withMusic={jubilee.music} deadline={jubilee.stage==='film'?jubilee.deadline:null} onStop={stopJubilee} onError={failJubilee} />}
  {jubileeAllowed && jubileeWindow && <View style={s.jubileeControls}>
    <Text style={s.jubileeHint}>{jubileeWindow==='midnight'
      ? 'The New Year show begins fifteen seconds before midnight. Keep the map open.' : 'Happy New Year from PayPlace Lane.'}</Text>
    {!reduce && <Pressable accessibilityRole="switch" accessibilityState={{checked:jubileeMusic}}
      accessibilityLabel="New Year fireworks music" onPress={()=>setJubileeMusic(value=>!value)} style={s.jubileeButton}>
      <Text style={s.jubileeLabel}>{jubileeMusic?'Fireworks music: on':'Fireworks music: off'}</Text>
    </Pressable>}
    {jubileeWindow==='replay' && <Pressable accessibilityRole="button" testID="neighborhood-fireworks-replay"
      onPress={()=>startJubilee(jubileeMusic)} style={s.jubileeButton}>
      <Text style={s.jubileeLabel}>Replay Tate’s countdown and fireworks</Text>
    </Pressable>}
    {jubileeError && <Text style={s.jubileeHint} accessibilityLiveRegion="polite">The fireworks couldn’t play. You can retry before dawn.</Text>}
  </View>}
  {mapOnly && onMeet && onOpen && <NeighborhoodCast {...{residents, onMeet, onOpen}} />}
  {!mapOnly && onOpen && <View style={s.mapKey} testID="neighborhood-map-key">
    <Text accessibilityRole="header" style={s.keyTitle}>Places to visit</Text>
    <View style={s.keyList}>
      {destinations.map(({ id, caption }, index) => {
        const unread = id === 'Lighthouse' && lighthouseUnread;
        return <Pressable key={id} testID={`map-place-${id}`} accessibilityRole="button"
          accessibilityLabel={`Visit ${caption}`}
          accessibilityHint={unread ? 'New message from Wyatt and Tomas' : undefined}
          onPress={() => onOpen(id)}
          style={[s.keyItem, id === 'Spa' && s.spaKey]}>
          <LocationNumber id={id} index={index} unread={unread} />
          <Text style={s.keyLabel}>{caption}</Text>
        </Pressable>;
      })}
    </View>
  </View>}
  {!mapOnly && <View style={s.mapControls}>
    <Text style={s.hint}>{neighborhoodWeatherNames[weatherKind]}{scrollEnd > 1 ? ' · Swipe to explore' : ''}</Text>
    {scrollEnd > 1 && <View style={s.arrows}>
      <PanButton direction="left" disabled={!!(panEdges & 1)} onPress={() => move(-1)} />
      <PanButton direction="right" disabled={!!(panEdges & 2)} onPress={() => move(1)} />
    </View>}
  </View>}
  </>;
}

// Only the map subtree is recovered; financial data and surrounding navigation
// remain mounted. The named entrances still work if artwork cannot load.
export default class LivingNeighborhood extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  fail = () => this.setState({failed: true});
  retry = () => this.setState({failed: false});
  render() {
    if (!this.state.failed) return <LivingNeighborhoodScene {...this.props} onMapFailure={this.fail} />;
    const destinations = this.props.showTreehouses
      ? [landmarks[0], spa, ...landmarks.slice(1), ...treehouses]
      : landmarks;
    return <View testID="neighborhood-recovery" style={s.recovery}>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={s.recoveryHeading}>The neighborhood couldn’t load.</Text>
      <Text style={s.recoveryText}>Your places are still here. Try the map again or visit a neighbor directly.</Text>
      <Pressable testID="neighborhood-map-retry" accessibilityRole="button" onPress={this.retry}
        style={s.recoveryButton}><Text style={s.recoveryLabel}>Retry map</Text></Pressable>
      {this.props.onOpen && destinations.map(({id,caption}) =>
        <Pressable key={id} testID={`map-recovery-${id}`} accessibilityRole="button"
          accessibilityLabel={`Visit ${caption}`} onPress={()=>this.props.onOpen(id)} style={s.recoveryButton}>
          <Text style={s.recoveryLabel}>{caption}</Text>
        </Pressable>)}
    </View>;
  }
}

function LocationNumber({ id, index, unread }) {
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={[s.pin, id === 'Spa' && s.spaPin]}>
    <Text allowFontScaling={false} style={[s.pinNumber, id === 'Spa' && s.spaNumber]}>{index + 1}</Text>
    {unread && <View style={s.unreadDot} />}
  </View>;
}

function PanButton({ direction, disabled, onPress }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`Pan neighborhood ${direction}`}
    accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[s.arrow, disabled && s.arrowDisabled]}>
    <Ionicons name={`chevron-${direction}`} size={21} color="#4F2676" accessible={false} />
  </Pressable>;
}

const s=StyleSheet.create({
  recovery:{padding:16,gap:8,backgroundColor:'#FFF8EA'},
  recoveryHeading:{fontSize:20,fontWeight:'800',color:'#4F2676'},
  recoveryText:{fontSize:15,color:'#41535A'},
  recoveryButton:{minHeight:44,justifyContent:'center',paddingHorizontal:12,borderRadius:10,backgroundColor:'#E1D0F3'},
  recoveryLabel:{fontWeight:'800',color:'#35214B'},
  viewport: { borderRadius: 18, overflow: 'hidden', backgroundColor: '#173C50' },
  islet: { position: 'absolute', left: '47.6%', top: '54.9%', width: '5%', aspectRatio: 219 / 240 },
  streetIslet: { left: '65.0%', top: '19.1%', width: '3.9%' },
  streetNightArtwork: { position:'absolute', left:0, top:0, width:'100%', height:'100%' },
  streetNight: { backgroundColor: 'rgba(8,19,56,0.24)' },
  // At the base of Annie's trunk, in front of the steps; entrances stay tappable.
  snowmanBuild: { position: 'absolute', left: '36.5%', top: '60%', width: '19%', aspectRatio: 1.77 },
  frosty: { position: 'absolute', left: '35%', top: '60%', width: '8%', aspectRatio: 0.75 },
  santaPortraits: { position: 'absolute', left: '37.8%', top: '64%', width: '20%', aspectRatio: 1.65 },
  annieCarolers: { position: 'absolute', left: '37%', top: '63%', width: '19%', aspectRatio: 1.7 },
  annieSmores: { position: 'absolute', left: '60%', top: '60%', width: '14%', aspectRatio: 1.7 },
  laneStar: { position: 'absolute', width: 1.8, height: 1.8, borderRadius: 2, backgroundColor: '#F0F7FF',
    marginLeft: -1, marginTop: -1, shadowColor: '#B9DAFF', shadowOpacity: 0.90, shadowRadius: 3, shadowOffset: {width:0,height:0} },
  laneBrightStar: { width: 3, height: 3 },
  laneFairy: { position: 'absolute', width: 3, height: 3, borderRadius: 2, marginLeft: -1.5, marginTop: -1.5,
    backgroundColor: '#FFF4CB', shadowColor: '#FFCB6F', shadowOpacity: 1, shadowRadius: 5, shadowOffset: {width:0,height:0} },
  laneLantern: { position:'absolute', width:24, height:24, borderRadius:12, marginLeft:-12, marginTop:-12,
    backgroundColor:'#FFC06433', justifyContent:'center', alignItems:'center' },
  laneLanternMiddle: { position:'absolute', width:14, height:14, borderRadius:7, backgroundColor:'#FFDB8655' },
  laneLanternCore: { width:6, height:6, borderRadius:3, backgroundColor:'#FFF1C9',
    shadowColor:'#FFD27B', shadowOpacity:1, shadowRadius:7, shadowOffset:{width:0,height:0} },
  streetTarget: { position:'absolute' },
  spaChalkboard:{position:'absolute',backgroundColor:'#29332D',borderColor:'#9D754E',borderWidth:2,
    borderBottomWidth:4,borderRadius:2,alignItems:'center',justifyContent:'center',transform:[{rotate:'-4deg'}]},
  spaChalkLettering:{color:'#FFF1D7',fontSize:8.5,lineHeight:10,fontWeight:'700',textAlign:'center',fontStyle:'italic'},
  annieWire: { position:'absolute', height:1.1, backgroundColor:'#24362BB0' },
  annieBulbHalo:{position:'absolute',width:10,height:10,borderRadius:5,marginLeft:-5,marginTop:-5,
    justifyContent:'center',alignItems:'center'},
  annieBulb:{width:4,height:5,borderRadius:3,borderWidth:0.6,borderColor:'#FFF0BA',shadowRadius:4,
    shadowOffset:{width:0,height:0}},
  porchLightHalo:{position:'absolute',width:7,height:7,borderRadius:4,marginLeft:-3.5,marginTop:-3.5,
    justifyContent:'center',alignItems:'center'},
  porchLight:{width:3,height:4,borderRadius:2,shadowRadius:3,shadowOffset:{width:0,height:0}},
  streetPressed: { borderColor: '#FFE4A1', borderWidth: 2, borderRadius: 14, backgroundColor: '#FFE4A14D' },
  tower: { width: '100%', height: '100%' },
  // Align the beam texture's origin (515, 44) with the glass at (92, 57)
  // in the 219 × 240 islet artwork. The painted lantern sits in front of it.
  beam: { position: 'absolute', left: '-193.15%', top: '5.417%', width: '314.16%', height: '50%' },
  // The house is the red door in Annie’s trunk. Keep her rooted in the
  // clearing immediately left of the mailbox in all four panoramas.
  annieTarget: { position: 'absolute', left: '14.4%', bottom: '6%', width: '8.6%', height: '39%',
    minWidth: 44, minHeight: 44 },
  annieOak: { width: '100%', height: '100%' },
  annieNight: { opacity: 0.94 },
  annieMarker: { position: 'absolute', right: 0, bottom: 0 },
  pinTarget: { position: 'absolute', width: 44, minHeight: 44, marginLeft: -22, marginTop: -22,
    justifyContent: 'center', alignItems: 'center' },
  pin: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: '#FFE4A1',
    backgroundColor: '#173C50', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  pinNumber: { color: '#FFFFFF', fontSize: 11, lineHeight: 14, fontWeight: '900', textAlign: 'center' },
  spaPin: { borderColor: '#A52167', backgroundColor: '#FFE0F0' },
  spaNumber: { color: '#64163E' },
  unreadDot: { position: 'absolute', right: -3, top: -3, width: 9, height: 9, borderRadius: 5,
    borderWidth: 1, borderColor: '#49321F', backgroundColor: '#FFE083' },
  mapKey: { backgroundColor: '#FFF8EA', paddingHorizontal: 12, paddingVertical: 10 },
  keyTitle: { color: '#173C50', fontSize: 16, fontWeight: '900', marginBottom: 6 },
  keyList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  keyItem: { minHeight: 44, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: 10, borderWidth: 1, borderColor: '#D5C7AC', backgroundColor: '#FFFCF5', paddingHorizontal: 8, paddingVertical: 5 },
  spaKey: { borderColor: '#A52167', backgroundColor: '#FFF1F7' },
  keyLabel: { flexShrink: 1, color: '#173C50', fontSize: 13, fontWeight: '700' },
  jubileeControls:{padding:12,gap:7,backgroundColor:'#FFF8EA'},
  jubileeHint:{color:'#173C50',fontSize:14,fontWeight:'700'},
  jubileeButton:{minHeight:44,alignSelf:'flex-start',justifyContent:'center',paddingHorizontal:12,borderRadius:10,backgroundColor:'#3D2A58'},
  jubileeLabel:{color:'#FFF8EA',fontSize:14,fontWeight:'800'},
  mapCenter: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  scene: { backgroundColor: '#173C50' },
  decor: { position: 'absolute', width: '9%', height: '24%' },
  mapControls: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 5, marginBottom: 10 },
  arrows: { flexDirection: 'row', gap: 6 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14,
    backgroundColor: '#E9D4FF', borderWidth: 1, borderColor: '#9E75C1' },
  arrowDisabled: { opacity: 0.42 },
  water: { position: 'absolute', left: '49.5%', top: '72%', width: '9%', height: '3.5%', borderRadius: 6, backgroundColor: '#C9F4FF' },
  hint: { flex: 1, fontSize: 13, color: '#34465E' },
  skyPass: { position: 'absolute' },
  airplane: { left: '47%', top: '22%' },
  'shooting-star': { left: '61%', top: '12%' },
  star: { flexDirection: 'row', alignItems: 'center', transform: [{ rotate: '-24deg' }] },
  starHead: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#FFF8D5' },
  starTrail: { width: 10, height: 2, backgroundColor: '#E7F1FFBA' },
  starTail: { width: 8, height: 1, borderRadius: 1, backgroundColor: '#B8D4FF55' },
  santa: { left: '30%', top: '19%' },
  santaFlight: { width: 102, height: 34 },
  santaDeer: { position: 'absolute', width: strideFrameWidth, height: strideFrameHeight, overflow: 'hidden' },
  rudolphEmberHalo: { position: 'absolute', left: 20.1, top: 5.2, width: 3.3, height: 3.3,
    borderRadius: 1.65, backgroundColor: '#F23D345A', alignItems: 'center', justifyContent: 'center' },
  rudolphEmber: { width: 1.65, height: 1.65, borderRadius: 0.83, backgroundColor: '#FF4B40' },
  santaSleigh: { position: 'absolute', width: 38, height: 29, left: 0, bottom: 0 },
  santaReins: { position: 'absolute', left: 24, top: 16, width: 65, height: 1,
    backgroundColor: '#96775980', transform: [{ rotate: '-12deg' }] },
  witches: { left: '60%', top: '12%' },
  cashper: { left: '36%', top: '60%' },
  bunny: { left: '39%', bottom: '1%' },
  turkey: { left: '42%', bottom: '5%' },
  saucer: { left: '38%', top: '26%' },
  saucerShape: { alignItems: 'center', transform: [{ rotate: '-10deg' }] },
  saucerDome: { width: 9, height: 5, borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: '#B1FFE9' },
  saucerRim: { width: 22, height: 6, borderRadius: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly',
    backgroundColor: '#C7B6FF', borderWidth: 1, borderColor: '#7D75BC' },
  saucerLight: { width: 2, height: 2, borderRadius: 1, backgroundColor: '#FFF2A5' },
  glow:{position:'absolute',width:24,height:24,marginLeft:-12,marginTop:-12,alignItems:'center',justifyContent:'center'},
  halo:{position:'absolute',width:24,height:24,borderRadius:12,backgroundColor:'#FFCD5C33',shadowColor:'#FFD36C',shadowOpacity:0.9,shadowRadius:9,shadowOffset:{width:0,height:0}},
  flyHalo:{width:10,height:10,borderRadius:5,backgroundColor:'#C5FA6933',shadowColor:'#D4FF74',shadowRadius:5},
  flyBody:{position:'absolute',width:1.5,height:4,borderRadius:1,backgroundColor:'#665439'},
  wingLeft:{position:'absolute',width:3,height:1.5,backgroundColor:'#EEEBC477',borderRadius:2,transform:[{translateX:-2},{rotate:'-20deg'}]},
  wingRight:{position:'absolute',width:3,height:1.5,backgroundColor:'#EEEBC477',borderRadius:2,transform:[{translateX:2},{rotate:'20deg'}]},
  flyLight:{position:'absolute',width:2.5,height:2.5,borderRadius:2,backgroundColor:'#E5FF94',transform:[{translateY:2}]},
});
