const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const babel=require('@babel/core');
const React=require('react');
const {create,act}=require('react-test-renderer');
global.IS_REACT_ACT_ENVIRONMENT=true;
const flatten=style=>Object.assign({},...(Array.isArray(style)?style.flat(Infinity):[style]).filter(Boolean));
function harness(hour=12, motionEnabled=false, date = new Date(2026,9,15,hour), seasonalCameos = () => [], runtime = {}){
  const animation={started:0,stopped:0,rides:[]};
  // Simulate the actual failure: natural source dimensions survive unless the
  // rendered Image explicitly overrides both width AND height.
  const Image=props=>React.createElement('Image',{...props,nativeBounds:flatten([{width:2048,height:1254},props.style])});
  const ui={Image,useWindowDimensions:()=>({width:390,height:844,fontScale:1}),View:'View',Modal:'Modal',TouchableOpacity:'TouchableOpacity',Pressable:'Pressable',ScrollView:'ScrollView',Text:'Text',StyleSheet:{create:s=>s,absoluteFillObject:{position:'absolute'}},
    AppState:{currentState:'active',addEventListener:()=>({remove(){}})},
    AccessibilityInfo:{isReduceMotionEnabled:async()=>!motionEnabled,addEventListener:()=>({remove(){}})},
    Easing:{linear:'linear',sin:'sin',inOut:fn=>fn},
    Animated:{View:'AnimatedView',Image,Value:class{setValue(){} interpolate(){return 0;}},
      add(){return 0;},modulo(){return {interpolate(){return 0;}};},delay(){},
      timing(){return {start(){},stop(){}};},sequence(steps){return {start(callback){ if(callback) animation.rides.push({steps,callback}); },stop(){}};},loop(){return {start(){animation.started++;},stop(){animation.stopped++;}};}}};
  const cache=new Map();
  function load(name){
    const file=path.resolve(__dirname,'../src',name);
    if(cache.has(file))return cache.get(file).exports;
    const module={exports:{}};cache.set(file,module);
    const code=babel.transformSync(fs.readFileSync(file,'utf8'),{configFile:false,babelrc:false,
      plugins:['@babel/plugin-transform-react-jsx','@babel/plugin-transform-modules-commonjs']}).code;
    vm.runInNewContext(code,{module,exports:module.exports,setTimeout,clearTimeout,setInterval,clearInterval,...runtime,require:dep=>{
    if (dep === './MascotTouchable') return { MascotTouchable: 'TouchableOpacity', MascotPressable: 'Pressable' };
    if (dep === './Encouragement') return { EncouragementSpot: () => null };
      if(dep==='react')return React;
      if (dep === '@expo/vector-icons/Ionicons') return 'Ionicons';
      if(dep==='react-native')return ui;
      if(dep==='expo-video')return {VideoView:'VideoView',useVideoPlayer:()=>({status:'loading',addListener:()=>({remove(){}}),pause(){}})};
      if(dep==='./Privacy')return {Text:'Text'};
      if(dep==='./useNeighborhoodClock')return {__esModule:true,default:()=>date};
      if(dep==='./neighborhood-time.mjs')return {neighborhoodWelcomeTheme:runtime.welcomeTheme??(()=> 'halloween'),isNeighborhoodNight:()=>hour>=18||hour<6,neighborhoodSeasonalCameos:seasonalCameos,neighborhoodWelcomeLocations:require("../src/neighborhood-time.mjs").neighborhoodWelcomeLocations};
      if((dep.endsWith('.png')||dep.endsWith('.webp'))||dep.endsWith('.jpeg')||dep.endsWith('.jpg')||dep.endsWith('.mp4'))return dep;
      if(dep.endsWith('.mjs'))return require(path.resolve(path.dirname(file),dep));
      if(dep.startsWith('./'))return load(dep.slice(2)+'.js');
      throw new Error('Unexpected dependency '+dep);
    }},{filename:file});
    return module.exports;
  }
  return {Scene:load('PlaidBankScene.js').default,Mark:load('PlaidBankScene.js').BankBuildingMark,
    Welcome:load('SeasonalWelcome.js').default,Bank:load('BankWelcomeCard.js').default,
    Panorama:load('LivingNeighborhood.js').default,animation};
}
for(const hour of [12,23])test(`all new artwork fits measured phone frames at ${hour}:00 and after resize`,async()=>{
  const {Scene,Mark,Welcome,Bank,Panorama}=harness(hour);let renderer;
  await act(()=>{renderer=create(React.createElement('View',null,
    React.createElement(Welcome),React.createElement(Bank,{onDemo(){}}),React.createElement(Panorama,{reduceAnimation:true}),React.createElement(Mark)));});
  try{
    const frames=renderer.root.findAllByType('View').filter(node=>node.props.testID?.endsWith('-artwork'));
    assert.equal(frames.length,5);
    for(const frame of frames)assert.equal(frame.findAllByType('Image').filter(image=>image.props.testID?.endsWith('-image')).length,0,
      'large bundled images never mount at natural size before the frame is measured');
    for(const phoneWidth of [320,393,430,740]){
      const viewport = renderer.root.findByProps({testID:'neighborhood-panorama-viewport'});
      await act(() => viewport.props.onLayout({nativeEvent:{layout:{width:phoneWidth-40}}}));
      for(const frame of frames){
        const id=frame.props.testID;
        const width=id==='neighborhood-panorama-artwork'?Math.min((phoneWidth-40)*1.85,960):id==='bank-corner-artwork'?Math.min((phoneWidth-64)*0.3,110):id==='bank-tab-artwork'?45:phoneWidth-40;
        const height=id==='bank-corner-artwork'?width:id==='bank-tab-artwork'?35:id==='neighborhood-panorama-artwork'?width/3:width/(1672/941);
        await act(()=>frame.props.onLayout({nativeEvent:{layout:{width,height,x:0,y:0}}}));
        const image=frame.findAllByType('Image').find(image=>image.props.testID===`${id}-image`);
        assert.ok(image,id+' renders after measurement');
        assert.equal(image.props.nativeBounds.width,width);
        assert.equal(image.props.nativeBounds.height,height,'intrinsic image height is explicitly overridden');
        assert.equal(image.props.nativeBounds.position,'absolute','image cannot expand its container');
        assert.equal(image.props.resizeMode,'contain','all edges of the source remain visible');
        assert.equal(flatten(frame.props.style).overflow,'hidden');
        if (id === 'neighborhood-panorama-artwork') {
          assert.equal(image.props.source, `../assets/characters/neighborhood-panorama-${hour >= 18 ? 'night' : 'day'}.jpg`);
          assert.equal(flatten(frame.props.style).width,width,'the complete scene is wider than the viewport');
        }
        if (id === 'bank-tab-artwork') {
          const badge = frame.findAllByType('Image').find(node => node.props.source === '../assets/branding/payplace-icon.png');
          assert.ok(badge, 'bank facade uses the locked PayPlace logo');
          assert.equal(image.props.source, '../assets/characters/nav-plaid-bank-blank-sign.webp');
          const sign = frame.findAllByType('View').find(node => node.props.pointerEvents === 'none').props.style;
          assert.equal(sign.left, (width - height) / 2 + height * 0.426);
          assert.equal(sign.top, height * 0.23);
        }
      }
    }
    const button=renderer.root.findByType('TouchableOpacity');assert.equal(button.props.accessibilityLabel,'Try Bobbie’s banking demo');
  }finally{await act(()=>renderer.unmount());}
});

