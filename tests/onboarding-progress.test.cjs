const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const babel = require('@babel/core');
const React = require('react');
const { create, act } = require('react-test-renderer');
global.IS_REACT_ACT_ENVIRONMENT = true;
let flow, progress, contact, vaultModule;
test.before(async () => {
  progress = await import('../src/onboarding-progress.mjs');
  contact = await import('../src/contact-verification.mjs');
  vaultModule = await import('../src/vault-storage.mjs');
  const source = fs.readFileSync(require('node:path').join(__dirname, '../App.js'), 'utf8');
  const code = babel.transformSync(source.slice(source.indexOf('const ONBOARDING_STEPS ='),
    source.indexOf('function Header(')), { configFile: false, babelrc: false,
    plugins: [[require('@babel/plugin-transform-react-jsx'), { runtime: 'classic' }]],
  }).code;
  const sandbox = { React, useState: React.useState, useEffect: React.useEffect,
    ...Object.fromEntries(['View', 'Text', 'TextInput', 'Image', 'ScrollView', 'TouchableOpacity',
      'SafeAreaView', 'KeyboardAvoidingView', 'PayPlaceBrand', 'CharacterArtwork', 'ActionArtwork',
      'ConstructionNotice', 'EmailVerification', 'PrivacyLinks', 'Ionicons', 'AcornSquare'].map(name => [name, name])),
    artworkRatio: () => 1, styles: {}, palette: {}, portraits: { westley: 'Westley portrait', bobbie: 'Bobbie portrait', chapo: 'Chapo portrait', tate: 'Tate portrait', daddy: 'Daddy portrait' }, greatAnnieHero: {}, require: file => file, imageSource: value => value,
    payPlacePlans: [
      { id: 'basic', name: 'Basic', availability: 'Free', heading: 'Start with Daddy', onboardingSummary: 'Plan bills and paydays', artwork: 'Daddy' },
      { id: 'plus', name: 'Plus', onboardingAvailability: '30 days included, then $4.99/month only if you subscribe', heading: 'Build momentum with Taters', onboardingSummary: 'Debt payoff and micropayments', artwork: 'Tate' },
      { id: 'premium', name: 'Premium', onboardingAvailability: 'Coming later. Not available to purchase.', heading: 'Queen Bobbie’s connected plan', onboardingSummary: 'Bank sync preview', artwork: 'Bobbie' },
    ],
    Platform: { OS: 'ios' }, Alert: { alert: () => {} }, ...progress, ...contact, module: { exports: {} } };
  vm.runInNewContext(code + '\nmodule.exports = { OnboardingFlow, ONBOARDING_STEPS };', sandbox);
  flow = sandbox.module.exports;
  const illustrations = flow.ONBOARDING_STEPS.map(step => step.artworkAction || step.image).filter(Boolean);
  assert.equal(new Set(illustrations).size, illustrations.length, 'onboarding questions each have their own illustration');

});

test('Annie revisit exits from welcome and questions without overwriting the completed profile', async () => {
  const profile = { name: 'Dave', completed: true, arrivalReason: 'I want less financial stress' };
  let writes = 0, exits = 0, renderer;
  await act(() => { renderer = create(React.createElement(flow.OnboardingFlow, {
    initialAnswers: profile, onProgress: () => writes++, onComplete: async () => {}, onExit: () => exits++,
  })); });
  const button = label => renderer.root.findAllByType('TouchableOpacity').find(node =>
    node.findAllByType('Text').some(child => child.props.children === label));
  try {
    assert.ok(button('Sit with Annie'));
    await act(() => button('Back to Home').props.onPress());
    assert.equal(exits, 1);
    await act(() => button('Sit with Annie').props.onPress());
    await act(() => renderer.root.findByType('TextInput').props.onChangeText('Changed only during visit'));
    await act(() => button('Back to Home').props.onPress());
    assert.equal(exits, 2);
    assert.equal(writes, 0);
    assert.equal(profile.name, 'Dave');
    assert.equal(profile.completed, true);
  } finally { await act(() => renderer.unmount()); }
});

test('interrupted answers resume from encrypted storage at the exact question; Back retains edits', async () => {
  const records = new Map(); let key = null;
  const adapters = { storage: { getItem: async k => records.get(k) ?? null,
    setItem: async (k, value) => records.set(k, value), removeItem: async k => records.delete(k) },
    readKey: async () => key, writeKey: async next => { key = next; },
    randomBytes: n => new Uint8Array(require('node:crypto').randomBytes(n)) };
  const vault = vaultModule.createVaultStorage(adapters);
  const writes = []; let saved, renderer;
  const onProgress = profile => { saved = profile; writes.push(vault.setItem(vaultModule.PROFILE_KEY, JSON.stringify(profile))); };
  const render = initialAnswers => React.createElement(flow.OnboardingFlow,
    { initialAnswers, onProgress, onComplete: async () => {} });
  const button = text => renderer.root.findAllByType('TouchableOpacity').find(node =>
    node.findAllByType('Text').some(child => child.props.children === text));
  const press = async text => { assert.ok(button(text), `button ${text} exists`); await act(() => button(text).props.onPress()); };
  await act(() => { renderer = create(render({ name: '', arrivalReason: '' })); });
  try {
    await press('I want less financial stress'); await press('Sit with Annie');
    await act(() => renderer.root.findByType('TextInput').props.onChangeText('Aunt Judy'));
    await press('Next'); await press('Pay off debt'); await press('Next');
    assert.equal(saved.onboardingProgress.stage, 'questions'); assert.equal(saved.onboardingProgress.stepIndex, 2);
    await act(() => renderer.unmount()); await Promise.all(writes);
    assert.ok(!records.get(vaultModule.VAULT_KEY).includes('Aunt Judy'));
    const reopened = JSON.parse(await vaultModule.createVaultStorage(adapters).getItem(vaultModule.PROFILE_KEY));
    await act(() => { renderer = create(render(reopened)); });
    assert.ok(renderer.root.findAllByType('Text').some(n => n.props.children === 'How does managing money feel right now?'));
    await press('Back'); await press('Back');
    assert.equal(renderer.root.findByType('TextInput').props.value, 'Aunt Judy');
    await press('Back'); assert.equal(saved.onboardingProgress.stage, 'annie');
    assert.equal(saved.arrivalReason, 'I want less financial stress');
  } finally { await act(() => renderer.unmount()); await Promise.all(writes); }
});

