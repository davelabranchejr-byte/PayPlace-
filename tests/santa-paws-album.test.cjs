const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const babel=require('@babel/core');
const React=require('react');
const {create,act}=require('react-test-renderer');
global.IS_REACT_ACT_ENVIRONMENT=true;

test('Christmas spa opens all eight portraits with a Santa-free keepsake and returns from the album',async()=>{
  const input=fs.readFileSync(path.join(__dirname,'../src/PetSpa.js'),'utf8')
    .replace(/^import .*;\n/gm,'').replace(/export default function /g,'function ').replace(/export function /g,'function ');
  const code=babel.transformSync(input,{configFile:false,babelrc:false,
    plugins:['@babel/plugin-transform-react-jsx']}).code;
  const scenes=await import('../src/spa-scenes.mjs');
  const date=class extends Date {constructor(){super(2026,11,19);}};
  const sandbox={React,useState:React.useState,useRef:React.useRef,useEffect:React.useEffect,Date:date,globalThis,
    require:asset=>asset,StyleSheet:{create:s=>s,absoluteFillObject:{}},
    AppState:{currentState:'active',addEventListener:()=>({remove(){}})},
    AccessibilityInfo:{isReduceMotionEnabled:async()=>true,addEventListener:()=>({remove(){}})},
    Platform:{OS:'ios'},normalizeLibrary:()=>({loans:{}}),LIBRARY_BOOKS:[{id:'book'}],
    WILD_TURKEYS_ART:'turkeys',...scenes,...Object.fromEntries(
      ['ScrollView','View','Text','TouchableOpacity','FittedArtwork','InteractiveRoom','EncouragementSpot','RoomVisitors'].map(t=>[t,t])),
    module:{exports:{}}};
  vm.runInNewContext(code+'\nmodule.exports={PetSpa};',sandbox);
  let r;
  try{
    await act(()=>{r=create(React.createElement(sandbox.module.exports.PetSpa));});
    const by=id=>r.root.findByProps({testID:id});
    await act(()=>by('spa-open-santa-paws').props.onPress());
    assert.ok(by('spa-santa-paws-album'));
    assert.equal(by('spa-santa-paws-prev').props.disabled,true);
    const seen=[];
    for(let i=0;i<8;i++){
      const img=by('spa-santa-paws-photo').props;
      seen.push(img.source);
      assert.ok(fs.existsSync(path.resolve(__dirname,'../src',img.source)));
      if(i===3) {
        assert.match(img.source,/Wyatt-and-Tomas-Keepsakes/);
        assert.match(img.accessibilityLabel,/ornaments.*soccer ball/);
      }
      if(i<7)await act(()=>by('spa-santa-paws-next').props.onPress());
    }
    assert.equal(new Set(seen).size,8);
    assert.equal(by('spa-santa-paws-next').props.disabled,true);
    await act(()=>by('spa-santa-paws-back').props.onPress());
    assert.ok(by('spa-open-santa-paws'));
  }finally{if(r)await act(()=>r.unmount());}
});
