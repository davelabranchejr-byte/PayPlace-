import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import CharacterArtwork from './CharacterArtwork';
import { portraits } from './characters';
import ExpandableSection from './ExpandableSection';
import { Text, TextInput } from './Privacy';
import { isWeatherZip } from './neighborhood-local-weather.mjs';
import { neighborhoodResidents, neighborhoodWalkRoute, neighborhoodWeatherNames } from './neighborhood-world.mjs';
import useNeighborhoodClock from './useNeighborhoodClock';
import { daddyPorchRoute, streetWalkerScale } from './neighborhood-street-perspective.mjs';
import { TATE_COUNTDOWN_MS } from './neighborhood-fireworks.mjs';

const sprites = {
  daddy: { grip: [0.67, 0.54], source: require('../assets/characters/town-daddy.png'), walk: require('../assets/characters/town-daddy-walk.png'), scale: 1, stepMs: 84 },
  billiam: { grip: [0.72, 0.44], source: require('../assets/characters/town-billiam.png'), walk: require('../assets/characters/town-billiam-walk.png'), scale: 0.86, stepMs: 75 },
  em: { grip: [0.63, 0.52], source: require('../assets/characters/town-em.png'), walk: require('../assets/characters/town-em-walk.png'), scale: 1, stepMs: 86 },
  westley: { grip: [0.84, 0.36], source: require('../assets/characters/town-westley.png'), walk: require('../assets/characters/town-westley-walk.png'), scale: 0.70, stepMs: 70 },
  tate: { grip: [0.77, 0.41], source: require('../assets/characters/town-tate.png'), walk: require('../assets/characters/town-tate-walk.png'), scale: 0.61, stepMs: 63 },
  bobbie: { grip: [0.71, 0.41], source: require('../assets/characters/town-bobbie.png'), walk: require('../assets/characters/town-bobbie-walk.png'), scale: 0.88, stepMs: 94 },
  chapo: { grip: [0.79, 0.42], source: require('../assets/characters/town-chapo.png'), walk: require('../assets/characters/town-chapo-walk.png'), scale: 0.66, stepMs: 87 },
};

const WALK_FRAMES = 8;
const WALK_FRAME_HEIGHT = 137 / 150;

function WalkArtwork({ sprite, size, facing, raining }) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setFrame(previous => (previous + 1) % WALK_FRAMES), sprite.stepMs);
    return () => clearInterval(timer);
  }, [sprite.stepMs]);

  const frameWidth = size * 1.2;
  const frameHeight = frameWidth * WALK_FRAME_HEIGHT;
  const umbrellaWidth = frameWidth * 0.98;
  const umbrellaHeight = umbrellaWidth * 214 / 224;
  const [gripX, gripY] = sprite.grip;
  return <View pointerEvents="none" style={{ position: 'absolute', width: frameWidth, height: frameHeight,
    left: (size - frameWidth) / 2, bottom: -frameHeight * 0.075, transform: [{ scaleX: facing }] }}>
    {raining && <Image testID="walker-rain-umbrella" accessible={false} resizeMode="contain"
      source={require('../assets/characters/weather/walking-umbrella.png')}
      style={{ position: 'absolute', width: umbrellaWidth, height: umbrellaHeight,
        left: frameWidth * gripX - umbrellaWidth * 0.57, transform: [{ scaleX: -1 }],
        top: frameHeight * gripY - umbrellaHeight * 0.96 + (frame % 4 === 1 ? size * 0.022 : 0) }} />}
    <View style={{ width: frameWidth, height: frameHeight, overflow: 'hidden' }}>
      <Image source={sprite.walk} resizeMode="stretch" accessible={false}
        style={{ position: 'absolute', top: 0, left: -frame * frameWidth, width: frameWidth * WALK_FRAMES, height: frameHeight }} />
    </View>
  </View>;
}