test('later stages resume and navigate back without restarting; verification drafts persist', async () => {
  let saved, completed, renderer;
  const answers = { name: 'Dave', arrivalReason: 'I want less financial stress', email: 'd@example.test',
    onboardingProgress: { version: 1, stage: 'email', stepIndex: 6 } };
  await act(() => { renderer = create(React.createElement(flow.OnboardingFlow, {
    initialAnswers: answers, onProgress: profile => { saved = profile; }, onComplete: async value => { completed = value; },
  })); });
  const back = () => renderer.root.findAllByType('TouchableOpacity').find(node => node.props.accessibilityLabel?.startsWith('Back'));
  try {
    await act(() => renderer.root.findByType('EmailVerification').props.onDraftChange({ email: 'new@example.test', annieLetters: true }));
    assert.equal(saved.email, 'new@example.test'); assert.equal(saved.annieLetters, true);
    await act(() => back().props.onPress()); assert.equal(saved.onboardingProgress.stage, 'quilt');
    await act(() => back().props.onPress()); assert.equal(saved.onboardingProgress.stage, 'questions');
    assert.equal(saved.onboardingProgress.stepIndex, flow.ONBOARDING_STEPS.length - 1);
    assert.equal(completed, undefined);
  } finally { await act(() => renderer.unmount()); }
});

test('completed verified neighbors enter on relaunch; unverified flags and restored backups cannot bypass email', () => {
  const verified = { completed: true, emailVerified: true, email: 'd@example.test' };
  assert.equal(progress.canEnterNeighborhood(verified), true);
  assert.equal(progress.canEnterNeighborhood({ completed: true, email: 'd@example.test' }), false);
  assert.equal(progress.canEnterNeighborhood({ ...verified, completed: false }), false);
  assert.throws(() => progress.completedProfile({ name: 'Dave' }));
  const done = progress.completedProfile({ ...verified, onboardingProgress: { stage: 'email' } }, '2026-10-07T13:00:00Z');
  assert.equal(done.onboardingProgress, undefined); assert.equal(done.completedAt, '2026-10-07T13:00:00Z');
  const guest = progress.completedProfile({ ...verified, contact: verified.email, annieLetters: true }, undefined, { localOnly: true });
  assert.equal(progress.canEnterNeighborhood(guest), true);
  assert.equal(guest.email, undefined);
  assert.equal(guest.contact, undefined);
  assert.equal(guest.emailVerified, false);
  assert.equal(guest.annieLetters, false);
  const restored = progress.restoredProfile(verified, 7);
  assert.equal(progress.canEnterNeighborhood(restored), false);
  assert.equal(progress.onboardingPosition(restored, 7).stage, 'email');
  assert.equal(progress.onboardingPosition({ completed: true }, 7).stage, 'email');
  assert.equal(progress.onboardingPosition({ onboardingProgress: { version: 1, stage: 'questions', stepIndex: 99 } }, 7).stepIndex, 6);
  assert.equal(progress.onboardingPosition({ onboardingProgress: { version: 1, stage: 'unknown', stepIndex: -5 } }, 7).stage, 'annie');
});

test('illustrated onboarding plan choice is optional and saves preference without subscribing', async () => {
  let saved, completed, renderer;
  const initialAnswers = { onboardingProgress: { version: 1, stage: 'questions',
    stepIndex: flow.ONBOARDING_STEPS.length - 1 } };
  await act(() => { renderer = create(React.createElement(flow.OnboardingFlow, {
    initialAnswers, onProgress: profile => { saved = profile; },
    onComplete: async (profile, options) => { completed = { profile, options }; },
  })); });
  const button = text => renderer.root.findAllByType('TouchableOpacity').find(node =>
    node.findAllByType('Text').some(child => child.props.children === text));
  try {
    assert.deepEqual(renderer.root.findAllByType('CharacterArtwork').map(n => n.props.source), ['Daddy', 'Tate', 'Bobbie']);
    assert.match(button('Basic').props.accessibilityLabel, /Free.*Plan bills and paydays/);
    assert.match(button('Plus').props.accessibilityLabel, /\$4\.99.*Debt payoff/);
    assert.match(button('Premium').props.accessibilityLabel, /Not available to purchase/);
    assert.equal(button('Meet Annie').props.disabled, false);
    await act(() => button('Plus').props.onPress());
    assert.equal(button('Plus').props.accessibilityState.selected, true);
    assert.equal(saved.planPreference, 'plus');
    assert.equal(completed, undefined);
    await act(() => button('Decide later').props.onPress());
    assert.equal(saved.planPreference, 'later');
    await act(() => button('Basic').props.onPress());
    await act(() => button('Meet Annie').props.onPress());
    await act(() => button('Continue without email').props.onPress());
    assert.equal(completed.profile.planPreference, 'basic');
    assert.equal(completed.options.localOnly, true);
  } finally { await act(() => renderer.unmount()); }
});