test('the neighborhood can pan by swipe or by its left and right controls', async () => {
  const { Panorama } = harness();
  const calls = [];
  let renderer;
  try {
    await act(() => { renderer = create(React.createElement(Panorama, { reduceAnimation: true }), {
      createNodeMock: element => element.type === 'ScrollView' ? { scrollTo: options => calls.push(options) } : null,
    }); });
    await act(() => renderer.root.findByProps({testID:'neighborhood-panorama-viewport'}).props.onLayout({nativeEvent:{layout:{width:320}}}));
    const scroller = renderer.root.findByType('ScrollView');
    const arrow = direction => renderer.root.findAllByType('Pressable').find(node => node.props.accessibilityLabel === `Pan neighborhood ${direction}`);
    assert.equal(scroller.props.horizontal,true);
    assert.equal(arrow('left').props.disabled,true);
    await act(() => arrow('right').props.onPress());
    assert.deepEqual({...calls[0]}, {x:176,animated:false});
    await act(() => scroller.props.onScroll({nativeEvent:{contentOffset:{x:272}}}));
    assert.equal(arrow('right').props.disabled,true);
    await act(() => arrow('left').props.onPress());
    assert.deepEqual({...calls[1]}, {x:96,animated:false});
  } finally { if (renderer) await act(() => renderer.unmount()); }
});

test('street map uses eleven non-overlapping named touch targets without a numbered key', async () => {
  const { Panorama } = harness();
  const visits = [];
  let renderer;
  await act(() => { renderer = create(React.createElement(Panorama, { mapOnly: true, showTreehouses: true, onOpen: id => visits.push(id) })); });
  try {
    const viewport = renderer.root.findByProps({ testID: 'neighborhood-panorama-viewport' });
    const frame = renderer.root.findAllByType('View').find(node => node.props.testID === 'neighborhood-panorama-artwork');
    assert.equal(renderer.root.findAllByProps({testID:'neighborhood-map-key'}).length, 0);
    const expected = ['Lighthouse','Spa','Billiam','Calm','Westley','Tate','Chapo','Annie','Bobbie','Cabaret','Daddy'];
    for (const width of [320, 390, 844, 1024]) {
      await act(() => viewport.props.onLayout({nativeEvent:{layout:{width}}}));
      const sceneWidth = flatten(frame.props.style).width;
      const sceneHeight = sceneWidth / 1.5;
      await act(() => frame.props.onLayout({nativeEvent:{layout:{width:sceneWidth,height:sceneHeight}}}));
      assert.equal(sceneWidth, Math.max(960, width));
      assert.equal(renderer.root.findByType('ScrollView').props.scrollEnabled, width < sceneWidth);
      assert.equal(frame.findByProps({testID:'neighborhood-panorama-artwork-image'}).props.source, '../assets/characters/payplace-lane-street-map.jpg');
      const pins = frame.findAllByType('Pressable').filter(node => node.props.testID?.startsWith('map-pin-'));
      assert.deepEqual(pins.map(pin=>pin.props.testID.slice(8)),expected);
      assert.match(pins.find(pin=>pin.props.testID==='map-pin-Westley').props.accessibilityLabel, /Westley’s Den/);
      const boxes = [];
      for (const pin of pins) {
        const id = pin.props.testID.slice(8);
        assert.equal(pin.findAllByType('Text').length, 0);
        assert.match(pin.props.accessibilityLabel, /^(Visit |Tap the mailbox)/);
        const fn=pin.props.style, style=flatten(fn({pressed:false}));
        assert.equal(style.position,'absolute');
        assert.ok(style.width>=44); assert.ok(style.height>=44);
        const [l,t,r,b]=[style.left,style.top,style.left+style.width,style.top+style.height];
        assert.ok(l>=0&&t>=0&&r<=sceneWidth&&b<=sceneHeight);
        assert.ok(boxes.every(([pl,pt,pr,pb])=>pl>=r||pr<=l||pt>=b||pb<=t),'non-overlapping doors');
        boxes.push([l,t,r,b]);
        pin.props.onPress(); assert.equal(visits.at(-1),id);
      }
    }
  } finally { await act(() => renderer.unmount()); }
});