function ResidentArt({ id, size }) {
  const style = { width: size, height: size };
  if (sprites[id]) return <Image source={sprites[id].source} resizeMode="contain" accessible={false} style={style} />;
  return <View style={[s.portraitFrame, style]} accessible={false} importantForAccessibility="no-hide-descendants">
    <CharacterArtwork source={portraits[id]} style={style} resizeMode="contain" />
  </View>;
}

const castOrder = ['daddy', 'bobbie', 'westley', 'tate', 'chapo', 'annie', 'billiam', 'em'];
const lighthouseCast = [
  { id: 'wyatt', name: 'Wyatt' },
  { id: 'tomas', name: 'Tomas' },
];
// Family-approved signed portraits, separately cropped and sized for this strip.
const castHeadshots = {
  daddy: require('../assets/characters/headshots/daddy.jpg'),
  bobbie: require('../assets/characters/headshots/bobbie.jpg'),
  westley: require('../assets/characters/headshots/westley.jpg'),
  tate: require('../assets/characters/headshots/tate.jpg'),
  chapo: require('../assets/characters/headshots/chapo.jpg'),
  annie: require('../assets/characters/headshots/annie.jpg'),
  billiam: require('../assets/characters/headshots/billiam.jpg'),
  em: require('../assets/characters/headshots/em.jpg'),
  wyatt: require('../assets/characters/headshots/wyatt.jpg'),
  tomas: require('../assets/characters/headshots/tomas.jpg'),
};
function CastHeadshot({ id }) {
  return <View style={s.castPortrait} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Image source={castHeadshots[id]} resizeMode="contain" accessible={false} fadeDuration={0} style={s.castImage} />
  </View>;
}

export function NeighborhoodCast({ residents, onMeet, onOpen }) {
  const cast = castOrder.map(id => residents.find(resident => resident.id === id)).filter(Boolean);
  return <View style={s.cast} testID="neighborhood-cast">
    <Text accessibilityRole="header" style={s.castTitle}>Meet the neighbors</Text>
    <ScrollView horizontal nestedScrollEnabled directionalLockEnabled
      contentContainerStyle={s.castRow} showsHorizontalScrollIndicator
      accessibilityLabel="Neighborhood characters">
      {cast.map(resident => <Pressable key={resident.id} accessibilityRole="button"
        accessibilityLabel={`Meet ${resident.name}`} testID={`map-cast-${resident.id}`} style={s.castCard}
        onPress={() => onMeet(resident)}>
        <CastHeadshot id={resident.id} />
        <Text style={s.castName}>{resident.name}</Text>
      </Pressable>)}
      {lighthouseCast.map(keeper => <Pressable key={keeper.id} accessibilityRole="button"
        accessibilityLabel={`Visit ${keeper.name} at the lighthouse`} testID={`map-cast-${keeper.id}`} style={s.castCard}
        onPress={() => onOpen('Lighthouse')}>
        <CastHeadshot id={keeper.id} />
        <Text style={s.castName}>{keeper.name}</Text>
      </Pressable>)}
    </ScrollView>
  </View>;
}

export function RoomVisitors({ destination }) {
  const now = useNeighborhoodClock();
  const visitors = neighborhoodResidents(now).filter(resident => resident.destination === destination);
  if (!visitors.length) return null;
  return <View style={s.visitors} testID="room-visitors">
    <Text accessibilityRole="header" style={s.name}>Here now</Text>
    {visitors.map(resident => <View key={resident.id} style={s.resident}>
      <ResidentArt id={resident.id} size={48} />
      <View style={s.copy}>
        <Text style={s.name}>{resident.name}</Text>
        <Text style={s.detail}>{resident.activity}</Text>
      </View>
    </View>)}
  </View>;
}

