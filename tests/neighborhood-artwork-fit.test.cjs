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
function harness(hour=12, motionEnabled=false, date = new Date(2026,9,15,hour), seasonalCameos = () => []){
  const animation={started:0,stopped:0};
  // Simulate the actual failure: natural source dimensions survive unless the
  // rendered Image explicitly overrides both width AND height.
  const Image=props=>React.createElement('Image',{...props,nativeBounds:flatten([{width:2048,height:1254},props.style])});
  const ui={Image,useWindowDimensions:()=>({width:390,height:844,fontScale:1}),View:'View',TouchableOpacity:'TouchableOpacity',Pressable:'Pressable',ScrollView:'ScrollView',Text:'Text',StyleSheet:{create:s=>s,absoluteFillObject:{position:'absolute'}},
    AppState:{currentState:'active',addEventListener:()=>({remove(){}})},
    AccessibilityInfo:{isReduceMotionEnabled:async()=>!motionEnabled,addEventListener:()=>({remove(){}})},
    Easing:{linear:'linear',sin:'sin',inOut:fn=>fn},
    Animated:{View:'AnimatedView',Image,Value:class{setValue(){} interpolate(){return 0;}},
      add(){return 0;},modulo(){return {interpolate(){return 0;}};},delay(){},
      timing(){return {start(){},stop(){}};},sequence(){},loop(){return {start(){animation.started++;},stop(){animation.stopped++;}};}}};
  const cache=new Map();
  function load(name){
    const file=path.resolve(__dirname,'../src',name);
    if(cache.has(file))return cache.get(file).exports;
    const module={exports:{}};cache.set(file,module);
    const code=babel.transformSync(fs.readFileSync(file,'utf8'),{configFile:false,babelrc:false,
      plugins:['@babel/plugin-transform-react-jsx','@babel/plugin-transform-modules-commonjs']}).code;
    vm.runInNewContext(code,{module,exports:module.exports,setTimeout,clearTimeout,setInterval,clearInterval,require:dep=>{
    if (dep === './MascotTouchable') return { MascotTouchable: 'TouchableOpacity', MascotPressable: 'Pressable' };
    if (dep === './Encouragement') return { EncouragementSpot: () => null };
      if(dep==='react')return React;
      if(dep==='@expo/vector-icons')return {Ionicons:'Ionicons'};
      if(dep==='react-native')return ui;
      if(dep==='./Privacy')return {Text:'Text'};
      if(dep==='./useNeighborhoodClock')return {__esModule:true,default:()=>date};
      if(dep==='./neighborhood-time.mjs')return {neighborhoodWelcomeTheme:()=> 'halloween',isNeighborhoodNight:()=>hour>=18||hour<6,neighborhoodSeasonalCameos:seasonalCameos,neighborhoodWelcomeLocations:require("../src/neighborhood-time.mjs").neighborhoodWelcomeLocations};
      if(dep.endsWith('.png')||dep.endsWith('.jpeg')||dep.endsWith('.jpg'))return dep;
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
          assert.equal(image.props.source, `../assets/characters/neighborhood-panorama-${hour >= 18 ? 'night' : 'day'}.png`);
          assert.equal(flatten(frame.props.style).width,width,'the complete scene is wider than the viewport');
        }
        if (id === 'bank-tab-artwork') {
          const badge = frame.findAllByType('Image').find(node => node.props.source === '../assets/branding/payplace-icon.png');
          assert.ok(badge, 'bank facade uses the locked PayPlace logo');
          assert.equal(image.props.source, '../assets/characters/nav-plaid-bank-blank-sign.png');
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

test('numbered map pins and the separate location key work in both orientations', async () => {
  const { Panorama } = harness();
  const visits = [];
  let renderer;
  await act(() => { renderer = create(React.createElement(Panorama, { mapOnly: true, showTreehouses: true, onOpen: id => visits.push(id) })); });
  try {
    const viewport = renderer.root.findByProps({ testID: 'neighborhood-panorama-viewport' });
    const frame = renderer.root.findAllByType('View').find(node => node.props.testID === 'neighborhood-panorama-artwork');
    const key = renderer.root.findByProps({ testID: 'neighborhood-map-key' });
    for (const width of [390, 844, 320]) {
      await act(() => viewport.props.onLayout({ nativeEvent: { layout: { width } } }));
      const sceneWidth = flatten(frame.props.style).width;
      assert.equal(sceneWidth, Math.max(740, width));
      assert.equal(renderer.root.findByType('ScrollView').props.scrollEnabled, width < sceneWidth);
      const pins = frame.findAllByType('Pressable').filter(node => node.props.testID?.startsWith('map-pin-'));
      const links = key.findAllByType('Pressable');
      assert.equal(pins.length, 11);
      assert.equal(links.length, pins.length);
      assert.equal(links[1].props.testID, 'map-place-Spa');
      assert.equal(links[1].findAllByType('Text')[1].props.children, 'Em’s Pet Spa');
      const targets = [];
      for (const [index, pin] of pins.entries()) {
        const id = pin.props.testID.slice(8);
        assert.equal(pin.findByType('Text').props.children, index + 1, 'no name covers the artwork');
        const style = flatten(pin.props.style);
        assert.equal(style.position, 'absolute');
        assert.equal(style.minHeight, 44);
        let box;
        if (id === 'Annie') {
          const left = sceneWidth * parseFloat(style.left) / 100;
          const bottom = sceneWidth / 3 * (1 - parseFloat(style.bottom) / 100);
          box = [left, bottom - sceneWidth / 3 * parseFloat(style.height) / 100,
            left + sceneWidth * parseFloat(style.width) / 100, bottom];
          assert.match(pin.props.accessibilityHint, /red door in her trunk/);
          assert.equal(pin.findByType('Image').props.source, '../assets/characters/town-annie-oak.png');
          assert.ok(box[2] < sceneWidth * 0.26, 'Annie stays just left of the mailbox');
        } else {
          assert.equal(style.width, 44);
          const x = sceneWidth * parseFloat(style.left) / 100;
          const y = sceneWidth / 3 * parseFloat(style.top) / 100;
          box = [x - 22, y - 22, x + 22, y + 22];
        }
        const [l, t, r, b] = box;
        assert.ok(l >= 0 && t >= 0 && r <= sceneWidth && b <= sceneWidth / 3);
        assert.ok(targets.every(([pl, pt, pr, pb]) => pl >= r || pr <= l || pt >= b || pb <= t), 'map targets never overlap');
        targets.push(box);
        pin.props.onPress();
        assert.equal(visits.at(-1), id);
        assert.equal(links[index].props.testID, `map-place-${id}`);
        assert.equal(links[index].findAllByType('Text')[0].props.children, index + 1);
        assert.ok(links[index].findAllByType('Text')[1].props.children);
        links[index].props.onPress();
        assert.equal(visits.at(-1), id);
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

const flybyHasRudolph = cameo => cameo.findAllByType('View').some(node => node.props.testID === 'rudolph-red-nose');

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
        const image = findCameo(kind).findByType('Image');
        assert.equal(image.props.source, `../assets/characters/cameo-${kind}.png`);
        assert.equal(image.props.resizeMode, 'contain');
        if (kind === 'santa') assert.ok(flybyHasRudolph(findCameo(kind)));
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
      const label=renderer.root.findAllByType('Pressable').find(n=>n.props.accessibilityLabel==='Visit Wyatt and Tomas’s Lighthouse');
      assert.equal(!!label.props.accessibilityHint,unread);
      label.props.onPress();assert.deepEqual(visited,['Lighthouse']);
    }finally{if(renderer)await act(()=>renderer.unmount());}
  }
});

test('rain uses wet paths and shelters the walking residents, including after weather or motion changes', async () => {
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
      assert.equal(ground(), '../assets/characters/weather/rainy-' + light + '.jpg');
      assert.equal(find('town-weather-rain').length, 1);
      assert.equal(find('town-weather-rain')[0].findAllByType('Image').length, 2);
      assert.ok(find('walker-rain-umbrella').length > 0);
      await act(() => renderer.update(render('rain', true)));
      assert.equal(ground(), '../assets/characters/weather/rainy-' + light + '.jpg');
      assert.equal(find('town-weather-rain').length, 0);
      await act(() => renderer.update(render('clear')));
      assert.equal(ground(), '../assets/characters/neighborhood-panorama-' + light + '.png');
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
    const daddy = cards[0];
    const portrait = daddy.findByProps({ accessibilityRole: 'image' });
    await act(() => portrait.props.onLayout({ nativeEvent: { layout: { width: 66, height: 66 } } }));
    assert.equal(daddy.findByType('Image').props.source, '../assets/characters/references/family-reference.png');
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
  const props = { mapOnly: true, reduceAnimation: true, openingTheme: 'winter-holidays' };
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
      assert.ok(x <= 740 * .144 && x + width >= 740 * .26);
    }
    await act(() => renderer.update(React.createElement(Panorama, {...props, lighthouseUnread:true})));
    await flush();
    assert.equal(calls.at(-1), 155);
  } finally { if (renderer) await act(() => renderer.unmount()); }
});