test('the panorama pauses its day and night effects while a panel covers it or Quiet Mode reduces motion',async()=>{
  for (const hour of [4,5,12,22,23]) {
    const {Panorama,animation}=harness(hour,true);
    let renderer;
    await act(async()=>{renderer=create(React.createElement(Panorama));});
    try {
      const scene=renderer.root.findAllByType('View').find(node=>node.props.testID==='neighborhood-panorama-artwork');
      await act(()=>scene.props.onLayout({nativeEvent:{layout:{width:335,height:335/3}}}));
      const skies = () => renderer.root.findAllByType('AnimatedView').map(node=>node.props.testID)
        .filter(id=>id==='neighborhood-airplane'||id==='neighborhood-shooting-star'||id==='neighborhood-saucer');
      const expected = [hour >= 18 || hour < 6 ? 'neighborhood-shooting-star' : 'neighborhood-airplane'];
      if (hour === 4 || hour === 23) expected.push('neighborhood-saucer');
      assert.deepEqual(skies(),expected);
      if (hour === 12) {
        const flyby = renderer.root.findByProps({ testID: 'neighborhood-airplane' });
        const plane = flyby.findByType('Image');
        assert.equal(plane.props.source, '../assets/characters/cameo-airplane.png');
        assert.equal(plane.props.resizeMode, 'contain');
        assert.equal(flyby.findAllByType('Ionicons').length, 0);
      }
      const before=animation.started;
      assert.ok(before>1);
      await act(()=>renderer.update(React.createElement(Panorama,{paused:true})));
      assert.ok(animation.stopped>0);
      assert.deepEqual(skies(),[]);
      assert.equal(animation.started,before);
      await act(()=>renderer.update(React.createElement(Panorama,{reduceAnimation:true})));
      assert.equal(animation.started,before);
      await act(()=>renderer.update(React.createElement(Panorama)));
      assert.ok(animation.started>before);
      assert.deepEqual(skies(),expected);
    } finally { await act(()=>renderer.unmount()); }
  }
});

const flybyHasRudolph = cameo => cameo.findAllByType('Image').some(node => node.props.testID === 'rudolph-red-nose' && node.props.source === '../assets/characters/cameo-santa.png');

test('each seasonal cameo uses its own fitted sprite and stops in Quiet Mode', async () => {
  const { neighborhoodSeasonalCameos } = await import('../src/neighborhood-time.mjs');
  for (const [month, day, hour, expected] of [
    [3,5,12,['bunny']], [9,31,21,['witches','cashper']],
    [10,26,12,['turkey']], [11,18,21,['santa']],
  ]) {
    const { Panorama } = harness(hour, true, new Date(2026, month, day, hour), neighborhoodSeasonalCameos);
    let renderer;
    await act(async () => { renderer = create(React.createElement(Panorama)); });
    try {
      const frame = renderer.root.findAllByType('View').find(node => node.props.testID === 'neighborhood-panorama-artwork');
      await act(() => frame.props.onLayout({nativeEvent:{layout:{width:335,height:335/3}}}));
      const findCameo = kind => renderer.root.findAllByType('AnimatedView').find(node => node.props.testID === `neighborhood-${kind}`);
      for (const kind of expected) {
        const cameo = findCameo(kind);
        if (kind === 'santa') {
          const team = cameo.findByProps({testID:'santa-articulated-flight'});
          const deer = team.findAllByType('AnimatedView').filter(({props}) => /^santa-reindeer-|^rudolph-red-nose$/.test(props.testID ?? ''));
          assert.equal(deer.length, 3);
          assert.equal(team.findAllByType('Image').filter(node => node.props.source.endsWith('-stride.png')).length, 3);
        } else {
          const image = cameo.findByType('Image');
          assert.equal(image.props.source, `../assets/characters/cameo-${kind}.png`);
          assert.equal(image.props.resizeMode, 'contain');
        }
      }
      await act(() => renderer.update(React.createElement(Panorama, {reduceAnimation:true})));
      for (const kind of expected) assert.equal(findCameo(kind), undefined);
    } finally { await act(() => renderer.unmount()); }
  }
});

test('Santa stays visible without animating when iPhone Reduce Motion is on', async () => {
  const { neighborhoodSeasonalCameos } = await import('../src/neighborhood-time.mjs');
  const { Panorama, animation } = harness(21, false, new Date(2026, 11, 18, 21), neighborhoodSeasonalCameos);
  let renderer;
  await act(async () => { renderer = create(React.createElement(Panorama)); });
  try {
    const frame = renderer.root.findAllByType('View').find(node => node.props.testID === 'neighborhood-panorama-artwork');
    await act(() => frame.props.onLayout({nativeEvent:{layout:{width:335,height:335/3}}}));
    const still = renderer.root.findAllByType('View').find(node => node.props.testID === 'neighborhood-santa-still');
    assert.ok(still && flybyHasRudolph(still));
    assert.equal(animation.started, 0);
    await act(() => renderer.update(React.createElement(Panorama, {reduceAnimation:true})));
    assert.equal(renderer.root.findAllByType('View').filter(node => node.props.testID === 'neighborhood-santa-still').length, 0);
  } finally { await act(() => renderer.unmount()); }
});

test('lake beacon is steady at night, pulses for an unread notice and respects reduced motion',async()=>{
  for(const [hour,motion,unread,expected] of [[12,true,false,'off'],[23,true,false,'steady'],[12,true,true,'pulse'],[23,false,true,'steady']]){
    const {Panorama}=harness(hour,motion);
    let renderer; const visited=[];
    try{
      await act(async()=>{renderer=create(React.createElement(Panorama,{showTreehouses:true,mapOnly:true,lighthouseUnread:unread,onOpen:id=>visited.push(id)}));});
      const beacon=renderer.root.findAllByType('AnimatedView').find(n=>n.props.testID==='lighthouse-beacon');
      assert.equal(beacon ? (flatten(beacon.props.style).opacity === 1 ? 'steady' : 'pulse') : 'off',expected);
      if (beacon) {
        assert.equal(beacon.findByType('Image').props.source, '../assets/characters/lighthouse-lantern-beam.png');
        assert.equal(flatten(beacon.props.style).backgroundColor, undefined);
      }
      const label=renderer.root.findAllByType('Pressable').find(n=>n.props.testID==='map-pin-Lighthouse');
      assert.equal(!!label.props.accessibilityHint,unread);
      label.props.onPress();assert.deepEqual(visited,['Lighthouse']);
    }finally{if(renderer)await act(()=>renderer.unmount());}
  }
});