function Walker({ resident, route, sprite, width, height, index, onMeet, raining, perspective }) {
  const progress = useRef(new Animated.Value(0)).current;
  const [walking, setWalking] = useState(false);
  const walkLength = route.reduce((length, [x, y], step) => {
    if (step === 0) return length;
    const [previousX, previousY] = route[step - 1];
    return length + Math.hypot((x - previousX) * width, (y - previousY) * height);
  }, 0);
  const duration = Math.max(5200, Math.min(11500, Math.round(walkLength / (width * 0.018) * 1000)));
  useEffect(() => {
    let stopped = false;
    let wait;
    let travel;
    function walk() {
      progress.setValue(0);
      setWalking(true);
      travel = Animated.timing(progress, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true, isInteraction: false });
      travel.start(({ finished }) => {
        if (!finished || stopped) return;
        setWalking(false);
        if (resident.path !== 'arrival') wait = setTimeout(walk, 22000 + index * 3000);
      });
    }
    wait = setTimeout(walk, index * 1000);
    return () => { stopped = true; clearTimeout(wait); travel?.stop(); };
  }, [duration, index, progress, resident.path]);

  if (!walking) return null;
  const projected = perspective ? streetWalkerScale(route,height,sprite.scale) : null;
  const size = projected ? projected.artworkHeight : Math.max(28, height * 0.16) * sprite.scale;
  const facing = route[0][0] > route.at(-1)[0] ? -1 : 1;
  const inputRange = route.reduce((timeline, [x, y], step) => {
    if (step === 0) return timeline;
    const [previousX, previousY] = route[step - 1];
    const distance = Math.hypot((x - previousX) * width, (y - previousY) * height);
    return [...timeline, step === route.length - 1 ? 1 : timeline[step - 1] + distance / walkLength];
  }, [0]);
  const artwork = <View style={{ width: size, height: size }}>
    <View style={[s.walkerShadow, { left: size * 0.24, width: size * 0.52 }]} />
    <WalkArtwork sprite={sprite} size={size} facing={facing} raining={raining} />
  </View>;
  const sizedArtwork = projected ? <Animated.View testID={`walker-perspective-${resident.id}`}
    pointerEvents="box-none"
    style={{ width:size, height:size, transformOrigin:'50% 100%',
      transform:[{ scale:progress.interpolate({inputRange,outputRange:projected.scales}) }] }}>
    {onMeet ? <Pressable style={s.walkerTarget} hitSlop={4} accessibilityRole="button"
      accessibilityLabel={`${resident.name}, ${resident.job}. ${resident.activity}`} onPress={() => onMeet(resident)}>
      {artwork}
    </Pressable> : artwork}
  </Animated.View> : null;
  return <Animated.View pointerEvents={onMeet ? "box-none" : "none"}
    testID={`town-walker-${resident.id}`} style={[s.walker, {
    opacity: progress.interpolate({ inputRange: [0, 0.06, 0.92, 1], outputRange: [0, 1, 1, 0] }),
    transform: [
      { translateX: progress.interpolate({ inputRange, outputRange: route.map(([x]) => width * x - size / 2) }) },
      { translateY: progress.interpolate({ inputRange, outputRange: route.map(([, y]) => height * y - size) }) },
    ],
  }]}>
    {sizedArtwork ?? (onMeet ? <Pressable style={s.walkerTarget} hitSlop={4} accessibilityRole="button"
      accessibilityLabel={`${resident.name}, ${resident.job}. ${resident.activity}`} onPress={() => onMeet(resident)}>
      {artwork}
    </Pressable> : artwork)}
  </Animated.View>;
}

const streetWalks = {
  Billiam: [[.52,.78],[.535,.717],[.57,.657],[.58,.632]],
  Annie: [[.49,.81],[.495,.751],[.485,.691],[.473,.651]],
  Calm: [[.59,.775],[.61,.73],[.638,.68],[.653,.617]],
  Daddy: daddyPorchRoute,
  Chapo: [[.40,.795],[.378,.731],[.353,.652],[.347,.543]],
  Westley: [[.39,.80],[.36,.68],[.331,.577],[.304,.547]],
  Tate: [[.39,.80],[.363,.69],[.336,.61],[.316,.59]],
  Bobbie: [[.64,.77],[.744,.784],[.842,.786],[.928,.771]],
  Cabaret: [[.62,.823],[.697,.787],[.783,.747],[.822,.709]],
  Spa: [[.64,.731],[.655,.641],[.669,.549],[.705,.449],[.78,.415],[.845,.405]],
  Lighthouse: [[.646,.727],[.671,.592],[.706,.482],[.75,.427]],
};

