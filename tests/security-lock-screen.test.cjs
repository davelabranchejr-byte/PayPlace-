const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const babel = require('@babel/core');
const React = require('react');
const { create, act } = require('react-test-renderer');
global.IS_REACT_ACT_ENVIRONMENT = true;

function load(file, dependencies) {
  const code = babel.transformSync(fs.readFileSync(path.join(__dirname, '../src', file), 'utf8'), {
    configFile: false, babelrc: false,
    plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'],
  }).code;
  const sandbox = { module: { exports: {} }, exports: {},
    require: name => name === './MascotTouchable' ? { MascotTouchable: 'TouchableOpacity', MascotPressable: 'Pressable' } : name === 'react' ? React : dependencies[name],
    setInterval: () => 1, clearInterval: () => {}, setTimeout, clearTimeout,
  };
  sandbox.exports = sandbox.module.exports;
  vm.runInNewContext(code, sandbox);
  return sandbox.module.exports.default;
}

test('lock scenes follow the calendar and preserve a reachable native unlock control', async () => {
  const calendar = await import('../src/neighborhood-time.mjs');
  let date, viewport, renderer, taps = 0;
  const cases = [
    ['spring', 4, 14], ['summer', 5, 20], ['autumn', 8, 20], ['winter', 1, 10],
    ['halloween', 9, 31], ['easter', 3, 5], ['independence-day', 6, 4],
    ['thanksgiving', 10, 26], ['winter-holidays', 11, 24], ['new-year', 0, 1],
  ];
  const dependencies = {
    'react-native': { Image: 'Image', SafeAreaView: 'SafeAreaView', ScrollView: 'ScrollView',
      Text: 'Text', TouchableOpacity: 'TouchableOpacity', View: 'View',
      useWindowDimensions: () => viewport, StyleSheet: { create: v => v } },
    'expo-status-bar': { StatusBar: 'StatusBar' }, './PayPlaceBrand': 'PayPlaceBrand',
    './neighborhood-time.mjs': calendar, './useNeighborhoodClock': () => date,
  };
  for (const [theme] of cases) {
    const asset = '../assets/characters/lock-seasons/' + theme + '.jpg';
    assert.ok(fs.existsSync(path.join(__dirname, asset)), asset);
    dependencies[asset] = theme;
  }
  const component = load('SecurityLockScreen.js', dependencies);
  const props = { hidden: false, ready: true, busy: false, error: '', onUnlock: () => taps++ };
  try {
    for (const [theme, month, day] of cases) {
      date = new Date(2026, month, day, 12);
      for (const [width, height] of [[320, 480], [844, 390]]) {
        viewport = { width, height };
        await act(() => {
          const el = React.createElement(component, props);
          if (renderer) renderer.update(el);
          else renderer = create(el);
        });
        const art = renderer.root.findByType('Image');
        assert.equal(art.props.source, theme);
        assert.equal(art.props.resizeMode, 'contain');
        const frame = art.props.style[1];
        assert.ok(frame.width <= width && frame.height <= height && frame.width === frame.height);
        const button = renderer.root.findByType('TouchableOpacity');
        assert.equal(button.props.accessibilityLabel, 'Unlock PayPlace');
        assert.ok(button.props.style[0].minHeight >= 44);
        await act(() => button.props.onPress());
      }
    }
    assert.equal(taps, cases.length * 2);
    for (const state of [{ busy: true }, { ready: false }]) {
      await act(() => renderer.update(React.createElement(component, { ...props, ...state })));
      assert.equal(renderer.root.findByType('TouchableOpacity').props.disabled, true);
    }
    await act(() => renderer.update(React.createElement(component, { ...props, hidden: true })));
    assert.equal(renderer.root.findAllByType('TouchableOpacity').length, 0);
  } finally { if (renderer) await act(() => renderer.unmount()); }
});

test('button opens device authentication; pending, cancelled and failed attempts never reveal finances', async () => {
  const policy = await import('../src/security-policy.mjs');
  let resolveAuth, calls = 0, options;
  const component = load('AppSecurity.js', {
    'react-native': { View: 'View', Modal: 'Modal', Platform: { OS: 'ios' },
      AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) } },
    'expo-secure-store': { getItemAsync: async () => 'enabled', setItemAsync: async () => {} },
    'expo-local-authentication': { SecurityLevel: { SECRET: 1 }, getEnrolledLevelAsync: async () => 2,
      authenticateAsync: opts => { calls++; options = opts; return new Promise(resolve => { resolveAuth = resolve; }); } },
    './SecurityLockScreen': 'SecurityLockScreen', './security-policy.mjs': policy,
  });
  let renderer, pending;
  await act(async () => { renderer = create(React.createElement(component, {}, React.createElement('FinancialDetails'))); });
  const screen = () => renderer.root.findByType('SecurityLockScreen');
  try {
    assert.equal(renderer.root.findAllByType('FinancialDetails').length, 0);
    await act(() => { pending = screen().props.onUnlock(); });
    assert.equal(screen().props.busy, true);
    await act(() => screen().props.onUnlock());
    assert.equal(calls, 1, 'rapid second tap cannot start another authentication');
    assert.equal(options.disableDeviceFallback, false);
    assert.equal(options.fallbackLabel, 'Use device passcode');
    await act(async () => { resolveAuth({ success: false, error: 'user_cancel' }); await pending; });
    assert.match(screen().props.error, /stays locked/);
    assert.equal(renderer.root.findAllByType('FinancialDetails').length, 0);
    await act(() => { pending = screen().props.onUnlock(); });
    await act(async () => { resolveAuth({ success: false, error: 'authentication_failed' }); await pending; });
    assert.equal(renderer.root.findAllByType('FinancialDetails').length, 0);
    await act(() => { pending = screen().props.onUnlock(); });
    await act(async () => { resolveAuth({ success: true }); await pending; });
    assert.equal(renderer.root.findAllByType('FinancialDetails').length, 1);
    assert.equal(renderer.root.findByType('Modal').props.visible, false);
  } finally { await act(() => renderer.unmount()); }
});
