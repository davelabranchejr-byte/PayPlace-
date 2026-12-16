const test=require('node:test'), assert=require('node:assert/strict'), React=require('react');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), babel=require('@babel/core');
const {create,act}=require('react-test-renderer');
global.IS_REACT_ACT_ENVIRONMENT=true;
test('mail gag animates without taking touch or screen reader control, then leaves inbox usable',async()=>{
  const {nextOwnerMailAlert}=await import('../src/owner-mail-alert.mjs');
  const source=fs.readFileSync(path.join(__dirname,'../src/BilliamOwnerMailAlert.js'),'utf8');
  const code=babel.transformSync(source,{configFile:false,babelrc:false,plugins:['@babel/plugin-transform-react-jsx','@babel/plugin-transform-modules-commonjs']}).code;
  let finish, config, renderer;
  const native={AccessibilityInfo:{isReduceMotionEnabled:async()=>false,addEventListener:()=>({remove(){}})},
    Easing:{linear:()=>{}},Image:'Image',Pressable:'Pressable',Text:'Text',View:'View',
    StyleSheet:{absoluteFillObject:{position:'absolute'},create:s=>s},
    Animated:{View:'AnimatedView',Value:class {setValue(){} interpolate(options){return options;}},
      timing:(_progress,options)=>{config=options;return {start(fn){finish=fn;},stop(){}};}}};
  const sandbox={exports:{},require:n=>n==='react'?React:n==='react-native'?native:n.endsWith('.mjs')?{nextOwnerMailAlert}:n};
  vm.runInNewContext(code,sandbox);
  const Alert=sandbox.exports.default;
  const on=()=>React.createElement(Alert,{show:true,unread:1});
  try {
    await act(async()=>{renderer=create(on());});
    const overlay=renderer.root.findByProps({testID:'billiam-disconnect-prank'});
    assert.equal(overlay.props.pointerEvents,'none');
    assert.equal(overlay.props.accessibilityElementsHidden,true);
    assert.match(JSON.stringify(renderer.toJSON()),/BILLIAM’S DISCONNECT NOTICE/);
    assert.match(JSON.stringify(overlay.props.children.props.children.map(x=>x.props.children||x.props.source)),/Money without shame/);
    assert.equal(config.duration,1740);
    assert.ok(config.useNativeDriver);
    await act(()=>finish({finished:true}));
    assert.equal(renderer.root.findAllByProps({testID:'billiam-disconnect-prank'}).length,0);
    assert.equal(renderer.root.findAllByProps({testID:'billiam-owner-mail-alert'}).length,1);
    await act(()=>renderer.update(React.createElement(Alert,{show:false,unread:1})));
    assert.equal(renderer.root.findAllByProps({testID:'billiam-owner-mail-alert'}).length,0);
  } finally {if(renderer) await act(()=>renderer.unmount());}
});