export function NeighborhoodWalkers({ walkers, playing, width, height, onMeet, raining, street }) {
  if (!playing || width <= 0 || height <= 0) return null;
  return walkers.map((resident, index) => {
    const sprite = sprites[resident.id];
    const oldRoute = neighborhoodWalkRoute(resident);
    const streetRoute = streetWalks[resident.destination];
    const route = street && oldRoute && streetRoute
      ? resident.path === 'mail-out' ? [...streetRoute].reverse() : streetRoute
      : oldRoute;
    return sprite && route && <Walker key={`${resident.id}-${resident.destination}-${resident.path}`}
      perspective={Boolean(street && streetRoute)} {...{ resident, route, sprite, width, height, index, onMeet, raining }} />;
  });
}

// One-time New Year gathering, using the same realistic, clothed eight-frame
// walk artwork and street depth scale as the normal neighborhood. Tate stays
// in his basket, Annie is the oak, and Wyatt/Tomas remain at the lighthouse.
const jubileeRoutes = {
  daddy:{route:[...daddyPorchRoute].reverse().concat([[.36,.91],[.365,.88]]),end:6200},
  westley:{route:[...streetWalks.Westley].reverse().concat([[.42,.79],[.445,.75]]),end:4500},
  chapo:{route:[...streetWalks.Chapo].reverse().concat([[.50,.76],[.565,.735]]),end:5100},
  billiam:{route:[...streetWalks.Billiam].reverse().concat([[.55,.68],[.515,.65]]),end:4800},
  em:{route:[...streetWalks.Spa].reverse().concat([[.60,.79],[.61,.88]]),end:7200},
  bobbie:{route:[...streetWalks.Cabaret].reverse().concat([[.69,.80],[.68,.795]]),end:7300},
};
function JubileeNeighbor({id,entry,width,height,deadline,motion}) {
  const sprite=sprites[id],route=entry.route;
  const projected=streetWalkerScale(route,height,sprite.scale);
  const size=projected.artworkHeight;
  const progress=useRef(new Animated.Value(0)).current;
  const [walking,setWalking]=useState(motion);
  const start=deadline-TATE_COUNTDOWN_MS;
  const duration=entry.end;
  useEffect(()=>{
    const elapsed=Math.max(0,Date.now()-start);
    const fraction=motion?Math.min(1,elapsed/duration):1;
    progress.setValue(fraction);
    if(fraction>=1){setWalking(false);return;}
    let mounted=true;
    setWalking(true);
    const move=Animated.timing(progress,{toValue:1,duration:Math.max(0,duration-elapsed),
      easing:Easing.linear,useNativeDriver:true,isInteraction:false});
    move.start(({finished})=>{if(mounted&&finished)setWalking(false);});
    return ()=>{mounted=false;move.stop();};
  },[deadline,progress,motion,duration,start]);
  const distance=route.reduce((sum,[x,y],i)=>i?sum+Math.hypot((x-route[i-1][0])*width,(y-route[i-1][1])*height):0,0);
  const points=route.reduce((steps,[x,y],i)=>i?[...steps,i===route.length-1?1:steps.at(-1)+Math.hypot((x-route[i-1][0])*width,(y-route[i-1][1])*height)/distance]:steps,[0]);
  const facing=route.at(-1)[0]>=route[0][0]?1:-1;
  return <Animated.View testID={`jubilee-neighbor-${id}`} pointerEvents="none" style={[s.walker,{
    transform:[
      {translateX:progress.interpolate({inputRange:points,outputRange:route.map(([x])=>x*width-size/2)})},
      {translateY:progress.interpolate({inputRange:points,outputRange:route.map(([,y])=>y*height-size)})},
    ]}]}>
    <Animated.View style={{width:size,height:size,transformOrigin:'50% 100%',transform:[{scale:progress.interpolate({inputRange:points,outputRange:projected.scales})}]}}>
      <View style={[s.walkerShadow,{left:size*.24,width:size*.52}]} />
      {walking?<WalkArtwork sprite={{...sprite,stepMs:Math.max(50,Math.round(sprite.stepMs*.75))}} size={size} facing={facing} raining={false}/>:<Image source={sprite.source} resizeMode="contain" accessible={false} style={{width:size,height:size}}/>}
    </Animated.View>
  </Animated.View>;
}