test('rain preserves the street artwork and shelters the walking residents, including after weather or motion changes', async () => {
  for (const [hour, light] of [[8, 'day'], [18, 'night']]) {
    const {Panorama} = harness(hour, true, new Date(2026, 6, 13, hour, 0));
    const render = (kind, reduceAnimation = false) => React.createElement(Panorama, {
      mapOnly: true, sharedWeather: {kind}, reduceAnimation, onMeet() {},
    });
    let renderer;
    try {
      await act(async () => { renderer = create(render('rain')); });
      const ground = () => renderer.root.findByProps({testID: 'neighborhood-panorama-artwork-image'}).props.source;
      const find = id => renderer.root.findAll(node => typeof node.type === 'string' && node.props.testID === id);
      const frame = find('neighborhood-panorama-artwork')[0];
      await act(() => frame.props.onLayout({nativeEvent: {layout: {width: 810, height: 270}}}));
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 35)); });
      assert.equal(ground(), '../assets/characters/payplace-lane-street-map.jpg');
      assert.equal(find('town-weather-rain').length, 1);
      assert.equal(find('town-weather-rain')[0].findAllByType('Image').length, 2);
      assert.ok(find('walker-rain-umbrella').length > 0);
      await act(() => renderer.update(render('rain', true)));
      assert.equal(ground(), '../assets/characters/payplace-lane-street-map.jpg');
      assert.equal(find('town-weather-rain').length, 0);
      await act(() => renderer.update(render('clear')));
      assert.equal(ground(), '../assets/characters/payplace-lane-street-map.jpg');
      assert.equal(find('walker-rain-umbrella').length, 0);
      assert.equal(find('town-weather-rain').length, 0);
    } finally { if (renderer) await act(() => renderer.unmount()); }
  }
});


test('Daddy and the full cast are visible on Home even late at night with reduced motion', async () => {
  const { Panorama } = harness(23);
  const met = [], opened = [];
  let renderer;
  await act(() => { renderer = create(React.createElement(Panorama, {
    mapOnly: true, showTreehouses: true, reduceAnimation: true, onMeet: resident => met.push(resident),
    onOpen: id => opened.push(id),
  })); });
  try {
    const cast = renderer.root.findByProps({ testID: 'neighborhood-cast' });
    const cards = cast.findAllByType('Pressable');
    assert.deepEqual(cards.map(card => card.props.testID), [
      'map-cast-daddy', 'map-cast-bobbie', 'map-cast-westley', 'map-cast-tate', 'map-cast-chapo',
      'map-cast-annie', 'map-cast-billiam', 'map-cast-em', 'map-cast-wyatt', 'map-cast-tomas',
    ]);
    for (const card of cards) {
      const id=card.props.testID.slice('map-cast-'.length);
      const artwork=card.findByType('Image').props;
      assert.equal(artwork.source, `../assets/characters/headshots/${id}.jpg`);
      assert.equal(artwork.resizeMode, 'contain', 'the whole signed portrait stays visible');
      assert.equal(artwork.accessible, false, 'the card supplies the accessible label');
      assert.equal(artwork.style.width,104); assert.equal(artwork.style.height,104);
    }
    for (const card of cards.slice(0, 8)) {
      card.props.onPress();
      assert.match(card.props.accessibilityLabel, /^Meet /);
      assert.equal(card.props.testID, 'map-cast-' + met.at(-1).id);
      assert.ok(Array.isArray(met.at(-1).companions));
    }
    cards[8].props.onPress();
    cards[9].props.onPress();
    assert.deepEqual(opened, ['Lighthouse', 'Lighthouse']);
    assert.equal(renderer.root.findByProps({testID:'neighborhood-panorama-artwork'}).findAllByProps({testID:'neighborhood-cast'}).length, 0,
      'the cast is outside the artwork, so it does not cover pins');
  } finally { await act(() => renderer.unmount()); }
});

test('the December welcome reveals Annie and Billiam on a narrow phone unless a lighthouse alert takes priority', async () => {
  const { Panorama } = harness();
  const calls = [];
  const props = { mapOnly: true, reduceAnimation: true, };
  let renderer;
  const flush = () => act(() => new Promise(resolve => setTimeout(resolve, 5)));
  try {
    await act(() => { renderer = create(React.createElement(Panorama, props), {
      createNodeMock: element => element.type === 'ScrollView' ? { scrollTo: options => calls.push(options.x) } : null,
    }); });
    for (const width of [320, 375, 390, 430]) {
      await act(() => renderer.root.findByProps({testID:'neighborhood-panorama-viewport'}).props.onLayout({nativeEvent:{layout:{width}}}));
      await flush();
      const x = calls.at(-1);
      assert.ok(x <= 960 * .474 - 22 && x + width >= 960 * .584 + 22);
    }
    await act(() => renderer.update(React.createElement(Panorama, {...props, lighthouseUnread:true})));
    await flush();
    assert.equal(calls.at(-1), 960*.671-430/2);
  } finally { if (renderer) await act(() => renderer.unmount()); }
});

test('the illustrated map has soft night lights, clear-sky stars and no daytime or reduced-motion twinkle', async()=>{
  const render=async(hour,kind,opts={})=>{
    const {Panorama}=harness(hour,true,new Date(2026,6,13,hour));
    const element=(extra={})=>React.createElement(Panorama,{mapOnly:true,showTreehouses:true,
      sharedWeather:{kind},onOpen(){},...opts,...extra});
    let renderer;
    await act(async()=>{renderer=create(element());});
    const layer=id=>renderer.root.findAll(n=>typeof n.type==='string'&&n.props.testID===id);
    try {
      assert.equal(layer('town-weather-tint-snow').length,0);
      assert.equal(layer('town-weather-tint-cloudy').length,0);
      if(hour===12){
        assert.equal(layer('street-night-tone').length,0);
        assert.equal(layer('street-night-lights').length,0);
        assert.equal(layer('lane-night-stars-a').length,0);
        return;
      }
      const tone=layer('street-night-tone')[0];
      assert.equal(flatten(tone.props.style).backgroundColor,'rgba(8,19,56,0.24)');
      assert.equal(tone.props.pointerEvents,'none');
      const night=layer('street-night-lights')[0];
      assert.ok(night);
      assert.equal(night.props.pointerEvents,'none');
      const bulbs=layer('lane-night-lights')[0];
      assert.equal(bulbs.props.pointerEvents,'none');
      assert.notEqual(flatten(bulbs.props.style).opacity,0.87);
      assert.equal(layer('lane-night-stars-a').length,['rain','snow'].includes(kind)?0:1);
      assert.equal(layer('lane-night-stars-b').length,['rain','snow'].includes(kind)?0:1);
      for (const setting of [{reduceAnimation:true},{paused:true}]) {
        await act(()=>renderer.update(element(setting)));
        assert.equal(flatten(layer('lane-night-lights')[0].props.style).opacity,0.87);
        if(!['rain','snow'].includes(kind))assert.equal(flatten(layer('lane-night-stars-a')[0].props.style).opacity,0.87);
      }
      assert.equal(layer('map-pin-Annie').length,1);
    }finally{await act(()=>renderer.unmount());}
  };
  await render(12,'clear');
  await render(22,'clear');
  await render(22,'rain');
  await render(22,'snow');
  await render(22,'cloudy');
  await render(12,'snow');
});


