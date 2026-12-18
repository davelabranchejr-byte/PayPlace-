import { EncouragementSpot } from './Encouragement';
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Image, Pressable, ScrollView, View, StyleSheet, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import FittedArtwork from './FittedArtwork';
import { Text } from './Privacy';
import { isNeighborhoodNight, neighborhoodSeasonalCameos, neighborhoodWelcomeTheme, neighborhoodWelcomeLocations } from './neighborhood-time.mjs';
import useNeighborhoodClock from './useNeighborhoodClock';
import useNeighborhoodWeather from './useNeighborhoodWeather';
import { NeighborhoodCast, NeighborhoodEffects, NeighborhoodWalkers, TownLife } from './NeighborhoodWorld';
import { isNeighborhoodLeafSeason, neighborhoodResidents, neighborhoodWalkers, neighborhoodWeatherNames, seasonalNeighborhoodWeather } from './neighborhood-world.mjs';
const day=require('../assets/characters/neighborhood-panorama-day.png');
const night=require('../assets/characters/neighborhood-panorama-night.png');
const rainyDay = require('../assets/characters/weather/rainy-day.jpg');
const rainyNight = require('../assets/characters/weather/rainy-night.jpg');
const butterfly=require('../assets/characters/monarch-butterfly.png');
const decorations = {
  spring: require('../assets/characters/seasonal/decor-spring.png'),
  summer: require('../assets/characters/seasonal/decor-summer.png'),
  autumn: require('../assets/characters/seasonal/decor-autumn.png'),
  winter: require('../assets/characters/seasonal/decor-winter.png'),
  easter: require('../assets/characters/seasonal/decor-easter.png'),
  'independence-day': require('../assets/characters/seasonal/decor-independence-day.png'),
  halloween: require('../assets/characters/seasonal/decor-halloween.png'),
  'winter-holidays': require('../assets/characters/seasonal/decor-winter-holidays.png'),
};
const seasonDecor = { easter: 'spring', 'independence-day': 'summer', thanksgiving: 'autumn',
  halloween: 'autumn', 'winter-holidays': 'winter', 'new-year': 'winter' };
const holidayDecor = { 'new-year': 'winter-holidays' };