const jubileeBlankets=[
  {id:'daddy',source:require('../assets/characters/seasonal/jubilee-daddy-blanket.webp'),x:.405,y:.84,at:6100},
  {id:'em',source:require('../assets/characters/seasonal/jubilee-em-blanket.webp'),x:.52,y:.85,at:7050}
];
function JubileeBlanket({entry,width,height,deadline,motion}){
  const progress=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    const elapsed=Date.now()-(deadline-TATE_COUNTDOWN_MS+entry.at);
    if(!motion||elapsed>=550){progress.setValue(1);return;}
    const initial=Math.max(0,elapsed/550);
    progress.setValue(initial);
    let unfold;
    const timer=setTimeout(()=>{
      unfold=Animated.timing(progress,{toValue:1,duration:550*(1-initial),useNativeDriver:true,isInteraction:false});
      unfold.start();
    },Math.max(0,-elapsed));
    return ()=>{clearTimeout(timer);unfold?.stop();};
  },[entry.at,deadline,motion,progress]);
  return <Animated.Image testID={`jubilee-blanket-${entry.id}`} pointerEvents="none" accessible={false}
    source={entry.source} resizeMode="contain"
    style={{position:'absolute',left:entry.x*width,top:entry.y*height,width:width*.125,height:height*.086,
      opacity:progress.interpolate({inputRange:[0,.12,1],outputRange:[0,.9,1]}),
      transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[-height*.06,0]})},
        {scale:progress.interpolate({inputRange:[0,1],outputRange:[.35,1]})}]}}/>;
}

export function JubileeGathering({width,height,deadline,motion}){
  if(!width||!height)return null;
  return <View testID="jubilee-neighbors-gather" pointerEvents="none" accessible={false}
    importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFillObject}>
    {jubileeBlankets.map(entry=><JubileeBlanket key={entry.id} {...{entry,width,height,deadline,motion}}/>)}
    {Object.entries(jubileeRoutes).map(([id,entry])=><JubileeNeighbor key={id} {...{id,entry,width,height,deadline,motion}}/>)}
  </View>;
}

const particles = {
  snow: { count: 14, duration: 5300, drift: 16 },
  leaves: { count: 7, duration: 6900, drift: 28 },
};
const leafColors = ['#F4AB36', '#DB693B', '#C9514B', '#F7CE64'];

function FallingWeather({ kind, width, height }) {
  const progress = useRef(new Animated.Value(0)).current;
  const effect = particles[kind];
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(progress, { toValue: 1, duration: effect.duration, easing: Easing.linear, useNativeDriver: true, isInteraction: false }));
    loop.start();
    return () => loop.stop();
  }, [effect, progress]);

  return <View testID={`town-weather-${kind}`} pointerEvents="none" style={StyleSheet.absoluteFillObject}>
    {Array.from({ length: effect.count }, (_, index) => {
      const phase = (index * 0.618) % 1;
      const fall = Animated.modulo(Animated.add(progress, phase), 1);
      const x = (((index * 0.381) + 0.03) % 1) * width;
      return <Animated.View key={index} style={[s.particle, s[kind], {
        left: x,
        ...(kind === 'leaves' ? { backgroundColor: leafColors[index % leafColors.length] } : {}),
        opacity: fall.interpolate({ inputRange: [0, 0.13, 0.86, 1], outputRange: [0, 0.77, 0.77, 0] }),
        transform: [
          { translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [-12, height + 5] }) },
          { translateX: fall.interpolate({ inputRange: [0, 0.4, 0.7, 1], outputRange: [0, effect.drift * 0.6, effect.drift * 0.35, effect.drift] }) },
          { rotate: fall.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) },
        ],
      }]} />;
    })}
  </View>;
}

