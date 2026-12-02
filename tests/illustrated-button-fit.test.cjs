const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const babel = require('@babel/core');
const React = require('react');
const { create, act } = require('react-test-renderer');
global.IS_REACT_ACT_ENVIRONMENT = true;
const flatten = style => Object.assign({}, ...(Array.isArray(style) ? style.flat(Infinity) : [style]).filter(Boolean));

function loadButton() {
  const Image = props => React.createElement('Image', props);
  Image.resolveAssetSource = source => source;
  const ui = { Image, View: 'View', StyleSheet: { create: s => s, flatten } };
  const cache = new Map();
  function load(name) {
    if (cache.has(name)) return cache.get(name).exports;
    const file = path.join(__dirname, '../src', name + '.js');
    const module = { exports: {} };
    cache.set(name, module);
    const code = babel.transformSync(fs.readFileSync(file, 'utf8'), { configFile: false, babelrc: false,
      plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'] }).code;
    vm.runInNewContext(code, { module, exports: module.exports, require: dep => {
      if (dep === 'react') return React;
      if (dep === 'react-native') return ui;
      if (dep === './MascotTouchable') return { MascotTouchable: 'TouchableOpacity' };
      if (dep === './Privacy') return { Text: 'Text' };
      if (dep === './ArtworkBrandMark') return { __esModule: true, default: () => null };
      if (dep === './brand') return { payplaceColors: { purple: '#8435CB', ink: '#071A3A', coral: '#FF6464' } };
      return load(dep.replace('./', ''));
    } }, { filename: file });
    return module.exports;
  }
  return load('IllustratedButton').default;
}

test('square and portrait button scenes keep every edge above their labels after phone resizing', async () => {
  const Button = loadButton();
  for (const artwork of [{ width: 360, height: 360 }, { width: 410, height: 420 }]) {
    let renderer;
    let presses = 0;
    await act(() => { renderer = create(React.createElement(Button, { artwork, label: 'Security & backup',
      selected: true, onPress: () => presses++, style: { width: 160, height: 65, maxHeight: 65, aspectRatio: 4 } })); });
    try {
      const button = renderer.root.findByType('TouchableOpacity');
      const style = flatten(button.props.style);
      assert.equal(style.height, undefined, 'a shallow legacy height cannot clip the artwork');
      assert.equal(style.maxHeight, undefined);
      assert.equal(style.aspectRatio, undefined);
      const frame = renderer.root.findByType('View');
      assert.equal(flatten(frame.props.style).aspectRatio, artwork.width / artwork.height);
      assert.equal(flatten(frame.props.style).position, undefined, 'artwork takes up normal layout space');
      const caption = renderer.root.findByType('Text');
      assert.equal(flatten(caption.props.style).position, undefined, 'label follows the artwork');
      assert.equal(button.props.accessibilityState.selected, true);
      for (const width of [70, 96, 124, 175, 350]) {
        const height = width * artwork.height / artwork.width;
        await act(() => frame.props.onLayout({ nativeEvent: { layout: { width, height } } }));
        const image = renderer.root.findByType('Image');
        assert.equal(image.props.resizeMode, 'contain');
        assert.equal(image.props.style.width, width);
        assert.equal(image.props.style.height, height);
      }
      await act(() => button.props.onPress());
      assert.equal(presses, 1);
    } finally { await act(() => renderer.unmount()); }
  }
});