function MapDecorations({ theme, dark }) {
  const seasonal = seasonDecor[theme] ?? theme;
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
    style={[StyleSheet.absoluteFillObject, { opacity: dark ? 0.84 : 1 }]}>
    {[[3, 75], [30, 79], [50, 81], [89, 77]].map(([left, top]) =>
      <Image key={left} source={decorations[seasonal]} resizeMode="contain" style={[s.decor, { left: `${left}%`, top: `${top}%` }]} />)}
    {seasonDecor[theme] && [13, 45, 87].map(left =>
      <Image key={left} source={decorations[holidayDecor[theme] ?? theme] ?? decorations[seasonal]}
        resizeMode="contain" style={[s.decor, { left: `${left}%`, top: '75%' }]} />)}
  </View>;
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
      Animated.timing(alpha,{toValue:firefly?0.02:0.4,duration:1400+index*61,useNativeDriver:true}),
      Animated.timing(alpha,{toValue:firefly?0.95:0.85,duration:900+index*91,useNativeDriver:true}),
    ]));
    const wander=Animated.loop(Animated.sequence([
      Animated.timing(drift,{toValue:1,duration:2700+index*83,easing:Easing.inOut(Easing.sin),useNativeDriver:true}),
      Animated.timing(drift,{toValue:0,duration:3100+index*71,easing:Easing.inOut(Easing.sin),useNativeDriver:true}),
    ]));
    blink.start();if(firefly)wander.start();
    return ()=>{blink.stop();wander.stop();};
  },[playing,firefly,index,alpha,drift]);
  return <Animated.View style={[s.glow,{left:`${x}%`,top:`${y}%`,opacity:alpha,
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
      Animated.timing(flight,{toValue:1,duration:14500+index*3700,easing:Easing.linear,useNativeDriver:true}),
      Animated.delay(1100),
    ]));
    const wings=Animated.loop(Animated.sequence([
      Animated.timing(flap,{toValue:0.22,duration:170+index*35,easing:Easing.inOut(Easing.sin),useNativeDriver:true}),
      Animated.timing(flap,{toValue:1,duration:200+index*30,easing:Easing.inOut(Easing.sin),useNativeDriver:true}),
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
      Animated.timing(shimmer, { toValue: 1, duration: 1900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(shimmer, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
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

function SantaNose() {
  return <View pointerEvents="none" testID="rudolph-red-nose" style={s.rudolphHalo}>
    <View style={s.rudolphGlow}><View style={s.rudolphLight} /></View>
  </View>;
}

function ScenePass({ kind, width }) {
  const travel = useRef(new Animated.Value(0)).current;
  const flight = skyPasses[kind];
  useEffect(() => {
    const pass = Animated.loop(Animated.sequence([
      Animated.delay(flight.wait),
      Animated.timing(travel, {
        toValue: 1, duration: flight.duration, easing: Easing.linear, useNativeDriver: true,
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
  return <Animated.View testID={`neighborhood-${kind}`}
    style={[s.skyPass, s[kind], {
      opacity: travel.interpolate({ inputRange: [0, 0.2, 0.73, 1], outputRange: [0, 0.92, 0.92, 0] }),
      transform: [
        { translateX: travel.interpolate({ inputRange: [0, 1], outputRange: [0, width * flight.x] }) },
        { translateY: vertical },
      ],
    }]}>
    {flight.source && <Image source={flight.source} resizeMode="contain" accessible={false}
      style={{ width: flight.width, height: flight.height }} />}
    {kind === 'santa' && <SantaNose />}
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
  </Animated.View>;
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
function LakeLighthouse({ night, unread, animate }) {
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

  return <View pointerEvents="none" accessible={false} style={s.islet}>
      {(night || unread) && <Animated.View testID="lighthouse-beacon"
        style={[s.beam, { opacity: unread && animate ? pulse : 1 }]}>
        <Image source={require('../assets/characters/lighthouse-lantern-beam.png')}
          resizeMode="stretch" accessible={false} style={s.tower} />
      </Animated.View>}
      <Image source={require('../assets/characters/lighthouse-islet.png')} style={s.tower} resizeMode="contain" accessible={false} />
    </View>;
}

export function NeighborhoodTownLife({ weatherZip, weather, onWeatherZip, onOpen }) {
  const now = useNeighborhoodClock();
  return <TownLife residents={neighborhoodResidents(now)} zip={weatherZip} weather={weather}
    weatherKind={weather?.kind || seasonalNeighborhoodWeather(now)} leaves={isNeighborhoodLeafSeason(now)}
    onOpen={onOpen} onWeatherZip={onWeatherZip} />;
}

export default function LivingNeighborhood({ reduceAnimation = false, paused = false, onOpen, weatherZip, sharedWeather, showTreehouses = false, mapOnly = false, lighthouseUnread = false, onMeet, openingTheme }) {
  const { width: windowWidth } = useWindowDimensions();
  const now = useNeighborhoodClock();
  const localWeather = useNeighborhoodWeather(mapOnly ? undefined : weatherZip);
  const weather = mapOnly ? sharedWeather : localWeather;
  const weatherKind = weather?.kind || seasonalNeighborhoodWeather(now);
  const leaves = isNeighborhoodLeafSeason(now);
  const residents = neighborhoodResidents(now);
  const [reduce,setReduce]=useState(true);
  const [active,setActive]=useState(AppState.currentState==='active');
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
  const raining = weatherKind === 'rain';
  const panorama = raining ? (dark ? rainyNight : rainyDay) : (dark ? night : day);
  const theme = neighborhoodWelcomeTheme(now);
  const hour = now.getHours();
  const lateNight = dark && (hour >= 23 || hour < 5);
  const seasonalCameos = neighborhoodSeasonalCameos(now, dark);
  const walkers = neighborhoodWalkers(residents, now);
  const playing=active&&!reduce&&!reduceAnimation&&!paused;
  // Leave room for the 44-point map targets, without tying artwork size to text settings.
  const sceneWidth = mapOnly
    ? Math.max(viewportWidth || windowWidth, 740)
    : Math.max(viewportWidth, Math.min(viewportWidth * 1.85, 960));
  const scrollEnd = Math.max(0, sceneWidth - viewportWidth);
  useEffect(() => {
    if (!mapOnly) return;
    // On a narrow phone, start where Annie and Billiam can both be seen.
    const focus = lighthouseUnread ? 0.5 : (openingTheme && neighborhoodWelcomeLocations[openingTheme]) || 0.36;
    const x = Math.max(0, Math.min(scrollEnd, sceneWidth * focus - viewportWidth / 2));
    const frame = setTimeout(() => scroll.current?.scrollTo({ x, animated: false }), 0);
    return () => clearTimeout(frame);
  }, [mapOnly, openingTheme, lighthouseUnread, scrollEnd, sceneWidth, viewportWidth]);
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
  const timeDescription = raining ? (dark ? 'Rain on the lantern-lit neighborhood.' : 'Rain on the neighborhood stone paths.') : dark ? 'PayPlace at night with lanterns and fireflies.' : 'PayPlace by day with butterflies.';
  const santaVisible = active && !paused && !reduceAnimation && seasonalCameos.includes('santa');
  const description = `${timeDescription} ${neighborhoodWeatherNames[weatherKind]}${weather?.label ? ` in ${weather.label}` : ''}.${santaVisible ? ' Santa’s sleigh is in the night sky, led by Rudolph.' : ''}`;
  const [lighthouse, ...otherLandmarks] = landmarks;
  const destinations = showTreehouses ? [lighthouse, spa, ...otherLandmarks, ...treehouses] : landmarks;
  return <>
  <View style={[s.viewport, mapOnly && { borderRadius: 0, height: sceneWidth / 3 }]}
    onLayout={({ nativeEvent: { layout } }) => setViewportWidth(layout.width)} testID="neighborhood-panorama-viewport">
  <ScrollView ref={scroll} horizontal nestedScrollEnabled directionalLockEnabled showsHorizontalScrollIndicator={false}
    scrollEnabled={scrollEnd > 0} contentContainerStyle={mapOnly ? s.mapCenter : undefined}
    accessibilityLabel={description}
    scrollEventThrottle={mapOnly ? undefined : 32}
    onScroll={mapOnly ? undefined : event => updatePanEdges(event.nativeEvent.contentOffset.x)}
    testID="neighborhood-panorama-scroll">
  <FittedArtwork accessible={false} source={panorama} style={[s.scene, sceneWidth > 0 && { width: sceneWidth }]} aspectRatio={3} testID="neighborhood-panorama-artwork" onLayout={({ nativeEvent: { layout } }) => setBounds(previous => previous.width === layout.width && previous.height === layout.height
      ? previous : { width: layout.width, height: layout.height })}
    accessibilityLabel={description}>
    {mapOnly && <MapDecorations theme={theme} dark={dark} />}
    <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFillObject}>
      <Waterfall playing={playing} />
      {playing && width > 0 && <>
        {!raining && <ScenePass key={dark ? 'night' : 'day'} kind={dark ? 'shooting-star' : 'airplane'} width={width} />}
        {lateNight && <ScenePass kind="saucer" width={width} />}
        {seasonalCameos.map(kind => <ScenePass key={kind} kind={kind} width={width} />)}
      </>}
      {santaVisible && reduce && width > 0 && <View testID="neighborhood-santa-still" style={[s.skyPass, s.santa]}>
        <Image source={skyPasses.santa.source} accessible={false} resizeMode="contain"
          style={{width: skyPasses.santa.width, height: skyPasses.santa.height}} />
        <SantaNose />
      </View>}
      {dark?<>
        {lamps.map(([x,y],index)=><Glow key={`lamp-${index}`} x={x} y={y} index={index} playing={playing}/>)}
        {!raining && flies.map(([x,y],index)=><Glow key={`fly-${index}`} x={x} y={y} index={index} playing={playing} firefly/>)}
      </>:!raining && [0,1].map(index=><Butterfly key={index} index={index} width={width} playing={playing}/>)}
      <NeighborhoodEffects weather={weatherKind} {...{leaves, dark, playing, width, height}} />
    </View>
    <LakeLighthouse night={dark} unread={lighthouseUnread} animate={playing} />
    <EncouragementSpot place="town" style={{ left: '73%' }} />
    <NeighborhoodWalkers {...{ walkers, playing, width, height, onMeet, raining }} />
    {onOpen && destinations.map(({ id, caption, label, x, y }, index) => {
      const unread = id === 'Lighthouse' && lighthouseUnread;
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
  {mapOnly && onMeet && onOpen && <NeighborhoodCast {...{residents, onMeet, onOpen}} />}
  {onOpen && <View style={s.mapKey} testID="neighborhood-map-key">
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
  viewport: { borderRadius: 18, overflow: 'hidden', backgroundColor: '#173C50' },
  islet: { position: 'absolute', left: '47.6%', top: '54.9%', width: '5%', aspectRatio: 219 / 240 },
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
  rudolphHalo: { position: 'absolute', left: '98%', top: '40%', marginLeft: -7, marginTop: -7,
    width: 14, height: 14, borderRadius: 7, backgroundColor: '#FF294E55', alignItems: 'center', justifyContent: 'center' },
  rudolphGlow: { width: 9, height: 9, borderRadius: 4.5, backgroundColor: '#FF234DCC', alignItems: 'center', justifyContent: 'center' },
  rudolphLight: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#FF113B',
    shadowColor: '#FF174B', shadowOpacity: 1, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } },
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