// Each transparent texture repeats after this diagonal offset on a 1440 × 480 map.
// Move the whole sheet on the native animation driver to keep the drops off the JS thread.
const rainLayers = [
  { image: require('../assets/characters/weather/rain-far.png'), wind: 25, fall: 220, duration: 950 },
  { image: require('../assets/characters/weather/rain-near.png'), wind: 43, fall: 320, duration: 660 },
];

function RainLayer({ layer, width, height }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    progress.setValue(0);
    const cycle = Animated.loop(Animated.timing(progress, {
      toValue: 1, duration: layer.duration, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    }));
    cycle.start();
    return () => cycle.stop();
  }, [layer, progress]);
  const dx = width * layer.wind / 1440;
  const dy = height * layer.fall / 480;
  return <Animated.Image source={layer.image} accessible={false} resizeMode="stretch"
    style={{ position: 'absolute', top: 0, left: 0, width: width + dx, height: height + dy,
      transform: [
        { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-dx, 0] }) },
        { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-dy, 0] }) },
      ] }} />;
}

export function NeighborhoodEffects({ weather, leaves, dark, playing, width, height, street = false }) {
  // The street has its own night tone and localized weather artwork.
  // Don't stack a second full-scene wash over its signs and storefronts.
  const overcast = !street && (weather === 'snow' || weather === 'cloudy');
  return <>
    {overcast && <View testID={`town-weather-tint-${weather}`} style={[StyleSheet.absoluteFillObject, {
      backgroundColor: weather === 'snow' ? '#C3E5F750' : dark ? '#19233760' : '#31445A42',
    }]} />}
    {playing && width > 0 && height > 0 && <>
      {weather === 'rain' && <View testID="town-weather-rain" pointerEvents="none" accessible={false}
        style={[StyleSheet.absoluteFillObject, { overflow: 'hidden' }]}>
        {rainLayers.map(layer => <RainLayer key={layer.fall} {...{ layer, width, height }} />)}
      </View>}
      {particles[weather] && <FallingWeather key={weather} kind={weather} width={width} height={height} />}
      {leaves && weather !== 'snow' && <FallingWeather kind="leaves" width={width} height={height} />}
    </>}
  </>;
}

export function TownLife({ residents, onOpen, zip, onWeatherZip, weather, weatherKind, leaves }) {
  const [draft, setDraft] = useState(zip || '');
  const status = weather?.label
    ? `${weather.label} · ${neighborhoodWeatherNames[weatherKind]} · ${weather.source === 'observation' ? 'NWS observation' : 'NWS hourly forecast'}`
    : zip ? (weather === null ? 'Local weather unavailable · seasonal weather shown' : 'Checking local weather · seasonal weather shown')
      : `Seasonal weather · ${neighborhoodWeatherNames[weatherKind]}`;
  return <>
    <ExpandableSection title="Around town" compact>
      {residents.map(resident => <Pressable key={resident.id} accessibilityRole="button"
        accessibilityLabel={`${resident.name}, ${resident.job}. ${resident.activity}. Visit ${resident.place}`}
        onPress={() => onOpen(resident.destination)} style={s.resident}>
        <ResidentArt id={resident.id} size={39} />
        <View style={s.copy}>
          <Text style={s.name}>{resident.name} · {resident.job}</Text>
          <Text style={s.detail}>{resident.activity} · {resident.place}</Text>
          {resident.companions.length > 0 && <Text style={s.detail}>With {resident.companions.join(', ')}</Text>}
        </View>
        <Text accessible={false} style={s.chevron}>›</Text>
      </Pressable>)}
    </ExpandableSection>
    <ExpandableSection title="Neighborhood weather" compact>
      <View style={s.settings}>
        <Text style={s.name}>{status}{leaves && weatherKind !== 'snow' ? ' · Falling leaves' : ''}</Text>
        <Text style={s.detail}>Optional. PayPlace sends your U.S. ZIP code to Zippopotam.us and the approximate coordinates to the National Weather Service.</Text>
        <TextInput value={draft} onChangeText={setDraft} accessibilityLabel="U.S. ZIP code for neighborhood weather"
          placeholder="Five-digit U.S. ZIP code" autoComplete="off" keyboardType="number-pad" maxLength={5} style={s.input} />
        <Pressable accessibilityRole="button" accessibilityState={{disabled: !isWeatherZip(draft) || draft === zip}}
          disabled={!isWeatherZip(draft) || draft === zip} onPress={() => onWeatherZip(draft)} style={[s.button, (!isWeatherZip(draft) || draft === zip) && s.disabled]}>
          <Text style={s.buttonLabel}>Use ZIP for weather</Text>
        </Pressable>
        {zip && <Pressable accessibilityRole="button" onPress={() => { setDraft(''); onWeatherZip(''); }} style={s.button}>
          <Text style={s.buttonLabel}>Use seasonal weather</Text>
        </Pressable>}
      </View>
    </ExpandableSection>
  </>;
}