test('fireflies stay off the winter map, returning on dry nights in spring',async()=>{
  for (const [month,day,kind,expected] of [[11,19,'clear',false],[0,1,'clear',false],[1,28,'clear',false],[2,1,'clear',true],[2,1,'snow',false]]) {
    const {Panorama}=harness(22,false,new Date(2026,month,day,22));
    let renderer;
    try {
      await act(()=>{renderer=create(React.createElement(Panorama,{mapOnly:true,reduceAnimation:true,sharedWeather:{kind}}));});
      const has=id=>renderer.root.findAll(n=>typeof n.type==='string'&&n.props.testID===id).length>0;
      assert.equal(has('neighborhood-firefly'),expected);
      assert.equal(has('street-night-lights'),true,'lanterns are independent of fireflies');
      assert.equal(has('lane-night-stars-a'),kind==='clear','stars remain on clear winter nights');
    } finally {if(renderer)await act(()=>renderer.unmount());}
  }
});


test('street cameos stay decorative and disappear when the map is covered', async()=>{
  for(const [hour,id,weather] of [[20,'annie-smores-cameo','clear'],[18,'annie-holiday-carolers-cameo','clear'],[13,'santa-portraits-cameo','clear'],[14,'frosty-hat-tip-cameo','snow'],[12,'annie-snowman-and-gifts-cameo','clear']]){
    const delayed=new Map();let key=0,draw=0;
    const runtime={Math:Object.assign(Object.create(Math),{random:()=> (++draw%3===0 && hour<18 && id!=='annie-snowman-and-gifts-cameo') ? .9 : .05}),
      setTimeout(fn,ms){delayed.set(++key,{fn,ms});return key;},
      clearTimeout(key){delayed.delete(key);}};
    const {Panorama}=harness(hour,true,new Date(2026,11,20,hour),()=>[],runtime);
    const render=extra=>React.createElement(Panorama,{mapOnly:true,showTreehouses:true,onOpen(){},
      sharedWeather:{kind:weather},reduceAnimation:true,...extra});
    let ui;
    try {
      await act(()=>{ui=create(render());});
      const frame=ui.root.findAllByType('View').find(node=>node.props.testID==='neighborhood-panorama-artwork');
      await act(()=>frame.props.onLayout({nativeEvent:{layout:{width:960,height:640}}}));
      const reveal=[...delayed.values()].find(x=>x.ms>6000);
      assert.ok(reveal,'dry eligible visit queues an occasional cameo');
      assert.equal(ui.root.findAllByType('Image').filter(n=>n.props.testID===id).length,0);
      await act(()=>reveal.fn());
      const cameo=ui.root.findAllByType('Image').find(n=>n.props.testID===id);
      assert.ok(cameo); assert.equal(cameo.props.pointerEvents,'none'); assert.equal(cameo.props.accessible,false);
      if(weather==='snow') assert.match(cameo.props.source,/frosty-tip-cameo/,'Reduce Motion uses a still hat-tip pose');
      await act(()=>ui.update(render({paused:true})));
      assert.equal(ui.root.findAllByType('Image').filter(n=>n.props.testID===id).length,0);
      assert.equal(ui.root.findAllByType('Pressable').filter(n=>n.props.testID?.startsWith('map-pin-')).length,11);
    } finally {if(ui)await act(()=>ui.unmount());}
  }
});


test('Frosty changes from ordinary snowman to hat tip only after his daytime arrival', async()=>{
  const delayed=new Map();let key=0;
  class LaterDate extends Date { static now() { return Date.now()+60*60*1000; } }
  let draw=0;
  const runtime={Date:LaterDate,Math:Object.assign(Object.create(Math),{random:()=> ++draw%3===0 ? .9 : .05}),
    setTimeout(fn,ms){delayed.set(++key,{fn,ms});return key;},
    clearTimeout(key){delayed.delete(key);}};
  const {Panorama}=harness(12,true,new Date(2026,11,21,12),()=>[],runtime);
  let ui;
  try{
    await act(()=>{ui=create(React.createElement(Panorama,{mapOnly:true,sharedWeather:{kind:'snow'}}));});
    const frame=ui.root.findAllByType('View').find(n=>n.props.testID==='neighborhood-panorama-artwork');
    await act(()=>frame.props.onLayout({nativeEvent:{layout:{width:960,height:640}}}));
    const picture=()=>ui.root.findAllByType('Image').find(n=>n.props.testID==='frosty-hat-tip-cameo');
    assert.equal(picture(),undefined);
    await act(()=>[...delayed.values()].find(x=>x.ms>7000).fn());
    assert.match(picture().props.source,/frosty-still-cameo/);
    await act(()=>[...delayed.values()].find(x=>x.ms===1900).fn());
    assert.match(picture().props.source,/frosty-tip-cameo/);
  }finally{if(ui)await act(()=>ui.unmount());}
});

test('New Year starts with Tate’s basket, then shows the replay still with Reduce Motion', async()=>{
  const delayed=new Map();let seq=0;
  let now=new Date(2026,11,31,23,59,55).getTime();
  class JubileeDate extends Date {static now(){return now;}}
  const runtime={Date:JubileeDate,setTimeout(fn,ms){delayed.set(++seq,{fn,ms});return seq;},
    clearTimeout(id){delayed.delete(id);}};
  const {Panorama}=harness(23,false,new Date(now),()=>[],runtime);
  let ui;
  const find=id=>ui.root.findAll(n=>typeof n.type==='string'&&n.props.testID===id)[0];
  try{
    await act(()=>{ui=create(React.createElement(Panorama,{mapOnly:true,showTreehouses:true,onOpen(){},sharedWeather:{kind:'clear'}}));});
    await act(()=>find('neighborhood-panorama-artwork').props.onLayout({nativeEvent:{layout:{width:960,height:640}}}));
    assert.equal(find('tate-new-year-sock-drop'),undefined);
    await act(()=>{for(const item of [...delayed.values()].filter(x=>x.ms===0))item.fn();});
    assert.ok(find('tate-new-year-sock-drop'));
    assert.equal(find('tate-new-year-sock-drop').props.pointerEvents,'none');
    assert.equal(find('neighborhood-fireworks-show'),undefined);
    assert.ok(find('tate-countdown-clock'));
    now+=5000;
    await act(()=>[...delayed.values()].find(x=>x.ms===5000).fn());
    assert.ok(find('neighborhood-fireworks-still'));
    assert.equal(find('neighborhood-fireworks-video'),undefined);
  }finally{if(ui)await act(()=>ui.unmount());}
});

test('New Year countdown starts at 23:59:50 and launches fireworks at midnight with motion enabled',async()=>{
  const delayed=new Map();let seq=0;
  let now=new Date(2026,11,31,23,59,49).getTime();
  class JubileeDate extends Date{static now(){return now;}}
  const runtime={Date:JubileeDate,setTimeout(fn,ms){delayed.set(++seq,{fn,ms});return seq;},clearTimeout(id){delayed.delete(id);}};
  const {Panorama}=harness(23,true,new Date(now),()=>[],runtime);
  let ui;
  const find=id=>ui.root.findAll(n=>typeof n.type==='string'&&n.props.testID===id)[0];
  try{
    await act(()=>{ui=create(React.createElement(Panorama,{mapOnly:true,onOpen(){},sharedWeather:{kind:'clear'}}));});
    await act(()=>find('neighborhood-panorama-artwork').props.onLayout({nativeEvent:{layout:{width:960,height:640}}}));
    assert.equal(find('tate-new-year-sock-drop'),undefined);
    now+=1000;
    await act(()=>[...delayed.values()].find(x=>x.ms===1000).fn());
    assert.ok(find('tate-countdown-clock'));
    assert.ok(find('jubilee-neighbors-gather'));
    for(const id of ['daddy','westley','chapo','billiam','em','bobbie'])assert.ok(find(`jubilee-neighbor-${id}`));
    assert.ok(ui.root.findByProps({testID:'jubilee-blanket-daddy'}));
    assert.ok(ui.root.findByProps({testID:'jubilee-blanket-em'}));
    assert.equal(find('tate-countdown-clock').findAllByType('Text')[0].props.children,10);
    assert.equal(find('tate-illuminated-year').findAllByType('Text')[1].props.children,2027);
    assert.equal(find('neighborhood-fireworks-show'),undefined);
    now+=10000;
    await act(()=>[...delayed.values()].find(x=>x.ms===10000).fn());
    assert.ok(find('neighborhood-fireworks-video'));
    assert.equal(find('tate-new-year-sock-drop'),undefined);
    assert.equal(find('jubilee-neighbors-gather'),undefined);
  }finally{if(ui)await act(()=>ui.unmount());}
});

test('New Year prelude shows Annie and Tate five seconds before the countdown',async()=>{
  const delayed=new Map();let seq=0;
  let now=new Date(2026,11,31,23,59,44).getTime();
  class JubileeDate extends Date{static now(){return now;}}
  const runtime={Date:JubileeDate,setTimeout(fn,ms){delayed.set(++seq,{fn,ms});return seq;},clearTimeout(id){delayed.delete(id);}};
  const {Panorama}=harness(23,true,new Date(now),()=>[],runtime);
  let ui;
  const find=id=>ui.root.findAll(n=>typeof n.type==='string'&&n.props.testID===id)[0];
  try{
    await act(()=>{ui=create(React.createElement(Panorama,{mapOnly:true,onOpen(){},sharedWeather:{kind:'clear'}}));});
    await act(()=>find('neighborhood-panorama-artwork').props.onLayout({nativeEvent:{layout:{width:960,height:640}}}));
    assert.equal(find('tate-jubilee-prelude'),undefined);
    now+=1000;
    await act(()=>[...delayed.values()].find(x=>x.ms===1000).fn());
    assert.ok(find('tate-jubilee-prelude'));
    assert.equal(find('tate-countdown-clock'),undefined);
    now+=5000;
    await act(()=>[...delayed.values()].find(x=>x.ms===6000).fn());
    assert.ok(find('tate-countdown-clock'));
    assert.equal(find('tate-jubilee-prelude'),undefined);
  }finally{if(ui)await act(()=>ui.unmount());}
});

test('New Year replay does not start when Quiet Mode is enabled', async()=>{
  const {Panorama}=harness(0,true,new Date(2027,0,1,0,1));
  let ui;
  try{
    await act(()=>{ui=create(React.createElement(Panorama,{mapOnly:true,reduceAnimation:true}));});
    assert.equal(ui.root.findAllByProps({testID:'neighborhood-fireworks-replay'}).length,0);
  }finally{if(ui)await act(()=>ui.unmount());}
});