const s = StyleSheet.create({
  cast: { backgroundColor: '#FFF8EA', borderBottomColor: '#DFD3B6', borderBottomWidth: 1, paddingTop: 9 },
  castTitle: { color: '#173C50', fontSize: 17, fontWeight: '900', marginLeft: 12, marginBottom: 6 },
  castRow: { paddingHorizontal: 12, paddingBottom: 10, gap: 7 },
  castCard: { width: 114, minHeight: 132, alignItems: 'center', padding: 4, borderRadius: 13, borderColor: '#D7C9E4', borderWidth: 1, backgroundColor: '#FBF6FF' },
  castPortrait: { width: 104, height: 104, alignItems: 'center', justifyContent: 'center', borderRadius: 8, overflow: 'hidden' },
  castImage: { width: 104, height: 104 },
  castName: { fontSize: 13, fontWeight: '800', textAlign: 'center', color: '#173C50', marginTop: 3 },
  walker: { position: 'absolute', top: 0, left: 0 },
  walkerShadow: { position: 'absolute', bottom: 0, height: 3, borderRadius: 3, backgroundColor: '#25192D66' },
  visitors: { backgroundColor: '#FFF0BD', borderRadius: 18, padding: 12 },
  walkerTarget: { alignItems: 'center', justifyContent: 'center' },
  particle: { position: 'absolute', top: 0 },
  snow: { width: 4, height: 4, backgroundColor: '#FFFDF4', borderRadius: 3 },
  leaves: { width: 6, height: 4, borderTopLeftRadius: 4, borderBottomRightRadius: 4, borderWidth: 0.5, borderColor: '#754626' },
  resident: { minHeight: 52, flexDirection: 'row', alignItems: 'center', padding: 6, gap: 9, borderBottomWidth: 1, borderBottomColor: '#E4D8F1' },
  portraitFrame: { overflow: 'hidden', borderRadius: 30, borderColor: '#FFF2BE', borderWidth: 1.5, backgroundColor: '#EFE3FF' },
  copy: { flex: 1 },
  name: { fontSize: 15, fontWeight: '800', color: '#173557' },
  detail: { fontSize: 13, lineHeight: 19, color: '#34465E' },
  chevron: { fontSize: 25, color: '#6550AF' },
  settings: { gap: 10, padding: 4 },
  input: { minHeight: 46, padding: 9, color: '#173557', borderColor: '#9E86BF', borderWidth: 1, borderRadius: 12, backgroundColor: 'white' },
  button: { minHeight: 44, justifyContent: 'center', borderRadius: 12, backgroundColor: '#E9D4FF', padding: 9 },
  disabled: { opacity: 0.55 },
  buttonLabel: { fontWeight: '800', color: '#3F245E' },
});