test('visible front doors and separate signs resolve to the same correct destinations after panning', async()=>{
  const { Panorama }=harness();
  const visited=[];let ui;
  try {
    await act(()=>{ui=create(React.createElement(Panorama,{mapOnly:true,showTreehouses:true,onOpen:id=>visited.push(id)}));});
    const find=id=>ui.root.findAll(n=>typeof n.type==='string'&&n.props.testID===id)[0];
    const points=[
      ['Daddy',186,490],['Daddy',215,685],['Daddy',475,687],
      ['Bobbie',1434,625],['Bobbie',1410,739],['Bobbie',1483,508],
      ['Calm',998,580],['Calm',953,452],
      ['Cabaret',1265,508],['Billiam',895,570],['Annie',726,561],
    ];
    for(const viewport of [320,390,844,1120]){
      const width=Math.max(viewport,960),height=width/1.5;
      await act(()=>find('neighborhood-panorama-viewport').props.onLayout({nativeEvent:{layout:{width:viewport}}}));
      await act(()=>find('neighborhood-panorama-artwork').props.onLayout({nativeEvent:{layout:{width,height}}}));
      const targets=ui.root.findAllByType('Pressable').filter(n=>/^map-(pin|entrance)-/.test(n.props.testID||''));
      assert.equal(targets.length,15);
      for(const [dest,pX,pY] of points){
        const sceneX=pX*width/1536, y=pY*height/1024;
        const pan=Math.min(width-viewport,Math.max(0,sceneX-viewport/2));
        const tapX=sceneX-pan;
        assert.ok(tapX>=0 && tapX<=viewport);
        const hits=targets.filter(n=>{
          const b=flatten(n.props.style({pressed:false}));
          return tapX>=b.left-pan && tapX<=b.left+b.width-pan && y>=b.top && y<=b.top+b.height;
        });
        assert.equal(hits.length,1,`Only one destination at ${pX},${pY} (viewport ${viewport})`);
        hits[0].props.onPress();
        assert.equal(visited.at(-1),dest);
      }
      for(const alternate of targets.filter(n=>n.props.testID.startsWith('map-entrance-')))
        assert.equal(alternate.props.accessible,false,'VoiceOver announces each destination once');
    }
  } finally {if(ui)await act(()=>ui.unmount());}
});

test('Christmas lights and wreaths follow buildings and trees, never the road or touch targets',async()=>{
  const {Panorama}=harness(22,false,new Date(2026,11,19,22),()=>[],{welcomeTheme:()=> 'winter-holidays'});
  const opened=[];let ui;
  try{
    await act(()=>{ui=create(React.createElement(Panorama,{mapOnly:true,showTreehouses:true,onOpen:id=>opened.push(id)}));});
    const find=id=>ui.root.findAll(n=>typeof n.type==='string'&&n.props.testID===id)[0];
    await act(()=>find('neighborhood-panorama-artwork').props.onLayout({nativeEvent:{layout:{width:960,height:640}}}));
    assert.equal(find('annie-christmas-decor').props.pointerEvents,'none');
    const annieWreath=find('annie-door-wreath');
    assert.ok(annieWreath);
    const wreathBounds=annieWreath.props.nativeBounds;
    const wreathCenter=[wreathBounds.left+wreathBounds.width/2,wreathBounds.top+wreathBounds.height/2];
    assert.deepEqual(wreathCenter,[727*960/1536,528*640/1024]);
    assert.ok(wreathBounds.left>=703*960/1536 && wreathBounds.left+wreathBounds.width<=751*960/1536);
    assert.ok(wreathBounds.top+wreathBounds.height<571*640/1024,'the entire wreath sits above the bottom door panels and steps');
    assert.equal(annieWreath.props.source,'../assets/characters/seasonal/annie-door-wreath.png');
    assert.ok(find('annie-branch-lights').children.length>=20);
    const chalkboard=find('em-spa-santa-paws-chalkboard');
    assert.equal(chalkboard.props.pointerEvents,'none');
    assert.equal(chalkboard.findByType('Text').props.children.join(''),'Photos with\nSanta Paws');
    const chalkboardBounds=flatten(chalkboard.props.style);
    const spaDoor=flatten(find('map-pin-Spa').props.style({pressed:false}));
    assert.ok(chalkboardBounds.left+chalkboardBounds.width<spaDoor.left,'the sign stays to the left of the entrance');
    const spaWindows=find('em-spa-holiday-windows');
    assert.equal(spaWindows.props.pointerEvents,'none');
    for(const [index,x] of [[0,1210],[1,1398]]) {
      const w=find(`em-spa-window-wreath-${index}`).props.nativeBounds;
      assert.equal(w.left+w.width/2,x*960/1536);
      assert.equal(w.top+w.height/2,354*640/1024);
    }
    const roofLights=find('street-roof-lights');
    assert.equal(roofLights.props.pointerEvents,'none');
    assert.ok(roofLights.children.length>=41);
    for(const [id,ground] of [['tree-daddy',766],['tree-annie',642],['gingerbread-daddy',758],
      ['gingerbread-chapo',636],['santa-cabaret',688],['reindeer-cabaret',738],['reindeer-annie',655]]){
      const decoration=find(`lane-yard-${id}`);
      assert.equal(decoration.props.accessible,false);
      assert.equal(decoration.props.nativeBounds.top+decoration.props.nativeBounds.height,ground*640/1024);
    }
    assert.ok(roofLights.children.every(bulb=>parseFloat(bulb.props.style[1].top)<50));
    for (const place of ['Daddy','Tate','Calm','Boutique']) {
      const wreath=find(`street-holiday-wreath-${place}`);
      assert.ok(wreath && wreath.props.style.top<640*0.66);
      assert.equal(wreath.props.accessible,false);
    }
    assert.equal(ui.root.findAllByType('Image').filter(x=>x.props.source==='../assets/characters/seasonal/decor-winter-holidays.png').length,0);
    for (const id of ['Annie','Tate','Daddy','Calm','Bobbie','Spa']) find(`map-pin-${id}`).props.onPress();
    assert.deepEqual(opened,['Annie','Tate','Daddy','Calm','Bobbie','Spa']);
  }finally{if(ui)await act(()=>ui.unmount());}
});

test('the Christmas yard displays come down when New Year decor goes up',async()=>{
  const date=new Date(2026,11,26,20);
  const theme=require('../src/neighborhood-time.mjs').neighborhoodWelcomeTheme;
  const {Panorama}=harness(20,false,date,()=>[],{welcomeTheme:theme});
  let ui;
  try {
    await act(()=>{ui=create(React.createElement(Panorama,{mapOnly:true}));});
    const find=id=>ui.root.findAll(n=>typeof n.type==='string'&&n.props.testID===id)[0];
    await act(()=>find('neighborhood-panorama-artwork').props.onLayout({nativeEvent:{layout:{width:960,height:640}}}));
    assert.equal(find('annie-christmas-decor'),undefined);
    assert.equal(find('lane-yard-santa-cabaret'),undefined);
    assert.equal(find('em-spa-holiday-windows'),undefined);
    assert.equal(find('em-spa-santa-paws-chalkboard'),undefined);
    assert.ok(ui.root.findAllByType('Image').some(x=>x.props.source.endsWith('/decor-new-year.png')));
  } finally {if(ui)await act(()=>ui.unmount());}
});

test('street weather stays on measured cobblestones, lets doors work, and settles after snow', async () => {
  const now = new Date(2026,11,21,19);
  const { Panorama } = harness(19, false, now);
  const opened = [];
  const props = { mapOnly: true, showTreehouses: true, onOpen: id => opened.push(id) };
  const state = (kind, label = 'Weather Test') => React.createElement(Panorama, {...props,sharedWeather:{kind,label}});
  const has = id => renderer.root.findAllByType('View').find(node=>node.props.testID===`neighborhood-street-surface-${id}`);
  let renderer;
  await act(()=>{renderer=create(state('snow'));});
  try {
    assert.equal(has('snow'),undefined,'weather artwork waits for measured panorama');
    const frame=renderer.root.findAllByType('View').find(node=>node.props.testID==='neighborhood-panorama-artwork');
    await act(()=>frame.props.onLayout({nativeEvent:{layout:{width:960,height:640}}}));
    const settled = has('snow');
    assert.ok(settled);
    assert.equal(settled.props.pointerEvents,'none');
    assert.ok(settled.props.style.top > 410,'no snow asset is on doorways or sky');
    assert.ok(settled.findByType('Image').props.source.endsWith('street-settled-snow.png'));
    assert.equal(renderer.root.findByType('ScrollView').props.onScroll,undefined,'no JavaScript for native map swipes');
    await act(()=>renderer.root.findByProps({testID:'map-pin-Annie'}).props.onPress());
    assert.deepEqual(opened,['Annie']);
    await act(()=>renderer.update(state('cloudy')));
    assert.ok(has('snow-residue'));
    assert.equal(has('snow'),undefined);
    await act(()=>renderer.update(state('rain')));
    assert.ok(has('rain').findByType('Image').props.source.endsWith('street-reflective-puddles.png'));
    assert.equal(has('snow-residue'),undefined);
    await act(()=>renderer.update(state('clear')));
    assert.equal(has('rain'),undefined);
    assert.equal(has('snow-residue'),undefined,'rain cleared earlier snowfall');
    await act(()=>renderer.update(state('snow')));
    assert.ok(has('snow'));
    await act(()=>renderer.update(state('clear','Another Town')));
    assert.equal(has('snow-residue'),undefined,'snow is restricted to the prior locality');
  } finally {await act(()=>renderer.unmount());}
});

test('Tate basket travels down and up, opens one hideout, and offers a still route',async()=>{
  for(const motion of [true,false]){
    const {Panorama,animation}=harness(12,motion);
    const visits=[];
    const options={mapOnly:true,showTreehouses:true,onOpen:id=>visits.push(id)};
    let ui;
    await act(()=>{ui=create(React.createElement(Panorama,options));});
    try{
      const frame=ui.root.findAllByType('View').find(n=>n.props.testID==='neighborhood-panorama-artwork');
      await act(()=>frame.props.onLayout({nativeEvent:{layout:{width:960,height:640}}}));
      const button=()=>ui.root.findByProps({testID:'map-tate-basket'});
      await act(()=>button().props.onPress());
      if(motion){
        assert.ok(ui.root.findByProps({testID:'tate-basket-in-motion'}));
        assert.equal(button().props.accessibilityState.busy,true);
        await act(()=>button().props.onPress());
        assert.equal(animation.rides.length,1);
        assert.equal(animation.rides[0].steps.length,3);
        assert.equal(visits.length,0);
        await act(()=>animation.rides[0].callback({finished:true}));
        assert.equal(ui.root.findAllByProps({testID:'tate-basket-in-motion'}).length,0);
        // A pending ride must not open the room after the map is covered.
        await act(()=>button().props.onPress());
        await act(()=>ui.update(React.createElement(Panorama,{...options,paused:true})));
        await act(()=>animation.rides[1].callback({finished:true}));
      } else {
        assert.equal(animation.rides.length,0);
      }
      assert.deepEqual(visits,['Tate']);
      await act(()=>ui.root.findByProps({testID:'map-pin-Tate'}).props.onPress());
      assert.deepEqual(visits,['Tate','Tate']);
    }finally{await act(()=>ui.unmount());}
  }
});

test('a failed offline map image can be retried without losing access to named places', async () => {
  const {Panorama} = harness();
  const visits = [];
  let renderer;
  const layout = {nativeEvent:{layout:{width:960,height:640}}};
  try {
    await act(()=>{renderer=create(React.createElement(Panorama,{mapOnly:true,showTreehouses:true,onOpen:id=>visits.push(id)}));});
    await act(()=>renderer.root.findAllByType('View').find(node=>node.props.testID==='neighborhood-panorama-artwork').props.onLayout(layout));
    const image = renderer.root.findAllByType('Image').find(node=>node.props.testID==='neighborhood-panorama-artwork-image');
    assert.ok(image);
    await act(()=>image.props.onError({nativeEvent:{error:'unavailable'}}));
    assert.ok(renderer.root.findByProps({testID:'neighborhood-recovery'}));
    for(const id of ['Daddy','Bobbie','Calm','Tate','Lighthouse','Spa','Billiam','Annie','Westley','Chapo','Cabaret']) {
      await act(()=>renderer.root.findByProps({testID:`map-recovery-${id}`}).props.onPress());
    }
    assert.equal(visits.length,11);
    await act(()=>renderer.root.findByProps({testID:'neighborhood-map-retry'}).props.onPress());
    assert.ok(renderer.root.findByProps({testID:'neighborhood-panorama-viewport'}));
    assert.equal(renderer.root.findAllByProps({testID:'neighborhood-recovery'}).length,0);
  } finally { if(renderer) await act(()=>renderer.unmount()); }
});
